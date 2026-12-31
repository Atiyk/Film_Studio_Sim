import { GENRE_DEFS } from '../config/genres';
import { line, type LineKey } from '../config/lines';
import { REGIONS } from '../config/regions';
import { international, news, sum } from '../core';
import { anticipated } from '../insight/trades';
import { reportedBudget } from '../insight/market';
import type { Film, GameState, NewsItem } from '../types';
import { money } from './production';

/**
 * What the trade writes about films already in theatres, beyond their opening. Everything here is read from what anybody can look up: tickets, screens,
 * published scores with enough votes behind them, and budgets as reported. It says what happened and never why, never quotes anybody, and never
 * says what will happen next. Each angle on a film is written once.
 */
interface Story { bit: number; film: Film; key: LineKey; vars: Record<string, string | number>; kind: NewsItem['kind']; heat: number }
/** Bits of `Release.told`. 1, 2 and 4 belong to `systems/response.ts`. */
const TOLD = { cool: 8, warm: 16, hold: 32, wider: 64, abroad: 128, home: 256, series: 512, fades: 1024, few: 2048, score: 4096, against: 8192, loved: 16384, disliked: 32768 } as const;
const SOON = 65536;
/** Fewer votes than this and a score can still be a handful of friends. */
const ENOUGH = 2500;
/** At most this many stories a week, and this many about one film over its run. A quiet week prints none. */
const [A_WEEK, A_FILM] = [2, 3];
const pct = (x: number) => Math.round(Math.abs(x) * 100);
const count = (x: number) => x.toLocaleString('en-US');

/** Everything that could truthfully be written about one film this week. */
export function storiesOn(s: GameState, f: Film, running: Film[]): Story[] {
  const rel = f.release!;
  const rec = f.reception!;
  const n = rel.weeks.length;
  const now = rel.weeks[n - 1]!;
  const was = rel.weeks[n - 2];
  const [g, total] = [sum(now.gross), sum(f.gross)];
  const cost = reportedBudget(s, f);
  const judged = rec.votes >= ENOUGH;
  const score = rec.audience.toFixed(1);
  const out: Story[] = [];
  const say = (bit: number, key: LineKey, kind: NewsItem['kind'], heat: number, vars: Record<string, string | number> = {}) => {
    if (!((rel.told ?? 0) & bit)) out.push({ bit, film: f, key, kind, heat: heat * (0.6 + Math.min(1.6, total / 150e6)), vars: { film: f.title, studio: s.studios[f.studioId]!.name, money: money(total), critics: rec.critics, score, n, ...vars } });
  };
  // How it compares with the chapter before, on the first weekend: the one week both were seen in the same light.
  if (n === 1 && f.franchiseId !== null && rel.openingWeekend > 0) {
    const fr = s.franchises[f.franchiseId];
    const last = fr?.films.map((id) => s.films[id]).filter((x): x is Film => !!x?.release && x.id !== f.id && x.franchiseId === f.franchiseId && x.release.openingWeekend > 5e6).at(-1);
    const x = last ? rel.openingWeekend / last.release!.openingWeekend : 1;
    if (last && (x <= 0.65 || x >= 1.4)) say(TOLD.series, x < 1 ? 'seriesDown' : 'seriesUp', 'franchise', 1.5, { name: fr!.name, money: money(rel.openingWeekend), other: last.title, first: money(last.release!.openingWeekend) });
  }
  if (n === 1 && now.gross[0]! > 12e6 && now.gross[0]! > cost * 0.6) {
    const giant = running.find((x) => x !== f && x.release!.weeks.length === 1 && x.release!.weeks[0]!.gross[0]! > Math.max(50e6, now.gross[0]! * 2) && x.genre !== f.genre);
    if (giant) say(TOLD.against, 'against', 'hit', 1.2, { other: giant.title, money: money(now.gross[0]!), kind: GENRE_DEFS[f.genre].label.toLowerCase() });
  }
  if (n >= 2 && judged && total > 5e6) {
    if (rec.critics >= 74 && rec.audience <= 6.1) say(TOLD.cool, 'criticsOnly', 'flop', 1.1);
    if (rec.critics <= 46 && rec.audience >= 7.3) say(TOLD.warm, 'crowdOnly', 'hit', 1.2);
  }
  if (!was) return out;
  const change = g / Math.max(1, sum(was.gross)) - 1;
  const [screens, before] = [sum(now.screens), sum(was.screens)];
  if (n >= 3 && n <= 9 && g > 6e6 && change > -0.13 && change < 0.6 && screens < before * 1.08) say(TOLD.hold, change > 0.01 ? 'holdUp' : 'hold', 'hit', 1.3 + change * 2, { pct: pct(change) });
  if (rec.critics >= 82 && n >= 2 && n <= 5 && change < -0.55 && cost > 30e6 && screens > before * 0.7) say(TOLD.fades, 'fades', 'flop', 1.1, { pct: pct(change) });
  // Going wider, or trying to: only what the count of screens and tickets shows.
  const first = rel.weeks[0]!.screens[0]!;
  const [wide, near] = [now.screens[0]!, was.screens[0]!];
  if (first > 0 && first < 900 && wide > near * 1.6 && wide - near >= 200) {
    const up = now.gross[0]! / Math.max(1, was.gross[0]!) - 1;
    say(TOLD.wider, up > 0.4 ? 'widens' : 'widensWeak', up > 0.4 ? 'hit' : 'release', up > 0.4 || up < 0 ? 1.4 : 0.6, { from: count(near), to: count(wide), pct: pct(up), money: money(now.gross[0]!), first: money(was.gross[0]!) });
  }
  const abroad = international(f.gross) / Math.max(1, total);
  if (n >= 4 && total > 70e6 && f.gross[0]! > 1e6 && abroad > 0.72) {
    const r = f.gross.indexOf(Math.max(...f.gross.slice(1)));
    say(TOLD.abroad, 'traveled', 'hit', 0.8, { pct: Math.round(abroad * 100), region: REGIONS[r]!.name, first: money(f.gross[r]!) });
  }
  if (n >= 4 && total > 70e6 && abroad < 0.25 && now.screens.filter((x) => x > 0).length >= 4) say(TOLD.home, 'stayedHome', 'release', 1, { pct: Math.round((1 - abroad) * 100) });
  if (!judged) return out;
  const early = rec.history.find((p) => p.week > rel.week && p.audience > 0);
  if (n >= 4 && early && total > 15e6 && Math.abs(early.audience - rec.audience) >= 0.4) say(TOLD.score, early.audience > rec.audience ? 'scoreFalls' : 'scoreRises', early.audience > rec.audience ? 'flop' : 'hit', 1, { first: early.audience.toFixed(1) });
  if (n >= 4 && rec.audience >= 7.7 && total < 25e6 && total > 1e6 && cost < 20e6) say(TOLD.few, 'fewButKeen', 'release', 1.5);
  if (n >= 4 && rec.audience >= 7.3 && cost > 60e6 && total < cost * 1.1) say(TOLD.loved, 'lovedFlop', 'flop', 1.6, { cost: money(cost) });
  if (n >= 4 && rec.audience <= 6 && total > 250e6 && total > cost * 2.5) say(TOLD.disliked, 'dislikedHit', 'hit', 1);
  return out;
}

/** Once a month at most: a film a lot of people are waiting for, a few weeks before it opens. It says why, and not how it will do. */
function comingSoon(s: GameState): void {
  const x = anticipated(s, 3).find((a) => a.much && a.film.release!.week - s.week <= 6 && a.film.release!.week - s.week >= 3 && !((a.film.release!.told ?? 0) & SOON));
  if (!x || s.news.some((n) => n.week > s.week - 4 && n.kind === 'release' && n.filmId !== undefined && ((s.films[n.filmId]?.release?.told ?? 0) & SOON) > 0)) return;
  const f = x.film;
  f.release!.told = (f.release!.told ?? 0) | SOON;
  news(s, { kind: 'release', text: line(s, 'awaited', f.id, { film: f.title, n: f.release!.week - s.week, why: x.why[0]! }), filmId: f.id, studioId: f.studioId, weight: 1 });
}
const parts = (x: number) => Object.values(TOLD).filter((b) => x & b).length;
/** Picks the week's few stories. A film already in this week's news is left alone, so nothing is told twice. */
export function stepCoverage(s: GameState, running: Film[]): void {
  const busy = new Set<number>();
  for (let i = s.news.length - 1; i >= 0 && s.news[i]!.week === s.week; i--) if (s.news[i]!.filmId !== undefined) busy.add(s.news[i]!.filmId!);
  const all = running.filter((f) => !busy.has(f.id) && f.reception && parts(f.release!.told ?? 0) < A_FILM).flatMap((f) => storiesOn(s, f, running));
  comingSoon(s);
  all.sort((a, b) => b.heat - a.heat || a.film.id - b.film.id || a.bit - b.bit);
  const used = new Set<number>();
  // The player hears about their own film whatever else is going on.
  const own = all.find((x) => x.film.studioId === s.playerId);
  const picks = own ? [own, ...all.filter((x) => x !== own)] : all;
  for (const x of picks) {
    if (used.size >= A_WEEK) break;
    if (used.has(x.film.id)) continue;
    used.add(x.film.id);
    x.film.release!.told = (x.film.release!.told ?? 0) | x.bit;
    news(s, { kind: x.kind, text: line(s, x.key, x.film.id, x.vars), filmId: x.film.id, studioId: x.film.studioId, weight: x.film.studioId === s.playerId ? 2 : 1 });
  }
}
