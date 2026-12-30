import { BAL } from '../config/balance';
import { NS } from '../config/genres';
import { sum } from '../core';
import { clamp, noiseN } from '../rng';
import type { Crowd, Film, GameState } from '../types';
import { SEG_SHARE } from './boxoffice';
import { segmentAppeal } from './filmmath';

/**
 * Who a film is for, who came, and what they made of it. Three separate things.
 *
 * How many people might come is settled before anyone has an opinion: the idea, the names, the campaign, the theatres (systems/marketing.ts
 * and `audienceCeiling`). What each kind of moviegoer makes of the film is settled by the work and by how much of a film for them it is.
 * The public score is only the average of whoever bought a ticket. Nothing reads it to decide who comes next: that follows from what the
 * people who went tell others, crowd by crowd.
 */
/** How much of a film for each kind of moviegoer this is, against the people it suits best, 0 to 1. */
export const fitOf = (seg: number[]): number[] => {
  const top = Math.max(...seg);
  return seg.map((x) => x / top);
};
/** How much of the moviegoing public a film is for, 0..1. A family adventure is for nearly everyone; a chamber horror is not. */
export const breadthOf = (f: Film): number => sum(fitOf(segmentAppeal(f)).map((x, i) => SEG_SHARE[i]! * x));
/** The people it was made for: everyone it suits nearly as well as it suits anyone. */
export const isCore = (seg: number[]): boolean[] => fitOf(seg).map((x) => x >= BAL.audience.core);

/** What each kind of moviegoer will make of the film, spread around `score`, which is what the opening crowd as a whole thinks. `came` is that crowd. */
export function likedBy(s: GameState, f: Film, score: number, came: number[]): number[] {
  const fit = fitOf(segmentAppeal(f));
  const lean = fit.map((x, g) => x * BAL.audience.fit + clamp(noiseN(s.seedNum, f.id, 70 + g), -2, 2) * BAL.audience.taste);
  const all = sum(came) || 1;
  const mean = sum(lean.map((x, g) => (x * came[g]!) / all));
  return lean.map((x) => Math.round(clamp(score + x - mean, 1, 9.8) * 100) / 100);
}
/** What everyone who has been thinks, on average. Null when nobody has. */
export function averageLiked(c: Crowd): number | null {
  const all = sum(c.saw);
  return all > 0 ? sum(c.liked.map((x, g) => x * c.saw[g]!)) / all : null;
}
/** Counts one region's week. Every ticket belongs to exactly one kind of moviegoer. */
export function admit(c: Crowd, tickets: number, by: number[]): void {
  const all = sum(by);
  if (tickets <= 0 || all <= 0) return;
  let left = tickets;
  let most = 0;
  for (let g = 0; g < NS; g++) {
    const n = Math.floor((tickets * by[g]!) / all);
    c.saw[g]! += n;
    left -= n;
    if (by[g]! > by[most]!) most = g;
  }
  c.saw[most]! += left;
}
export const coreShare = (f: Film, saw: number[]): number => {
  const core = isCore(segmentAppeal(f));
  return sum(saw.filter((_, g) => core[g])) / Math.max(1, sum(saw));
};

/** How the public has taken a film, in a few words, when there is something true to say. Read from who came and what they thought, never from a forecast. */
export function receptionNote(f: Film): { text: string; good: boolean } | null {
  const c = f.reception?.crowd;
  const rel = f.release;
  if (!c || !rel || rel.weeks.length < 2) return null;
  const core = isCore(segmentAppeal(f));
  const of = (in_: boolean) => {
    const n = sum(c.saw.filter((_, g) => core[g] === in_));
    return n > 0 ? sum(c.liked.map((x, g) => (core[g] === in_ ? x * c.saw[g]! : 0))) / n : null;
  };
  const [mine, others] = [of(true), of(false)];
  const loud = Math.max(...rel.swell);
  const drop = c.core - coreShare(f, c.saw);
  const score = averageLiked(c)!;
  if (score >= 6.6 && drop >= 0.035 && loud >= 0.15) return { text: 'Finding a wider audience than the one it was made for.', good: true };
  if (mine !== null && mine >= 7.5 && loud >= 0.15) return { text: 'Strong word of mouth among the audience it was made for.', good: true };
  if (mine !== null && others !== null && mine >= 7.3 && mine - others >= 0.7) return { text: 'Its own audience loves it. Other people less so.', good: true };
  if (score >= 7.8 && f.tickets < 1.5e6) return { text: 'Loved by the few who have seen it.', good: true };
  if ((f.campaign?.mismatch ?? 0) > 0.45 && score < 6.4) return { text: 'People say it is not the film they were sold.', good: false };
  return null;
}
