import { clamp } from '../rng';
import type { Film } from '../types';

/**
 * What a book, a graphic novel or an old film brings with it. The people who already love it have heard of the new one and are curious, in proportion to how many
 * of them there are. They also know how it should be: a good film pleases them a little more than it pleases anybody else, and a poor one a good deal less.
 * The number is the one on the offer, so what was paid for is what arrives.
 */
const FAMILIAR = { pull: 0.17, known: 0.045, bar: 67, hold: 2.6 };
const loved = (f: Pick<Film, 'following'>): number => (f.following ?? 0) / 100;
/** Curiosity, in log-odds of interest. Films from before this was kept have what every adaptation had then. */
export const familiarPull = (f: Pick<Film, 'following' | 'source'>): number =>
  f.following === undefined ? (f.source === 'book' || f.source === 'graphic' || f.source === 'remake' ? 0.12 : 0) : loved(f) * FAMILIAR.pull;
/** Share of a region that knows of it before anybody has advertised. */
export const familiarName = (f: Pick<Film, 'following'>): number => loved(f) ** 1.5 * FAMILIAR.known;
/** Points on what audiences make of it: the readers compare. */
export const heldToSource = (f: Pick<Film, 'following' | 'craft'>): number => (f.craft ? loved(f) * clamp((f.craft.crowd - FAMILIAR.bar) / 14, -1, 0.4) * FAMILIAR.hold || 0 : 0);
