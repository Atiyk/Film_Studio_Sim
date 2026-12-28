import type { SegVec } from './genres';

export interface ThemeDef {
  id: string;
  label: string;
  /** Additive change to segment appeal. */
  seg: Partial<Record<number, number>>;
  travel?: number;
  cost?: number;
  /** Adds to the craft a script needs to work. */
  complexity?: number;
}

// Segment order: 0 Families, 1 Teens, 2 Date night, 3 Thrill seekers, 4 Horror crowd, 5 Grown-ups, 6 Cinephiles, 7 Event crowd
const t = (id: string, label: string, seg: ThemeDef['seg'], travel = 1, cost = 1, complexity = 0): ThemeDef => ({ id, label, seg, travel, cost, complexity });

export const THEMES = [
  t('romance', 'Romance', { 2: 0.28, 1: 0.05, 3: -0.12, 5: 0.06 }),
  t('friendship', 'Friendship', { 0: 0.1, 1: 0.1, 2: 0.05 }),
  t('family', 'Family', { 0: 0.24, 5: 0.08, 4: -0.06 }),
  t('comingofage', 'Coming-of-age', { 1: 0.22, 6: 0.08, 5: -0.05 }, 0.94, 0.95),
  t('marriage', 'Marriage', { 2: 0.14, 5: 0.16, 1: -0.16 }, 0.9, 0.95),
  t('workplace', 'Workplace', { 5: 0.1, 2: 0.06, 1: -0.05 }, 0.86, 0.9),
  t('school', 'School', { 1: 0.26, 0: 0.06, 5: -0.1 }, 0.92, 0.92),
  t('sports', 'Sports', { 3: 0.08, 0: 0.08, 5: 0.08, 7: 0.05 }, 0.88, 1.05),
  t('music', 'Music', { 1: 0.08, 2: 0.1, 5: 0.06 }, 1, 1.05),
  t('dance', 'Dance', { 1: 0.12, 2: 0.14, 3: -0.08 }, 1.05, 1),
  t('medical', 'Medical', { 5: 0.14, 1: -0.08 }, 0.95, 0.95, 0.4),
  t('legal', 'Legal', { 5: 0.18, 6: 0.05, 1: -0.12 }, 0.84, 0.9, 0.6),
  t('political', 'Political', { 5: 0.14, 6: 0.14, 1: -0.14 }, 0.82, 1, 0.8),
  t('crime', 'Crime', { 3: 0.1, 5: 0.12, 0: -0.12 }),
  t('mob', 'Organized crime', { 5: 0.16, 6: 0.1, 3: 0.08, 0: -0.18 }, 1, 1.08, 0.5),
  t('heist', 'Heist', { 3: 0.14, 2: 0.08, 7: 0.06 }, 1.05, 1.08, 0.7),
  t('mystery', 'Mystery', { 5: 0.12, 2: 0.05, 6: 0.04 }, 1, 0.95, 0.6),
  t('detective', 'Detective', { 5: 0.12, 3: 0.05 }, 1, 0.97, 0.6),
  t('espionage', 'Espionage', { 3: 0.14, 5: 0.1, 7: 0.05 }, 1.1, 1.15, 0.8),
  t('revenge', 'Revenge', { 3: 0.16, 4: 0.05, 0: -0.12 }, 1.05),
  t('superhero', 'Superhero', { 1: 0.18, 3: 0.2, 7: 0.24, 0: 0.12, 6: -0.14 }, 1.12, 1.4, 0.2),
  t('space', 'Space', { 3: 0.12, 7: 0.14, 6: 0.04 }, 1.1, 1.35, 0.3),
  t('dystopia', 'Dystopia', { 1: 0.12, 3: 0.08, 6: 0.06, 0: -0.12 }, 1.04, 1.2, 0.4),
  t('timetravel', 'Time travel', { 1: 0.08, 3: 0.08, 7: 0.08 }, 1.05, 1.15, 1),
  t('supernatural', 'Supernatural', { 4: 0.2, 1: 0.08 }, 1.05, 1.08),
  t('fantasy', 'Fantasy', { 0: 0.18, 1: 0.12, 7: 0.16, 5: -0.06 }, 1.1, 1.35, 0.4),
  t('medieval', 'Medieval', { 3: 0.12, 5: 0.06, 7: 0.05 }, 1.04, 1.28, 0.3),
  t('western', 'Western', { 5: 0.14, 3: 0.08, 1: -0.14 }, 0.84, 1.1),
  t('historical', 'Historical', { 5: 0.2, 6: 0.12, 1: -0.14 }, 0.96, 1.22, 0.4),
  t('mythology', 'Mythology', { 3: 0.1, 7: 0.12, 0: 0.05 }, 1.12, 1.3, 0.3),
  t('war', 'War', { 5: 0.16, 3: 0.12, 6: 0.05, 0: -0.18 }, 1, 1.3, 0.4),
  t('rebellion', 'Rebellion', { 1: 0.08, 3: 0.12 }, 1.04, 1.15, 0.3),
  t('survival', 'Survival', { 3: 0.12, 4: 0.08, 0: -0.06 }, 1.06, 1.05),
  t('adventure', 'Adventure', { 0: 0.22, 7: 0.14, 3: 0.08, 1: 0.06 }, 1.12, 1.22),
  t('exploration', 'Exploration', { 0: 0.08, 6: 0.08, 7: 0.05 }, 1.05, 1.15),
  t('animals', 'Animals', { 0: 0.3, 3: -0.1, 4: -0.06 }, 1.08, 1.1),
  t('disaster', 'Disaster', { 3: 0.14, 7: 0.18 }, 1.14, 1.35),
  t('holiday', 'Holiday gathering', { 0: 0.14, 2: 0.1, 5: 0.06 }, 0.88, 0.95),
  t('christmas', 'Christmas', { 0: 0.22, 2: 0.12, 5: 0.06 }, 0.9, 0.97),
  t('summer', 'Summer vacation', { 1: 0.16, 0: 0.08, 2: 0.1 }, 0.96, 0.98),
  t('redemption', 'Redemption', { 5: 0.14, 6: 0.08 }, 0.96, 0.96),
  t('ambition', 'Ambition', { 5: 0.12, 6: 0.1 }, 0.94, 0.98, 0.2),
] as const satisfies readonly ThemeDef[];

export type ThemeId = (typeof THEMES)[number]['id'];
export const THEME_DEFS = Object.fromEntries(THEMES.map((x) => [x.id, x])) as unknown as Record<string, ThemeDef>;
export const THEME_IDS: readonly string[] = THEMES.map((x) => x.id);
export const themeIndex: Record<string, number> = Object.fromEntries(THEME_IDS.map((x, i) => [x, i]));
export type { SegVec };

/** Themes a studio of a given genre tends to reach for. A tendency for the generator, never a quality bonus. */
export const GENRE_THEMES: Record<string, string[]> = {
  drama: ['family', 'marriage', 'historical', 'political', 'legal', 'medical', 'redemption', 'ambition', 'war', 'romance', 'comingofage', 'sports', 'crime', 'western', 'music', 'friendship', 'mob'],
  comedy: ['romance', 'friendship', 'family', 'workplace', 'school', 'sports', 'marriage', 'christmas', 'holiday', 'summer', 'heist', 'supernatural', 'animals', 'music', 'dance', 'timetravel'],
  action: ['superhero', 'espionage', 'revenge', 'heist', 'adventure', 'crime', 'disaster', 'war', 'mythology', 'medieval', 'survival', 'rebellion', 'western', 'fantasy', 'mob', 'space'],
  scifi: ['space', 'dystopia', 'timetravel', 'superhero', 'exploration', 'rebellion', 'survival', 'disaster', 'adventure', 'mystery', 'family'],
  thriller: ['crime', 'mystery', 'detective', 'espionage', 'revenge', 'legal', 'political', 'survival', 'medical', 'heist', 'marriage', 'mob', 'ambition'],
  horror: ['supernatural', 'survival', 'family', 'school', 'mythology', 'mystery', 'medical', 'summer', 'friendship', 'animals', 'medieval', 'space', 'christmas'],
  musical: ['music', 'romance', 'dance', 'ambition', 'fantasy', 'family', 'historical', 'christmas', 'friendship', 'school', 'comingofage', 'animals'],
  documentary: ['music', 'political', 'sports', 'historical', 'animals', 'exploration', 'crime', 'medical', 'war', 'ambition', 'dance', 'survival'],
};
