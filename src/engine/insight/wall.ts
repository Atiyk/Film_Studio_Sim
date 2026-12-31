import { WINDOWS, weekOfYear } from '../config/calendar';
import { activeFilms } from '../core';
import { capacity } from '../systems/departments';
import { clashes, isTentpole } from '../systems/distribution';
import type { Film, GameState } from '../types';
import { outlook } from './finance';
import { earliestOpening, readyWeek, SMALL_SHOOT_WEEKS } from './ready';

/** The next year on one line: what every film is doing, what is empty, what everybody else has announced and what it leaves in the bank. */
export const YEAR = 52;
export interface Bar {
  kind: 'write' | 'prep' | 'shoot' | 'edit' | 'sell' | 'run';
  from: number;
  to: number;
  label: string;
  /** Nobody has committed to it yet. */
  est?: boolean;
}
/** What a film has in front of it, from its own dates. The parts nobody has booked yet are marked as plans. */
export function stages(s: GameState, f: Film): Bar[] {
  const { preWeeks, shootWeeks, postWeeks } = f.plan;
  const out: Bar[] = [];
  const early = f.stage === 'concept' || f.stage === 'writing';
  const est = early || f.stage === 'packaging';
  const cutBy = readyWeek(s, f);
  const start = early ? cutBy - postWeeks - shootWeeks : f.plan.start;
  if (f.stage === 'writing') out.push({ kind: 'write', from: s.week, to: s.week + Math.max(1, f.weeksLeft), label: f.revision ? 'Revision' : 'Script' });
  if (est || f.stage === 'preproduction') out.push({ kind: 'prep', from: est ? start - preWeeks : Math.min(s.week, start - 1), to: start, label: 'Prep', est });
  if (est || f.stage === 'preproduction' || f.stage === 'shooting') out.push({ kind: 'shoot', from: start, to: f.stage === 'shooting' ? s.week + Math.max(1, f.weeksLeft) : start + shootWeeks, label: 'Shoot', est });
  const cut = f.stage === 'shooting' ? s.week + f.weeksLeft : f.stage === 'post' ? s.week - Math.max(0, postWeeks - f.weeksLeft) : start + shootWeeks;
  if (est || ['preproduction', 'shooting', 'post'].includes(f.stage)) out.push({ kind: 'edit', from: cut, to: f.stage === 'post' ? s.week + Math.max(1, f.weeksLeft) : cut + postWeeks, label: 'Edit', est: est || f.stage !== 'post' });
  if (f.release) {
    const w = f.release.week;
    if (f.stage !== 'released') out.push({ kind: 'sell', from: Math.min(s.week, w - 1), to: w, label: 'Campaign', est: f.stage !== 'scheduled' });
    out.push({ kind: 'run', from: w, to: Math.max(w + 1, ...f.release.bookings.map((b) => (b.closed ? 0 : b.until))), label: 'In theatres', est: f.stage !== 'released' });
  }
  return out;
}
export interface RivalDate { film: Film; week: number; /** Why it is on the wall. */ why: string }
export interface Season { id: string; name: string; from: number; to: number; /** Films of the player's that it suits. */ suits: Film[] }
export interface Wall {
  from: number;
  to: number;
  films: { f: Film; bars: Bar[] }[];
  /** Films the studio could look after and does not have. */
  empty: number;
  /** When a small film started now could be shooting. */
  shootBy: number;
  seasons: Season[];
  rivals: RivalDate[];
  cash: { week: number; cash: number }[];
  low: { week: number; cash: number };
}
export function wall(s: GameState): Wall {
  const [from, to] = [s.week, s.week + YEAR];
  const mine = activeFilms(s).filter((f) => f.studioId === s.playerId && f.stage !== 'held');
  const working = mine.filter((f) => !['finished', 'scheduled', 'released'].includes(f.stage)).length;
  const unopened = mine.filter((f) => f.stage !== 'released');
  const seasons: Season[] = [];
  for (const x of WINDOWS) {
    // Two years of each season cover any fifty-two weeks.
    const first = s.week - (weekOfYear(s.week) - 1);
    for (const year of [first, first + 52]) {
      const [a, b] = [Math.max(from, year + x.from - 1), Math.min(to, year + x.to)];
      if (b > a) seasons.push({ id: `${x.id}${year}`, name: x.name, from: a, to: b, suits: unopened.filter((f) => (x.boosts[f.genre] ?? 0) + (x.boosts[f.theme] ?? 0) > 0) });
    }
  }
  const rivals: RivalDate[] = [];
  for (const g of activeFilms(s)) {
    if (g.studioId === s.playerId || g.stage !== 'scheduled' || !g.release || g.release.week < from || g.release.week >= to) continue;
    const same = unopened.find((f) => clashes(s, f, g) === 'same');
    if (same) rivals.push({ film: g, week: g.release.week, why: unopened.length > 1 ? `same crowd as ${same.title}` : 'same crowd as yours' });
    else if (isTentpole(s, g)) rivals.push({ film: g, week: g.release.week, why: 'tentpole' });
  }
  const near = (r: RivalDate) => Math.min(99, ...unopened.map((f) => Math.abs((f.release?.week ?? earliestOpening(s, f)) - r.week)));
  const kept = rivals.sort((a, b) => Number(a.why === 'tentpole') - Number(b.why === 'tentpole') || near(a) - near(b) || a.film.id - b.film.id).slice(0, 6);
  const h = outlook(s, YEAR);
  return {
    from, to, films: mine.map((f) => ({ f, bars: stages(s, f) })), empty: Math.max(0, capacity(s) - working), shootBy: s.week + SMALL_SHOOT_WEEKS,
    seasons: seasons.sort((a, b) => a.from - b.from), rivals: kept.sort((a, b) => a.week - b.week || a.film.id - b.film.id), cash: h.points, low: h.low,
  };
}
