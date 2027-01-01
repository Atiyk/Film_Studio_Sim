import { ANGLE_IDS, ANGLE_SEG, CHANNEL_IDS, CHANNELS } from '../config/marketing';
import { BAL } from '../config/balance';
import { REGIONS, type RegionVec } from '../config/regions';
import { creditLimit, sum, vec } from '../core';
import { clamp } from '../rng';
import type { Angle, Brief, Campaign, Channel, Film, GameState, Objective } from '../types';
import { planRelease } from './distribution';
import { roundMoney } from './filmmath';
import { angleFit, angleMismatch, autoMix, bestAngle, jointCampaign, leadWeeks, makeCampaign } from './marketing';

interface ObjectiveDef {
  label: string;
  note: string;
  /** Spend against the best-return budget. */
  spend: number;
  mix: Partial<Record<Channel, number>>;
  abroad: number;
  angle: Angle | null;
  holdback: number;
}
export const OBJECTIVES: Record<Objective, ObjectiveDef> = {
  reach: { label: 'Broad awareness', note: 'Be the film everyone has heard of.', spend: 1.25, mix: { tv: 1.5, outdoor: 1.5, digital: 1.1 }, abroad: 1, angle: null, holdback: 0.1 },
  efficient: { label: 'Efficient and targeted', note: 'Spend less, on the people most likely to come.', spend: 0.7, mix: { tv: 0.4, outdoor: 0.5, social: 1.5, digital: 1.3, trailers: 1.4 }, abroad: 1, angle: null, holdback: 0.15 },
  international: { label: 'International reach', note: 'Move money toward the rest of the world.', spend: 1, mix: {}, abroad: 1.9, angle: null, holdback: 0.12 },
  franchise: { label: 'Franchise anticipation', note: 'Remind people what they loved and who is back.', spend: 1.05, mix: { trailers: 1.7, social: 1.4, talent: 1.3 }, abroad: 1, angle: 'franchise', holdback: 0.1 },
  prestige: { label: 'Prestige and awards', note: 'Critics, interviews and previews, with money kept for a long run.', spend: 0.75, mix: { press: 2.2, previews: 1.8, talent: 1.5, tv: 0.4, outdoor: 0.4 }, abroad: 1, angle: 'acclaim', holdback: 0.32 },
};
export interface BriefPlan {
  budget: number;
  angle: Angle;
  mix: Partial<Record<Channel, number>>;
  regions: RegionVec;
  holdback: number;
}
/** The part of a brief that says who, where and with what. */
export type Aimed = Pick<Brief, 'audience' | 'regions' | 'angle'>;
const mean = (x: number[], of: number[]) => sum(of.map((i) => x[i] ?? 1)) / of.length;
/** A release that starts small keeps most of its money for the weeks when it can grow. */
const kept = (f: Film, usual: number) => (f.releaseType === 'platform' ? Math.max(usual, BAL.formats.build.hold) : usual);
/** What a competent team would do with a budget and an objective. Used for delegated campaigns and for suggestions. */
export function planBrief(s: GameState, f: Film, budget: number | null, objective: Objective, aimed: Aimed = {}): BriefPlan {
  const o = OBJECTIVES[objective];
  const st = s.studios[f.studioId]!;
  const own = f.release?.selfReleased.length ? f.release.selfReleased : REGIONS.map((_, r) => r);
  const most = Math.max(60_000, Math.min(150e6, Math.max(0, st.cash) * 0.5 + creditLimit(s, st) * 0.25));
  const total = budget ?? roundMoney(clamp(planRelease(s, f, own, most, 0.9, f.release?.week).marketing * o.spend, 60_000, most));
  const mix = autoMix(s, f, total);
  const who = aimed.audience?.length ? aimed.audience : null;
  // Aiming at somebody moves money to the channels they use. It buys their attention and nobody else's.
  for (const c of CHANNEL_IDS) mix[c] = (mix[c] ?? 0) * (o.mix[c] ?? 1) * (who ? mean(CHANNELS[c].seg, who) ** 2 : 1);
  const t = sum(CHANNEL_IDS.map((c) => mix[c] ?? 0)) || 1;
  for (const c of CHANNEL_IDS) mix[c] = Math.round((mix[c]! / t) * 100);
  if (!sum(CHANNEL_IDS.map((c) => mix[c]!))) mix.digital = 100;
  // An objective never overrides the truth: a pitch that does not fit the film is not used.
  const fits = (a: Angle) => angleFit(s, f, a) >= 0.5 && (a !== 'franchise' || f.franchiseId !== null);
  const spoken = who ? ANGLE_IDS.filter(fits).sort((a, b) => mean(ANGLE_SEG[b], who) * angleFit(s, f, b) - mean(ANGLE_SEG[a], who) * angleFit(s, f, a))[0] : undefined;
  const angle = aimed.angle ?? (o.angle && fits(o.angle) ? o.angle : (spoken ?? bestAngle(s, f)));
  const w = makeCampaign(s, f, total, own, 0).regions.map((x, r) => x * (r === 0 ? 1 : o.abroad));
  const where = aimed.regions?.filter((r) => own.includes(r)) ?? [];
  if (where.length) for (let r = 0; r < w.length; r++) if (!where.includes(r)) w[r] = 0;
  const rt = sum(w) || 1;
  return { budget: total, angle, mix, regions: w.map((x) => x / rt) as RegionVec, holdback: kept(f, o.holdback) };
}
/** The objective that suits a film when nobody has chosen one. */
export function suitedObjective(s: GameState, f: Film): Objective {
  if (f.franchiseId !== null && (s.franchises[f.franchiseId]?.popularity ?? 0) > 35) return 'franchise';
  if ((f.reception?.critics ?? 0) >= 75 && ['drama', 'documentary', 'thriller', 'musical'].includes(f.genre)) return 'prestige';
  return f.scope === 'contained' ? 'efficient' : 'reach';
}
/** Turns a plan into a campaign for the territories the studio sells itself, keeping whatever has already happened. */
export function campaignFrom(s: GameState, f: Film, p: BriefPlan): Campaign {
  const rel = f.release!;
  const channels = sum(CHANNEL_IDS.map((c) => Math.max(0, p.mix[c] ?? 0))) || 1;
  const base = jointCampaign(s, f, p.budget, rel.selfReleased, rel.week - s.week, p.regions);
  return {
    ...base,
    angle: p.angle,
    // Shares of spend, whatever scale they were entered on.
    mix: Object.fromEntries(CHANNEL_IDS.filter((c) => (p.mix[c] ?? 0) > 0).map((c) => [c, (p.mix[c]! / channels) * 100])),
    holdback: clamp(p.holdback, 0, 0.5),
    mismatch: angleMismatch(s, f, p.angle),
    reach: f.campaign?.reach ?? vec(),
    buzz: f.campaign?.buzz ?? vec(),
    log: f.campaign?.log ?? [],
    startWeek: f.stage === 'scheduled' ? (f.campaign?.startWeek ?? base.startWeek) : Math.max(s.week, rel.week - leadWeeks(base.budget)),
  };
}
