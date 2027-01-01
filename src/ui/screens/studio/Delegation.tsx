import { setSettings } from '../../../engine/commands';
import { DEPARTMENTS } from '../../../engine/config/departments';
import { allModes, DESK, JOBS, staffed, studioMode } from '../../../engine/systems/authority';
import type { GameState, Job, Mode, Modes } from '../../../engine/types';
import { PRIORITIES } from '../../components/Priority';
import { Segmented, Select } from '../../components/ui';
import { act, useGame } from '../../store';

/** One language for who decides, wherever it is asked. */
export const MODE_LABEL: Record<Mode, string> = { manual: 'Manual', recommend: 'Recommend', delegate: 'Delegate' };
export const MODE_NOTE: Record<Mode, string> = { manual: 'You find the options and decide.', recommend: 'Your team brings you a proposal. You approve, change or turn it down.', delegate: 'Your team decides and carries it out without asking.' };
const MODES: { id: Mode; label: string }[] = [{ id: 'manual', label: MODE_LABEL.manual }, { id: 'recommend', label: MODE_LABEL.recommend }, { id: 'delegate', label: MODE_LABEL.delegate }];
export const HANDS: Record<Job, { label: string; recommend: string; delegate: string }> = {
  writing: { label: 'Script', recommend: 'They put a writer forward, and say when a draft needs another pass.', delegate: 'They hire a writer inside the script budget, and order another draft if the first is weak.' },
  casting: { label: 'Director and cast', recommend: 'They put a director forward, then a cast, with what each one asks.', delegate: 'They sign everybody inside the people budget, with the same three offers and calendars as you.' },
  greenlight: { label: 'Greenlight', recommend: 'They tell you when a package is ready to start and what it commits.', delegate: 'They start the shoot once everyone is signed, if the studio can pay without borrowing. They never raise a budget.' },
  production: { label: 'Problems on set', recommend: 'You still answer every problem, with what your team would do beside it.', delegate: 'They settle disputes, injuries, overruns and test screenings from the contingency.' },
  marketing: { label: 'Campaign', recommend: 'They plan the campaign and name a figure. Nothing is spent until you agree.', delegate: 'They plan and run the campaign, inside your figure if you gave one. You keep the date and the theatres.' },
  release: { label: 'Release', recommend: 'They compare the offers and bring you one plan. Nothing is signed until you agree.', delegate: 'They sign the best deal they can find, sell to a service, or open it for you and set the date. They ask first if it needs campaign money and Campaign is not delegated.' },
};
export function ModePick({ job, value, onChange }: { job: Job; value: Mode; onChange: (m: Mode) => void }) {
  return <Segmented label={`${HANDS[job].label}: who decides`} value={value} onChange={onChange} options={MODES} />;
}
export const modeNote = (job: Job, m: Mode): string => (m === 'manual' ? MODE_NOTE.manual : HANDS[job][m]);
/** Who would do the work. Nobody is invented: without a department it is whoever is in the office, and they look less far. */
export const byWhom = (s: GameState, job: Job): string => (staffed(s, job) ? `Your ${DEPARTMENTS[DESK[job]].label} department does this.` : `You have no ${DEPARTMENTS[DESK[job]].label} department. The rest of the office can do it, and looks less far.`);

/** Every job set the same way in one press. Anything between is set below it. */
export function Everything({ value, onChange }: { value: Mode[]; onChange: (m: Modes) => void }) {
  const same = value.every((m) => m === value[0]) ? value[0]! : 'mix';
  return <Segmented label="Everything" value={same} onChange={(x) => { if (x !== 'mix') onChange(allModes(x)); }} options={[...MODES, ...(same === 'mix' ? [{ id: 'mix' as const, label: 'Mixed' }] : [])]} />;
}
/** The studio's own settings. Every film follows them unless it has one of its own. */
export function Delegation() {
  const { s } = useGame();
  const set = (modes: Modes, text?: string) => act((g) => setSettings(g, { modes }), text);
  const chosen = JOBS.filter((j) => s.settings.modes[j] !== undefined).length;
  return (
    <div className="panel pad stack">
      <dl className="modes-key">{MODES.map((m) => <div key={m.id}><dt>{m.label}</dt><dd className="small dim">{MODE_NOTE[m.id]}</dd></div>)}</dl>
      <p className="small dim">These apply to every film that has no setting of its own, from now on. Nothing already signed or spent changes.</p>
      <div className="narrow-seg"><Everything value={JOBS.map((j) => studioMode(s, j))} onChange={(m) => set(m)} /></div>
      <ul className="modes">
        {JOBS.map((j) => {
          const m = studioMode(s, j);
          return (
            <li key={j}>
              <div className="modes-head"><h3>{HANDS[j].label}</h3><ModePick job={j} value={m} onChange={(x) => set({ ...s.settings.modes, [j]: x })} /></div>
              <p className="small dim">{modeNote(j, m)}{m !== 'manual' && ` ${byWhom(s, j)}`}{s.settings.modes[j] === undefined && ` ${m === 'manual' ? 'This is the default while nobody on staff does it.' : 'This is the default while you have the staff for it.'}`}</p>
            </li>
          );
        })}
      </ul>
      {chosen > 0 && <div><button type="button" className="link small" onClick={() => set({}, 'Back to the defaults.')}>Go back to the defaults for my staff</button></div>}
      <div className="narrow"><Select label="What they look for in people" value={s.settings.strategy} onChange={(strategy) => act((g) => setSettings(g, { strategy }))} options={PRIORITIES} hint={PRIORITIES.find((p) => p.id === s.settings.strategy)!.note} /></div>
    </div>
  );
}
