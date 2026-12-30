import { BAL } from '../config/balance';
import { activeFilms, sum } from '../core';
import { clamp } from '../rng';
import type { Film, GameState } from '../types';
import { latent } from './boxoffice';
import { genreIdx, overlap, sameness, segmentAppeal, weekMemo } from './filmmath';

interface Seen {
  id: number;
  tag: Parameters<typeof overlap>[0];
  weight: number;
  regions: boolean[];
}
/** What audiences have lately been given, and will be given soon: how good it was, how many saw it, how long ago, and where it played. */
function served(s: GameState): Seen[] {
  if (weekMemo.on && weekMemo.served) return weekMemo.served as Seen[];
  const R = BAL.boxOffice.room;
  const out: Seen[] = [];
  const add = (f: Film, weight: number) => {
    if (weight < 0.02) return;
    out.push({ id: f.id, tag: { seg: segmentAppeal(f), genre: f.genre, genre2: f.genre2, theme: f.theme, theme2: f.theme2 }, weight, regions: f.gross.map((_, r) => f.release!.bookings.some((b) => b.region === r)) });
  };
  for (const y of recentFilms(s, R.memory * 3)) {
    const age = s.week - y.release!.week;
    // A film nobody liked, or nobody saw, leaves people wanting. It does not count as having been given.
    add(y, clamp(((y.reception?.audience ?? 5) - 5) / 2.2, 0.08, 1.2) * clamp(Math.log10(Math.max(1, sum(y.gross)) / 1.5e6) / 2.2, 0, 1.15) * Math.exp(-age / R.memory));
  }
  for (const f of activeFilms(s)) if (f.stage === 'scheduled' && f.release && f.release.week - s.week <= 10) add(f, clamp(Math.log10(Math.max(1, f.budget.physical) / 1e6) / 2.4, 0.05, 1) * 0.35);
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
/**
 * The advantage of filling a gap: 1 when people have plenty like this already, more when they have been left wanting. Judged on the
 * film's main genre and theme and on the people it appeals to, against everything they were offered, so a borrowed second theme earns
 * nothing and one audience is counted once. What they would like to see sets how much is enough, so an empty corner nobody cares for is no
 * opportunity, and a kind of film people love can be short of supply with several in theatres. An event for everybody is not serving a niche.
 */
export function roomFor(s: GameState, f: Film, r: number, seg = segmentAppeal(f)): number {
  const R = BAL.boxOffice.room;
  const key = `${f.id}|${r}`;
  const kept = weekMemo.on ? weekMemo.room.get(key) : undefined;
  if (kept !== undefined) return kept;
  const me = { seg, genre: f.genre, genre2: null, theme: f.theme, theme2: null };
  // The record begins in Year 1. Audiences did not: until it fills up, assume they were given what they usually are.
  let supply = R.usual[genreIdx(f.genre)]! * Math.exp(-s.week / R.memory);
  for (const g of served(s)) {
    if (g.id === f.id || !g.regions[r] || !kin(me, g.tag)) continue;
    const o = clamp((overlap(me, g.tag) - 0.45) / 0.5, 0, 1);
    if (o > 0) supply += o * o * g.weight;
  }
  const enough = R.usual[genreIdx(f.genre)]! * clamp(latent(s, f, r), 0.3, 1.7) ** R.want;
  const v = 1 + R.gain[f.scope] * clamp(1 - supply / enough, 0, 1) ** 1.3;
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
/** The raw supply figure, for calibration only. */
export function supplyOf(s: GameState, f: Film, r: number): number {
  const me = { seg: segmentAppeal(f), genre: f.genre, genre2: null, theme: f.theme, theme2: null };
  return sum(served(s).filter((g) => g.id !== f.id && g.regions[r]).map((g) => clamp((overlap(me, g.tag) - 0.45) / 0.5, 0, 1) ** 2 * g.weight));
}
