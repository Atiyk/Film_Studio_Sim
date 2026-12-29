export const GENRES = ['drama', 'comedy', 'action', 'scifi', 'thriller', 'horror', 'musical', 'documentary'] as const;
export type Genre = (typeof GENRES)[number];
export const NG = GENRES.length;
export const genreIndex = Object.fromEntries(GENRES.map((g, i) => [g, i])) as Record<Genre, number>;

/**
 * Audience segments. Films compete because they draw on the same segments, so overlap between two
 * films falls out of these vectors instead of being hand-written for each pair.
 */
export const SEGMENTS = ['Families', 'Teens', 'Date night', 'Thrill seekers', 'Horror crowd', 'Grown-ups', 'Cinephiles', 'Event crowd'] as const;
export const NS = SEGMENTS.length;
export type SegVec = [number, number, number, number, number, number, number, number];

/** "horror films", "thrillers". */
export const GENRE_FILMS: Record<Genre, string> = { drama: 'dramas', comedy: 'comedies', action: 'action films', scifi: 'science fiction films', thriller: 'thrillers', horror: 'horror films', musical: 'musicals', documentary: 'documentaries' };
/** "a horror film", "a thriller". */
export const A_GENRE_FILM: Record<Genre, string> = { drama: 'a drama', comedy: 'a comedy', action: 'an action film', scifi: 'a science fiction film', thriller: 'a thriller', horror: 'a horror film', musical: 'a musical', documentary: 'a documentary' };

export interface GenreDef {
  id: Genre;
  label: string;
  seg: SegVec;
  /** How well the genre crosses borders. 1 = neutral. */
  travel: number;
  /** Relative cost of staging it. */
  cost: number;
  /** Extra weight for each craft component: script, director, cast, production, post. */
  craft: [number, number, number, number, number];
  /** What a lead performance in this genre leans on. */
  charisma: number;
  /** Front-loading of demand: horror burns fast, drama builds. */
  rush: number;
  /** Marketing positions that describe the genre honestly. */
  angles: string[];
}

export const GENRE_DEFS: Record<Genre, GenreDef> = {
  drama: { id: 'drama', label: 'Drama', seg: [0.12, 0.16, 0.36, 0.16, 0.08, 0.72, 0.85, 0.22], travel: 0.82, cost: 0.85, craft: [0.04, 0.01, 0.04, -0.06, -0.03], charisma: 0.2, rush: 0.9, angles: ['emotion', 'acclaim', 'star'] },
  comedy: { id: 'comedy', label: 'Comedy', seg: [0.36, 0.5, 0.66, 0.24, 0.12, 0.46, 0.3, 0.36], travel: 0.74, cost: 0.8, craft: [0.05, -0.02, 0.05, -0.05, -0.03], charisma: 0.5, rush: 0.97, angles: ['humor', 'star'] },
  action: { id: 'action', label: 'Action', seg: [0.24, 0.62, 0.36, 0.95, 0.24, 0.4, 0.2, 0.72], travel: 1.24, cost: 1.35, craft: [-0.07, 0.03, -0.03, 0.05, 0.02], charisma: 0.45, rush: 1.1, angles: ['action', 'spectacle', 'star'] },
  scifi: { id: 'scifi', label: 'Science fiction', seg: [0.24, 0.6, 0.3, 0.86, 0.28, 0.32, 0.45, 0.68], travel: 1.18, cost: 1.2, craft: [-0.02, 0.02, -0.05, 0.02, 0.03], charisma: 0.28, rush: 1.08, angles: ['spectacle', 'suspense', 'action'] },
  thriller: { id: 'thriller', label: 'Thriller', seg: [0.04, 0.34, 0.46, 0.55, 0.52, 0.62, 0.45, 0.32], travel: 0.98, cost: 0.9, craft: [0.03, 0.03, 0, -0.05, -0.01], charisma: 0.25, rush: 1, angles: ['suspense', 'star', 'acclaim'] },
  horror: { id: 'horror', label: 'Horror', seg: [0.02, 0.56, 0.4, 0.34, 0.98, 0.16, 0.28, 0.24], travel: 1.02, cost: 0.7, craft: [-0.01, 0.06, -0.04, -0.03, 0.02], charisma: 0.22, rush: 1.22, angles: ['suspense', 'spectacle'] },
  musical: { id: 'musical', label: 'Musical', seg: [0.58, 0.44, 0.56, 0.1, 0.04, 0.52, 0.4, 0.44], travel: 0.9, cost: 1.15, craft: [-0.03, 0.01, 0.04, 0, -0.02], charisma: 0.6, rush: 0.92, angles: ['emotion', 'spectacle', 'romance'] },
  documentary: { id: 'documentary', label: 'Documentary', seg: [0.1, 0.07, 0.1, 0.07, 0.03, 0.34, 0.62, 0.05], travel: 0.66, cost: 0.3, craft: [0.06, 0.08, -0.15, -0.03, 0.04], charisma: 0.15, rush: 0.88, angles: ['acclaim', 'emotion'] },
};
export const GENRE_LIST = GENRES.map((g) => GENRE_DEFS[g]);
