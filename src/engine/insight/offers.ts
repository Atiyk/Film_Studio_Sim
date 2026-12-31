import { GENRE_DEFS, genreIndex } from '../config/genres';
import { REGIONS } from '../config/regions';
import { sum } from '../core';
import { uncovered } from '../commands';
import { houses } from '../systems/houses';
import type { DistributionOffer, Film, GameState } from '../types';

/**
 * Reading a distributor's offer beside the others. Everything here is on the contract or in the public record. Nothing says which one to take,
 * and nothing guesses what the film will earn.
 */
const live = (o: DistributionOffer) => o.status === 'open' || o.status === 'final';
export const liveOffers = (s: GameState, f: Film): DistributionOffer[] =>
  s.distributionOffers.filter((o) => o.filmId === f.id && live(o)).sort((a, b) => b.terms.regions.length - a.terms.regions.length || b.terms.minimumGuarantee - a.terms.minimumGuarantee || a.id - b.id);
export const recouped = (o: DistributionOffer) => o.terms.marketing * o.terms.recoupPct;

/** Up to three true things that set an offer apart from the others on the table. */
export function tagsFor(s: GameState, f: Film, o: DistributionOffer, all: DistributionOffer[]): string[] {
  const d = s.distributors[o.distributorId]!;
  const out: string[] = [];
  // Only offers for the same ground can be weighed against each other.
  const peers = all.filter((x) => x !== o && x.terms.regions.some((r) => o.terms.regions.includes(r)));
  const only = (get: (x: DistributionOffer) => number, by: number, sign: 1 | -1) => peers.length > 0 && peers.every((x) => sign * (get(o) - get(x)) > Math.abs(get(x)) * by);
  if (d.kind !== 'major' && d.genreBias[genreIndex[f.genre]]! >= 0.5) out.push(`${GENRE_DEFS[f.genre].label} specialist`);
  if (!o.terms.regions.includes(0)) out.push('Regional focus');
  if (o.terms.recoupPct < 0.95 && o.terms.marketing > 0) out.push('Carries part of the campaign');
  if (only((x) => sum(x.terms.reach), 0.1, 1)) out.push('Greater reach');
  if (only((x) => x.terms.minimumGuarantee, 0.1, 1) && o.terms.minimumGuarantee > 0) out.push('Largest guarantee');
  if (only(recouped, 0.1, -1)) out.push('Less to recover first');
  if (only((x) => x.terms.feePct, 0.04, -1)) out.push('Lowest fee');
  else if (only((x) => x.terms.feePct, 0.04, 1)) out.push('Highest fee');
  return out.slice(0, 3);
}
export interface Comparable { film: Film; gross: number; yours: boolean }
/** Real films of this kind the company has released, newest first. Empty for a company that has never had one. */
export function comparables(s: GameState, distributorId: number, f: Film, most = 3): { of: number; list: Comparable[] } {
  const all = houses(s).get(distributorId)?.get(f.genre) ?? [];
  return { of: all.length, list: all.map((x) => ({ film: x.film, gross: sum(x.film.gross), yours: x.film.studioId === f.studioId })).sort((a, b) => b.film.release!.week - a.film.release!.week).slice(0, most) };
}
/** Territories that would still be the studio's to sell or release after signing. */
export const leftAfter = (f: Film, o: DistributionOffer): number[] => uncovered(f).filter((r) => !o.terms.regions.includes(r));
export const regionNames = (rs: number[]) => (rs.length === 6 ? 'Worldwide' : rs.length === 5 && !rs.includes(0) ? 'International' : rs.map((r) => REGIONS[r]!.name).join(', '));
/** A guarantee the film can still add to, in one line. */
const short = (x: number) => (x >= 1e6 ? `$${(Math.round(x / 1e5) / 10).toLocaleString('en-US')}M` : `$${Math.round(x / 1000)}K`);
export const raiseText = (x: { gross: number; to: number }, from: number): string => `${short(x.to - from)} more, once it has taken ${short(x.gross)} at the box office there`;
/** Offers sorted by the ground they cover, so that like is read beside like. Everything first, then home, then abroad. */
export type Ground = 'world' | 'home' | 'abroad';
export const GROUND: Record<Ground, { label: string; note: string }> = {
  world: { label: 'Everywhere at once', note: 'One company, one contract, no territory left over.' },
  home: { label: 'North America, not worldwide', note: 'Leaves other territories to sell or release.' },
  abroad: { label: 'Outside North America', note: 'Leaves home to you, or to another company.' },
};
export function byGround(f: Film, offers: DistributionOffer[]): { ground: Ground; list: DistributionOffer[] }[] {
  const all = uncovered(f).length;
  const of = (o: DistributionOffer): Ground => (!o.terms.regions.includes(0) ? 'abroad' : o.terms.regions.length >= all && all > 1 ? 'world' : 'home');
  return (['world', 'home', 'abroad'] as const).map((ground) => ({ ground, list: offers.filter((o) => of(o) === ground) })).filter((x) => x.list.length > 0);
}
/** The order money moves in once theatres have paid, in plain steps. */
export function waterfall(o: DistributionOffer): string[] {
  const t = o.terms;
  const cut = `${(t.feePct * 100).toFixed(1).replace(/\.0$/, '')}%`;
  return [
    'Theatres keep their own share of every ticket.',
    `They take their ${cut} fee from what theatres pay in.`,
    t.recoupPct > 0 && t.marketing > 0 ? `They recover ${t.recoupPct >= 1 ? 'all' : `${Math.round(t.recoupPct * 100)}%`} of the marketing they paid for.` : 'None of their marketing is taken from your side.',
    ...(t.raise ? [`They pay ${raiseText(t.raise, t.minimumGuarantee)}.`] : []),
    t.minimumGuarantee > 0 ? 'The rest is yours, once it passes the guarantee you already have.' : 'The rest is yours.',
  ];
}
