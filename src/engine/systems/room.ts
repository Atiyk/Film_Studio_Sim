import { BAL } from '../config/balance';
import { activeFilms, sum } from '../core';
import { clamp } from '../rng';
import type { Film, GameState } from '../types';
import { USUAL_TICKETS } from '../config/demand';
import { REGIONS } from '../config/regions';
import { latent } from './boxoffice';
import { genreIdx, overlap, sameness, segmentAppeal, weekMemo } from './filmmath';

interface Seen {
  id: number;
  tag: Parameters<typeof overlap>[0];
  /** Tickets sold or expected in each region, weighed by how well it was liked and how long ago it was. */
  tickets: number[];
}
/** What audiences have lately been given, and will be given soon: how good it was, how many saw it, how long ago, and where it played. */
function served(s: GameState): Seen[] {
  if (weekMemo.on && weekMemo.served) return weekMemo.served as Seen[];
  const R = BAL.boxOffice.room;
  const out: Seen[] = [];
  const add = (f: Film, tickets: number[]) => {
    if (sum(tickets) < 1000) return;
    out.push({ id: f.id, tag: { seg: segmentAppeal(f), genre: f.genre, genre2: f.genre2, theme: f.theme, theme2: f.theme2 }, tickets });
  };
  for (const y of recentFilms(s, R.memory * 3)) {
    // A film nobody liked, or nobody saw, leaves people wanting. It does not count as having been given.
    const k = clamp(0.5 + ((y.reception?.audience ?? 6) - 5) / 4, 0.25, 1.2) * Math.exp(-(s.week - y.release!.week) / R.memory);
    add(y, y.gross.map((x, r) => (x / REGIONS[r]!.ticketPrice) * k));
  }
  // What is dated for the next weeks counts in part. People have seen the posters.
  for (const f of activeFilms(s)) if (f.stage === 'scheduled' && f.release && f.release.week - s.week <= 10) add(f, REGIONS.map((x, r) => (f.release!.bookings.some((b) => b.region === r) ? (f.budget.physical + f.budget.post) * R.dated * (x.weeklyOccasions / REGIONS[0]!.weeklyOccasions) : 0)));
  if (weekMemo.on) weekMemo.served = out;
  return out;
}
/** Every film but the ones that opened too long ago for anybody to remember. A long game has thousands of those, so this looks once a week. */
function notLongGone(s: GameState): Film[] {
  if (weekMemo.on && weekMemo.recent) return weekMemo.recent;
  const most = Math.max(BAL.boxOffice.room.memory * 3, BAL.marketing.echo.memory * 4);
  const out = Object.values(s.films).filter((f) => !(f.release && f.release.weeks.length > 0 && s.week - f.release.week >= most));
  if (weekMemo.on) weekMemo.recent = out;
  return out;
}
function recentFilms(s: GameState, weeks: number): Film[] {
  const out: Film[] = [];
  for (const f of notLongGone(s)) {
    if (f.release && f.release.weeks.length > 0 && s.week - f.release.week < weeks) out.push(f);
  }
  return out;
}
/** Tickets a region's audience has had of this kind of film lately, each film counted by how much it is the same evening out. */
function had(s: GameState, f: Film, r: number, seg: number[]): number {
  const me = { seg, genre: f.genre, genre2: null, theme: f.theme, theme2: null };
  let n = 0;
  for (const g of served(s)) {
    const t = g.tickets[r]!;
    if (g.id === f.id || t <= 0 || !kin(me, g.tag)) continue;
    const o = clamp((overlap(me, g.tag) - 0.45) / 0.5, 0, 1);
    if (o > 0) n += o * o * t;
  }
  return n;
}
/** The same in tickets that would leave people satisfied. More for a kind of film they are keen on, less for one they are not. */
function wanted(s: GameState, f: Film, r: number): number {
  return USUAL_TICKETS[f.genre] * (REGIONS[r]!.weeklyOccasions / REGIONS[0]!.weeklyOccasions) * clamp(latent(s, f, r) / BAL.boxOffice.room.even[genreIdx(f.genre)]!, 0.3, 1.7) ** BAL.boxOffice.room.want;
}
/**
 * The advantage of filling a gap: 1 when people have plenty like this already, more when they have been left wanting. This is the only place a shortage
 * counts. It is worked out in tickets, not in films: twenty small films nobody saw leave as many people waiting as none at all, and one film the whole
 * country went to fills a year. Two things limit it. A film cannot reach more than a share of its own audience this way (`gain`), and it cannot serve more
 * people than are waiting, so a rare kind of film with a small following stays small however rare it is.
 */
export function roomFor(s: GameState, f: Film, r: number, seg = segmentAppeal(f), own = Infinity): number {
  const R = BAL.boxOffice.room;
  const key = `${f.id}|${r}`;
  const kept = weekMemo.on ? weekMemo.room.get(key) : undefined;
  if (kept !== undefined) return kept;
  const enough = wanted(s, f, r);
  // The record begins in Year 1. Audiences did not: until it fills up, assume they were given what they usually are.
  const supply = had(s, f, r, seg) + USUAL_TICKETS[f.genre] * (REGIONS[r]!.weeklyOccasions / REGIONS[0]!.weeklyOccasions) * Math.exp(-s.week / R.memory);
  const waiting = Math.max(0, enough - supply);
  // How many are waiting decides it first, and only then how short of films they are.
  const many = waiting / (waiting + (R.crowd * REGIONS[r]!.weeklyOccasions) / REGIONS[0]!.weeklyOccasions);
  const v = 1 + Math.min(R.gain[f.scope] * many * clamp(waiting / enough, 0, 1) ** 0.9, own > 0 ? waiting / R.turn / own : 0);
  if (weekMemo.on) weekMemo.room.set(key, v);
  return v;
}
interface Echo { film: Film; seg: number[]; seen: number; fresh: number }
/** The films of the last few years with how widely each was seen and how fresh it still is. Asked for by every film with a campaign, so it is worked out once a week. */
function echoes(s: GameState): Echo[] {
  if (weekMemo.on && weekMemo.echoes) return weekMemo.echoes as Echo[];
  const E = BAL.marketing.echo;
  const out = recentFilms(s, E.memory * 4).map((film) => ({ film, seg: segmentAppeal(film), seen: clamp(Math.log10(Math.max(1, sum(film.gross)) / 1.5e6) / 2.2, 0, 1), fresh: Math.exp(-(s.week - film.release!.week) / E.memory) }));
  if (weekMemo.on) weekMemo.echoes = out;
  return out;
}
/**
 * How much audiences have lately had of this very film: near-copies of it, by anyone, weighed by how recent they were and how many people
 * went. A studio's own followers saw its last one whether or not anyone else did. Films that share a genre and little else count for
 * nothing, so a specialist who varies the story and leaves some air between films pays nothing here.
 */
export function sated(s: GameState, f: Film): number {
  const E = BAL.marketing.echo;
  const key = `${f.id}|same`;
  const kept = weekMemo.on ? weekMemo.room.get(key) : undefined;
  if (kept !== undefined) return kept;
  const seg = segmentAppeal(f);
  let n = 0;
  for (const { film: g, seg: other, seen, fresh } of echoes(s)) {
    // A series spends its own appetite. It is not counted twice.
    if (g.id === f.id || (f.franchiseId !== null && g.franchiseId === f.franchiseId)) continue;
    if (g.genre !== f.genre && g.theme !== f.theme && g.genre2 !== f.genre && g.genre !== f.genre2) continue;
    const near = clamp((sameness(f, g, seg, other) - E.from) / (1 - E.from), 0, 1);
    if (near <= 0) continue;
    n += near ** 1.4 * Math.max(seen, g.studioId === f.studioId ? E.own : 0) * fresh;
  }
  if (weekMemo.on) weekMemo.room.set(key, n);
  return n;
}
/** Films that share neither a genre nor a theme are never close enough to count. */
const kin = (a: Seen['tag'], b: Seen['tag']) => a.genre === b.genre || a.genre === b.genre2 || a.theme === b.theme || a.theme === b.theme2;
/** Supply and appetite in tickets, for calibration only. */
export const supplyOf = (s: GameState, f: Film, r: number): { had: number; wanted: number; latent: number } => ({ had: had(s, f, r, segmentAppeal(f)), wanted: wanted(s, f, r), latent: latent(s, f, r) });
