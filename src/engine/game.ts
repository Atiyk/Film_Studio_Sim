import { BAL } from './config/balance';
import { rngFor } from './core';
import { emptyState, foundPlayerStudio, type NewGameOptions, seedWorld } from './gen/world';
import { offerProperty, availableProperties } from './systems/properties';
import { advanceWeek, type Stop, type TickReport } from './tick';
import type { GameState } from './types';

/**
 * Builds a world by running the real simulation over its own past, then founds the player's studio in it.
 * Yields progress from 0 to 1 so an interface can stay responsive.
 */
export function* buildWorld(o: NewGameOptions): Generator<number, GameState> {
  const years = o.historyYears ?? BAL.world.historyYears;
  const s = emptyState({ ...o, historyYears: years });
  seedWorld(s);
  yield 0.02;
  for (let w = 0; w < years * 52; w++) {
    advanceWeek(s);
    if (w % 13 === 12) yield 0.02 + (0.98 * (w + 1)) / (years * 52);
  }
  s.news = s.news.filter((n) => n.weight >= 2 || n.week > s.week - 30);
  foundPlayerStudio(s, o);
  const rng = rngFor(s, 'offers');
  // A new studio opens with a couple of affordable things on its desk.
  const cheap = availableProperties(s).sort((a, b) => a.ask - b.ask).slice(0, 8);
  for (const p of rng.sample(cheap, 3)) offerProperty(s, rng, p);
  return s;
}
export function newGame(o: NewGameOptions): GameState {
  const it = buildWorld(o);
  for (;;) {
    const r = it.next();
    if (r.done) return r.value;
  }
}

/** Advances until something needs the player, a film opens, or the limit is reached. */
export function advanceUntil(s: GameState, limit: number, until?: { filmId: number }): TickReport[] {
  const out: TickReport[] = [];
  for (let i = 0; i < limit; i++) {
    const r = advanceWeek(s);
    out.push(r);
    if (s.gameOver) break;
    const real = until ? r.stops.filter((x) => URGENT.includes(x.kind) || (x.filmId === until.filmId && x.kind === 'release')) : r.stops;
    if (real.length) break;
  }
  return out;
}
const URGENT: Stop['kind'][] = ['decision', 'offers', 'over', 'money'];
export { advanceWeek };
export type { NewGameOptions, Stop, TickReport };
