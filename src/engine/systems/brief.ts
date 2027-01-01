import { ANGLE_IDS, ANGLE_SEG, CHANNEL_IDS, CHANNELS, PRIORITIES, PRIORITY_IDS, SPLITS, USUAL } from '../config/marketing';
import { BAL } from '../config/balance';
import { REGIONS, type RegionVec } from '../config/regions';
import { creditLimit, sum, vec } from '../core';
import { clamp } from '../rng';
import type { Angle, Brief, Campaign, Channel, Film, GameState, Priority, Split } from '../types';
import { campaignPaid, leftToSpend, planned } from './approval';
import { beatCost } from './beats';
import { signals } from '../insight/marketing';
import { planRelease } from './distribution';
import { roundMoney, segmentAppeal } from './filmmath';
import { angleFit, angleMismatch, autoMix, bestAngle, dealFor, jointCampaign, leadWeeks, makeCampaign, noSplit } from './marketing';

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
/** Whole percentages that add up to exactly 100, whatever was asked for. Leftover points go to the largest remainders. Nothing at all becomes the usual split. */
export function evenSplit(raw: Partial<Split>): Split {
  const at = PRIORITY_IDS.map((k) => Math.max(0, Number.isFinite(raw[k]) ? raw[k]! : 0));
  const t = sum(at);
  if (t <= 0) return { ...USUAL };
  const exact = at.map((x) => (x / t) * 100);
  const out = exact.map(Math.floor);
  const order = exact.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let i = 0, left = 100 - sum(out); i < left; i++) out[order[i]![1]]!++;
  return Object.fromEntries(PRIORITY_IDS.map((k, i) => [k, out[i]!])) as Split;
}
/** Why a split cannot be used. Null when it can. */
export function splitProblem(x: Split): string | null {
  const v = PRIORITY_IDS.map((k) => x[k]);
  if (!v.every((n) => Number.isInteger(n) && n >= 0 && n <= 100)) return 'Use whole percentages from 0 to 100.';
  return sum(v) === 100 ? null : `The shares add up to ${sum(v)}%. They have to come to 100%.`;
}
/** One share moved to a new value, with the others giving way in proportion, so the five always come to 100. */
export function shiftSplit(x: Split, k: Priority, to: number): Split {
  const v = Math.round(clamp(to, 0, 100));
  const others = PRIORITY_IDS.filter((p) => p !== k);
  const rest = evenSplit(sum(others.map((p) => x[p])) > 0 ? { ...x, [k]: 0 } : { [others[0]!]: 1 });
  const out = Object.fromEntries(PRIORITY_IDS.map((p) => [p, p === k ? v : Math.floor((rest[p] * (100 - v)) / 100)])) as Split;
  const most = others.sort((a, b) => rest[b] - rest[a])[0]!;
  out[most] += 100 - sum(PRIORITY_IDS.map((p) => out[p]));
  return out;
}
/** Money for each priority, in whole dollars that add up to the total. */
export function splitMoney(total: number, x: Split): Split {
  const out = Object.fromEntries(PRIORITY_IDS.map((k) => [k, Math.floor((total * x[k]) / 100)])) as Split;
  const most = [...PRIORITY_IDS].sort((a, b) => x[b] - x[a])[0]!;
  out[most] += Math.round(total) - sum(PRIORITY_IDS.map((k) => out[k]));
  return out;
}
/**
 * What the team would ask for, if it were asked. Nobody spends this until the player has approved it.
 */
export function suggestBudget(s: GameState, f: Film, x: Split = f.brief.split): number {
  const st = s.studios[f.studioId]!;
  const own = f.release?.selfReleased.length ? f.release.selfReleased : REGIONS.map((_, r) => r);
  const most = Math.max(60_000, Math.min(150e6, Math.max(0, st.cash) * 0.5 + creditLimit(s, st) * 0.25));
  const push = sum(PRIORITY_IDS.map((k) => (x[k] / 100) * PRIORITIES[k].spend));
  return roundMoney(clamp(planRelease(s, f, own, most, 0.9, f.release?.week).marketing * push, 60_000, most));
}
/** What a team may put into the campaign itself: what is approved and unspent, less the price of a first trailer when the budget can carry one. */
export function campaignRoom(f: Film): number {
  const left = leftToSpend(f);
  const t = f.beats.trailer === undefined ? beatCost(f, 'trailer') : 0;
  return campaignPaid(f) + Math.max(0, left - (t <= left * 0.15 ? t : 0));
}
/** The segments a film suits best, which is who its core campaign talks to. */
const core = (f: Film): number[] => segmentAppeal(f).map((v, i) => [v, i] as const).sort((a, b) => b[0] - a[0]).slice(0, 2).map((x) => x[1]);
/** How a competent team would spend a budget on what it is for. Each dollar belongs to one priority and buys one thing. Used for delegated campaigns and for the player's own. */
export function planBrief(s: GameState, f: Film, budget: number, shares: Split, aimed: Aimed = {}): BriefPlan {
  const own = f.release?.selfReleased.length ? f.release.selfReleased : REGIONS.map((_, r) => r);
  const who = aimed.audience?.length ? aimed.audience : null;
  const base = autoMix(s, f, budget);
  const natural = makeCampaign(s, f, budget, own, 0).regions;
  const out = natural.map((x, r) => (REGIONS[r]!.domestic ? 0 : x));
  // With nowhere abroad to spend it, money meant for abroad goes to the other priorities.
  const x = sum(out) > 0 || shares.abroad >= 100 ? shares : evenSplit({ ...shares, abroad: 0 });
  const mix: Partial<Record<Channel, number>> = Object.fromEntries(CHANNEL_IDS.map((c) => [c, 0]));
  const places = natural.map(() => 0);
  let hold = 0;
  for (const k of PRIORITY_IDS) {
    const p = x[k] / 100;
    if (!p) continue;
    const P = PRIORITIES[k];
    // Aiming at somebody moves money to the channels they use. It buys their attention and nobody else's.
    const seg = who ?? (k === 'core' ? core(f) : null);
    const w = CHANNEL_IDS.map((c) => (base[c] ?? 0) * (P.mix[c] ?? 1) * (seg ? mean(CHANNELS[c].seg, seg) ** 2 : 1));
    const t = sum(w) || 1;
    CHANNEL_IDS.forEach((c, i) => (mix[c]! += (w[i]! / t) * p));
    const to = k === 'abroad' && sum(out) > 0 ? out : natural;
    const all = sum(to) || 1;
    to.forEach((v, r) => (places[r]! += (v / all) * p));
    hold += P.hold * p;
  }
  for (const c of CHANNEL_IDS) mix[c] = Math.round(mix[c]! * 100);
  if (!sum(CHANNEL_IDS.map((c) => mix[c]!))) mix.digital = 100;
  // A priority never overrides the truth: a pitch that does not fit the film is not used.
  const fits = (a: Angle) => angleFit(s, f, a) >= 0.5 && (a !== 'franchise' || f.franchiseId !== null);
  const spoken = who ? ANGLE_IDS.filter(fits).sort((a, b) => mean(ANGLE_SEG[b], who) * angleFit(s, f, b) - mean(ANGLE_SEG[a], who) * angleFit(s, f, a))[0] : undefined;
  const angle = aimed.angle ?? (x.prestige >= 50 && fits('acclaim') ? 'acclaim' : (spoken ?? bestAngle(s, f)));
  const where = aimed.regions?.filter((r) => own.includes(r)) ?? [];
  if (where.length) for (let r = 0; r < places.length; r++) if (!where.includes(r)) places[r] = 0;
  const rt = sum(places) || 1;
  return { budget, angle, mix, regions: places.map((v) => v / rt) as RegionVec, holdback: kept(f, Math.min(0.5, hold)) };
}
/** What a campaign for this film is usually for, when nobody has chosen. */
export function suitedSplit(s: GameState, f: Film): Split {
  if (f.franchiseId !== null && (s.franchises[f.franchiseId]?.popularity ?? 0) > 35) return { ...USUAL };
  if ((f.reception?.critics ?? 0) >= 75 && ['drama', 'documentary', 'thriller', 'musical'].includes(f.genre)) return { ...SPLITS.prestige.split };
  return { ...(f.scope === 'contained' ? SPLITS.core.split : USUAL) };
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
    funded: f.campaign?.funded ?? noSplit(),
    startWeek: f.stage === 'scheduled' ? (f.campaign?.startWeek ?? base.startWeek) : Math.max(s.week, rel.week - leadWeeks(base.budget)),
  };
}
/** Points the unspent part of the studio's own money at other priorities. Nothing that has been spent moves, and the total does not change. */
export function redirect(s: GameState, f: Film, shares: Split): void {
  const c = f.campaign!;
  const p = planBrief(s, f, Math.max(1, planned(f)), shares, f.brief);
  const channels = sum(CHANNEL_IDS.map((k) => Math.max(0, p.mix[k] ?? 0))) || 1;
  // A partner's money stays in the partner's places.
  const own = sum(c.regions.map((x, r) => (dealFor(f, r) ? 0 : x)));
  c.regions = c.regions.map((x, r) => (dealFor(f, r) ? x : own * p.regions[r]!)) as RegionVec;
  c.mix = Object.fromEntries(CHANNEL_IDS.filter((k) => (p.mix[k] ?? 0) > 0).map((k) => [k, (p.mix[k]! / channels) * 100]));
  f.brief = { ...f.brief, split: { ...shares } };
}
/** A team that runs the campaign answers what the public does once, with the money that is left. It never asks for more by itself. */
export function respond(s: GameState, f: Film): string | null {
  const rel = f.release;
  if (!rel?.selfReleased.length || rel.weeks.length !== 1 || planned(f) < 20_000) return null;
  const x = signals(f).find((y) => y.split);
  if (!x?.split || PRIORITY_IDS.every((k) => x.split![k] === f.brief.split[k])) return null;
  redirect(s, f, x.split);
  return x.text;
}
