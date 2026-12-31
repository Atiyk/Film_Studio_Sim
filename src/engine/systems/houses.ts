import type { Genre } from '../config/genres';
import { filmProfit, libraryLeft, sum } from '../core';
import { clamp } from '../rng';
import type { Distributor, Film, GameState } from '../types';
import { weekMemo } from './filmmath';

/**
 * What each distributor has really released, read from the films themselves. At the start of Year 1 this holds only the releases of the shared
 * starting world. A company's taste is known from the day it opens. A track record has to be earned.
 */
export interface Outing {
  film: Film;
  /** It left the company with more than it put in. */
  worked: boolean;
}
export type Houses = Map<number, Map<Genre, Outing[]>>;
export function houses(s: GameState): Houses {
  if (weekMemo.on && weekMemo.houses) return weekMemo.houses as Houses;
  const arms = new Map(Object.values(s.distributors).filter((d) => d.studioId !== null).map((d) => [d.studioId!, d.id]));
  const out: Houses = new Map();
  const add = (d: number, film: Film, worked: boolean) => {
    let by = out.get(d);
    if (!by) out.set(d, (by = new Map()));
    const list = by.get(film.genre);
    if (list) list.push({ film, worked });
    else by.set(film.genre, [{ film, worked }]);
  };
  for (const f of Object.values(s.films)) {
    if (f.stage !== 'library' || !f.release || f.digitalOnly || sum(f.gross) <= 0) continue;
    for (const k of f.deals) add(k.distributorId, f, k.receipts - k.marketingSpent - k.paidToProducer > 0);
    // A studio with its own arm releases its own films, and learns from those just the same.
    const arm = arms.get(f.studioId);
    if (arm !== undefined && !f.deals.length) add(arm, f, filmProfit(f) + libraryLeft(f) > 0);
  }
  if (weekMemo.on) weekMemo.houses = out;
  return out;
}
export interface Craftsmanship {
  films: number;
  worked: number;
  /** How well proven the company is at this kind of film, 0 to 1. Nothing until there are results, and nothing for a long run of failures. */
  proof: number;
}
/** How a company has done with films of one genre over the past ten years. Recent ones count for more. */
export function provenAt(s: GameState, d: Pick<Distributor, 'id'>, genre: Genre): Craftsmanship {
  const key = `${d.id}|${genre}`;
  const kept = weekMemo.on ? weekMemo.proven.get(key) : undefined;
  if (kept) return kept as Craftsmanship;
  const list = (houses(s).get(d.id)?.get(genre) ?? []).filter((x) => s.week - x.film.release!.week < 520);
  let good = 0;
  let all = 0;
  for (const x of list) {
    const w = Math.exp(-(s.week - x.film.release!.week) / 260);
    all += w;
    if (x.worked) good += w;
  }
  // Working on a lot of them is not enough: more have to have paid than not.
  const v: Craftsmanship = { films: list.length, worked: list.filter((x) => x.worked).length, proof: all > 0 ? (1 - Math.exp(-all / 4)) * clamp((good / all - 0.3) / 0.45, 0, 1) : 0 };
  if (weekMemo.on) weekMemo.proven.set(key, v);
  return v;
}
