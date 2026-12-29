import { setDelegation } from '../../engine/commands';
import { STYLES } from '../../engine/systems/ai';
import type { CastStrategy, Film, FilmDelegation, ReleaseStyle } from '../../engine/types';
import { usd } from '../format';
import { act, useGame } from '../store';
import { MoneyInput, Segmented, Select } from './ui';

const STRATEGY: { id: CastStrategy; label: string }[] = [{ id: 'balanced', label: 'Balanced' }, { id: 'craft', label: 'Best performances' }, { id: 'stars', label: 'Recognizable names' }, { id: 'discovery', label: 'New faces' }, { id: 'thrift', label: 'Strictly on budget' }];
/** The part of the work a film is at, when it is something a team could take over. */
export function handOf(f: Film): keyof FilmDelegation | null {
  if (f.stage === 'concept' || f.stage === 'writing') return 'writing';
  if (f.stage === 'packaging') return 'casting';
  if (['preproduction', 'shooting', 'post'].includes(f.stage)) return 'production';
  if (f.stage === 'finished') return 'release';
  if ((f.stage === 'scheduled' || f.stage === 'released') && f.release?.selfReleased.length) return 'marketing';
  return null;
}
const JOB: Record<keyof FilmDelegation, string> = { writing: 'Hiring the writer', casting: 'Hiring the director and cast', production: 'Problems on the production', release: 'Arranging the release', marketing: 'Running the campaign' };
/** Who does the job in front of this film: the player, or the team inside limits the player sets. It never covers the greenlight. */
export function Handoff({ f }: { f: Film }) {
  const { s } = useGame();
  const k = handOf(f);
  if (!k) return null;
  const on = f.delegate[k];
  const limit: Record<keyof FilmDelegation, string> = {
    writing: `They stay inside the ${usd(f.people.development)} script budget and ask for another draft if the first is weak.`,
    casting: `They stay inside ${usd(f.people.director)} for the director and ${usd(f.people.cast)} for the cast. Same people, offers and dates as you. You still greenlight.`,
    production: 'Disputes, injuries, overruns and test results are settled from the contingency.',
    release: 'They take the strongest deal or book it themselves, set the date and run the campaign. They ask before selling to digital.',
    marketing: 'They spend inside your campaign budget. You keep the date and the theatres.',
  };
  return (
    <div className="handoff">
      <div className="row between wrap">
        <span className="small dim grow" style={{ minWidth: 150 }}>{JOB[k]}</span>
        <Segmented label={JOB[k]} value={on ? 'team' : 'me'} onChange={(x) => act((g) => setDelegation(g, f.id, { [k]: x === 'team' }))} options={[{ id: 'me', label: 'I decide' }, { id: 'team', label: 'My team' }]} />
      </div>
      {on && <p className="small dim">{limit[k]}</p>}
      {on && k === 'casting' && <div className="narrow"><Select label="What they look for" value={f.castStrategy} onChange={(strategy) => act((g) => setDelegation(g, f.id, {}, { strategy }))} options={STRATEGY} /></div>}
      {on && k === 'release' && (
        <div className="fields">
          <Select label="What they aim for" value={f.releaseStyle} onChange={(style: ReleaseStyle) => act((g) => setDelegation(g, f.id, {}, { style }))} options={(Object.keys(STYLES) as ReleaseStyle[]).map((x) => ({ id: x, label: STYLES[x].label }))} hint={STYLES[f.releaseStyle].note} />
          <MoneyInput label="Most to spend on advertising" value={f.brief.budget ?? 0} min={0} max={Math.max(0, Math.min(200e6, s.studios[s.playerId]!.cash))} onChange={(x) => act((g) => setDelegation(g, f.id, {}, { brief: { ...f.brief, budget: x > 0 ? x : null } }))} hint={f.brief.budget === null ? 'At $0 they decide.' : 'They never spend more than this.'} />
        </div>
      )}
    </div>
  );
}
