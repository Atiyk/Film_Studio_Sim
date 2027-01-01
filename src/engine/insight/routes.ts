import { uncovered } from '../commands';
import { player, spendable } from '../core';
import { premiereOffers, type PremiereOffer } from '../systems/digital';
import type { DistributionOffer, Film, GameState } from '../types';
import { netAfter } from './money';
import { liveOffers } from './offers';

/**
 * The three ways a finished film reaches people, as the contracts on the table put them: what is paid now, what has to be found, who runs the campaign and
 * what is given up. Nothing here says what a film might take, and nothing says which way is best.
 */
export type Range = [low: number, high: number];
/** The least money a campaign can be made with. */
export const LEAST_CAMPAIGN = 60_000;
export interface Routes {
  /** What the film has cost the studio so far, less what has come back. */
  spent: number;
  digital: { offers: PremiereOffer[]; price: Range; years: Range } | null;
  signed: { offers: DistributionOffer[]; guarantee: Range; fee: Range; marketing: Range; recoup: Range; years: Range } | null;
  own: { free: number; places: number[]; planned: number | null } | null;
}
const range = <T,>(list: T[], of: (x: T) => number): Range => [Math.min(...list.map(of)), Math.max(...list.map(of))];
export function routes(s: GameState, f: Film): Routes | null {
  if (f.stage !== 'finished' || f.screened === null || f.deals.length) return null;
  const buyers = premiereOffers(s, f);
  const offers = liveOffers(s, f);
  const free = spendable(s, player(s));
  const planned = f.campaign ? Math.max(0, f.campaign.budget - f.campaign.spent) : null;
  return {
    spent: -netAfter(f, 0),
    digital: buyers.length ? { offers: buyers, price: range(buyers, (o) => o.price), years: range(buyers, (o) => o.years) } : null,
    signed: offers.length ? { offers, guarantee: range(offers, (o) => o.terms.minimumGuarantee), fee: range(offers, (o) => o.terms.feePct), marketing: range(offers, (o) => o.terms.marketing), recoup: range(offers, (o) => o.terms.marketing * o.terms.recoupPct), years: range(offers, (o) => o.terms.rightsYears) } : null,
    own: free >= LEAST_CAMPAIGN || planned ? { free, places: f.release?.selfReleased.length ? f.release.selfReleased : uncovered(f), planned } : null,
  };
}
