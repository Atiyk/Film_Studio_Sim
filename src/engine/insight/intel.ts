/**
 * What the studio believes audiences want. One word for each kind of film, never a number: no forecasts, no returns, no scores.
 * It comes from research, which is only as good as the Marketing department behind it. At the top level the words are exactly right.
 * What the studio has not looked into is unknown. It is never guessed from something else.
 */
import { comboDemand, GENRE_DEMAND, THEME_DEMAND, themeRegion } from '../config/demand';
import { RESEARCH } from '../config/departments';
import { type Genre, GENRES, GENRE_FILMS } from '../config/genres';
import { REGIONS } from '../config/regions';
import { GENRE_THEMES, THEME_DEFS, THEME_IDS, themeIndex } from '../config/themes';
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

export interface Read {
  genre: Genre | null;
  theme: string | null;
  /** Null when nobody at the studio has looked into it. */
  tier: Tier | null;
}
/** How far to trust a view of the market. */
export interface Quality {
  confidence: Confidence;
  /** Week of the survey behind it. */
  week: number;
  /** The survey is old enough that things may have moved. */
  stale: boolean;
  exact: boolean;
}

/** The survey the studio is working from. The top team reads the market live. */
export function research(s: GameState): Research {
  const level = levelOf(s, s.playerId, 'marketing');
  if (RESEARCH.error[level] === 0) return truth(s);
  return s.research ?? survey(s);
}
const known = (s: GameState, d: Research) => Math.min(d.level, levelOf(s, s.playerId, 'marketing'));
export function quality(s: GameState, d = research(s)): Quality {
  const level = known(s, d);
  return { confidence: RESEARCH.confidence[level]!, week: d.week, stale: s.week - d.week >= 10, exact: RESEARCH.error[level] === 0 };
}
const POPULATION = REGIONS.map((r) => r.population / sum(REGIONS.map((x) => x.population)));
/** Where one word ends and the next begins, by kind of question. Pairings range more widely than genres or themes alone. */
const EDGES = { one: [0.84, 0.95, 1.06, 1.17], pair: [0.85, 0.97, 1.14, 1.3] } as const;

/** The level a team needs before it can answer this question. */
export function needs(genre: Genre | null, theme: string | null, place: Place): number {
  if (genre && theme) return place === null ? RESEARCH.pairs : RESEARCH.all;
  if (theme) return place === null ? RESEARCH.themes : RESEARCH.pairs;
  return place === null ? 0 : RESEARCH.regions;
}
/** The word for one kind of film, given what a survey says. The same rules read the truth at the top level. */
export function classify(d: Research, genre: Genre | null, theme: string | null, place: Place = null, level = d.level): Tier | null {
  if ((!genre && !theme) || level < needs(genre, theme, place)) return null;
  const g = genre ? genreIdx(genre) : -1;
  const gv = genre ? GENRE_DEMAND[genre] * d.genre[g]! : 1;
  const tv = theme ? (THEME_DEMAND[theme] ?? 1) * d.theme[themeIndex[theme]!]! : 1;
  let index = genre && theme ? gv * (0.4 + tv * 0.6) * comboDemand(genre, theme) * (1 + (d.heat[`${genre}|${theme}`] ?? 0)) : gv * tv;
  if (place !== null) {
    const local = REGIONS.map((_, r) => (genre ? d.taste[r]![g]! : 1) * (theme ? themeRegion(theme, r) : 1));
    index *= local[place]! / sum(local.map((x, r) => x * POPULATION[r]!));
  }
  const edges = genre && theme ? EDGES.pair : EDGES.one;
  return (1 + edges.filter((e) => index >= e).length) as Tier;
}
export const readMarket = (s: GameState, genre: Genre | null, theme: string | null, place: Place = null, d = research(s)): Read => ({ genre, theme, tier: classify(d, genre, theme, place, known(s, d)) });

export type Scope = 'genre' | 'theme' | 'pair';
/** Every kind of film in one scope, known or not, in name order. */
export function marketList(s: GameState, scope: Scope, place: Place = null): Read[] {
  const d = research(s);
  const kinds: [Genre | null, string | null][] = scope === 'genre' ? GENRES.map((g) => [g, null]) : scope === 'theme' ? THEME_IDS.map((t) => [null, t]) : GENRES.flatMap((g) => GENRE_THEMES[g]!.map((t): [Genre, string] => [g, t]));
  return kinds.map(([g, t]) => readMarket(s, g, t, place, d)).sort((a, b) => kindName(a.genre, a.theme).localeCompare(kindName(b.genre, b.theme)));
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
/**
 * The closest question the team can answer about one film: the pairing if anyone has studied pairings, otherwise the genre alone,
 * and it says which. A reading about a genre is never passed off as one about the story.
 */
export function viewOf(s: GameState, genre: Genre, theme: string): { read: Read; of: string; partial: boolean } {
  const pair = readMarket(s, genre, theme);
  if (pair.tier !== null) return { read: pair, of: kindName(genre, theme), partial: false };
  return { read: readMarket(s, genre, null), of: kindName(genre, null), partial: true };
}

/** What the studio had on file about one kind of film at the end of an earlier year. Null when it had not studied it, or kept nothing. */
export function pastTier(s: GameState, year: number, genre: Genre | null, theme: string | null, place: Place = null): Tier | null {
  const line = s.views.find((x) => x.year === year)?.tiers[place === null ? 0 : place + 1];
  // A file from a time when there were other kinds of film to ask about cannot be read by today's list.
  if (!line || line.length !== KINDS.length) return null;
  const i = KINDS.findIndex(([g, t]) => g === genre && t === theme);
  const n = i < 0 ? 0 : Number(line[i]);
  return n ? (n as Tier) : null;
}
/** The years with something on file, newest first. */
export const pastYears = (s: GameState): number[] => s.views.map((x) => x.year).reverse();
