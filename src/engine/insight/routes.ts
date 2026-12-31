import { REGIONS } from '../config/regions';
import { GENRE_DEFS } from '../config/genres';
import { player, spendable, sum } from '../core';
import { uncovered } from '../commands';
import { premiereOffers, type PremiereOffer } from '../systems/digital';
import { planRelease } from '../systems/distribution';
import type { DistributionOffer, Film, GameState } from '../types';
import { netAfter } from './money';
import { liveOffers, recouped } from './offers';

/**
 * The three ways a finished film reaches people, on one scale: what each leaves the studio with today, and how much the box office would have to be for the
 * film to pay for itself. Every figure comes from a contract on the table or from money already spent. None of it is a forecast.
 */
export interface Route {
  /** Profit, or a loss when negative, if nothing more ever came in. */
  today: number;
  /** Box office at which the film has paid for itself. Zero when it already has. Null when there is no box office. */
  even: number | null;
}
export interface Routes {
  spent: number;
  digital: (Route & { offer: PremiereOffer; others: number }) | null;
  signed: (Route & { offer: DistributionOffer; others: number }) | null;
  own: (Route & { campaign: number }) | null;
}
/** The part of a ticket that theatres pay on, averaged over places by how much their audiences usually spend on a film of this kind. */
export function theatreShare(f: Film, regions: number[]): number {
  const w = regions.map((r) => REGIONS[r]!.population * REGIONS[r]!.ticketPrice * (r === 0 ? 1 : GENRE_DEFS[f.genre].travel));
  return sum(regions.map((r, i) => REGIONS[r]!.distributorShare * w[i]!)) / (sum(w) || 1);
}
/** What has to reach the studio before the film is square, allowing for the investors' part of every payment. */
const needed = (f: Film, extra = 0) => Math.max(0, -netAfter(f, 0) + extra) / Math.max(0.05, 1 - f.equity.share);

/** Box office at which a contract has paid the studio back. The same sum as the payout: receipts, less their fee, less the marketing they recover. */
export function evenAt(f: Film, o: DistributionOffer): number {
  const t = o.terms;
  const due = needed(f);
  if (t.minimumGuarantee >= due) return 0;
  return (due + recouped(o)) / (1 - t.feePct) / theatreShare(f, t.regions);
}
export function routes(s: GameState, f: Film): Routes | null {
  if (f.stage !== 'finished' || f.screened === null || f.deals.length) return null;
  const buyers = premiereOffers(s, f);
  const offers = liveOffers(s, f);
  const places = uncovered(f);
  // The most money today comes first. With no guarantee between them, it is the one that needs least from the box office.
  const best = [...offers].sort((a, b) => b.terms.minimumGuarantee - a.terms.minimumGuarantee || evenAt(f, a) - evenAt(f, b) || a.id - b.id)[0];
  const own = f.release?.selfReleased.length ? f.release.selfReleased : places;
  const left = f.campaign ? Math.max(0, f.campaign.budget - f.campaign.spent) : planRelease(s, f, own, Math.max(60_000, Math.min(spendable(s, player(s)), 150e6)), 0.9).marketing;
  return {
    spent: -netAfter(f, 0),
    digital: buyers[0] ? { offer: buyers[0], others: buyers.length - 1, today: netAfter(f, buyers[0].price), even: null } : null,
    signed: best ? { offer: best, others: offers.length - 1, today: netAfter(f, best.terms.minimumGuarantee), even: evenAt(f, best) } : null,
    own: left > 0 ? { campaign: left, today: netAfter(f, 0) - left, even: needed(f, left) / theatreShare(f, own) } : null,
  };
}
