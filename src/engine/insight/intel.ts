/**
 * What the studio can say about demand. Everything here is a word, never a number: no forecasts, no returns, no hidden scores.
 * Films already announced are public and always counted correctly. Taste, demand and where they are heading come from research,
 * which is only as good as the Marketing department behind it. At the top level the words are exactly right.
 */
import { BAL } from '../config/balance';
import { comboDemand, GENRE_DEMAND, THEME_DEMAND, themeRegion } from '../config/demand';
import { RESEARCH } from '../config/departments';
import { type Genre, GENRES } from '../config/genres';
import { REGIONS } from '../config/regions';
import { GENRE_THEMES, THEME_DEFS, themeIndex } from '../config/themes';
import { activeFilms, isPublic, sum } from '../core';
import { levelOf } from '../systems/departments';
import { genreIdx, overlap, segmentAppeal } from '../systems/filmmath';
import { survey, truth } from '../systems/research';
import type { Film, GameState, Research } from '../types';

export type Demand = 'strong' | 'steady' | 'weak';
export type Trend = 'growing' | 'steady' | 'declining';
export type Competition = 'light' | 'some' | 'crowded';
export type Outlook = 'favorable' | 'mixed' | 'weak';
export type Lean = 'stronger' | 'typical' | 'weaker';
export type Confidence = (typeof RESEARCH.confidence)[number];
export type Tone = 'good' | 'mid' | 'bad' | 'none';

export interface Read {
  genre: Genre | null;
  theme: string | null;
  /** Null when nobody at the studio has looked into it. */
  demand: Demand | null;
  trend: Trend | null;
  /** Counted from announced and playing films, so it is always right. */
  competition: Competition;
  /** Audiences have had a lot of this lately. */
  worn: boolean | null;
  outlook: Outlook | null;
  /** How each region leans against the others. Null until a team studies regions. */
  regions: (Lean | null)[];
  rivals: Film[];
  confidence: Confidence;
  /** Week of the survey behind it. */
  week: number;
  /** The survey is old enough that things may have moved. */
  stale: boolean;
}
export const TONE = {
  demand: { strong: 'good', steady: 'mid', weak: 'bad' },
  trend: { growing: 'good', steady: 'mid', declining: 'bad' },
  competition: { light: 'good', some: 'mid', crowded: 'bad' },
  outlook: { favorable: 'good', mixed: 'mid', weak: 'bad' },
  lean: { stronger: 'good', typical: 'mid', weaker: 'bad' },
} as const satisfies Record<string, Record<string, Tone>>;
export const WORD = {
  demand: { strong: 'Strong', steady: 'Steady', weak: 'Weak' },
  trend: { growing: 'Growing', steady: 'Steady', declining: 'Declining' },
  competition: { light: 'Light', some: 'Some', crowded: 'Crowded' },
  outlook: { favorable: 'Favorable', mixed: 'Mixed', weak: 'Weak' },
  lean: { stronger: 'Stronger here', typical: 'Typical', weaker: 'Weaker here' },
} as const;

/** The survey the studio is working from. The top team reads the market live. */
export function research(s: GameState): Research {
  const level = levelOf(s, s.playerId, 'marketing');
  if (RESEARCH.error[level] === 0) return truth(s);
  return s.research ?? survey(s);
}
const live = (s: GameState): Film[] => activeFilms(s).filter((f) => isPublic(f) && (f.stage === 'released' ? (f.release?.weeks.length ?? 9) < 5 : !f.release || f.release.week - s.week < 30));
const has = (f: Film, genre: Genre | null, theme: string | null) => (!genre || f.genre === genre) && (!theme || f.theme === theme || f.theme2 === theme);
const SIZE = { contained: 0.35, moderate: 0.7, epic: 1.1 } as const;
/** Public films after much the same people, playing now or due within about six months. */
export function competitionFor(s: GameState, genre: Genre | null, theme: string | null, except: number | null = null, films = live(s)): { level: Competition; rivals: Film[] } {
  const exact = films.filter((f) => f.id !== except && has(f, genre, theme));
  let weight = 0;
  if (genre && theme) {
    const me = { seg: segmentAppeal({ genre, genre2: null, theme, theme2: null, tone: 'serious', rating: 'PG-13', format: 'live', scope: 'moderate' }), genre, genre2: null, theme, theme2: null };
    for (const f of films) if (f.id !== except) weight += Math.max(0, overlap(me, { ...f, seg: segmentAppeal(f) }) - 0.7) * SIZE[f.scope];
    weight /= 0.45;
  } else if (genre) {
    // A genre always has films in it. What matters is whether it has more than its usual part of everything on the calendar.
    const share = BAL.market.usualLoad[genreIdx(genre)]! / sum(BAL.market.usualLoad);
    weight = (sum(exact.map((f) => SIZE[f.scope])) / Math.max(4, sum(films.map((f) => SIZE[f.scope]))) / share) * 2.1;
  } else weight = sum(exact.map((f) => SIZE[f.scope]));
  return { level: weight < (genre && !theme ? 1.7 : 1.3) ? 'light' : weight < (genre ? 2.6 : 3.2) ? 'some' : 'crowded', rivals: exact.sort((a, b) => (a.release?.week ?? 1e9) - (b.release?.week ?? 1e9)) };
}
const REGION_WEIGHT = REGIONS.map((r) => r.population / sum(REGIONS.map((x) => x.population)));

/** The words for one kind of film, given what a survey says. The same rules read the truth at the top level. */
export function classify(d: Research, genre: Genre | null, theme: string | null, competition: Competition, known = d.level): Pick<Read, 'demand' | 'trend' | 'worn' | 'outlook' | 'regions'> {
  const g = genre ? genreIdx(genre) : -1;
  const t = theme ? themeIndex[theme]! : -1;
  const knowsTheme = known >= RESEARCH.themes;
  if (!genre && !knowsTheme) return { demand: null, trend: null, worn: null, outlook: null, regions: REGIONS.map(() => null) };
  const gv = genre ? GENRE_DEMAND[genre] * d.genre[g]! : 1;
  const tv = theme && knowsTheme ? (THEME_DEMAND[theme] ?? 1) * d.theme[t]! : 1;
  const pair = genre && theme && known >= RESEARCH.pairs ? comboDemand(genre, theme) * (1 + (d.heat[`${genre}|${theme}`] ?? 0)) : 1;
  const load = genre && theme ? (d.load[`${genre}|${theme}`] ?? 0) : 0;
  const index = genre ? gv * (0.4 + tv * 0.6) * pair : tv;
  const trend = genre && theme && knowsTheme ? d.genreTrend[g]! * 0.6 + d.themeTrend[t]! * 0.6 : genre ? d.genreTrend[g]! : d.themeTrend[t]!;
  const supply = (genre ? Math.max(0, d.genreSupply[g]!) * 0.5 : 0) + (theme && knowsTheme ? Math.max(0, d.themeSupply[t]! - 1) * 0.12 : 0) + load * 0.3;
  const worn = supply > 0.42;
  const demand: Demand = index > 1.09 ? 'strong' : index < 0.93 ? 'weak' : 'steady';
  const way: Trend = trend > 0.03 ? 'growing' : trend < -0.03 ? 'declining' : 'steady';
  const score = (demand === 'strong' ? 1 : demand === 'weak' ? -1.2 : 0) + (way === 'growing' ? 0.6 : way === 'declining' ? -0.6 : 0) + (competition === 'light' ? 0.5 : competition === 'crowded' ? -0.9 : 0) - (worn ? 0.7 : 0);
  const local = REGIONS.map((_, r) => (genre ? d.taste[r]![g]! : 1) * (theme && known >= RESEARCH.pairs ? themeRegion(theme, r) : 1));
  const world = sum(local.map((x, r) => x * REGION_WEIGHT[r]!));
  const regions = known < RESEARCH.regions || (!genre && known < RESEARCH.pairs) ? REGIONS.map(() => null) : local.map((x): Lean => (x / world > 1.05 ? 'stronger' : x / world < 0.95 ? 'weaker' : 'typical'));
  return { demand, trend: way, worn, outlook: score >= 1 ? 'favorable' : score <= -0.9 ? 'weak' : 'mixed', regions };
}
export function readMarket(s: GameState, genre: Genre | null, theme: string | null, except: number | null = null, d = research(s), films = live(s)): Read {
  const c = competitionFor(s, genre, theme, except, films);
  const level = levelOf(s, s.playerId, 'marketing');
  return { genre, theme, ...classify(d, genre, theme, c.level, Math.min(d.level, level)), competition: c.level, rivals: c.rivals, confidence: RESEARCH.confidence[Math.min(d.level, level)]!, week: d.week, stale: s.week - d.week >= 10 };
}

const ADJ: Record<string, string> = { romance: 'romantic', comingofage: 'coming-of-age', holiday: 'holiday', summer: 'summer', christmas: 'Christmas', dystopia: 'dystopian' };
/** Subjects that do not sit in front of a noun. */
const ABOUT: Record<string, string> = { animals: 'animals', ambition: 'ambition', friendship: 'friendship', redemption: 'redemption', rebellion: 'rebellion', exploration: 'exploration', mythology: 'myths', music: 'music', marriage: 'marriage', mob: 'organized crime', survival: 'survival', dance: 'dance' };
const PLURAL: Record<Genre, string> = { drama: 'dramas', comedy: 'comedies', action: 'action films', scifi: 'science fiction films', thriller: 'thrillers', horror: 'horror films', musical: 'musicals', documentary: 'documentaries' };
const themeWord = (theme: string) => ADJ[theme] ?? THEME_DEFS[theme]!.label.toLowerCase();
/** "romantic comedies", "heist thrillers", "war films". */
export const kindName = (genre: Genre | null, theme: string | null): string => {
  if (!genre) return !theme ? 'films' : ABOUT[theme] ? `films about ${ABOUT[theme]}` : `${themeWord(theme)} films`;
  if (!theme) return PLURAL[genre];
  return ABOUT[theme] ? `${PLURAL[genre]} about ${ABOUT[theme]}` : `${themeWord(theme)} ${PLURAL[genre]}`;
};
/** One or two sentences the way a person at the studio would put it. */
export function assessment(s: GameState, r: Read): string {
  const kind = kindName(r.genre, r.theme);
  const level = levelOf(s, s.playerId, 'marketing');
  const who = level === 0 ? 'Trade talk suggests' : level < 3 ? 'Our team believes' : level < 5 ? 'Our research shows' : 'We know that';
  if (r.demand === null || r.trend === null) return `Nobody here has studied ${kind} yet.${r.competition === 'crowded' ? ' Several are on the way.' : ''}`;
  const main =
    r.trend === 'growing' ? (r.demand === 'weak' ? `${kind} are recovering from a low point` : `${kind} are gaining interest`)
    : r.trend === 'declining' ? (r.demand === 'strong' ? `${kind} are still popular but cooling` : `${kind} are losing interest`)
    : r.demand === 'strong' ? `${kind} are popular` : r.demand === 'weak' ? `${kind} are a hard sell today` : `interest in ${kind} is steady`;
  const also = r.worn ? 'Audiences have seen a lot of them lately.' : r.competition === 'crowded' ? 'Many studios are making them.' : r.competition === 'light' && r.demand !== 'weak' ? 'Few are on the way.' : '';
  const narrow = r.theme && r.genre && level === 0 ? ' This looks at the genre only.' : '';
  return `${who} ${main}. ${also}${narrow}`.replace(/ {2,}/g, ' ').trim();
}

export type Lens = 'open' | 'growing' | 'strong' | 'crowded' | 'regional';
export const LENSES: Record<Lens, { label: string; note: string }> = {
  open: { label: 'Openings', note: 'People want these and there is still room for one more.' },
  growing: { label: 'Growing', note: 'Interest is building.' },
  strong: { label: 'Popular', note: 'Wanted now, whoever else is making them.' },
  crowded: { label: 'Crowded', note: 'Many alike, or many lately. Wait, or make something different.' },
  regional: { label: 'By region', note: 'Kinds of film that do better in one region than elsewhere.' },
};
const RANK = { favorable: 0, mixed: 1, weak: 2 } as const;
const RIVAL_RANK = { light: 0, some: 1, crowded: 2 } as const;
/** Kinds of film that fit one lens. Order comes only from the words themselves and then the alphabet, so it gives nothing else away. */
export function scan(s: GameState, lens: Lens, region = 0, n = 12): Read[] {
  const d = research(s);
  const films = live(s);
  const level = Math.min(d.level, levelOf(s, s.playerId, 'marketing'));
  const pairs: [Genre, string | null][] = level >= RESEARCH.themes ? GENRES.flatMap((g) => GENRE_THEMES[g]!.map((t): [Genre, string] => [g, t])) : GENRES.map((g) => [g, null]);
  const rows = pairs.map(([g, t]) => readMarket(s, g, t, null, d, films));
  const keep: Record<Lens, (r: Read) => boolean> = {
    open: (r) => r.outlook === 'favorable' && r.competition !== 'crowded',
    growing: (r) => r.trend === 'growing',
    strong: (r) => r.demand === 'strong',
    crowded: (r) => r.competition === 'crowded' || r.worn === true,
    regional: (r) => r.regions[region] === 'stronger' && r.demand !== 'weak',
  };
  const key = (r: Read) => RANK[r.outlook ?? 'mixed'] * 10 + RIVAL_RANK[r.competition];
  const seen: Partial<Record<Genre, number>> = {};
  const list = rows.filter(keep[lens]).sort((a, b) => key(a) - key(b) || kindName(a.genre, a.theme).localeCompare(kindName(b.genre, b.theme))).map((r) => ({ r, turn: (seen[r.genre!] = (seen[r.genre!] ?? 0) + 1) }));
  // One of each genre first, so the list shows a range and not eight versions of one idea.
  return list.filter((x) => x.turn <= 3).sort((a, b) => a.turn - b.turn).slice(0, n).map((x) => x.r);
}
