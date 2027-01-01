import { spend, sum } from '../core';
import type { Film, GameState } from '../types';

/**
 * Money the studio may spend on advertising. The player approves a figure, and everything paid comes out of it: the campaign, its trailer, its last push and
 * whatever is added later. Staff may use what is approved and may never add to it. A film with no figure, or with zero, has no paid campaign.
 *
 * What a distributor pays under a signed contract is its own money and is not part of this.
 */
export const approved = (f: Film): number => f.brief.budget ?? 0;
export const leftToSpend = (f: Film): number => Math.max(0, approved(f) - f.adsPaid);
/** The studio's own part of the campaign that has been planned and not yet paid. */
export function planned(f: Film): number {
  const c = f.campaign;
  return c ? Math.max(0, c.budget - c.spent - sum(f.deals.map((d) => Math.max(0, d.marketing - d.marketingSpent)))) : 0;
}
/** Approved money that no plan has a use for yet. This is all that staff may add to anything. Rivals answer to nobody. */
export const unplanned = (s: GameState, f: Film): number => (f.studioId === s.playerId ? Math.max(0, leftToSpend(f) - planned(f)) : Infinity);
/** The player has agreed to this much more. Called only from something they pressed with the price on it. */
export function approveAds(s: GameState, f: Film, amount: number): void {
  if (f.studioId !== s.playerId) return;
  f.brief = { ...f.brief, budget: Math.round(approved(f) + amount) };
}
/** The player has agreed to the plan as it stands, with its price in front of them. Approves whatever it needs beyond what was approved before. */
export const agreePlan = (s: GameState, f: Film): void => approveAds(s, f, Math.ceil(Math.max(0, planned(f) - leftToSpend(f))));
/** What the studio's own part of the current campaign has cost so far. Trailers and other single moments are not in it. */
export const campaignPaid = (f: Film): number => (f.campaign ? Math.max(0, f.campaign.spent - sum(f.deals.map((d) => d.marketingSpent))) : 0);
/** Pays for advertising, and never for more than was approved. */
export function payAds(s: GameState, f: Film, amount: number): void {
  const was = f.costs.marketing;
  spend(s, f, 'marketing', f.studioId === s.playerId ? Math.min(amount, leftToSpend(f)) : amount);
  f.adsPaid += f.costs.marketing - was;
}
