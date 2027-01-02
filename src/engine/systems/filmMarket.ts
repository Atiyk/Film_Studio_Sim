import { newId, news, player } from '../core';
import type { DistributionOffer, Film, GameState, Studio } from '../types';
import { idealScreens, planRelease } from './distribution';
import { dealFor } from './marketing';
import { clout } from './specialty';

const ALL = [0, 1, 2, 3, 4, 5];
/** Weeks a finished film is shown to buyers before its producer decides. */
export const VIEWING = 3;
/** Producers take the player's company seriously once it can put films in theatres itself. */
export const canAcquire = (s: GameState): boolean => s.studios[s.playerId]?.distributorId != null;

/** Offers an outside producer's film to the player as well as to rivals. Returns true while bids are open. */
export function showToPlayer(s: GameState, st: Studio, f: Film): boolean {
  if (!canAcquire(s) || st.distributorId !== null) return false;
  const listed = s.filmMarket.find((x) => x.filmId === f.id);
  if (listed) return s.week < listed.closes;
  // A film that went to a festival first comes to market when that is over.
  const ready = Math.max(f.screened ?? s.week, ...f.festivals.map((x) => (x.status === 'shown' ? x.week : x.status === 'passed' ? x.answer : 0)));
  if (s.week - ready > 1) return false;
  s.filmMarket.push({ filmId: f.id, listed: s.week, closes: s.week + VIEWING, bid: null });
  return true;
}
/** What the player's own staff think the film could do, and what they would spend on it. */
export function valuation(s: GameState, f: Film, regions = ALL): { marketing: number; receipts: number; gross: number } {
  const p = planRelease(s, f, regions, 60e6, 1);
  return { marketing: p.marketing, receipts: p.receipts, gross: p.receipts / 0.44 };
}
/** Turns the player's bid into the same kind of offer every other distributor makes. */
export function bidAsOffer(s: GameState, f: Film): DistributionOffer | null {
  const m = s.filmMarket.find((x) => x.filmId === f.id);
  const d = s.distributors[player(s)?.distributorId ?? -1];
  if (!m?.bid || !d) return null;
  const regions = m.bid.regions.filter((r) => !dealFor(f, r));
  if (!regions.length) return null;
  const plan = planRelease(s, f, regions, Math.max(1e5, m.bid.marketing), 1);
  const reach: DistributionOffer['terms']['reach'] = [0, 0, 0, 0, 0, 0];
  for (const r of regions) reach[r] = idealScreens(plan.opening[r]!, r, clout(s, d, f, r));
  return { id: newId(s), filmId: f.id, distributorId: d.id, terms: { regions, feePct: m.bid.feePct, marketing: m.bid.marketing, recoupPct: 1, minimumGuarantee: m.bid.minimumGuarantee, reach, timing: 'distributor', format: 'wide', rightsYears: 12, raise: null }, limitFee: 0, limitMarketing: 0, limitMg: 0, countered: false, status: 'open', expires: s.week + 1, note: '' };
}
/** Clears a film off the market and says how the player's bid went. */
export function closeListing(s: GameState, f: Film): void {
  const m = s.filmMarket.find((x) => x.filmId === f.id);
  if (!m) return;
  s.filmMarket = s.filmMarket.filter((x) => x !== m);
  if (!m.bid) return;
  const won = f.deals.some((d) => d.distributorId === player(s).distributorId);
  const other = f.deals[0] ? s.distributors[f.deals[0].distributorId]!.name : null;
  news(s, { kind: 'deal', text: won ? `${player(s).name} wins the rights to release ${f.title}.` : other ? `${f.title} went to ${other}. Your bid was not enough.` : `The producers of ${f.title} decided to go another way.`, filmId: f.id, studioId: s.playerId, weight: 2 });
}
