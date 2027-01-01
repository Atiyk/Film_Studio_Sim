import { JOBS, modeOf, studioMode } from '../../engine/systems/authority';
import { type ReactNode, useState } from 'react';
import { setDelegation, setSettings } from '../../engine/commands';
import { STYLES } from '../../engine/systems/ai';
import type { Film, Job, Mode, ReleaseStyle } from '../../engine/types';
import { usd } from '../format';
import { missingRoles } from '../../engine/systems/production';
import { href } from '../router';
import { Everything, HANDS, MODE_LABEL, modeNote, ModePick } from '../screens/studio/Delegation';
import { act, useGame } from '../store';
import { Priority, PRIORITIES } from './Priority';
import { AdMoney } from '../screens/film/Ads';
import { Button, Select, Sheet } from './ui';

/** The part of the work a film is at, when it is something a team could take over. */
export function handOf(f: Film): Job | null {
  if (f.stage === 'concept' || f.stage === 'writing') return 'writing';
  if (f.stage === 'packaging') return f.directorId === null || missingRoles(f).length ? 'casting' : 'greenlight';
  if (['preproduction', 'shooting', 'post'].includes(f.stage)) return 'production';
  if (f.stage === 'finished') return 'release';
  if ((f.stage === 'scheduled' || f.stage === 'released') && f.release?.selfReleased.length) return 'marketing';
  return null;
}
export const JOB: Record<Job, string> = { writing: 'The script', casting: 'Hiring the director and cast', greenlight: 'Giving the greenlight', production: 'Problems on the production', release: 'Arranging the release', marketing: 'Running the campaign' };
/** One job on one film: who has it, and whether that is the studio's setting or this film's own. */
export function FilmMode({ f, k, plain }: { f: Film; k: Job; plain?: boolean }) {
  const { s } = useGame();
  const [brief, setBrief] = useState(false);
  const m = modeOf(s, f, k);
  const own = f.modes[k] !== undefined;
  const hires = k === 'writing' || k === 'casting';
  // A team that signs people is told what to look for first. Nobody is approached until then.
  const pass = (x: Mode) => (x === 'delegate' && hires ? setBrief(true) : act((g) => setDelegation(g, f.id, { [k]: x })));
  const room = k === 'writing' ? ` The script budget is ${usd(f.people.development)}.` : k === 'casting' ? ` There is ${usd(f.people.director)} for the director and ${usd(f.people.cast)} for the cast.` : '';
  return (
    <>
      <div className="modes-head"><span className={plain ? 'strong' : 'small dim'}>{plain ? HANDS[k].label : JOB[k]}</span><ModePick job={k} value={m} onChange={pass} /></div>
      <p className="small dim">{modeNote(k, m)}{m !== 'manual' && room} {own ? <>Set for this film. <button type="button" className="link" onClick={() => act((g) => setDelegation(g, f.id, { [k]: null }))}>Follow the studio ({MODE_LABEL[studioMode(s, k)]})</button></> : 'Follows your studio setting.'}</p>
      {brief && <BriefSheet f={f} k={k} limit={`${modeNote(k, 'delegate')}${room}`} onClose={() => setBrief(false)} />}
    </>
  );
}
const WHO: Record<Mode, string> = { manual: 'You decide.', recommend: 'Your team puts something forward and you approve it.', delegate: 'Your team decides, inside the limits you set.' };
/** Who has a job, in one line. The choice itself is a press away, and stays open until it is closed. */
export function ModeLine({ f, k, children }: { f: Film; k: Job; children?: ReactNode }) {
  const { s } = useGame();
  const [open, setOpen] = useState(false);
  return (
    <>
      <p className="mode-line"><span><b>{JOB[k]}.</b> {WHO[modeOf(s, f, k)]}</span><button type="button" className="link small" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Change who decides'}</button></p>
      {open && <div className="stack">{<FilmMode f={f} k={k} />}{children}</div>}
    </>
  );
}
/** Who does the job in front of this film: the player, the player with advice, or the team inside limits the player sets. */
export function Handoff({ f }: { f: Film }) {
  const { s } = useGame();
  const [all, setAll] = useState(false);
  const k = handOf(f);
  if (!k) return null;
  const on = modeOf(s, f, k) !== 'manual';
  const hires = k === 'writing' || k === 'casting';
  return (
    <div className="handoff">
      <ModeLine key={k} f={f} k={k}>
        {on && hires && <div className="narrow"><Select label="What they look for" value={f.castStrategy} onChange={(strategy) => act((g) => setDelegation(g, f.id, {}, { strategy }))} options={PRIORITIES} hint="A change applies to the people still to be hired." /></div>}
        {on && k === 'release' && <div className="narrow"><Select label="What they aim for" value={f.releaseStyle} onChange={(style: ReleaseStyle) => act((g) => setDelegation(g, f.id, {}, { style }))} options={(Object.keys(STYLES) as ReleaseStyle[]).map((x) => ({ id: x, label: STYLES[x].label }))} hint={STYLES[f.releaseStyle].note} /></div>}
        <div><button type="button" className="link small" onClick={() => setAll(true)}>Who decides what on this film</button></div>
      </ModeLine>
      {all && <JobsSheet f={f} onClose={() => setAll(false)} />}
      {/* A figure only the player can give is never folded away. */}
      {on && k === 'release' && <AdMoney f={f} />}
    </div>
  );
}
/** Every job on one film and who has it. A change counts from now on, and nothing already signed or spent is undone. */
function JobsSheet({ f, onClose }: { f: Film; onClose: () => void }) {
  const { s } = useGame();
  return (
    <Sheet title={`Who decides on ${f.title}`} onClose={onClose} footer={<Button kind="primary" onClick={onClose}>Done</Button>}>
      <div className="stack">
        <div className="narrow-seg"><Everything value={JOBS.map((j) => modeOf(s, f, j))} onChange={(m) => act((g) => setDelegation(g, f.id, m))} /></div>
        <ul className="modes">{JOBS.map((j) => <li key={j}><FilmMode f={f} k={j} plain /></li>)}</ul>
        <p className="small dim">Changes count from now on. Nothing already signed, paid or booked is undone. The studio's own settings are under <a className="link" href={href('studio', 'team')} onClick={onClose}>Departments</a>.</p>
      </div>
    </Sheet>
  );
}
/** What the team should look for, settled before it talks to anybody. */
function BriefSheet({ f, k, limit, onClose }: { f: Film; k: Job; limit: string; onClose: () => void }) {
  const [strategy, setStrategy] = useState(f.castStrategy);
  const start = () => {
    act((g) => { setSettings(g, { strategy }); return setDelegation(g, f.id, { [k]: 'delegate' }, { strategy }); }, 'Your team has started looking.');
    onClose();
  };
  return (
    <Sheet title="What should they look for?" onClose={onClose} footer={<div className="actions"><Button kind="primary" onClick={start}>Start looking</Button><Button onClick={onClose}>Cancel</Button></div>}>
      <div className="stack">
        <p className="dim">{limit}</p>
        <Priority value={strategy} onChange={setStrategy} />
        <p className="small dim">Your next film starts from the same choice.</p>
      </div>
    </Sheet>
  );
}
