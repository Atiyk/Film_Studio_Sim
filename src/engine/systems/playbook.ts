import type { Genre } from '../config/genres';
import { weekOfYear } from '../config/calendar';
import { activeFilms } from '../core';
import { clamp } from '../rng';
import type { Film, GameState, Studio } from '../types';

/**
 * What kind of company a rival is, and so what it tends to go after. It is read from what the company already is: its taste, its size, how much it likes a series, where
 * it is and what it makes. A plan leans on choices the company was going to weigh anyway. It is never a rule, it pays for nothing, and it has nothing to do with how good
 * the company is at any of it, which is its own skill and the difficulty.
 */
export type Plan = 'franchise' | 'broad' | 'prestige' | 'genre' | 'climber' | 'abroad';
interface Play {
  /** One plain line for the studio's page. */
  note: string;
  /** How much an audience nobody is serving counts for, how much its own results do, and how unwilling it is to have two films of one kind in the works. */
  gap: number; record: number; spread: number;
  /** How readily it makes another chapter, and the odds that a new film is planned well above its usual size, when its results have earned that. */
  series: number; reach: number;
  cast: { balanced: number; craft: number; stars: number; discovery: number };
  /** How many more small films it means for people at home. */
  home: number;
  /** Weeks of the year its larger films are aimed at, and how much they are preferred. */
  season: [from: number, to: number, pull: number][];
}
export const PLANS: Record<Plan, Play> = {
  franchise: { note: 'Builds its year around series and event films, and opens them in the busiest weeks.', gap: 0.8, record: 1, spread: 0.25, series: 1.3, reach: 0.2, cast: { balanced: 1, craft: 0.6, stars: 1.5, discovery: 0.5 }, home: 0.6, season: [[18, 30, 0.14], [45, 52, 0.12]] },
  broad: { note: 'Makes something for everybody, and looks for the audience nobody else is serving.', gap: 1.5, record: 0.9, spread: 0.8, series: 1, reach: 0.12, cast: { balanced: 1.2, craft: 0.9, stars: 1.2, discovery: 0.7 }, home: 0.8, season: [] },
  prestige: { note: 'Backs filmmakers and serious material, and saves its best for the end of the year.', gap: 0.5, record: 0.8, spread: 0.1, series: 0.6, reach: 0.08, cast: { balanced: 0.9, craft: 1.9, stars: 0.5, discovery: 1.2 }, home: 1, season: [[38, 51, 0.12]] },
  genre: { note: 'Stays with the kinds of film it knows, at prices that leave room for a miss.', gap: 0.7, record: 1.5, spread: 0.05, series: 1.15, reach: 0.06, cast: { balanced: 1, craft: 1.1, stars: 0.6, discovery: 1.9 }, home: 0.9, season: [[1, 12, 0.05], [34, 44, 0.08]] },
  climber: { note: 'Looks for gaps the larger companies leave, and makes a bigger film when the last ones have paid for it.', gap: 1.6, record: 1.2, spread: 0.5, series: 1, reach: 0.34, cast: { balanced: 1.2, craft: 1, stars: 1, discovery: 1.3 }, home: 1.1, season: [[1, 16, 0.06], [32, 44, 0.06]] },
  abroad: { note: 'Makes films for its own part of the world first, and sells them to theatres and services everywhere else.', gap: 1, record: 1.1, spread: 0.3, series: 1, reach: 0.12, cast: { balanced: 1, craft: 1.3, stars: 0.8, discovery: 1.4 }, home: 1.45, season: [] },
};
/** The plan a company follows. Nothing is stored: it is what its own figures say, so a company that has changed is read as what it has become. */
export function planOf(st: Studio): Plan | null {
  const ai = st.ai;
  if (!ai) return null;
  if (st.home !== 0) return 'abroad';
  const all = ai.genreBias.reduce((a, b) => a + b, 0) || 1;
  const sorted = ai.genreBias.slice().sort((a, b) => b - a);
  const focus = (sorted[0]! + sorted[1]! * 0.5) / all;
  if (ai.taste >= 0.8) return 'prestige';
  if (st.distributorId !== null && Math.exp(ai.base.budgetMu) >= 48e6 && ai.series >= 0.42 && ai.range[1] >= 150e6) return 'franchise';
  if (focus >= 0.52 || (st.distributorId !== null && ai.series >= 0.42)) return 'genre';
  return st.distributorId !== null ? 'broad' : 'climber';
}
export const playOf = (st: Studio): Play => PLANS[planOf(st) ?? 'climber'];
/** Less wish for another film of a kind it is already making, for a company that wants a bit of everything. */
export function crowdedSlate(s: GameState, st: Studio, genre: Genre): number {
  const list = activeFilms(s).filter((f) => f.studioId === st.id);
  return list.length < 3 ? 0 : clamp(list.filter((f) => f.genre === genre).length / list.length - 0.2, 0, 0.8) * playOf(st).spread;
}
/** How much more a company likes a week because it is when it opens films like this. */
export function seasonPull(st: Studio, f: Pick<Film, 'scope'>, week: number): number {
  if (!st.ai) return 1;
  const w = weekOfYear(week);
  let x = 1;
  for (const [from, to, pull] of playOf(st).season) if (w >= from && w <= to) x += pull * (f.scope === 'contained' ? 0.6 : 1);
  return x;
}
