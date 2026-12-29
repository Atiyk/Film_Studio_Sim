import { BAL } from '../config/balance';
import { TONE_DEFS } from '../config/story';
import { rngFor } from '../core';
import { clamp } from '../rng';
import type { Film, GameState, ReviewReason } from '../types';
import { castChemistry } from './casting';
import { attachment } from './series';
import { crowding } from './filmmath';
import { promiseKept } from './marketing';

const phi = (z: number) => 1 / (1 + Math.exp(-1.702 * z));

export function fatiguePenalty(s: GameState, f: Film): number {
  if (!f.franchiseId) return 0;
  const fr = s.franchises[f.franchiseId];
  return fr ? Math.max(0, fr.fatigue - 45) * 0.07 : 0;
}
/** Points lost because a loved character has a new face. */
export function recastPenalty(s: GameState, f: Film): number {
  if (!f.franchiseId || f.mode === 'reboot') return 0;
  const fr = s.franchises[f.franchiseId];
  let p = 0;
  for (const c of f.characters) {
    if (c.originId === null) continue;
    const o = fr?.characters.find((x) => x.id === c.originId);
    if (o && o.actorId !== null && o.actorId !== c.actorId) p += attachment(o) * (c.importance === 'lead' ? 4 : c.importance === 'supporting' ? 1.6 : 0.3) * clamp(1 - ((c.perf ?? 55) - 60) / 25, 0.1, 1) * (fr!.concluded || s.talent[o.actorId]!.retired !== null ? 0.5 : 1);
  }
  // Part of it is only suspicion. A new face who is good in the part wins nearly all of it back.
  return 5 * (1 - Math.exp(-p / 5));
}

/** Critics and industry see the film before anyone bids for it. */
export function criticsScreening(s: GameState, f: Film): void {
  const rng = rngFor(s, 'reception');
  const Q = BAL.quality;
  const c = f.craft!;
  const view = c.total + (f.script.originality - 50) * 0.07 + TONE_DEFS[f.tone].critics - fatiguePenalty(s, f) - recastPenalty(s, f) * 0.4 + rng.normal(0, Q.criticNoise);
  const critics = clamp(Math.round(100 * phi((view - Q.criticMid - (s.market.standard.craft - 63) * Q.standardPull) / Q.criticWidth)), 1, 99);
  const reviews = Math.round((f.scope === 'epic' ? 240 : f.scope === 'moderate' ? 150 : 62) * rng.range(0.75, 1.25));
  f.screened = s.week;
  f.reception = { critics, reviews, audience: 0, votes: 0, fans: 0, fanVotes: 0, history: [], reasons: reasonsFor(s, f) };
}

function reasonsFor(s: GameState, f: Film): ReviewReason[] {
  const c = f.craft!;
  // Measured against what critics are used to seeing, so praise and a poor score never come from the same work.
  const usual = BAL.quality.criticMid - 5 + (s.market.standard.craft - 63) * BAL.quality.standardPull;
  const out: ReviewReason[] = [];
  const push = (key: ReviewReason['key'], d: number, extra: Partial<ReviewReason> = {}) => {
    if (Math.abs(d) >= 3) out.push({ key, good: d > 0, weight: Math.round(Math.abs(d) * 10) / 10, ...extra });
  };
  push('script', c.script - usual);
  push('direction', c.direction - usual, f.directorId !== null ? { talentId: f.directorId } : {});
  push('cast', (c.cast - usual) * 0.8);
  push('production', (c.production - 66) * 0.6);
  push('post', (c.post - 66) * 0.4);
  push('originality', (f.script.originality - 54) * 0.35);
  const cr = crowding(f);
  if (cr > 0.8) push('crowded', -cr * 5);
  const main = f.characters.filter((x) => x.actorId !== null && x.importance !== 'minor' && x.perf !== undefined).sort((a, b) => b.perf! - a.perf!);
  if (main.length) {
    const best = main[0]!;
    const worst = main[main.length - 1]!;
    if (best.perf! > 68) push('performance', (best.perf! - 58) * 0.7, { talentId: best.actorId! });
    if (worst.perf! < 47) push('performance', (worst.perf! - 56) * 0.7, { talentId: worst.actorId! });
  }
  const chem = castChemistry(s, f);
  if (chem.best && chem.value > 0.3) push('chemistry', chem.value * 18, { talentId: chem.best[0], talentId2: chem.best[1] });
  if (chem.worst && chem.value < -0.2) push('chemistry', chem.value * 18, { talentId: chem.worst[0], talentId2: chem.worst[1] });
  push('fatigue', -fatiguePenalty(s, f) * 2);
  push('recast', -recastPenalty(s, f) * 1.5);
  return out.sort((a, b) => b.weight - a.weight).slice(0, 7);
}

/** General audiences judge the film they bought a ticket for, so misleading campaigns are punished here. */
export function audienceVerdict(s: GameState, f: Film): void {
  const rng = rngFor(s, 'reception');
  const rec = f.reception!;
  const mismatch = f.campaign?.mismatch ?? 0;
  const std = s.market.standard;
  const craftBar = (std.craft - 63) * BAL.quality.standardPull;
  const crowdBar = BAL.quality.crowdMid + (std.crowd - 64) * BAL.quality.standardPull;
  const view = f.craft!.crowd - mismatch * 11 + (f.campaign ? promiseKept(f, f.campaign.angle) * 2 : 0) - fatiguePenalty(s, f) * 0.8 - recastPenalty(s, f) + rng.normal(0, 2.4);
  rec.audience = Math.round(clamp(6.35 + (view - crowdBar) / 8.4, 1.2, 9.4) * 10) / 10;
  const fan = f.craft!.total * 0.55 + view * 0.35 + f.script.originality * 0.1;
  rec.fans = Math.round(clamp(3.05 + (fan - craftBar - 62) / 12, 0.6, 4.8) * 10) / 10;
  noteRatings(s, f);
  std.craft += (f.craft!.total - std.craft) * BAL.quality.standardRate;
  std.crowd += (f.craft!.crowd - std.crowd) * BAL.quality.standardRate;
  if (mismatch > 0.45) rec.reasons.push({ key: 'misleading', good: false, weight: Math.round(mismatch * 100) / 10 });
}

/** Scores by week, until they stop moving. */
export function noteRatings(s: GameState, f: Film): void {
  const r = f.reception!;
  const now = { week: s.week, critics: r.critics, audience: r.audience, fans: r.fans };
  const last = r.history[r.history.length - 1];
  if (last?.week === s.week) r.history.pop();
  r.history.push(now);
}
/** Weeks after opening in which scores still move. Early crowds are fans; everyone else arrives later. */
export const SETTLE_WEEKS = 8;
/** How sure each score is: the share of its final movement still to come, 1 at the start and 0 when settled. */
export const unsettled = (f: Film, week: number) => (f.release ? clamp(1 - (week - f.release.week) / SETTLE_WEEKS, 0, 1) : 0);
export function driftRatings(s: GameState, f: Film, age: number, rng: ReturnType<typeof rngFor>): void {
  const r = f.reception!;
  if (age <= 0 || age > SETTLE_WEEKS || r.history.length === 0) return;
  const k = 1 - age / (SETTLE_WEEKS + 1);
  const r1 = (x: number) => Math.round(x * 10) / 10;
  r.audience = r1(clamp(r.audience + rng.normal(f.franchiseId ? -0.03 : 0, 0.07) * k, 1.2, 9.5));
  r.fans = r1(clamp(r.fans + rng.normal(0, 0.05) * k, 0.5, 4.8));
  // Late reviews come from smaller outlets and pull the number toward the middle a little.
  if (age <= 4) {
    r.critics = Math.round(clamp(r.critics + (55 - r.critics) * 0.012 + rng.normal(0, 1.1) * k, 1, 99));
    r.reviews += Math.round(r.reviews * 0.05 * k);
  }
  noteRatings(s, f);
}
