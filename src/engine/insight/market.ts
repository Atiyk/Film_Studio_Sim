/** Read-only market research. Nothing in this folder changes state or draws random numbers. */
import { BAL } from '../config/balance';
import { comboDemand, GENRE_DEMAND, THEME_DEMAND, themeRegion } from '../config/demand';
import { type Genre, GENRES } from '../config/genres';
import { WINDOWS, weekOfYear } from '../config/calendar';
import { REGIONS } from '../config/regions';
import { THEME_DEFS, themeIndex } from '../config/themes';
import { activeFilms, isOut, isPublic, productionCost, sum } from '../core';
import { marketHeat, supplyDrag } from '../systems/boxoffice';
import { genreIdx, seasonBoost } from '../systems/filmmath';
import { fatigueOf } from '../systems/market';
import type { Film, GameState } from '../types';

export type Direction = 'rising' | 'edging up' | 'steady' | 'edging down' | 'falling';
/** Production budget as the trade reports it: exact for the player's films, rounded for everyone else's. */
export function reportedBudget(s: GameState, f: Film): number {
  const x = productionCost(f) || f.budget.physical + f.budget.post;
  if (f.studioId === s.playerId) return x;
  const step = x >= 100e6 ? 10e6 : x >= 20e6 ? 5e6 : x >= 5e6 ? 1e6 : x >= 1e6 ? 250_000 : 50_000;
  return Math.max(step, Math.round(x / step) * step);
}
const median = (a: number[]) => {
  if (!a.length) return null;
  const x = a.slice().sort((p, q) => p - q);
  const m = x.length >> 1;
  return x.length % 2 ? x[m]! : (x[m - 1]! + x[m]!) / 2;
};

export interface Intel {
  genre: Genre | null;
  theme: string | null;
  /** 100 is an average film with nobody else making the same thing. */
  index: number;
  regions: number[];
  /** Points the index has moved in the past year, and where it is heading. */
  change: number;
  direction: Direction;
  /** Points lost to audiences having seen too much of the genre. */
  fatigue: number;
  /** Share of the audience recent films of the same kind have used up. */
  drag: number;
  playing: Film[];
  upcoming: Film[];
  /** Films released in the window and what they did. */
  released: number;
  budget: number | null;
  gross: number | null;
  /** Median gross over reported budget. About 2.5 is where a film tends to break even. */
  multiple: number | null;
  /** Share of those films that passed that line. */
  winners: number | null;
  season: { name: string; boost: number; from: number; to: number; weeks: number } | null;
}
export const BREAK_EVEN = 2.5;
const has = (f: Film, genre: Genre | null, theme: string | null) => (!genre || f.genre === genre) && (!theme || f.theme === theme || f.theme2 === theme);

/** Demand level of a kind of film from one snapshot of the market. Either part may be left open. */
function level(genre: Genre | null, theme: string | null, g: readonly number[], t: readonly number[]): number {
  const gv = genre ? GENRE_DEMAND[genre] * g[genreIdx(genre)]! : 1;
  const tv = theme ? (THEME_DEMAND[theme] ?? 1) * t[themeIndex[theme]!]! : 1;
  return genre && theme ? gv * comboDemand(genre, theme) * (0.4 + tv * 0.6) : gv * tv;
}
export function direction(level: number, target: number, change: number): Direction {
  const pull = (target - level) * 100 + change * 0.35;
  return pull > 7 ? 'rising' : pull > 2.5 ? 'edging up' : pull < -7 ? 'falling' : pull < -2.5 ? 'edging down' : 'steady';
}
/** The next season that suits this kind of film. */
export function nextSeason(genre: Genre | null, theme: string | null, week: number): Intel['season'] {
  let best: Intel['season'] = null;
  const now = weekOfYear(week);
  for (const w of WINDOWS) {
    const raw = Math.max((genre && w.boosts[genre]) || 0, (theme && w.boosts[theme]) || 0);
    if (!raw) continue;
    const boost = genre && theme ? seasonBoost({ genre, genre2: null, theme, theme2: null }, w.from - 1) - 1 : raw;
    const weeks = now >= w.from && now <= w.to ? 0 : (w.from - now + 52) % 52;
    if (!best || weeks < best.weeks) best = { name: w.name, boost, from: w.from, to: w.to, weeks };
  }
  return best;
}
export function intel(s: GameState, genre: Genre | null, theme: string | null, years = 1): Intel {
  const m = s.market;
  const pair = genre && theme ? { genre, genre2: null, theme, theme2: null } : null;
  const now = pair ? marketHeat(s, pair, 1) : level(genre, theme, m.genre, m.theme);
  const regions = REGIONS.map((_, r) => now * (genre ? m.taste[r]![genreIdx(genre)]! : 1) * (theme ? themeRegion(theme, r) : 1) * 100);
  const people = sum(REGIONS.map((r) => r.population));
  const back = m.history[Math.max(0, m.history.length - 14)];
  const then = back ? level(genre, theme, back.genre, back.theme) : now;
  const change = (level(genre, theme, m.genre, m.theme) - then) * 100;
  const target = level(genre, theme, m.genreTarget.map((x, g) => x - fatigueOf(s, g)), m.themeTarget);
  const live = activeFilms(s).filter((f) => has(f, genre, theme));
  const out = Object.values(s.films).filter((f) => isOut(f) && !f.digitalOnly && f.release && f.release.week >= s.week - years * 52 && f.release.week < s.week && has(f, genre, theme));
  // A film still early in its run says little about the money yet.
  const done = out.filter((f) => f.stage === 'library' || f.release!.weeks.length >= 5);
  const multiples = done.map((f) => sum(f.gross) / Math.max(1, reportedBudget(s, f)));
  return {
    genre,
    theme,
    index: sum(REGIONS.map((r, i) => (regions[i]! * r.population) / people)),
    regions,
    change,
    direction: direction(level(genre, theme, m.genre, m.theme), target, change),
    fatigue: genre ? fatigueOf(s, genreIdx(genre)) * 100 : 0,
    drag: pair ? 1 - supplyDrag(s, pair) : 0,
    playing: live.filter((f) => f.stage === 'released'),
    upcoming: live.filter((f) => f.stage !== 'released' && isPublic(f)).sort((a, b) => (a.release?.week ?? 1e9) - (b.release?.week ?? 1e9)),
    released: out.length,
    budget: median(out.map((f) => reportedBudget(s, f))),
    gross: median(done.map((f) => sum(f.gross))),
    multiple: median(multiples),
    winners: multiples.length ? multiples.filter((x) => x >= BREAK_EVEN).length / multiples.length : null,
    season: nextSeason(genre, theme, s.week),
  };
}
/** Demand over time on the same scale as `index`, before regional taste. */
export const demandHistory = (s: GameState, genre: Genre | null, theme: string | null, years: number): { week: number; value: number }[] =>
  s.market.history.filter((h) => h.week >= s.week - years * 52).map((h) => ({ week: h.week, value: level(genre, theme, h.genre, h.theme) * 100 }));

export interface Opening {
  genre: Genre;
  theme: string;
  index: number;
  rivals: number;
  drag: number;
}
/** Kinds of film people want that few studios are making. Demand and supply are both public knowledge. */
export function underserved(s: GameState, n = 8, region: number | null = null): Opening[] {
  const coming = activeFilms(s).filter((f) => isPublic(f));
  const all: Opening[] = [];
  for (const genre of GENRES)
    for (const theme of Object.keys(THEME_DEFS)) {
      const pair = { genre, genre2: null, theme, theme2: null };
      const x = marketHeat(s, pair, 1);
      const local = region === null ? 1 : s.market.taste[region]![genreIdx(genre)]! * themeRegion(theme, region);
      const drag = 1 - supplyDrag(s, pair);
      const rivals = coming.filter((f) => f.genre === genre && (f.theme === theme || f.theme2 === theme)).length;
      if (x * local < 1.04 || rivals > 2) continue;
      all.push({ genre, theme, index: x * local * 100, rivals, drag });
    }
  const score = (o: Opening) => o.index * (1 - o.drag) * (1 - o.rivals * 0.09);
  all.sort((a, b) => score(b) - score(a));
  // Spread across genres, so the list is not one idea eight times.
  const seen: Partial<Record<Genre, number>> = {};
  return all.filter((o) => (seen[o.genre] = (seen[o.genre] ?? 0) + 1) <= 2).slice(0, n);
}
export const SEASON_CAP = BAL.season.cap;
