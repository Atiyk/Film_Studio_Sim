import { WINDOWS, weekOfYear } from '../config/calendar';
import type { Genre } from '../config/genres';
import { productionCost } from '../core';
import { seasonBoost } from '../systems/filmmath';
import type { Film, GameState } from '../types';

/** Production budget as the trade reports it: exact for the player's films, a rounded estimate for everyone else's. */
export function reportedBudget(s: GameState, f: Film): number {
  const x = productionCost(f) || f.budget.physical + f.budget.post;
  if (f.studioId === s.playerId) return x;
  const step = x >= 100e6 ? 10e6 : x >= 20e6 ? 5e6 : x >= 5e6 ? 1e6 : x >= 1e6 ? 250_000 : 50_000;
  return Math.max(step, Math.round(x / step) * step);
}
export interface Season { name: string; boost: number; from: number; to: number; weeks: number }
/** The next season that suits this kind of film. */
export function nextSeason(genre: Genre | null, theme: string | null, week: number): Season | null {
  let best: Season | null = null;
  const now = weekOfYear(week);
  for (const w of WINDOWS) {
    const raw = Math.max((genre && w.boosts[genre]) || 0, (theme && w.boosts[theme]) || 0);
    if (!raw) continue;
    const boost = genre && theme ? seasonBoost({ genre, genre2: null, theme, theme2: null }, w.from - 1) - 1 : raw;
    const weeks = now >= w.from && now <= w.to ? 0 : (w.from - now + 52) % 52;
    if (!best || weeks < best.weeks) best = { name: w.name, boost, from: w.from, to: w.to, weeks };
  }
  return best;
}
