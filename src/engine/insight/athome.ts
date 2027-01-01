import { sum } from '../core';
import { HOME } from '../systems/digital';
import type { Film, GameState } from '../types';

export interface AtHome {
  f: Film;
  /** FilmIndex votes that came in during the last weeks counted. It is not a number of viewers, which no service gives out. */
  fresh: number;
  /** How many of those weeks it has been at home for. */
  weeks: number;
  from: number;
  way: 'premiere' | 'theatres';
}
/** The films at home that people are voting on most, counted over the last four weeks. Everything here really came out, and nothing is estimated. */
export function atHome(s: GameState): AtHome[] {
  return Object.values(s.films)
    .filter((f) => f.home && f.home.from <= s.week && f.reception?.votes)
    .map((f) => ({ f, fresh: sum(f.home!.votes), weeks: Math.min(HOME.shown, f.home!.votes.length), from: f.home!.from, way: f.digitalOnly ? 'premiere' as const : 'theatres' as const }))
    .sort((a, b) => b.fresh - a.fresh || a.f.id - b.f.id);
}
