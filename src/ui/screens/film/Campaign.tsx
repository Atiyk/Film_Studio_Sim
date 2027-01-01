import { useState } from 'react';
import { briefCampaign, setDelegation, setReleaseType, useBeat as takeBeat } from '../../../engine/commands';
import { BEAT_IDS, BEATS, beatState } from '../../../engine/systems/beats';
import { OBJECTIVES, suitedObjective } from '../../../engine/systems/brief';
import { SEGMENTS } from '../../../engine/config/genres';
import { ANGLE_IDS, ANGLES } from '../../../engine/config/marketing';
import { REGIONS } from '../../../engine/config/regions';
import { sum } from '../../../engine/core';
import { angleFit } from '../../../engine/systems/marketing';
import type { Angle, Beat, Brief as BriefOf, Film, Objective, ReleaseType } from '../../../engine/types';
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
/** The whole campaign in four answers: how much, for whom, where and on what. Anything left open is filled in by whoever plans it. */
export function BriefForm({ f, own, most }: { f: Film; own: number[]; most: number }) {
  const { s } = useGame();
  const c = f.campaign;
  const set = c || f.delegate.marketing;
  const [b, setB] = useState<BriefOf>(() => ({ ...f.brief, objective: set ? f.brief.objective : suitedObjective(s, f), ...(c ? { budget: Math.round(c.budget - sum(f.deals.map((d) => d.marketing))) } : {}) }));
  const change = (p: Partial<BriefOf>, drop: 'audience' | 'regions' | 'angle' | null = null) => {
    const next = { ...b, ...p };
    if (drop) delete next[drop];
    setB(next);
    if (f.delegate.marketing) act((g) => setDelegation(g, f.id, {}, { brief: next }));
  };
  const flip = (list: number[] | undefined, x: number, all: number) => { const on = list ?? []; const to = on.includes(x) ? on.filter((y) => y !== x) : [...on, x].sort((p, q) => p - q); return to.length === all ? [] : to; };
  const aim = (x: number) => { const to = flip(b.audience, x, SEGMENTS.length); change(to.length ? { audience: to } : {}, to.length ? null : 'audience'); };
  const go = (x: number) => { const to = flip(b.regions, x, own.length); change(to.length ? { regions: to } : {}, to.length ? null : 'regions'); };
  const angles = ANGLE_IDS.filter((a) => a !== 'franchise' || f.franchiseId !== null).map((a) => ({ a, fit: angleFit(s, f, a) })).sort((x, y) => y.fit - x.fit);
  return (
    <div className="stack">
      <MoneyInput label="Money" value={b.budget ?? 0} max={Math.max(0, Math.floor(most))} onChange={(x) => change({ budget: x > 0 ? x : null })} hint={b.budget ? 'The campaign never goes over this.' : 'At $0 your team proposes a figure.'} />
      <fieldset className="stack s4"><legend className="flabel">Who it is for</legend><div className="chips">{SEGMENTS.map((x, i) => <button key={x} type="button" className="chip" aria-pressed={!!b.audience?.includes(i)} onClick={() => aim(i)}>{x}</button>)}</div><p className="small dim">{b.audience?.length ? 'Money moves to the channels these people use.' : 'Nobody picked, so it is aimed at whoever the film suits.'}</p></fieldset>
      {own.length > 1 && <fieldset className="stack s4"><legend className="flabel">Where the money goes</legend><div className="chips">{own.map((r) => <button key={r} type="button" className="chip" aria-pressed={!!b.regions?.includes(r)} onClick={() => go(r)}>{REGIONS[r]!.name}</button>)}</div><p className="small dim">{b.regions?.length ? 'The film still opens in the others, with nothing spent there.' : 'Nowhere picked, so it is shared among all your territories.'}</p></fieldset>}
      <div className="fields">
        <Select label="What it is sold on" value={b.angle ?? ''} onChange={(x: Angle | '') => change(x ? { angle: x } : {}, x ? null : 'angle')} options={[{ id: '', label: 'Whatever suits it' }, ...angles.map(({ a, fit }) => ({ id: a, label: `${ANGLES[a].label}${fit >= 0.7 ? ' (true to the film)' : fit < 0.4 ? ' (a stretch)' : ''}` }))]} hint={b.angle ? ANGLES[b.angle].note : 'People who feel misled say so.'} />
        <Select label="Style" value={b.objective} onChange={(x: Objective) => change({ objective: x })} options={(Object.keys(OBJECTIVES) as Objective[]).filter((k) => k !== 'franchise' || f.franchiseId !== null).map((k) => ({ id: k, label: OBJECTIVES[k].label }))} hint={OBJECTIVES[b.objective].note} />
      </div>
      {!f.delegate.marketing && <div className="actions"><Button kind={c ? '' : 'primary'} tour="campaign-go" onClick={() => act((g) => briefCampaign(g, f.id, b.budget, b.objective, b), (x) => `Campaign planned at ${usd(x.budget)}.`)}>{c ? 'Plan it again from this' : 'Plan the campaign'}</Button></div>}
      <Check label="Let my team run the campaign" note="They plan it from this brief, use each campaign moment and answer events. You still choose the date and the theatres." checked={f.delegate.marketing} onChange={(marketing) => act((g) => setDelegation(g, f.id, { marketing }, { brief: b }))} />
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
