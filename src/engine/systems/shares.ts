import { sum } from '../core';
import type { Film, GameState } from '../types';
import { dealFor } from './marketing';

/**
 * The company that put a film into theatres in a region: the distributor under contract there, or the
 * producing studio when it released the film itself. Returns a distributor id or a studio id; the two
 * never collide. Each film has exactly one per region, so no dollar is counted twice.
 */
export function releasedBy(s: GameState, f: Film, r = 0): number {
  const deal = dealFor(f, r);
  return deal ? deal.distributorId : (s.studios[f.studioId]!.distributorId ?? f.studioId);
}
export interface Company {
  key: number;
  name: string;
  /** Studio that owns the operation, when one does. */
  studioId: number | null;
}
export function companyOf(s: GameState, key: number): Company {
  const d = s.distributors[key];
  if (d) {
    const owner = d.studioId !== null ? s.studios[d.studioId] : undefined;
    return { key, name: owner?.name ?? d.name, studioId: d.studioId };
  }
  return { key, name: s.studios[key]?.name ?? 'Unknown', studioId: s.studios[key] ? key : null };
}
export interface ShareRow extends Company {
  gross: number;
  share: number;
  films: number;
  /** Share the trade expected when the game began, 0-1. */
  expected: number | null;
}
/** Shares of a set of yearly records, from money actually taken. */
export function shareTable(s: GameState, years: number[]): ShareRow[] {
  const gross: Record<number, number> = {};
  const films: Record<number, number> = {};
  for (const y of s.years) {
    if (!years.includes(y.year)) continue;
    for (const k in y.distGross) gross[k] = (gross[k] ?? 0) + y.distGross[k]!;
    for (const k in y.distFilms) films[k] = (films[k] ?? 0) + y.distFilms[k]!;
  }
  const total = sum(Object.values(gross)) || 1;
  return Object.keys({ ...gross, ...films })
    .map(Number)
    .map((k) => {
      const c = companyOf(s, k);
      return { ...c, gross: gross[k] ?? 0, films: films[k] ?? 0, share: (gross[k] ?? 0) / total, expected: expectedShare(s, c.studioId) };
    })
    .sort((a, b) => b.gross - a.gross);
}
/** Starting expectations, scaled to add up to one. Only meaningful until the industry has a record. */
export function expectedShare(s: GameState, studioId: number | null): number | null {
  const x = studioId !== null ? s.studios[studioId]?.ai?.share : undefined;
  if (!x) return null;
  return x / (sum(Object.values(s.studios).map((st) => st.ai?.share ?? 0)) + 9);
}
