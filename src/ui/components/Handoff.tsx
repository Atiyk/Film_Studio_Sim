import { useState } from 'react';
import { setDelegation, setSettings } from '../../engine/commands';
import { STYLES } from '../../engine/systems/ai';
import type { Film, FilmDelegation, ReleaseStyle } from '../../engine/types';
import { usd } from '../format';
import { missingRoles } from '../../engine/systems/production';
import { href } from '../router';
import { Everything, HANDS } from '../screens/studio/Delegation';
import { act, useGame } from '../store';
import { Priority, PRIORITIES } from './Priority';
import { Button, Check, MoneyInput, Segmented, Select, Sheet } from './ui';

/** The part of the work a film is at, when it is something a team could take over. */
export function handOf(f: Film): keyof FilmDelegation | null {
  if (f.stage === 'concept' || f.stage === 'writing') return 'writing';
  if (f.stage === 'packaging') return f.directorId === null || missingRoles(f).length ? 'casting' : 'greenlight';
  if (['preproduction', 'shooting', 'post'].includes(f.stage)) return 'production';
  if (f.stage === 'finished') return 'release';
  if ((f.stage === 'scheduled' || f.stage === 'released') && f.release?.selfReleased.length) return 'marketing';
  return null;
}
export const JOB: Record<keyof FilmDelegation, string> = { writing: 'Hiring the writer', casting: 'Hiring the director and cast', greenlight: 'Giving the greenlight', production: 'Problems on the production', release: 'Arranging the release', marketing: 'Running the campaign' };
/** Who does the job in front of this film: the player, or the team inside limits the player sets. */
export function Handoff({ f }: { f: Film }) {
  const { s } = useGame();
  const [brief, setBrief] = useState(false);
  const [all, setAll] = useState(false);
  const k = handOf(f);
  if (!k) return null;
  const on = f.delegate[k];
  const hires = k === 'writing' || k === 'casting';
  // A team that signs people is told what to look for first. Nobody is approached until then.
  const pass = (team: boolean) => (team && hires ? setBrief(true) : act((g) => setDelegation(g, f.id, { [k]: team })));
  const limit: Record<keyof FilmDelegation, string> = {
    writing: `They stay inside the ${usd(f.people.development)} script budget and ask for another draft if the first is weak.`,
    casting: `They stay inside ${usd(f.people.director)} for the director and ${usd(f.people.cast)} for the cast. Same people, offers and dates as you.${f.delegate.greenlight ? '' : ' You still greenlight.'}`,
    greenlight: 'They start the shoot once everyone is signed, if the studio can pay without borrowing. They never raise the budget.',
    production: 'Disputes, injuries, overruns and test results are settled from the contingency.',
    release: s.settings.signoff ? 'They compare the offers, plan the dates and the campaign, and bring you one plan to approve. Nothing is signed before that.' : 'They take the strongest deal or book it themselves, set the date and run the campaign. They ask before selling to digital.',
    marketing: s.settings.signoff && f.brief.budget === null ? 'They work out a campaign and ask you before any of it is spent. You keep the date and the theatres.' : 'They spend inside your campaign budget. You keep the date and the theatres.',
  };
  return (
    <div className="handoff">
      <div className="row between wrap">
        <span className="small dim grow" style={{ minWidth: 150 }}>{JOB[k]}</span>
        <Segmented label={JOB[k]} value={on ? 'team' : 'me'} onChange={(x) => pass(x === 'team')} options={[{ id: 'me', label: 'I decide' }, { id: 'team', label: 'My team' }]} />
      </div>
      {on && <p className="small dim">{limit[k]}</p>}
      {on && hires && <div className="narrow"><Select label="What they look for" value={f.castStrategy} onChange={(strategy) => act((g) => setDelegation(g, f.id, {}, { strategy }))} options={PRIORITIES} hint="A change applies to the people still to be hired." /></div>}
      <div><button type="button" className="link small" onClick={() => setAll(true)}>Who decides what on this film</button></div>
      {all && <JobsSheet f={f} onClose={() => setAll(false)} />}
      {brief && <BriefSheet f={f} k={k} limit={limit[k]} onClose={() => setBrief(false)} />}
      {on && k === 'release' && (
        <div className="fields">
          <Select label="What they aim for" value={f.releaseStyle} onChange={(style: ReleaseStyle) => act((g) => setDelegation(g, f.id, {}, { style }))} options={(Object.keys(STYLES) as ReleaseStyle[]).map((x) => ({ id: x, label: STYLES[x].label }))} hint={STYLES[f.releaseStyle].note} />
          <MoneyInput label="Most to spend on advertising" value={f.brief.budget ?? 0} min={0} max={Math.max(0, Math.min(200e6, s.studios[s.playerId]!.cash))} onChange={(x) => act((g) => setDelegation(g, f.id, {}, { brief: { ...f.brief, budget: x > 0 ? x : null } }))} hint={f.brief.budget === null ? 'At $0 they decide.' : 'They never spend more than this.'} />
        </div>
      )}
    </div>
  );
}
/** Every job on one film and who has it. A change counts from now on, and nothing already signed or spent is undone. */
function JobsSheet({ f, onClose }: { f: Film; onClose: () => void }) {
  return (
    <Sheet title={`Who decides on ${f.title}`} onClose={onClose} footer={<Button kind="primary" onClick={onClose}>Done</Button>}>
      <div className="stack">
        <Everything value={f.delegate} onChange={(d) => act((g) => setDelegation(g, f.id, d))} />
        <div className="panel pad">{HANDS.map((h) => <Check key={h.id} label={h.label} note={h.note} checked={f.delegate[h.id]} onChange={(v) => act((g) => setDelegation(g, f.id, { [h.id]: v }))} />)}</div>
        <p className="small dim">Changes count from now on. Nothing already signed, paid or booked is undone. New films start from your studio settings under <a className="link" href={href('studio', 'team')} onClick={onClose}>Departments</a>.</p>
      </div>
    </Sheet>
  );
}
/** What the team should look for, settled before it talks to anybody. */
function BriefSheet({ f, k, limit, onClose }: { f: Film; k: keyof FilmDelegation; limit: string; onClose: () => void }) {
  const [strategy, setStrategy] = useState(f.castStrategy);
  const start = () => {
    act((g) => { setSettings(g, { strategy }); return setDelegation(g, f.id, { [k]: true }, { strategy }); }, 'Your team has started looking.');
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
