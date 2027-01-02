/**
 * What the studio believes audiences want. One word for each kind of film, never a number: no forecasts, no returns, no scores.
 * It comes from research, which is only as good as the Marketing department behind it. At the top level the words are exactly right.
 * Without a department there is what the trade generally believes, which anybody can read and which is often behind the times.
 * What the studio has not looked into is unknown. It is never guessed from something else.
 */
import { GENRE_DEMAND, THEME_DEMAND, themeRegion } from '../config/demand';
import { RESEARCH } from '../config/departments';
import { type Genre, GENRES, GENRE_FILMS } from '../config/genres';
import { REGIONS } from '../config/regions';
import { THEME_DEFS, THEME_IDS, themeIndex } from '../config/themes';
import { activeFilms, isPublic, sum } from '../core';
import { levelOf } from '../systems/departments';
import { genreIdx } from '../systems/filmmath';
import { KINDS, survey, truth } from '../systems/research';
import type { Film, GameState, Research } from '../types';

/** Weakest first. The order is the only thing a list may sort by. */
export const TIERS = ['Very weak', 'Weak', 'Steady', 'Strong', 'Very strong'] as const;
export type Tier = 1 | 2 | 3 | 4 | 5;
export const tierWord = (t: Tier | null): string => (t === null ? 'Unknown' : TIERS[t - 1]!);
export type Confidence = (typeof RESEARCH.confidence)[number];
/** A region, or null for the whole world. */
export type Place = number | null;

/** Emptiest first. */
export const CROWDS = ['Very light', 'Light', 'Moderate', 'Heavy', 'Very heavy'] as const;
export const crowdTier = (t: Tier | null): string => (t === null ? 'Unknown' : CROWDS[t - 1]!);

/** Two separate answers about one kind of film. They are never added up into one. */
export interface Read {
  genre: Genre | null;
  theme: string | null;
  /** How many people want to see such films in theatres there. Null when nobody at the studio has looked into it. */
  tier: Tier | null;
  /** How much else is playing or announced for the same people. Null when nobody has looked into it. */
  crowd: Tier | null;
}
/** How far to trust a view of the market. */
export interface Quality {
  confidence: Confidence;
  /** Week of the survey behind it. */
  week: number;
  /** The survey is old enough that things may have moved. */
  stale: boolean;
  exact: boolean;
  /** Nobody at the studio did this work. It is what everybody in the trade believes. */
  shared: boolean;
}

/** The survey the studio is working from. The top team reads the market live. */
export function research(s: GameState): Research {
  const level = levelOf(s, s.playerId, 'marketing');
  if (RESEARCH.error[level] === 0) return truth(s);
  return level === 0 ? consensus(s) : (s.research ?? survey(s));
}
/** What the whole trade believes, whoever is asking. It is printed every few months from charts that are already old. */
export const consensus = (s: GameState): Research => s.trade ?? survey(s, 0);
/** The trade's two answers about one kind of film, where they are not the same as the studio's own. Null when there is no team to differ from it. */
export function divergence(s: GameState, genre: Genre | null, theme: string | null, place: Place = null): { tier: Tier | null; crowd: Tier | null } | null {
  if (levelOf(s, s.playerId, 'marketing') === 0) return null;
  const d = consensus(s);
  const own = readMarket(s, genre, theme, place);
  const [tier, crowd] = [classify(d, genre, theme, place, 0), crowded(d, genre, theme, place, 0)];
  return { tier: tier === own.tier ? null : tier, crowd: crowd === own.crowd ? null : crowd };
}
const known = (s: GameState, d: Research) => Math.min(d.level, levelOf(s, s.playerId, 'marketing'));
export function quality(s: GameState, d = research(s)): Quality {
  const level = known(s, d);
  return { confidence: RESEARCH.confidence[level]!, week: d.week, stale: s.week - d.week >= 10, exact: RESEARCH.error[level] === 0, shared: level === 0 };
}
const POPULATION = REGIONS.map((r) => r.population / sum(REGIONS.map((x) => x.population)));
/** Where one word ends and the next begins, by kind of question. Demand is absolute: a kind of film few people leave home for is weak however rare or cheap it is. */
const EDGES = { genre: [0.7, 0.93, 1.05, 1.18], theme: [0.84, 0.95, 1.06, 1.17] } as const;
const CROWD_EDGES = { genre: [0.15, 0.34, 0.65, 1.15], theme: [0.012, 0.05, 0.13, 0.28] } as const;

/** The level a team needs before it can answer this question. */
export function needs(genre: Genre | null, theme: string | null, place: Place): number {
  // What the whole world goes to see is public, for genres and themes alike, and so is what sells in North America.
  if (theme) return place === null ? 0 : RESEARCH.themeRegions;
  return place === null || place === 0 || !genre ? 0 : RESEARCH.regions;
}
/** The word for demand for one genre or one theme, given what a survey says. The same rules read the truth at the top level. */
export function classify(d: Research, genre: Genre | null, theme: string | null, place: Place = null, level = d.level): Tier | null {
  // A genre and a theme are two questions. Nobody is told how the two go together: that is the studio's own judgment to make.
  if ((!genre && !theme) || (genre && theme) || level < needs(genre, theme, place)) return null;
  const g = genre ? genreIdx(genre) : -1;
  const local = REGIONS.map((_, r) => (genre ? d.taste[r]![g]! : themeRegion(theme!, r)));
  const index = (genre ? GENRE_DEMAND[genre] * d.genre[g]! : (THEME_DEMAND[theme!] ?? 1) * d.theme[themeIndex[theme!]!]!) * (place === null ? sum(local.map((x, r) => x * POPULATION[r]!)) : local[place]!);
  return (1 + EDGES[genre ? 'genre' : 'theme'].filter((e) => index >= e).length) as Tier;
}
/** The word for competition, from films that are playing or announced. It says nothing about how many people want them. */
export function crowded(d: Research, genre: Genre | null, theme: string | null, place: Place = null, level = d.level): Tier | null {
  if (!d.crowd || (!genre && !theme) || (genre && theme) || level < needs(genre, theme, place)) return null;
  const row = place === null ? 0 : place + 1;
  const x = genre ? d.crowd.genre[row]![genreIdx(genre)]! : d.crowd.theme[row]![themeIndex[theme!]!]!;
  return (1 + CROWD_EDGES[genre ? 'genre' : 'theme'].filter((e) => x >= e).length) as Tier;
}
export const readMarket = (s: GameState, genre: Genre | null, theme: string | null, place: Place = null, d = research(s)): Read => ({ genre, theme, tier: classify(d, genre, theme, place, known(s, d)), crowd: crowded(d, genre, theme, place, known(s, d)) });

export type Scope = 'genre' | 'theme';
/** Every kind of film in one scope, known or not, in name order. */
export function marketList(s: GameState, scope: Scope, place: Place = null): Read[] {
  const d = research(s);
  const kinds: [Genre | null, string | null][] = scope === 'genre' ? GENRES.map((g) => [g, null]) : THEME_IDS.map((t) => [null, t]);
  return kinds.map(([g, t]) => readMarket(s, g, t, place, d)).sort((a, b) => kindName(a.genre, a.theme).localeCompare(kindName(b.genre, b.theme)));
}
/** What the studio knows about the audience of one region, in words. Each list is null when the team cannot answer that yet, never empty by accident. */
export function regionProfile(s: GameState, r: number): { likes: Genre[] | null; cool: Genre[] | null; themes: string[] | null; coolThemes: string[] | null; size: string; season: string } {
  const d = research(s);
  const level = known(s, d);
  const mean = (g: number) => sum(REGIONS.map((_, i) => d.taste[i]![g]! * POPULATION[i]!));
  const lean = GENRES.map((g, i) => ({ g, x: d.taste[r]![i]! / mean(i) })).sort((a, b) => b.x - a.x);
  const subjects = THEME_IDS.map((t) => ({ t, x: themeRegion(t, r) })).sort((a, b) => b.x - a.x);
  const g = level >= needs('drama', null, r);
  const t = level >= needs(null, 'war', r);
  const k = POPULATION[r]!;
  return {
    likes: g ? lean.filter((x) => x.x > 1.04).slice(0, 3).map((x) => x.g) : null,
    cool: g ? lean.filter((x) => x.x < 0.95).slice(-3).reverse().map((x) => x.g) : null,
    themes: t ? subjects.filter((x) => x.x > 1.05).slice(0, 4).map((x) => x.t) : null,
    coolThemes: t ? subjects.filter((x) => x.x < 0.92).slice(-4).reverse().map((x) => x.t) : null,
    size: k > 0.27 ? 'One of the two largest audiences' : k > 0.18 ? 'A large audience' : k > 0.08 ? 'A mid-sized audience' : 'A small audience',
    season: REGIONS[r]!.seasonality >= 0.75 ? 'Follows the North American calendar closely' : REGIONS[r]!.seasonality >= 0.5 ? 'Follows the North American calendar in part' : 'Keeps a calendar of its own',
  };
}

/** Films everyone knows are playing or on the way, soonest first. A fact, whoever is asking. */
export const comparable = (s: GameState, genre: Genre | null, theme: string | null, except: number | null = null): Film[] =>
  activeFilms(s)
    .filter((f) => f.id !== except && isPublic(f) && (f.stage === 'released' ? (f.release?.weeks.length ?? 9) < 5 : !f.release || f.release.week - s.week < 30) && (!genre || f.genre === genre) && (!theme || f.theme === theme || f.theme2 === theme))
    .sort((a, b) => (a.release?.week ?? 1e9) - (b.release?.week ?? 1e9));

const ADJ: Record<string, string> = { romance: 'romantic', comingofage: 'coming-of-age', holiday: 'holiday', summer: 'summer', christmas: 'Christmas', dystopia: 'dystopian' };
/** Subjects that do not sit in front of a noun. */
const ABOUT: Record<string, string> = { animals: 'animals', ambition: 'ambition', friendship: 'friendship', redemption: 'redemption', rebellion: 'rebellion', exploration: 'exploration', mythology: 'myths', music: 'music', marriage: 'marriage', mob: 'organized crime', survival: 'survival', dance: 'dance' };
const themeWord = (theme: string) => ADJ[theme] ?? THEME_DEFS[theme]!.label.toLowerCase();
/** "romantic comedies", "heist thrillers", "war films". */
export const kindName = (genre: Genre | null, theme: string | null): string => {
  if (!genre) return !theme ? 'films' : ABOUT[theme] ? `films about ${ABOUT[theme]}` : `${themeWord(theme)} films`;
  if (!theme) return GENRE_FILMS[genre];
  return ABOUT[theme] ? `${GENRE_FILMS[genre]} about ${ABOUT[theme]}` : `${themeWord(theme)} ${GENRE_FILMS[genre]}`;
};
/** What the studio had on file about one kind of film at the end of an earlier year. Null when it had not studied it, or kept nothing. */
export function past(s: GameState, year: number, genre: Genre | null, theme: string | null, place: Place = null): { tier: Tier | null; crowd: Tier | null } {
  const file = s.views.find((x) => x.year === year);
  const i = KINDS.findIndex(([g, t]) => g === genre && t === theme);
  const row = place === null ? 0 : place + 1;
  // Files from before version 0.8 list pairings after the genres and themes, so the front of the line reads the same.
  const at = (lines: string[] | null | undefined): Tier | null => {
    const n = i < 0 || !lines?.[row] || lines[row]!.length < KINDS.length ? 0 : Number(lines[row]![i] ?? 0);
    return n ? (n as Tier) : null;
  };
  return { tier: at(file?.tiers), crowd: at(file?.crowds) };
}
export const pastTier = (s: GameState, year: number, genre: Genre | null, theme: string | null, place: Place = null): Tier | null => past(s, year, genre, theme, place).tier;
/** The years with something on file, newest first. */
export const pastYears = (s: GameState): number[] => s.views.map((x) => x.year).reverse();
