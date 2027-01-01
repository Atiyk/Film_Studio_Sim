import { news, rngFor } from '../core';
import { clamp } from '../rng';
import type { GameState, Property, PropertyOffer, Studio } from '../types';
import { adoptScript } from './ai';
import { nice } from './casting';
import { genreIdx, productionNeeds } from './filmmath';
import { confidence } from './rivals';
import { appraise, season } from './slate';

/** How long the player has to answer another studio. */
export const ANSWER = 3;
/**
 * Other studios read the same scripts. One that wants the kind of story, has room in its year and money to pay makes a real offer, and if nobody
 * does better it buys the script and makes the film.
 */
export function stepBidding(s: GameState): void {
  const me = s.studios[s.playerId];
  if (!me) return;
  const rng = rngFor(s, 'offers');
  for (const o of s.propertyOffers) {
    if (o.status !== 'open' && o.status !== 'final') continue;
    const p = s.properties[o.propertyId];
    if (!p || p.ownerId !== null || p.optionedBy !== null) continue;
    if (o.rival) {
      const st = s.studios[o.rival.studioId]!;
      if (s.week < o.rival.by) continue;
      if (!st.closed && canPay(st, o.rival.price)) {
        o.status = 'withdrawn';
        o.note = `${st.name} bought it.`;
        adoptScript(s, st, p, o.rival.price);
        news(s, { kind: 'deal', text: `${st.name} buys ${p.title}, a script you were offered.`, studioId: st.id, weight: 2 });
      } else o.rival = null;
      continue;
    }
    // The better it reads, the more people have read it. A weak script is nobody's race.
    const want = clamp((p.reader - 58) / 30, 0, 1) + p.attached.length * 0.15 + p.following / 300;
    // Somebody who came because they want to make it here does not shop it around much.
    if (!rng.chance(want * (o.by !== undefined ? 0.04 : 0.11))) continue;
    const g = genreIdx(p.genre);
    const pool = Object.values(s.studios).filter((st) => st.ai && st.closed === null && st.ai.genreBias[g]! > 0.25 && canPay(st, o.ask * 1.05) && room(s, st));
    if (!pool.length) continue;
    // A company on a good run is quicker to reach for the next script of the kind it does well.
    const st = rng.weighted(pool, (x) => x.ai!.genreBias[g]! * (0.4 + x.ai!.adapt) * (1 + confidence(s, x) * 0.8));
    const total = Math.max(Math.exp(st.ai!.budgetMu), costOf(p));
    if (appraise(s, st, { genre: p.genre, theme: p.theme, scope: p.scope, total }, rng) < 1) continue;
    o.rival = { studioId: st.id, price: nice(o.ask * rng.range(1.04, 1.3) * (1 + confidence(s, st) * 0.08)), by: s.week + ANSWER };
    o.expires = Math.max(o.expires, o.rival.by);
    o.status = 'final';
    o.countered = true;
    o.note = '';
  }
}
const canPay = (st: Studio, price: number) => st.cash > price * 4;
const costOf = (p: Property) => { const n = productionNeeds({ genre: p.genre, genre2: p.genre2, theme: p.theme, theme2: p.theme2, format: 'live', scope: p.scope, characters: p.characters ?? [], runtime: 110 }); return n.physical + n.post; };
const room = (s: GameState, st: Studio) => { const y = season(s, st); return y.begun < y.films && y.spent < y.money; };
/** What it takes to win a script another studio is after. */
export const priceToWin = (o: PropertyOffer): number => (o.rival ? nice(Math.max(o.ask, o.rival.price * 1.05)) : o.ask);
