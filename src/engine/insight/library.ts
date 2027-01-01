import { filmProfit, isOut, outWeek, sum } from '../core';
import type { Film, GameState } from '../types';
import { distinction } from './distinctions';

/** The studio's own films as a list that can be put in any order. Worked out from the films when asked for, and never stored. */
export type Standing = 'playing' | 'ended' | 'home' | 'shelved';
export interface Row {
  f: Film;
  status: Standing;
  /** When it came out. Null for a film nobody has been shown. */
  week: number | null;
  /** FilmIndex, out of 10. Null until the public has voted. */
  audience: number | null;
  /** CriticWire, percent. */
  critics: number | null;
  /** Everything taken in theatres so far. Null when it never played in one, which is not the same as taking nothing. */
  gross: number | null;
  /** What a digital service paid for it, as a premiere or for its first years at home. Never part of a gross. */
  licence: number;
  /** Received less spent, to date. */
  profit: number;
  word: string | null;
}
const statusOf = (f: Film): Standing => (f.stage === 'shelved' ? 'shelved' : f.digitalOnly ? 'home' : f.stage === 'released' ? 'playing' : 'ended');
export function filmography(s: GameState): Row[] {
  return Object.values(s.films)
    .filter((f) => f.studioId === s.playerId && (isOut(f) || f.digitalOnly || f.stage === 'shelved'))
    .map((f) => {
      const status = statusOf(f);
      return {
        f, status,
        week: status === 'shelved' ? null : outWeek(f),
        audience: f.reception?.votes ? f.reception.audience : null,
        critics: f.reception ? f.reception.critics : null,
        gross: f.release?.weeks.length ? sum(f.gross) : null,
        licence: f.window?.price ?? 0,
        profit: Math.round(filmProfit(f)),
        word: distinction(s, f),
      };
    });
}
export type Order = 'week' | 'title' | 'gross' | 'profit' | 'audience' | 'critics';
/** Anything without a figure goes last in both directions. Two films level on one figure stay in the order they came out, newest first. */
export function inOrder(rows: Row[], by: Order, up: boolean): Row[] {
  const d = up ? 1 : -1;
  const later = (a: Row, b: Row) => (b.week ?? -1e9) - (a.week ?? -1e9) || b.f.id - a.f.id;
  if (by === 'title') return rows.slice().sort((a, b) => a.f.title.localeCompare(b.f.title) * d || later(a, b));
  return rows.slice().sort((a, b) => {
    const [x, y] = [a[by], b[by]];
    if (x === null || y === null) return x === y ? later(a, b) : x === null ? 1 : -1;
    return (x - y) * d || later(a, b);
  });
}
export interface Wanted { q: string; genre: string; theme: string; from: number; to: number; series: number; director: number; status: '' | Standing }
export const ANY: Wanted = { q: '', genre: '', theme: '', from: 0, to: 0, series: 0, director: 0, status: '' };
/** `year` reads a week as the year printed on the page. */
export function only(s: GameState, rows: Row[], w: Wanted, year: (week: number) => number): Row[] {
  const q = w.q.trim().toLowerCase();
  return rows.filter(({ f, status, week }) => {
    if (w.status && status !== w.status) return false;
    if (w.genre && f.genre !== w.genre && f.genre2 !== w.genre) return false;
    if (w.theme && f.theme !== w.theme && f.theme2 !== w.theme) return false;
    if (w.director && f.directorId !== w.director) return false;
    if (w.series && (w.series < 0 ? f.franchiseId !== null : f.franchiseId !== w.series && f.crossId !== w.series)) return false;
    if ((w.from || w.to) && (week === null || (w.from && year(week) < w.from) || (w.to && year(week) > w.to))) return false;
    if (!q) return true;
    const people = [f.directorId, f.script.writerId, ...f.characters.map((c) => c.actorId)];
    return f.title.toLowerCase().includes(q) || people.some((id) => id !== null && s.talent[id]?.name.toLowerCase().includes(q)) || [f.franchiseId, f.crossId].some((id) => id !== null && s.franchises[id]?.name.toLowerCase().includes(q));
  });
}
