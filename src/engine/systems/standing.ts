import { filmCost, filmProfit, filmsOf, libraryLeft, sum } from '../core';
import { clamp } from '../rng';
import type { Film, GameState } from '../types';
import { weekMemo } from './filmmath';

/**
 * What a studio's finished films say about whether its next one will pay. Read from the films themselves, so it can neither be bought nor awarded. It is
 * a commercial record and nothing else: reviews, prizes and famous friends do not count toward it, and it promises nothing about the film on the table.
 */
export interface Standing {
  films: number;
  paid: number;
  /** How far partners can rely on it, 0 to 1. Nothing for a new studio, and nothing for a long run of losses. */
  proof: number;
  /** The largest audience one of its films that paid has found, in dollars of tickets. */
  reach: number;
}
const paidOff = (f: Film) => filmProfit(f) + libraryLeft(f) > filmCost(f) * 0.05;
export function standingOf(s: GameState, studioId: number, genre?: Film['genre']): Standing {
  const key = `${studioId}|standing|${genre ?? ''}`;
  const kept = weekMemo.on ? weekMemo.proven.get(key) : undefined;
  if (kept) return kept as Standing;
  const out: Standing = { films: 0, paid: 0, proof: 0, reach: 0 };
  let good = 0;
  let all = 0;
  for (const f of filmsOf(s, studioId)) {
    if (f.stage !== 'library' || !f.release || f.digitalOnly || s.week - f.release.week > 520) continue;
    // A record in one kind of film says something about another, and less than one of its own.
    const w = Math.exp(-(s.week - f.release.week) / 200) * (genre && f.genre !== genre && f.genre2 !== genre ? 0.6 : 1);
    out.films++;
    all += w;
    if (!paidOff(f)) continue;
    out.paid++;
    good += w;
    out.reach = Math.max(out.reach, sum(f.gross));
  }
  out.proof = all > 0 ? Math.round((1 - Math.exp(-all / 2.2)) * clamp((good / all - 0.25) / 0.45, 0, 1) * 1000) / 1000 : 0;
  if (weekMemo.on) weekMemo.proven.set(key, out);
  return out;
}
/** The same in words, for the people who deal with the studio. */
export const standingWord = (x: Standing): string => (x.films === 0 ? 'No record yet' : x.proof >= 0.6 ? 'Proven' : x.proof >= 0.3 ? 'Promising' : x.proof > 0.08 ? 'Mixed' : x.films < 3 ? 'Too early to say' : 'Weak');
