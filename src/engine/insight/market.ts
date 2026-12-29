import { WINDOWS, weekOfYear } from '../config/calendar';
import type { Genre } from '../config/genres';
import { productionCost } from '../core';
import type { Film, GameState } from '../types';

/** Production budget as the trade reports it: exact for the player's films, a rounded estimate for everyone else's. */
export function reportedBudget(s: GameState, f: Film): number {
  const x = productionCost(f) || f.budget.physical + f.budget.post;
  if (f.studioId === s.playerId) return x;
  const step = x >= 100e6 ? 10e6 : x >= 20e6 ? 5e6 : x >= 5e6 ? 1e6 : x >= 1e6 ? 250_000 : 50_000;
  return Math.max(step, Math.round(x / step) * step);
}
export interface Season {
  name: string;
  /** Weeks until it starts, 0 when it is on now. */
  weeks: number;
  /** First week of the season it could make. */
  week: number;
  /** A season that suits it and comes too soon to be ready for. */
  missed: string | null;
}
/**
 * The next season that suits this kind of film and that it could really open in. `earliest` is the first week it could be ready, so a
 * film that is still an idea is never told about a holiday next month.
 */
export function nextSeason(genre: Genre | null, theme: string | null, week: number, earliest = week): Season | null {
  let best: Season | null = null;
  let soonest: { name: string; start: number } | null = null;
  const from = Math.max(week, earliest);
  for (const w of WINDOWS) {
    if (!((genre && w.boosts[genre]) || (theme && w.boosts[theme]))) continue;
    // The season that is on, or else the next one.
    let start = week - ((weekOfYear(week) - w.from + 52) % 52);
    const long = w.to - w.from;
    if (start + long < week) start += 52;
    if (!soonest || start < soonest.start) soonest = { name: w.name, start };
    while (start + long < from) start += 52;
    if (!best || start < best.week) best = { name: w.name, weeks: Math.max(0, start - week), week: start, missed: null };
  }
  if (best && soonest && soonest.start < best.week) best.missed = soonest.name;
  return best;
}
