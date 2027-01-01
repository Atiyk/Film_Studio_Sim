import { WINDOWS, weekOfYear } from '../config/calendar';
import { activeFilms } from '../core';
import { clashes, isTentpole } from '../systems/distribution';
import type { Film, GameState } from '../types';
import { type Rivalry, rivalry } from './dates';
import { earliestOpening, readyWeek } from './ready';

/** A year on one line: what every film of the studio is doing and what everybody else has announced. Nothing on it is a guess at money. */
export const YEAR = 52;
/** How far ahead the calendar looks. Choosing one changes what is drawn and nothing else. */
export const HORIZONS = [{ weeks: 8, label: '8 weeks' }, { weeks: 13, label: 'Quarter' }, { weeks: YEAR, label: 'Year' }] as const;
export interface Bar {
  kind: 'write' | 'prep' | 'shoot' | 'edit' | 'sell' | 'run' | 'pencil';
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
  // Only a wish so far. It stands apart from a date anyone has been promised.
  if (!f.release && f.pencil !== undefined) out.push({ kind: 'pencil', from: f.pencil, to: f.pencil + 1, label: 'Hoped for', est: true });
  if (f.release) {
    const w = f.release.week;
    if (f.stage !== 'released') out.push({ kind: 'sell', from: Math.min(s.week, w - 1), to: w, label: 'Campaign', est: f.stage !== 'scheduled' });
    out.push({ kind: 'run', from: w, to: Math.max(w + 1, ...f.release.bookings.map((b) => (b.closed ? 0 : b.until))), label: 'In theatres', est: f.stage !== 'released' });
  }
  return out;
}
export interface RivalDate { film: Film; week: number; /** Why it is on the wall. */ why: string; /** How it competes with the film of the player's it lands beside, if it lands beside one. */ kinds: Rivalry[]; near: Film | null }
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
/** When a film of the player's would open: its date, the week it is hoped for, or the first it could. */
const dateOf = (s: GameState, f: Film): number => f.release?.week ?? f.pencil ?? earliestOpening(s, f);
/** Weeks either side of an opening in which another film is worth a word. */
const BESIDE = 3;
/** `at`: weeks from today to the left edge, which can be up to a year back or two ahead. */
export function wall(s: GameState, at = 0, show: RivalShow = 'near', span: number = YEAR): Wall {
  const from = s.week + Math.max(EARLIEST, Math.min(LATEST, at));
  const to = from + span;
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
    const week = g.release.week;
    const big = isTentpole(s, g);
    if (show === 'big' && !big) continue;
    // Measured against the film of yours it lands beside, so that a warning is always about one of them.
    const beside = unopened.filter((f) => Math.abs(dateOf(s, f) - week) <= BESIDE).map((f) => ({ f, kinds: rivalry(s, f, g) })).sort((a, b) => Number(b.kinds.includes('audience')) - Number(a.kinds.includes('audience')) || Math.abs(dateOf(s, a.f) - week) - Math.abs(dateOf(s, b.f) - week) || a.f.id - b.f.id)[0];
    const kinds = beside?.kinds ?? [];
    const presses = kinds.some((k) => k !== 'limited');
    if (!same && !big && !presses && show !== 'all') continue;
    const whose = unopened.length > 1 ? beside?.f.title : 'yours';
    const why = beside && (presses || !big) ? `${kinds.length > 1 ? 'same audience and theatres as' : kinds[0] === 'audience' ? 'same audience as' : kinds[0] === 'screens' ? 'wants the same theatres as' : 'little overlap with'} ${whose}` : big ? 'tentpole' : same ? 'same audience, at another time' : s.studios[g.studioId]!.name;
    rivals.push({ film: g, week, why, kinds, near: beside?.f ?? null });
  }
  const near = (r: RivalDate) => Math.min(99, ...unopened.map((f) => Math.abs(dateOf(s, f) - r.week)));
  const kept = rivals.sort((a, b) => Number(!a.near) - Number(!b.near) || near(a) - near(b) || a.film.id - b.film.id).slice(0, show === 'near' ? 6 : 40);
  return {
    from, to, films: rows.filter((x) => at === 0 || x.bars.some((b) => b.to > from && b.from < to)),
    seasons: seasons.sort((a, b) => a.from - b.from), rivals: kept.sort((a, b) => a.week - b.week || a.film.id - b.film.id),
  };
}
