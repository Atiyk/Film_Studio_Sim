import { BAL } from '../config/balance';
import { CHAINS_BY_REGION, REGIONS } from '../config/regions';
import { rngFor, sum } from '../core';
import { clamp, type Rng } from '../rng';
import { FESTIVAL } from '../config/festivals';
import { shownAt } from './festivals';
import type { DistributionOffer, Film, GameState } from '../types';
import { openPool, splitAcrossCircuits } from './boxoffice';
import { satisfaction } from './response';
import { acceptDistribution, bidsFor, expectedProducerNet, guaranteeWeeks } from './distribution';
import { autoMix, awarenessFrom, baseAwareness, combineAwareness, dealFor, effectiveSpend, interestFor, leadWeeks, makeCampaign } from './marketing';

/** Territories nobody has bought and the studio is not serving itself. A sold right is never on the table twice. */
export const unsold = (f: Film): number[] => REGIONS.map((_, r) => r).filter((r) => !dealFor(f, r) && !f.release?.selfReleased.includes(r) && !f.release?.bookings.some((b) => b.region === r));

/**
 * A film that is plainly working where it plays draws buyers for the places it does not. At most three rounds, and only on evidence:
 * full theatres, talk that is still growing, or far more money than anyone expected, from people who liked it. Which buyers come depends on what the
 * film should do where they work.
 */
export function lateBids(s: GameState, f: Film): DistributionOffer[] {
  const rel = f.release!;
  const age = s.week - rel.week;
  const liked = satisfaction(f);
  if (age < 2 || age > 14 || rel.late >= 3 || liked <= 0) return [];
  const regions = unsold(f);
  if (!regions.length || s.distributionOffers.some((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final'))) return [];
  const last = rel.weeks[rel.weeks.length - 1]!;
  const full = sum(last.tickets) / 7 / Math.max(1, sum(last.screens)) / BAL.exhibition.targetTickets;
  const beat = sum(f.gross) / Math.max(1e5, f.expected * 2.6);
  // Buyers abroad follow a small film too, once its rooms are full. What they need to see is demand, not a big number.
  const proof = Math.max(full - 0.75, (beat - 1.1) * 0.5) + Math.max(0, Math.max(...rel.swell)) * 0.5;
  if (sum(f.gross) < 4e5 || proof <= 0) return [];
  const rng = rngFor(s, 'offers');
  if (!rng.chance(clamp(proof * 1.2 * (0.3 + liked), 0, 0.6))) return [];
  rel.late++;
  const bids = bidsFor(s, f, rng, { regions, proof: clamp(0.85 + Math.max(full - 0.9, (beat - 1) * 0.4) * 0.5, 0.85, 1.8) });
  for (const o of bids) o.expires = s.week + 3;
  return bids;
}
/**
 * After a festival screening. Companies that had already answered, one way or the other, have answered. The ones that had not yet looked closely have now seen it with an audience,
 * and a warm room makes them surer of it while a cool one does the opposite. It happens once, because a film has one first showing.
 */
export function festivalBids(s: GameState, f: Film, rng: Rng): DistributionOffer[] {
  const run = shownAt(f);
  if (!run || run.room === null || run.room < 0.4) return [];
  const asked = new Set(s.distributionOffers.filter((o) => o.filmId === f.id).map((o) => o.distributorId));
  const regions = REGIONS.map((_, r) => r).filter((r) => !dealFor(f, r) && !f.release?.selfReleased.includes(r));
  if (!regions.length) return [];
  return bidsFor(s, f, rng, undefined, { skip: asked, surer: (run.room - 0.5) * 0.4 * FESTIVAL[run.id]!.reach }).filter((o) => o.terms.regions.every((r) => regions.includes(r)));
}
/** Takes the best of a set of offers, for studios that decide for themselves. */
export function acceptLate(s: GameState, f: Film, offers: DistributionOffer[], from: number): void {
  let left = offers;
  while (left.length) {
    const best = left.map((o) => ({ o, x: expectedProducerNet(s, f, o.terms).net + o.terms.minimumGuarantee * 0.5 })).sort((a, b) => b.x - a.x)[0]!;
    if (best.x <= 0) return;
    openLate(s, f, best.o, from);
    left = left.filter((o) => o !== best.o).map((o) => ({ ...o, terms: { ...o.terms, regions: o.terms.regions.filter((r) => !dealFor(f, r)) } })).filter((o) => o.terms.regions.length);
  }
}
/** Signs the deal and opens the film in its territories: a short campaign paid for by the buyer, then whatever screens are free. */
export function openLate(s: GameState, f: Film, o: DistributionOffer, from: number): void {
  const deal = acceptDistribution(s, o);
  const rel = f.release!;
  const mix = autoMix(s, f, deal.marketing);
  const share = makeCampaign(s, f, deal.marketing, deal.regions, 0).regions;
  const weeks = leadWeeks(deal.marketing);
  // Word crosses borders on its own once a film is a success somewhere.
  const word = Math.max(...f.awareness) * 0.12;
  for (const r of deal.regions) {
    const reg = REGIONS[r]!;
    const bought = awarenessFrom(effectiveSpend(s, f, mix, (deal.marketing * share[r]!) / reg.mediaCost / weeks) * weeks * reg.mediaCost, r, f);
    f.awareness[r] = Math.max(f.awareness[r]!, combineAwareness(Math.max(word, baseAwareness(s, f, r)), bought));
    f.interest[r] = interestFor(s, f, r);
    if (f.campaign) f.campaign.momentum[r] = Math.max(f.campaign.momentum[r]!, Math.round(Math.max(...f.campaign.momentum) * 700) / 1000);
    const screens = Math.max(BAL.exhibition.minScreens, deal.reach[r]!);
    const run = guaranteeWeeks(f, screens, r);
    const split = splitAcrossCircuits(s, f, r, screens, from, run);
    const got = sum(split);
    if (!got) continue;
    CHAINS_BY_REGION[r]!.forEach((c, i) => (rel.promised[c] = split[i]!));
    rel.bookings.push({ region: r, share: reg.distributorShare, openingScreens: got, guaranteeWeeks: run, until: from + run, base: got, fullWeek: from, floor: Math.floor(got * BAL.exhibition.guaranteeFloor), closed: false });
    rel.joined[r] = from;
    rel.pool[r] = openPool(s, f, r);
  }
  deal.marketingSpent += deal.marketing;
  s.distributors[deal.distributorId]!.cash -= deal.marketing;
}
