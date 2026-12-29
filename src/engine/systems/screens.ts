import { BAL } from '../config/balance';
import { CHAINS, NR, REGIONS } from '../config/regions';
import { news, sum } from '../core';
import type { GameState } from '../types';

const count = (x: number) => x.toLocaleString('en-US');
/** Screens open in a region today. The starting counts live in config; growth lives in the save. */
export const screensIn = (s: GameState, r: number): number => s.market.screens[r]!;
/** A circuit's inventory. It keeps its share of the region as the region grows. */
export const screensOf = (s: GameState, chain: number): number => {
  const c = CHAINS[chain]!;
  return Math.floor((c.screens * s.market.screens[c.region]!) / REGIONS[c.region]!.screens);
};

/**
 * Every few years each region looks back at how full its theatres were and adds screens if people were being
 * turned away. It answers what has happened, one small step at a time, and stops at a fixed ceiling.
 */
export function reviewCapacity(s: GameState): void {
  const C = BAL.capacity;
  const years = Math.floor(s.week / 52);
  for (let r = 0; r < NR; r++) {
    if ((years + r) % C.every !== 0 || years < C.first) continue;
    const span = s.market.totalHistory.filter((x) => x.week > s.week - 52 * C.every);
    if (span.length < 52) continue;
    const now = s.market.screens[r]!;
    const start = REGIONS[r]!.screens;
    // Tickets sold on a screen each day, averaged over the whole period, against what circuits like to see.
    const daily = sum(span.map((x) => x.gross[r]!)) / REGIONS[r]!.ticketPrice / span.length / 7 / now;
    const heat = daily / C.comfortable[r]!;
    const step = Math.min(C.most, Math.max(0, (heat - 1) * C.pace));
    const to = Math.min(Math.round(start * C.ceiling), Math.round((now * (1 + step)) / 50) * 50);
    if (to <= now) continue;
    s.market.screens[r] = to;
    s.market.building.push({ week: s.week, region: r, from: now, to });
    news(s, { kind: 'trend', text: `Circuits in ${REGIONS[r]!.name} have opened ${count(to - now)} new screens after several full years. The region now has ${count(to)}.`, weight: 2 });
  }
}
