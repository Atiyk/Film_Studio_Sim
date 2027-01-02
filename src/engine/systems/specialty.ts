import type { Distributor, Film, GameState } from '../types';
import { BAL } from '../config/balance';
import { clamp } from '../rng';
import { genreIdx } from './filmmath';
import { provenAt } from './houses';

/** How far a film is the kind a company exists for, 0 to 1. Read from what it has always bought, and never from how this film will do. */
export const calling = (d: Distributor, f: Pick<Film, 'genre'>): number => (d.kind === 'major' ? 0 : clamp((d.genreBias[genreIdx(f.genre)]! - 0.2) / 0.5, 0, 1));
/** How far a company knows what to do with reviews like these, 0 to 1. */
export const acclaimed = (d: Distributor, f: Pick<Film, 'reception'>): number => clamp((d.prestigeTaste - 0.1) / 0.5, 0, 1) * clamp(((f.reception?.critics ?? 0) - 62) / 18, 0, 1);
/** A film that will not open everywhere at once. Selling one is a trade of its own, and the largest companies are not built for it. */
const slow = (f: Pick<Film, 'releaseType'>) => f.releaseType !== 'wide';
/** Too small to be anybody's big film of the month. */
const minor = (f: Pick<Film, 'scope' | 'franchiseId'>) => f.scope === 'contained' && f.franchiseId === null;

/**
 * What a company's word is worth to the theatres for one film. A major can have any multiplex it wants for a wide opening, and spends little of that on a small
 * film. A specialist is listened to about the films it knows, by the theatres that play them, and a company that works only abroad knows the circuits there.
 * It moves the screens asked for, the share of a ticket and how long a film is kept, each through the same bargaining as before.
 */
export function clout(s: GameState, d: Distributor, f: Film, r: number): number {
  const C = BAL.distribution.clout;
  let x = d.leverage;
  if (d.kind === 'major') x -= (slow(f) ? C.slow : 0) + (minor(f) ? C.minor : 0);
  else {
    x += Math.max(calling(d, f) * C.calling, acclaimed(d, f) * C.acclaim) + provenAt(s, d, f.genre).proof * C.proof;
    if (f.scope === 'epic') x -= C.epic;
  }
  if (!d.regions.includes(0) && r !== 0) x += C.abroad;
  return clamp(x, 0.05, 0.95);
}
/**
 * What a company gets out of a marketing dollar that another would not: its own audience, the critics' circuit, its own part of the world. A major does this
 * for the films it was built for, and a small film is nobody's first job there.
 */
export function partnerEdge(s: GameState, d: Distributor, f: Film, r: number): number {
  const E = BAL.distribution.edge;
  const proof = provenAt(s, d, f.genre).proof * E.proof;
  if (d.kind === 'major') return proof + (minor(f) ? -E.minor : f.scope === 'epic' ? E.epic : 0);
  // The same skill is worth more on a film too small for television. A specialist knows every one of the people who might come.
  const small = f.scope === 'contained' ? 1.6 : f.scope === 'moderate' ? 1.35 : 1;
  const x = proof + calling(d, f) * E.calling * small + acclaimed(d, f) * E.acclaim * small + (!d.regions.includes(0) && r !== 0 ? E.abroad : 0);
  return Math.min(E.most, x);
}
