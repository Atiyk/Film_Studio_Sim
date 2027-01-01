import { WINDOWS, weekOfYear } from '../config/calendar';
import { activeFilms } from '../core';
import { clashes, isTentpole } from '../systems/distribution';
import type { Film, GameState } from '../types';
import { earliestOpening, readyWeek } from './ready';

/** A year on one line: what every film of the studio is doing and what everybody else has announced. Nothing on it is a guess at money. */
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
  seasons: Season[];
  rivals: RivalDate[];
}
/** Which of the other studios' dates to show. `near` is the handful that matter to the films in work. */
export type RivalShow = 'near' | 'big' | 'all' | 'none';
export const EARLIEST = -YEAR;
export const LATEST = YEAR * 2;
/** `at`: weeks from today to the left edge, which can be up to a year back or two ahead. */
export function wall(s: GameState, at = 0, show: RivalShow = 'near'): Wall {
  const from = s.week + Math.max(EARLIEST, Math.min(LATEST, at));
  const to = from + YEAR;
  const mine = activeFilms(s).filter((f) => f.studioId === s.playerId && f.stage !== 'held');
  const unopened = mine.filter((f) => f.stage !== 'released');
  const rows = mine.map((f) => ({ f, bars: stages(s, f) }));
  // Finished runs are part of a year that has passed.
  if (from < s.week) for (const f of Object.values(s.films)) if (f.studioId === s.playerId && f.stage === 'library' && f.release?.weeks.length) rows.push({ f, bars: [{ kind: 'run', from: f.release.week, to: f.release.week + f.release.weeks.length, label: 'In theatres' }] });
  const seasons: Season[] = [];
  for (const x of WINDOWS) {
    // Two years of each season cover any fifty-two weeks.
    const first = from - (weekOfYear(from) - 1);
    for (const year of [first, first + 52]) {
      const [a, b] = [Math.max(from, year + x.from - 1), Math.min(to, year + x.to)];
      if (b > a) seasons.push({ id: `${x.id}${year}`, name: x.name, from: a, to: b, suits: unopened.filter((f) => (x.boosts[f.genre] ?? 0) + (x.boosts[f.theme] ?? 0) > 0) });
    }
  }
  const rivals: RivalDate[] = [];
  for (const g of activeFilms(s)) {
    if (show === 'none' || g.studioId === s.playerId || g.stage !== 'scheduled' || !g.release || g.release.week < from || g.release.week >= to) continue;
    const same = show === 'big' ? undefined : unopened.find((f) => clashes(s, f, g) === 'same');
    if (same) rivals.push({ film: g, week: g.release.week, why: unopened.length > 1 ? `same crowd as ${same.title}` : 'same crowd as yours' });
    else if (isTentpole(s, g)) rivals.push({ film: g, week: g.release.week, why: 'tentpole' });
    else if (show === 'all') rivals.push({ film: g, week: g.release.week, why: s.studios[g.studioId]!.name });
  }
  const near = (r: RivalDate) => Math.min(99, ...unopened.map((f) => Math.abs((f.release?.week ?? earliestOpening(s, f)) - r.week)));
  const kept = rivals.sort((a, b) => Number(a.why === 'tentpole') - Number(b.why === 'tentpole') || near(a) - near(b) || a.film.id - b.film.id).slice(0, show === 'near' ? 6 : 40);
  return {
    from, to, films: rows.filter((x) => at === 0 || x.bars.some((b) => b.to > from && b.from < to)),
    seasons: seasons.sort((a, b) => a.from - b.from), rivals: kept.sort((a, b) => a.week - b.week || a.film.id - b.film.id),
  };
}
