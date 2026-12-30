import { activeFilms, book, bumpRel, news, newId, relValue, rngFor } from '../core';
import { clamp } from '../rng';
import type { Franchise, GameState, Listing, Studio } from '../types';
import { roundMoney } from './filmmath';
import { ask, money } from './production';

/** What a series is worth to someone who would keep making it. A name few people know is worth next to nothing. */
export const seriesValue = (fr: Franchise) => 90e6 * (fr.popularity / 70) ** 5 * (1 - fr.fatigue / 260) * (fr.concluded ? 0.7 : 1);
const busy = (s: GameState, fr: Franchise) => activeFilms(s).some((f) => f.franchiseId === fr.id || f.crossId === fr.id);
export const listingOf = (s: GameState, franchiseId: number): Listing | undefined => s.listings.find((l) => l.franchiseId === franchiseId);

/** Weeks before an owner who ended the talks will hear from anyone again. */
const COOL_OFF = 26;
/** Price another studio would take, or null when it is not for sale. */
export function franchisePrice(s: GameState, fr: Franchise): number | null {
  const l = listingOf(s, fr.id);
  if (l) return l.expires < s.week ? null : l.ask;
  const owner = s.studios[fr.ownerId]!;
  if (owner.isPlayer) return null;
  const eager = owner.cash < 0 || fr.popularity < 38 || s.week - fr.lastRelease > 52 * 6;
  if (!eager && fr.popularity > 60) return null;
  return roundMoney(seriesValue(fr) * (eager ? 1.05 : 1.9));
}
/** Moves a series, its characters and its unmade chapters to a new owner. The films stay with whoever made them. */
export function transfer(s: GameState, fr: Franchise, buyer: Studio, price: number): void {
  const seller = s.studios[fr.ownerId]!;
  book(s, buyer, -price, `Bought ${fr.name}`, 'rights');
  book(s, seller, price, `Sold ${fr.name}`, 'rights');
  bumpRel(s, seller.id, buyer.id, 6);
  fr.ownerId = buyer.id;
  s.listings = s.listings.filter((l) => l.franchiseId !== fr.id);
  // People promised films in this series are still owed them, so their deals now count for any film.
  for (const a of Object.values(s.agreements)) if (a.franchiseId === fr.id && a.studioId === seller.id) a.franchiseId = null;
  for (const i of s.roadmap) if (i.franchiseId === fr.id && i.status === 'planned') i.announced = false;
  news(s, { kind: 'franchise', text: `${buyer.name} buys the ${fr.name} franchise from ${seller.name} for ${money(price)}.`, franchiseId: fr.id, studioId: buyer.id, weight: 3 });
}
export function list(s: GameState, fr: Franchise, askPrice: number, why: string): Listing {
  const l: Listing = { id: newId(s), franchiseId: fr.id, sellerId: fr.ownerId, ask: Math.round(askPrice), floor: Math.round(seriesValue(fr) * 0.82), created: s.week, expires: s.week + 20, why, countered: false };
  s.listings.push(l);
  return l;
}
/** Rivals put series up for sale when they need money or have let them sleep, and compete for the ones on offer. */
export function stepRights(s: GameState): void {
  const rng = rngFor(s, 'offers');
  s.listings = s.listings.filter((l) => (l.expires >= s.week || (l.expires < l.created && s.week - l.created < COOL_OFF)) && s.franchises[l.franchiseId]?.ownerId === l.sellerId);
  if (s.week % 4 === 0) {
    for (const fr of Object.values(s.franchises)) {
      const o = s.studios[fr.ownerId]!;
      if (!o.ai || o.closed !== null || listingOf(s, fr.id) || busy(s, fr)) continue;
      const broke = o.cash < 0;
      const asleep = s.week - fr.lastRelease > 52 * 5;
      if (!(broke ? rng.chance(0.12) : asleep && rng.chance(0.02))) continue;
      list(s, fr, roundMoney(seriesValue(fr) * (broke ? 0.92 : 1.15)), broke ? `${o.name} needs the money.` : 'It has been quiet for years, and the owner has other plans.');
      news(s, { kind: 'franchise', text: `${o.name} is looking for a buyer for the ${fr.name} franchise.`, franchiseId: fr.id, studioId: o.id, weight: 2 });
    }
  }
  for (const l of s.listings.slice()) {
    const fr = s.franchises[l.franchiseId]!;
    if (s.week - l.created < 3 || l.expires < s.week) continue;
    const buyers = Object.values(s.studios).filter((x) => x.ai && x.closed === null && x.id !== l.sellerId && x.cash > l.ask * 3 && relValue(s, x.id, l.sellerId) > -50);
    if (!buyers.length) continue;
    const buyer = rng.weighted(buyers, (x) => x.ai!.series * (0.3 + x.commercial / 100));
    const worth = seriesValue(fr) * (0.75 + buyer.ai!.series * 0.9) * Math.exp(rng.normal(0, 0.18));
    if (!rng.chance(0.09)) continue;
    if (!s.studios[l.sellerId]!.isPlayer) {
      if (worth >= l.ask) transfer(s, fr, buyer, l.ask);
      else l.ask = Math.max(l.floor, roundMoney(l.ask * 0.94));
      continue;
    }
    if (s.decisions.some((d) => d.kind === 'rights')) continue;
    const bid = roundMoney(Math.min(worth, l.ask));
    if (bid < seriesValue(fr) * 0.5) continue;
    ask(s, {
      kind: 'rights',
      film: null,
      title: `${buyer.name} wants ${fr.name}`,
      body: `They offer ${money(bid)} for the franchise, its characters and every film still to come. You asked for ${money(l.ask)}. The films you have already made stay yours.`,
      options: [
        { id: 'sell', label: `Sell for ${money(bid)}`, detail: 'Final. You could only buy it back.' },
        { id: 'keep', label: 'Turn it down', detail: 'The listing stays open and others may call.' },
      ],
      fallback: 'keep',
      weeks: 2,
      data: { franchiseId: fr.id, buyerId: buyer.id, bid },
    });
  }
}
export function answerRights(s: GameState, data: Record<string, number>, choice: string): void {
  const fr = s.franchises[data.franchiseId!];
  if (choice !== 'sell' || !fr || fr.ownerId !== s.playerId || busy(s, fr)) return;
  transfer(s, fr, s.studios[data.buyerId!]!, data.bid!);
}
/** The one counteroffer on a listed or unlisted series. Null means the owner has ended the talks. */
export function haggleSeries(s: GameState, fr: Franchise, offer: number): { price: number | null; note: string } {
  const price = franchisePrice(s, fr)!;
  const l = listingOf(s, fr.id) ?? list(s, fr, price, 'You asked.');
  l.countered = true;
  const rng = rngFor(s, 'negotiation');
  const floor = Math.max(l.floor, price * 0.8);
  if (offer >= floor) {
    l.ask = Math.round(offer);
    return { price: l.ask, note: 'They accept your price.' };
  }
  if (rng.chance(clamp((floor - offer) / floor, 0.05, 0.9))) {
    // Kept on file as a closed door, so that asking again next week does not start fresh talks.
    l.created = s.week;
    l.expires = s.week - 1;
    bumpRel(s, fr.ownerId, s.playerId, -5);
    return { price: null, note: 'They have ended the talks.' };
  }
  l.ask = roundMoney(floor + (price - floor) * rng.range(0.2, 0.8));
  return { price: l.ask, note: 'This is their final price.' };
}
