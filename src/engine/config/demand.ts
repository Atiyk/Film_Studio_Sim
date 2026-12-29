import { GENRES, type Genre } from './genres';
import type { RegionVec } from './regions';
import { GENRE_THEMES } from './themes';

/**
 * Starting audience demand, version 1. Calibrated against aggregate North American results for 2024 and
 * 2025 (The Numbers, genre and creative-type tables). docs/SIMULATION.md lists the source figures, how
 * they were mapped to this game's genres and themes, and what was assumed.
 *
 * These are multipliers on audience size, 1 = an average film. They are not box office shares: a genre's
 * share also depends on how many films are made, for how much, and how well.
 */
export const DEMAND_VERSION = 1;

/** What the mapped sources suggest the industry's gross mix looks like. Used only to check simulations. */
export const REFERENCE_MIX: Record<Genre, number> = { action: 0.35, scifi: 0.15, horror: 0.13, comedy: 0.12, drama: 0.09, musical: 0.08, thriller: 0.07, documentary: 0.01 };
/** The published figures behind the mapping: share of domestic gross and number of films. */
export const REFERENCE_SOURCE: { genre: string; y2024: [number, number]; y2025: [number, number] }[] = [
  { genre: 'Action', y2024: [0.2937, 84], y2025: [0.3122, 69] },
  { genre: 'Adventure', y2024: [0.1992, 75], y2025: [0.2198, 59] },
  { genre: 'Horror', y2024: [0.0984, 53], y2025: [0.1552, 64] },
  { genre: 'Musical', y2024: [0.1337, 20], y2025: [0.0915, 20] },
  { genre: 'Drama', y2024: [0.0897, 194], y2025: [0.0725, 183] },
  { genre: 'Thriller', y2024: [0.0585, 68], y2025: [0.0582, 73] },
  { genre: 'Comedy', y2024: [0.1028, 94], y2025: [0.0456, 79] },
  { genre: 'Black comedy', y2024: [0.0036, 6], y2025: [0.0265, 20] },
  { genre: 'Romantic comedy', y2024: [0.01, 9], y2025: [0.0069, 18] },
  { genre: 'Documentary', y2024: [0.0044, 80], y2025: [0.0068, 82] },
];

export const GENRE_DEMAND: Record<Genre, number> = { drama: 1.12, comedy: 1.0, action: 1.1, scifi: 1.03, thriller: 0.86, horror: 1.02, musical: 0.93, documentary: 1.1 };

/** Themes that start above or below average. Anything missing starts at 1. */
export const THEME_DEMAND: Record<string, number> = {
  superhero: 1.14, adventure: 1.16, fantasy: 1.12, animals: 1.1, family: 1.1, supernatural: 1.1, space: 1.05, survival: 1.05, revenge: 1.03, music: 1.05, christmas: 1.03, heist: 1.03, disaster: 1, crime: 1,
  romance: 1, friendship: 1, historical: 0.96, sports: 0.95, war: 0.95, espionage: 1, mystery: 1.02, detective: 0.96, dystopia: 0.98, comingofage: 0.95, school: 1, mob: 0.94, dance: 0.94, ambition: 0.94, redemption: 0.94,
  western: 0.84, medieval: 0.92, political: 0.85, legal: 0.88, medical: 0.88, workplace: 0.92, marriage: 0.92, exploration: 0.93, timetravel: 0.98, mythology: 1, rebellion: 0.95, holiday: 0.98, summer: 0.96,
};

/** Pairs that are known to work, or to struggle, beyond the sum of their parts. */
const COMBOS: Record<string, number> = {
  'comedy|romance': 1.12, 'comedy|workplace': 1.06, 'comedy|school': 1.08, 'comedy|family': 1.1, 'comedy|animals': 1.12, 'comedy|friendship': 1.05, 'comedy|christmas': 1.08, 'comedy|heist': 1.05, 'comedy|supernatural': 1.05, 'comedy|sports': 1.03, 'comedy|adventure': 1.12, 'comedy|fantasy': 1.08,
  'thriller|crime': 1.1, 'thriller|mystery': 1.1, 'thriller|detective': 1.05, 'thriller|survival': 1.05, 'thriller|legal': 1.06, 'thriller|espionage': 1.04, 'thriller|political': 1, 'thriller|marriage': 1.08,
  'scifi|space': 1.12, 'scifi|dystopia': 1.08, 'scifi|adventure': 1.12, 'scifi|superhero': 1.06, 'scifi|disaster': 1.04, 'scifi|mystery': 1.03, 'scifi|timetravel': 1.06, 'scifi|romance': 0.9,
  'drama|historical': 1.12, 'drama|war': 1.08, 'drama|romance': 1.08, 'drama|sports': 1.08, 'drama|music': 1.12, 'drama|crime': 1.04, 'drama|legal': 1.05, 'drama|family': 1.02, 'drama|superhero': 0.86, 'drama|space': 0.96,
  'action|superhero': 1.15, 'action|adventure': 1.14, 'action|espionage': 1.08, 'action|revenge': 1.06, 'action|war': 1.04, 'action|fantasy': 1.06, 'action|mythology': 1.05, 'action|disaster': 1.05, 'action|heist': 1.05, 'action|western': 0.92, 'action|marriage': 0.86,
  'horror|supernatural': 1.14, 'horror|survival': 1.06, 'horror|school': 1.05, 'horror|family': 1.04, 'horror|mythology': 1.02, 'horror|space': 1.02, 'horror|romance': 0.88, 'horror|sports': 0.86, 'horror|christmas': 0.98,
  'musical|fantasy': 1.16, 'musical|romance': 1.08, 'musical|music': 1.08, 'musical|animals': 1.12, 'musical|family': 1.12, 'musical|war': 0.86, 'musical|crime': 0.9, 'musical|ambition': 1.05,
  'documentary|music': 1.18, 'documentary|animals': 1.12, 'documentary|crime': 1.08, 'documentary|sports': 1.08, 'documentary|historical': 1.04, 'documentary|superhero': 0.8,
};
/** Pairs without a figure of their own fall back to whether the genre commonly uses the theme. Unusual is not doomed. */
export const comboDemand = (genre: string, theme: string): number => COMBOS[`${genre}|${theme}`] ?? (GENRE_THEMES[genre]?.includes(theme) ? 1 : 0.95);

/** How each region leans, per genre: North America, Europe, East Asia, South Asia, Latin America, other. */
export const GENRE_REGION: Record<Genre, RegionVec> = {
  drama: [0.98, 1.12, 1.04, 1.12, 0.96, 1],
  comedy: [1.12, 1.02, 0.82, 0.95, 1, 0.95],
  action: [0.96, 0.96, 1.14, 1.12, 1.04, 1.06],
  scifi: [1.02, 0.98, 1.1, 0.82, 0.96, 1],
  thriller: [1, 1.04, 1.08, 1, 0.98, 1],
  horror: [1.08, 0.92, 0.94, 0.86, 1.28, 1.08],
  musical: [1.08, 1, 0.86, 1.35, 0.98, 1],
  documentary: [1.05, 1.12, 0.85, 0.8, 0.95, 1],
};
const R = (na: number, eu: number, ea: number, sa: number, la: number, ot: number): RegionVec => [na, eu, ea, sa, la, ot];
/** Themes that are clearly stronger or weaker in some places. */
export const THEME_REGION: Record<string, RegionVec> = {
  superhero: R(1.12, 0.95, 0.92, 0.92, 1.16, 1.02), western: R(1.22, 0.94, 0.7, 0.72, 0.96, 0.92), sports: R(1.14, 0.94, 0.86, 1.1, 0.96, 1), legal: R(1.14, 0.92, 0.9, 0.9, 0.86, 0.9), political: R(1.06, 1.06, 0.8, 0.95, 0.9, 0.92),
  romance: R(1.02, 1.02, 1.02, 1.12, 1.04, 1), family: R(1.02, 1, 1.04, 1.12, 1.08, 1), christmas: R(1.14, 1.12, 0.7, 0.6, 0.98, 0.92), holiday: R(1.16, 0.98, 0.76, 0.76, 0.88, 0.88), school: R(1.08, 0.94, 1.08, 0.92, 0.95, 0.96),
  mythology: R(0.92, 0.98, 1.16, 1.26, 0.96, 1), fantasy: R(1, 1.02, 1.12, 1, 1, 1), historical: R(0.94, 1.12, 1.1, 1.16, 0.92, 1), supernatural: R(1.02, 0.94, 1.02, 0.92, 1.2, 1.06), mob: R(1.06, 1.08, 1.04, 1, 0.96, 0.96),
  music: R(1.04, 1.02, 0.86, 1.24, 1.04, 1), dance: R(0.98, 1, 0.94, 1.26, 1.1, 1), war: R(1.02, 1.06, 1.08, 1.02, 0.88, 0.96), disaster: R(0.98, 0.94, 1.18, 0.96, 1.04, 1.02), revenge: R(1, 0.96, 1.1, 1.18, 1.04, 1.02), workplace: R(1.12, 1.02, 0.86, 0.84, 0.88, 0.9),
};
export const themeRegion = (theme: string, r: number): number => THEME_REGION[theme]?.[r] ?? 1;
export const genreRegion = (g: number, r: number): number => GENRE_REGION[GENRES[g]!][r]!;
