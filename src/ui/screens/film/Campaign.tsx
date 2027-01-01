import { hands } from '../../../engine/systems/authority';
import { FilmMode } from '../../components/Handoff';
import { useState } from 'react';
import { briefCampaign, setDelegation, setReleaseType, useBeat as takeBeat } from '../../../engine/commands';
import { BEAT_IDS, BEATS, beatState } from '../../../engine/systems/beats';
import { campaignPaid } from '../../../engine/systems/approval';
import { suitedSplit } from '../../../engine/systems/brief';
import { SEGMENTS } from '../../../engine/config/genres';
import { ANGLE_IDS, ANGLES } from '../../../engine/config/marketing';
import { REGIONS } from '../../../engine/config/regions';
import { angleFit } from '../../../engine/systems/marketing';
import type { Angle, Beat, Brief as BriefOf, Film, ReleaseType } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { Button, Fold, Section, Segmented, Select } from '../../components/ui';
import { dateShort, usd } from '../../format';
import { act, useGame } from '../../store';
import { AdMoney, Shares } from './Ads';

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
/** The whole campaign on one page: how much, what it is for, and for whom. Anything left open is filled in by whoever plans it. */
export function BriefForm({ f, own }: { f: Film; own: number[] }) {
  const { s } = useGame();
  const c = f.campaign;
  const team = hands(s, f, 'marketing');
  const [b, setB] = useState<BriefOf>(() => ({ ...f.brief, split: c || team || f.brief.budget !== null ? f.brief.split : suitedSplit(s, f) }));
  const change = (p: Partial<BriefOf>, drop: 'audience' | 'regions' | 'angle' | null = null) => {
    const next = { ...b, ...p };
    if (drop) delete next[drop];
    setB(next);
    if (team && next.budget !== null) act((g) => setDelegation(g, f.id, {}, { brief: next }));
  };
  const flip = (list: number[] | undefined, x: number, all: number) => { const on = list ?? []; const to = on.includes(x) ? on.filter((y) => y !== x) : [...on, x].sort((p, q) => p - q); return to.length === all ? [] : to; };
  const aim = (x: number) => { const to = flip(b.audience, x, SEGMENTS.length); change(to.length ? { audience: to } : {}, to.length ? null : 'audience'); };
  const to = (x: number) => { const at = flip(b.regions, x, own.length); change(at.length ? { regions: at } : {}, at.length ? null : 'regions'); };
  const angles = ANGLE_IDS.filter((a) => a !== 'franchise' || f.franchiseId !== null).map((a) => ({ a, fit: angleFit(s, f, a) })).sort((x, y) => y.fit - x.fit);
  return (
    <div className="stack">
      <AdMoney f={f} value={b.budget} onChange={(budget) => change({ budget })} />
      {(b.budget ?? 0) > 0 && <>
      <Shares value={b.split} money={b.budget! - f.adsPaid > 0 ? b.budget! - f.adsPaid : 0} onChange={(split) => change({ split })} />
      <Fold title="Who, where and how it is sold" note="Left alone, whoever plans it decides" start={!!(b.audience?.length || b.regions?.length || b.angle)}><div className="stack">
      <fieldset className="stack s4"><legend className="flabel">Who it is for</legend><div className="chips">{SEGMENTS.map((x, i) => <button key={x} type="button" className="chip" aria-pressed={!!b.audience?.includes(i)} onClick={() => aim(i)}>{x}</button>)}</div><p className="small dim">{b.audience?.length ? 'Money moves to the channels these people use.' : 'Nobody picked, so it is aimed at whoever the film suits.'}</p></fieldset>
      {own.length > 1 && <fieldset className="stack s4"><legend className="flabel">Where the money goes</legend><div className="chips">{own.map((r) => <button key={r} type="button" className="chip" aria-pressed={!!b.regions?.includes(r)} onClick={() => to(r)}>{REGIONS[r]!.name}</button>)}</div><p className="small dim">{b.regions?.length ? 'The film still opens in the others, with nothing spent there.' : 'Nowhere picked, so it is shared among all your territories.'}</p></fieldset>}
      <div className="fields">
        <Select label="What it is sold on" value={b.angle ?? ''} onChange={(x: Angle | '') => change(x ? { angle: x } : {}, x ? null : 'angle')} options={[{ id: '', label: 'Whatever suits it' }, ...angles.map(({ a, fit }) => ({ id: a, label: `${ANGLES[a].label}${fit >= 0.7 ? ' (true to the film)' : fit < 0.4 ? ' (a stretch)' : ''}` }))]} hint={b.angle ? ANGLES[b.angle].note : 'People who feel misled say so.'} />
      </div>
      </div></Fold>
      </>}
      {!team && b.budget !== null && <div className="actions"><Button kind={c ? '' : 'primary'} tour="campaign-go" onClick={() => act((g) => briefCampaign(g, f.id, Math.max(0, b.budget! - f.adsPaid + campaignPaid(f)), b.split, b), (x) => (x.budget > 0 ? `Campaign planned at ${usd(x.budget)}.` : 'It opens with no paid advertising.'))}>{b.budget <= 0 ? 'Open without advertising' : c ? 'Plan it again from this' : 'Plan the campaign'}</Button></div>}
      <div className="stack s4"><FilmMode f={f} k="marketing" /></div>
    </div>
  );
}
/** The handful of moments a campaign turns on. */
export function Moments({ f }: { f: Film }) {
  const { s } = useGame();
  const rows = BEAT_IDS.map((id) => ({ id, x: beatState(s, f, id) })).filter(({ id, x }) => x.done !== null || (id !== 'awards' && (f.stage !== 'released' || id === 'extension')));
  const auto = hands(s, f, 'release') || hands(s, f, 'marketing') || f.deals.length > 0;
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
