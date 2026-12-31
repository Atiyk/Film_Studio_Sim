import { useState } from 'react';
import { briefCampaign, setDelegation, setReleaseType, useBeat as takeBeat } from '../../../engine/commands';
import { BEAT_IDS, BEATS, beatState } from '../../../engine/systems/beats';
import { OBJECTIVES, suitedObjective } from '../../../engine/systems/brief';
import type { Beat, Film, Objective, ReleaseType } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { Button, Check, MoneyInput, Section, Segmented, Select } from '../../components/ui';
import { dateShort, usd } from '../../format';
import { act, useGame } from '../../store';

export const FORMATS: Record<ReleaseType, { label: string; note: string }> = {
  wide: { label: 'Wide', note: 'As many theatres as will take it, everywhere at once. Needs a campaign big enough to fill them.' },
  limited: { label: 'Limited', note: 'A few hundred screens at most, advertised only where it plays. Cheap to support and slow to fade, with a low ceiling.' },
  platform: { label: 'Platform', note: 'Opens on a handful of screens with part of the campaign held back. If they fill, theatres offer more and somebody decides whether to spend it on going wider. If they do not, it stays small, and so does the bill.' },
  event: { label: 'Event', note: 'A few nights only, for something people want to see together. Two weeks of theatres, everyone comes at once, and little is left for later. It suits concerts, dance, sports and true stories.' },
};
export function Format({ f }: { f: Film }) {
  const locked = f.deals.length > 0;
  return (
    <div className="stack s8">
      <span className="flabel">How it opens</span>
      {locked ? <b>{FORMATS[f.releaseType].label}</b> : <div className="narrow"><Segmented label="How it opens" value={f.releaseType} onChange={(t) => act((g) => setReleaseType(g, f.id, t))} options={(Object.keys(FORMATS) as ReleaseType[]).map((k) => ({ id: k, label: FORMATS[k].label }))} /></div>}
      <p className="small dim">{FORMATS[f.releaseType].note}{!locked && f.release && f.release.bookings.length > 0 && ' Changing this gives up the theatres you have booked.'}</p>
    </div>
  );
}
/** Hands the campaign to the team, inside a budget and an objective the player sets. */
export function Brief({ f, most }: { f: Film; most: number }) {
  const { s } = useGame();
  const [objective, setObjective] = useState<Objective>(f.campaign || f.delegate.marketing ? f.brief.objective : suitedObjective(s, f));
  const [budget, setBudget] = useState(f.brief.budget ?? 0);
  const brief = { budget: budget > 0 ? budget : null, objective };
  const save = (p: Partial<typeof brief>) => f.delegate.marketing && act((g) => setDelegation(g, f.id, {}, { brief: { ...brief, ...p } }));
  return (
    <div className="stack">
      <div className="partgrid">
        <Select label="Objective" value={objective} onChange={(x: Objective) => { setObjective(x); save({ objective: x }); }} options={(Object.keys(OBJECTIVES) as Objective[]).filter((k) => k !== 'franchise' || f.franchiseId !== null).map((k) => ({ id: k, label: OBJECTIVES[k].label }))} hint={OBJECTIVES[objective].note} />
        <MoneyInput label="Budget" value={budget} max={Math.max(0, Math.floor(most))} onChange={(x) => { setBudget(x); save({ budget: x > 0 ? x : null }); }} hint={budget > 0 ? 'They will not go over it.' : 'Zero lets the team choose.'} />
      </div>
      <div className="actions"><Button onClick={() => act((g) => briefCampaign(g, f.id, brief.budget, objective), (c) => `Campaign planned at ${usd(c.budget)}.`)}>Plan it for me</Button></div>
      <Check label="Let my team run the campaign" note="They set the plan, use each campaign moment and answer events, inside this brief. You still choose the date and the theatres." checked={f.delegate.marketing} onChange={(marketing) => act((g) => setDelegation(g, f.id, { marketing }, { brief }))} />
    </div>
  );
}
/** The handful of moments a campaign turns on. */
export function Moments({ f }: { f: Film }) {
  const { s } = useGame();
  const rows = BEAT_IDS.map((id) => ({ id, x: beatState(s, f, id) })).filter(({ id, x }) => x.done !== null || (id !== 'awards' && (f.stage !== 'released' || id === 'extension')));
  const auto = f.delegate.release || f.delegate.marketing || f.deals.length > 0;
  if (!rows.length) return null;
  return (
    <Section title="Campaign moments">
      <ul className="panel rows">
        {rows.map(({ id, x }) => (
          <li key={id} className="item">
            <span className={x.done !== null ? 'good' : x.why ? 'dimmer' : ''} style={x.done === null && !x.why ? { color: 'var(--accent)' } : undefined}><Icon name={x.done !== null ? 'check' : 'star'} size={18} /></span>
            <span className="grow"><span className="strong" style={{ display: 'block' }}>{BEATS[id].label}</span><span className="small dim">{x.done !== null ? dateShort(s, x.done) : x.why ?? BEATS[id].note}</span></span>
            {x.done === null && !x.why && id !== 'extension' && <Button small onClick={() => act((g) => takeBeat(g, f.id, id as Beat), `${BEATS[id].label}: done.`)}>{x.cost ? usd(x.cost) : 'Start now'}</Button>}
          </li>
        ))}
      </ul>
      {auto && <p className="small dim" style={{ marginTop: 8 }}>{f.deals.length ? 'Your distributor uses these when the time is right.' : 'Your team uses these when the time is right.'} You can still go first.</p>}
    </Section>
  );
}
