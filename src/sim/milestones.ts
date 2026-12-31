import { filmCost, filmProfit, libraryLeft, outWeek, sum } from '../engine/core';
import type { Film, GameState } from '../engine/types';

/**
 * How far a career got and when, for judging a version of the game. None of this is shown to a player, and nothing in the game reads it. Every figure comes
 * from what was really spent and earned. A milestone nobody reached is null, never a guess.
 */
export const TIERS = [5e6, 15e6, 40e6, 100e6, 200e6] as const;
export const COHORTS = [[0, 5e6], [5e6, 15e6], [15e6, 40e6], [40e6, 100e6], [100e6, Infinity]] as const;
export const cohortName = (i: number) => ['Under $5M', '$5M to $15M', '$15M to $40M', '$40M to $100M', 'Over $100M'][i]!;
export interface Milestones {
  release: number | null;
  profit: number | null;
  /** First film with this much really spent on making it, by tier, and the first of them that made money. */
  made: (number | null)[];
  paid: (number | null)[];
  /** First film past $100M worldwide, and past $500M. */
  hundred: number | null;
  giant: number | null;
  /** First opening on 2,000 screens at home, and first film to earn more abroad than its whole production cost. */
  wide: number | null;
  global: number | null;
  /** Second film of a series of its own. */
  series: number | null;
  /** First long agreement with somebody, or second film with the same distributor. */
  partner: number | null;
}
const producer = (f: Film) => filmCost(f) - f.costs.marketing;
/** Weeks since the career began, for every first. Films still in theatres have not finished earning and are left out of the money. */
export function milestonesOf(s: GameState, from = s.playerStart): Milestones {
  const mine = Object.values(s.films).filter((f) => f.studioId === s.playerId && f.created >= from && (f.release?.weeks.length || f.digitalOnly) && ['released', 'library'].includes(f.stage)).sort((a, b) => outWeek(a) - outWeek(b));
  const over = mine.filter((f) => f.stage === 'library');
  const first = (list: Film[], ok: (f: Film) => boolean) => { const f = list.find(ok); return f ? outWeek(f) - from : null; };
  const paid = (f: Film) => filmProfit(f) + libraryLeft(f) > 0;
  const sold = new Map<number, number>();
  let partner: number | null = null;
  for (const f of mine) for (const d of f.deals) {
    sold.set(d.distributorId, (sold.get(d.distributorId) ?? 0) + 1);
    if (sold.get(d.distributorId) === 2 && partner === null) partner = outWeek(f) - from;
  }
  const pacts = Object.values(s.agreements).filter((a) => a.studioId === s.playerId && a.kind === 'multi').map((a) => a.start - from).sort((a, b) => a - b)[0];
  if (pacts !== undefined && (partner === null || pacts < partner)) partner = pacts;
  const chapters = new Map<number, number>();
  let series: number | null = null;
  for (const f of mine) if (f.franchiseId !== null) {
    chapters.set(f.franchiseId, (chapters.get(f.franchiseId) ?? 0) + 1);
    if (chapters.get(f.franchiseId) === 2 && series === null) series = outWeek(f) - from;
  }
  return {
    release: first(mine, () => true),
    profit: first(over, paid),
    made: TIERS.map((x) => first(mine, (f) => producer(f) >= x)),
    paid: TIERS.map((x) => first(over, (f) => producer(f) >= x && paid(f))),
    hundred: first(mine, (f) => sum(f.gross) >= 1e8),
    giant: first(mine, (f) => sum(f.gross) >= 5e8),
    wide: first(mine, (f) => (f.release?.weeks[0]?.screens[0] ?? 0) >= 2000 && paid(f)),
    global: first(mine, (f) => sum(f.gross) - f.gross[0] > producer(f) && sum(f.gross) > 3e7),
    series,
    partner,
  };
}
/** One line for each finished film, for results by what was really spent. */
export interface FilmLine { cost: number; net: number; own: number; gross: number; series: boolean; digital: boolean; critics: number; audience: number; route: string }
export const linesOf = (s: GameState, from = s.playerStart): FilmLine[] => Object.values(s.films).filter((f) => f.studioId === s.playerId && f.stage === 'library' && f.created >= from).map((f) => ({ cost: producer(f), net: filmProfit(f) + libraryLeft(f), own: filmCost(f) - f.equity.amount, gross: sum(f.gross), series: f.mode !== null, digital: f.digitalOnly, critics: f.reception!.critics, audience: f.reception!.audience, route: f.digitalOnly ? 'digital' : `${f.releaseType}/${f.deals.length ? 'sold' : 'own'}` }));

const at = (a: number[], q: number) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))]!;
/** Share of careers that got there, and the median year among those that did. Careers that never did are counted, not hidden. */
export function progress(list: Milestones[]): Record<string, { reached: string; 'median year': string }> {
  const row = (get: (m: Milestones) => number | null) => {
    const got = list.map(get).filter((x): x is number => x !== null);
    return { reached: `${got.length} of ${list.length}`, 'median year': got.length ? (at(got, 0.5) / 52).toFixed(1) : 'not reached' };
  };
  const usd = (x: number) => `$${x / 1e6}M`;
  return {
    'first release': row((m) => m.release), 'first profit': row((m) => m.profit),
    ...Object.fromEntries(TIERS.flatMap((x, i) => [[`made a ${usd(x)} film`, row((m) => m.made[i]!)], [`profit at ${usd(x)}`, row((m) => m.paid[i]!)]])),
    'a wide hit': row((m) => m.wide), 'a hit abroad': row((m) => m.global), '$100M film': row((m) => m.hundred), '$500M film': row((m) => m.giant), 'a second chapter': row((m) => m.series), 'a lasting partner': row((m) => m.partner),
  };
}
export function cohorts(list: FilmLine[]): Record<string, Record<string, string | number>> {
  const M = (x: number) => (x / 1e6).toFixed(1);
  return Object.fromEntries(COHORTS.map(([lo, hi], i) => {
    const l = list.filter((f) => f.cost >= lo && f.cost < hi && !f.digital);
    if (!l.length) return [cohortName(i), { films: 0 }];
    const net = l.map((f) => f.net);
    return [cohortName(i), { films: l.length, loss: `${Math.round((net.filter((x) => x < 0).length / l.length) * 100)}%`, 'net $M p10': M(at(net, 0.1)), p25: M(at(net, 0.25)), p50: M(at(net, 0.5)), p75: M(at(net, 0.75)), p90: M(at(net, 0.9)), 'net on own $1': (sum(net) / Math.max(1, sum(l.map((f) => f.own)))).toFixed(2) }];
  }));
}
