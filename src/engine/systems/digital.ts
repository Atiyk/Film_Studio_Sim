import { BAL } from '../config/balance';
import { DIGITAL_BUYERS } from '../config/digital';
import { newId, news, receive, sum } from '../core';
import { clamp, noiseN } from '../rng';
import type { DigitalOffer, Film, GameState } from '../types';
import { legs } from './response';
import { castFame, genreIdx, productionNeeds } from './filmmath';

export interface PremiereOffer {
  buyer: number;
  price: number;
  years: number;
}
/** How much a service likes a film, around 1. It reads the same film the same way however often it is asked. */
function liking(s: GameState, f: Film, i: number): number {
  const b = DIGITAL_BUYERS[i]!;
  const crowd = f.reception!.audience > 0 ? 40 + (f.reception!.audience - 3) * 7 : f.craft!.crowd;
  return b.pays * Math.exp(b.genres[genreIdx(f.genre)]! * 0.5 + noiseN(s.seedNum, f.id, 1200, i) * 0.14)
    * (1 + (clamp((crowd - 62) / 40, -0.5, 0.5) * b.crowd + clamp((f.reception!.critics - 55) / 90, -0.5, 0.5) * b.critics + (castFame(f, s.talent) / 100 - 0.3) * 0.5 * b.names) * 0.5);
}
const wants = (f: Film, i: number) => f.craft!.crowd >= DIGITAL_BUYERS[i]!.floor.crowd || f.reception!.critics >= DIGITAL_BUYERS[i]!.floor.critics;
/**
 * What each service would pay to have the film instead of theatres. It looks at how the film plays, who is in it and whether it looks like
 * a real production, so a film made for next to nothing sells for next to nothing, and one nobody would watch sells to nobody.
 */
export function premiereOffers(s: GameState, f: Film): PremiereOffer[] {
  if (!f.craft || !f.reception) return [];
  const c = f.craft;
  const need = productionNeeds(f);
  const look = clamp((f.budget.physical + f.budget.post) / (need.physical + need.post), 0.02, 1) ** 0.8;
  const worth = BAL.digital[f.scope] * look * clamp(0.45 + (c.crowd - 45) / 28, 0.2, 1.9) * (0.85 + s.market.genre[genreIdx(f.genre)]! * 0.15);
  return DIGITAL_BUYERS.map((b, i) => ({ buyer: i, price: wants(f, i) ? Math.round((worth * liking(s, f, i)) / 1000) * 1000 : 0, years: b.years })).filter((o) => o.price >= 5_000).sort((a, b) => b.price - a.price);
}
/** The best price on offer today for skipping theatres. Zero when nobody wants it. */
export const digitalValue = (s: GameState, f: Film): number => premiereOffers(s, f)[0]?.price ?? 0;

// ---------------------------------------------------------------- after theatres

const W = BAL.ancillary.window;
/**
 * A film people paid to see in theatres can be sold once more: a service buys the exclusive right to show it for a couple of years. The
 * money comes now and replaces part of what the library would have paid slowly. It happens once in a film's life, right after its run.
 */
export function offerWindow(s: GameState, f: Film): void {
  if (f.window || !f.library || f.library.sold || sum(f.gross) < W.gross || f.reception!.audience < W.audience) return;
  const mine = f.studioId === s.playerId;
  // A film people were still going to in its sixth week is one they will look for at home.
  const held = 1 + clamp((legs(f) - 3) / 40, 0, 0.15);
  const offers: DigitalOffer[] = [];
  DIGITAL_BUYERS.forEach((_, i) => {
    const like = liking(s, f, i);
    if (!wants(f, i) || like < 0.92) return;
    const share = Math.round(clamp(W.share + noiseN(s.seedNum, f.id, 1210, i) * 0.05, 0.2, 0.5) * 100) / 100;
    const price = Math.round((f.library!.total * share * clamp(like * W.premium, 0.75, 1.3) * held) / 10_000) * 10_000;
    if (price > 0) offers.push({ id: 0, filmId: f.id, buyer: i, kind: 'window', price, years: 2 + (i % 2), share, expires: s.week + W.weeks, status: 'open' });
  });
  if (!offers.length) return;
  if (mine) {
    for (const o of offers) s.digitalOffers.push({ ...o, id: newId(s) });
    return;
  }
  // Rivals take cash now when it is worth more than waiting for it, or when they need it.
  const best = offers.sort((a, b) => b.price / b.share - a.price / a.share)[0]!;
  if (best.price > f.library.total * best.share * 1.02 || s.studios[f.studioId]!.cash < 0) sellWindow(s, f, best);
}
export function sellWindow(s: GameState, f: Film, o: DigitalOffer): void {
  const L = f.library!;
  L.total = Math.max(L.paid, Math.round(L.total - L.total * o.share));
  f.window = { buyer: o.buyer, price: o.price, from: s.week, until: s.week + o.years * 52 };
  receive(s, f, o.price, 'ancillary', 'Exclusive digital window');
  s.digitalOffers = s.digitalOffers.filter((x) => x.filmId !== f.id);
  if (sum(f.gross) > 500e6 || f.studioId === s.playerId) news(s, { kind: 'deal', text: `${DIGITAL_BUYERS[o.buyer]!.name} buys ${f.title} for its first ${o.years} years at home.`, filmId: f.id, studioId: f.studioId, weight: f.studioId === s.playerId ? 2 : 1 });
}
export function stepDigital(s: GameState): void {
  s.digitalOffers = s.digitalOffers.filter((o) => o.status === 'open' && o.expires > s.week && s.films[o.filmId]?.library && !s.films[o.filmId]!.library!.sold);
}
