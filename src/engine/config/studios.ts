/**
 * The companies that exist when a new game begins. These are starting positions: every one of them can
 * drift, fail or be replaced. `share` is the domestic distribution share the trade expects before any
 * film has opened. Nothing in the simulation reads it back to steer results.
 */
export interface StudioSeed {
  name: string;
  archetype: string;
  /** One line for the studio page. */
  plan: string;
  /** Expected share of domestic theatrical distribution, percent. */
  share: number;
  /** Theatrical releases a year, its own and acquired. */
  releases: [number, number];
  /** Films a year it makes itself. */
  slate: number;
  /** Films a year it is willing to pick up from other producers. */
  acquire: number;
  /** Usual production budgets, dollars. */
  range: [number, number];
  /** Typical all-in production budget, dollars. */
  budget: number;
  sigma: number;
  cash: number;
  prestige: number;
  commercial: number;
  /** How well moviegoers know the name, 0-100. */
  recognition: number;
  risk: number;
  taste: number;
  skill: number;
  marketing: number;
  arm: 'major' | 'specialty' | null;
  /** drama, comedy, action, scifi, thriller, horror, musical, documentary */
  genres: number[];
  themes: string[];
  /** Chance that a suitable project is animated. */
  animation: number;
  /** Appetite for books, comics and remakes over originals. */
  adapt: number;
  /** Appetite for turning hits into series. */
  series: number;
  /** Home region. */
  home: number;
}
type Seed = Omit<StudioSeed, 'share' | 'releases' | 'animation' | 'adapt' | 'series' | 'home' | 'acquire' | 'themes' | 'arm'> & Partial<StudioSeed>;
const seed = (x: Seed): StudioSeed => ({ share: 0, releases: [0, 0], animation: 0.04, adapt: 0.3, series: 0.3, home: 0, acquire: 0, themes: [], arm: null, ...x });

/** The eight companies with their own nationwide distribution. */
export const MAJOR_SEEDS: StudioSeed[] = [
  seed({ name: 'Crownlight Entertainment', archetype: 'Franchise and family major', plan: 'Event films, animation and adventure for the whole family, built to become franchises.', share: 26, releases: [13, 19], slate: 16, range: [50e6, 250e6], budget: 104e6, sigma: 0.45, cash: 2600e6, prestige: 46, commercial: 92, recognition: 84, risk: 0.5, taste: 0.2, skill: 0.95, marketing: 1.15, arm: 'major', genres: [0.5, 1.6, 3, 2.4, 0.2, 0.05, 1.9, 0.05], themes: ['family', 'adventure', 'superhero', 'fantasy', 'animals', 'space'], animation: 0.45, adapt: 0.45, series: 0.6 }),
  seed({ name: 'Atlas Motion Pictures', archetype: 'Diversified major', plan: 'A little of everything at every budget: action, horror, comedy and animation.', share: 20, releases: [19, 27], slate: 18, acquire: 5, range: [5e6, 220e6], budget: 68e6, sigma: 0.95, cash: 2000e6, prestige: 54, commercial: 86, recognition: 74, risk: 0.45, taste: 0.4, skill: 0.93, marketing: 1.05, arm: 'major', genres: [0.9, 2, 2.2, 1.2, 1, 2, 1.1, 0.05], themes: ['family', 'heist', 'supernatural', 'adventure', 'romance'], animation: 0.25, adapt: 0.35, series: 0.4 }),
  seed({ name: 'Meridian Entertainment', archetype: 'Selective commercial studio', plan: 'A few big swings a year: commercial dramas, action and event films, and the odd acquisition.', share: 11.4, releases: [4, 8], slate: 6, acquire: 1, range: [20e6, 200e6], budget: 150e6, sigma: 0.35, cash: 1300e6, prestige: 52, commercial: 84, recognition: 72, risk: 0.55, taste: 0.45, skill: 1, marketing: 1.25, arm: 'major', genres: [1.4, 0.7, 3, 1.8, 1.2, 0.1, 0.5, 0.05], themes: ['espionage', 'space', 'sports', 'historical', 'war'], adapt: 0.4, series: 0.45 }),
  seed({ name: 'Redwood Studios', archetype: 'Action and horror studio', plan: 'Action thrillers, horror and adaptations at sensible prices.', share: 10.4, releases: [10, 16], slate: 12.5, acquire: 3, range: [5e6, 130e6], budget: 56e6, sigma: 0.65, cash: 780e6, prestige: 36, commercial: 74, recognition: 62, risk: 0.6, taste: 0.2, skill: 0.95, marketing: 1.12, arm: 'major', genres: [0.4, 0.8, 2.8, 0.8, 2.2, 2.2, 0.3, 0.05], themes: ['revenge', 'dystopia', 'crime', 'survival', 'supernatural'], adapt: 0.5, series: 0.45 }),
  seed({ name: 'Stillwater Pictures', archetype: 'Auteur independent', plan: 'Original stories, prestige drama and unusual horror, led by directors.', share: 7, releases: [10, 16], slate: 10, acquire: 3, range: [2e6, 80e6], budget: 50e6, sigma: 0.65, cash: 420e6, prestige: 80, commercial: 56, recognition: 52, risk: 0.55, taste: 0.95, skill: 1, marketing: 1.18, arm: 'specialty', genres: [3.6, 1.2, 0.3, 0.9, 1.2, 2.6, 0.4, 0.5], themes: ['ambition', 'marriage', 'comingofage', 'mythology', 'music'], adapt: 0.15, series: 0.1 }),
  seed({ name: 'Summit Crest Pictures', archetype: 'Established-brand major', plan: 'Known stories, family films and commercial action and comedy.', share: 6.7, releases: [6, 12], slate: 8, range: [15e6, 180e6], budget: 54e6, sigma: 0.6, cash: 950e6, prestige: 40, commercial: 72, recognition: 58, risk: 0.45, taste: 0.25, skill: 0.86, marketing: 1, arm: 'major', genres: [0.5, 2.2, 2.6, 0.9, 0.4, 0.6, 0.7, 0.05], themes: ['family', 'espionage', 'animals', 'adventure', 'holiday'], animation: 0.25, adapt: 0.6, series: 0.45 }),
  seed({ name: 'Silvergate Entertainment', archetype: 'Event and prestige studio', plan: 'Expensive event films beside prestige projects and horror franchises.', share: 5.7, releases: [9, 15], slate: 9.5, acquire: 2, range: [10e6, 250e6], budget: 54e6, sigma: 0.85, cash: 900e6, prestige: 58, commercial: 66, recognition: 50, risk: 0.7, taste: 0.6, skill: 0.8, marketing: 0.85, arm: 'major', genres: [1.8, 0.7, 1.9, 1.3, 0.8, 1.7, 0.4, 0.1], themes: ['superhero', 'historical', 'fantasy', 'supernatural', 'political'], adapt: 0.4, series: 0.5 }),
  seed({ name: 'Horizon Pictures', archetype: 'Broad mid-budget studio', plan: 'A wide slate of mid-budget films, with many titles bought from producers abroad.', share: 3.9, releases: [18, 28], slate: 10, acquire: 10, range: [5e6, 120e6], budget: 30e6, sigma: 0.6, cash: 520e6, prestige: 38, commercial: 50, recognition: 42, risk: 0.4, taste: 0.4, skill: 0.8, marketing: 0.85, arm: 'major', genres: [1.5, 1.5, 1.2, 0.7, 1.6, 1, 0.4, 0.4], themes: ['romance', 'crime', 'sports', 'war', 'dance'], adapt: 0.35, series: 0.25 }),
];

/** Producers without nationwide distribution. They sell each film to somebody. */
export const INDIE_SEEDS: StudioSeed[] = [
  seed({ name: 'Lodestar Pictures', archetype: 'Mid-budget independent', plan: 'Commercial films at a careful price.', slate: 9, range: [6e6, 60e6], budget: 32e6, sigma: 0.55, cash: 210e6, prestige: 34, commercial: 48, recognition: 24, risk: 0.45, taste: 0.35, skill: 0.88, marketing: 1, genres: [1.2, 2, 1.2, 0.6, 2, 1, 0.3, 0.1] }),
  seed({ name: 'Nightjar Features', archetype: 'Horror specialist', plan: 'Small horror films, quickly made.', slate: 9, range: [1e6, 14e6], budget: 4.5e6, sigma: 0.55, cash: 90e6, prestige: 28, commercial: 46, recognition: 26, risk: 0.6, taste: 0.35, skill: 0.92, marketing: 0.95, genres: [0.1, 0.4, 0.1, 0.4, 1.4, 6, 0.02, 0.05], series: 0.5 }),
  seed({ name: 'Foxglove Films', archetype: 'Romance and comedy specialist', plan: 'Date-night comedies and love stories.', slate: 8, range: [2e6, 28e6], budget: 11e6, sigma: 0.55, cash: 95e6, prestige: 32, commercial: 44, recognition: 22, risk: 0.35, taste: 0.35, skill: 0.88, marketing: 1, genres: [1.2, 5, 0.05, 0.05, 0.2, 0.1, 1, 0.05], themes: ['romance', 'friendship', 'marriage'] }),
  seed({ name: 'Saltmarsh Cinema', archetype: 'Prestige independent', plan: 'Serious drama aimed at critics and awards.', slate: 7, range: [1.5e6, 20e6], budget: 6e6, sigma: 0.55, cash: 70e6, prestige: 66, commercial: 28, recognition: 18, risk: 0.5, taste: 1, skill: 0.93, marketing: 0.88, genres: [5, 0.8, 0.05, 0.3, 0.9, 0.4, 0.4, 0.9] }),
  seed({ name: 'Copperline Productions', archetype: 'Genre independent', plan: 'Thrillers and science fiction with ideas bigger than their budgets.', slate: 7, range: [2e6, 30e6], budget: 8e6, sigma: 0.6, cash: 72e6, prestige: 40, commercial: 38, recognition: 18, risk: 0.65, taste: 0.5, skill: 0.86, marketing: 1, genres: [0.5, 0.5, 1.2, 1.9, 2.4, 1.6, 0.1, 0.1] }),
  seed({ name: 'Tamarind Films', archetype: 'International producer', plan: 'Films made in India and sold around the world.', slate: 8, range: [1.5e6, 25e6], budget: 6e6, sigma: 0.6, cash: 80e6, prestige: 40, commercial: 40, recognition: 14, risk: 0.55, taste: 0.45, skill: 0.88, marketing: 1, home: 3, genres: [2, 1.2, 2, 0.2, 1, 0.4, 2, 0.2], themes: ['music', 'romance', 'historical', 'revenge'] }),
  seed({ name: 'Maison Clairière', archetype: 'International producer', plan: 'European drama and comedy with an eye on festivals.', slate: 8, range: [1.2e6, 22e6], budget: 5.5e6, sigma: 0.55, cash: 75e6, prestige: 62, commercial: 32, recognition: 14, risk: 0.5, taste: 0.9, skill: 0.92, marketing: 0.9, home: 1, genres: [4, 2, 0.2, 0.2, 1, 0.4, 0.5, 0.7], themes: ['marriage', 'historical', 'ambition', 'romance'] }),
  seed({ name: 'Kaze Animation Works', archetype: 'International producer', plan: 'Animated fantasy, science fiction and family films from Japan.', slate: 6, range: [4e6, 40e6], budget: 16e6, sigma: 0.5, cash: 95e6, prestige: 56, commercial: 46, recognition: 22, risk: 0.5, taste: 0.6, skill: 0.95, marketing: 1, home: 2, genres: [1, 0.9, 1.6, 2, 0.2, 0.2, 0.5, 0.02], themes: ['fantasy', 'adventure', 'school', 'mythology', 'space'], animation: 0.85, adapt: 0.55, series: 0.4 }),
  seed({ name: 'Hanbit Pictures', archetype: 'International producer', plan: 'Sharp thrillers and horror from Seoul.', slate: 6, range: [1.5e6, 25e6], budget: 7e6, sigma: 0.55, cash: 68e6, prestige: 54, commercial: 38, recognition: 14, risk: 0.65, taste: 0.65, skill: 0.95, marketing: 0.95, home: 2, genres: [1.4, 0.8, 1, 0.5, 2.6, 1.8, 0.1, 0.1], themes: ['crime', 'revenge', 'survival'] }),
  seed({ name: 'Yonder Films', archetype: 'Documentary house', plan: 'True stories, patiently told.', slate: 7, range: [0.5e6, 8e6], budget: 1.8e6, sigma: 0.55, cash: 22e6, prestige: 58, commercial: 20, recognition: 10, risk: 0.35, taste: 0.95, skill: 0.9, marketing: 0.88, genres: [0.6, 0.05, 0.02, 0.02, 0.05, 0.05, 0.1, 6] }),
  seed({ name: 'Driftwood Pictures', archetype: 'Small independent', plan: 'Whatever script they fell in love with this month.', slate: 6, range: [0.7e6, 9e6], budget: 2.6e6, sigma: 0.6, cash: 24e6, prestige: 30, commercial: 20, recognition: 8, risk: 0.6, taste: 0.65, skill: 0.82, marketing: 1, genres: [2, 1.6, 0.3, 0.3, 1.4, 1.6, 0.2, 0.5] }),
  seed({ name: 'Cinder & Co.', archetype: 'Small independent', plan: 'Loud, cheap genre films.', slate: 6, range: [0.6e6, 9e6], budget: 2.2e6, sigma: 0.6, cash: 20e6, prestige: 20, commercial: 20, recognition: 8, risk: 0.7, taste: 0.4, skill: 0.78, marketing: 1.05, genres: [0.6, 1.8, 0.6, 0.6, 1.4, 2.8, 0.1, 0.2] }),
  seed({ name: 'Gilded Stage Films', archetype: 'Music and stage specialist', plan: 'Musicals and backstage stories.', slate: 5, range: [4e6, 32e6], budget: 12e6, sigma: 0.5, cash: 80e6, prestige: 44, commercial: 38, recognition: 16, risk: 0.45, taste: 0.55, skill: 0.88, marketing: 1, genres: [1.4, 1.2, 0.02, 0.05, 0.1, 0.02, 5, 0.6], themes: ['music', 'dance', 'ambition'] }),
];
export const STUDIO_SEEDS: StudioSeed[] = [...MAJOR_SEEDS, ...INDIE_SEEDS];
/** The part of the starting market expected to belong to everyone else. */
export const OTHER_SHARE = 9;

export const DISTRIBUTOR_SEEDS = [
  { name: 'Northstar Releasing', kind: 'specialty', leverage: 0.5, regions: [0, 1, 4, 5], prestige: 0.5, fee: 0.23, max: 60e6, cash: 260e6, acquire: 11, genres: [0.6, 0.2, -0.2, 0, 0.4, 0, 0.2, 0.2] },
  { name: 'Midnight Special', kind: 'specialty', leverage: 0.46, regions: [0, 1, 2, 3, 4, 5], prestige: 0, fee: 0.24, max: 54e6, cash: 240e6, acquire: 11, genres: [-0.5, -0.2, 0.3, 0.4, 0.5, 1, -0.6, -0.8] },
  { name: 'Clerestory Films', kind: 'boutique', leverage: 0.27, regions: [0], prestige: 1, fee: 0.21, max: 8e6, cash: 36e6, acquire: 12, genres: [0.8, -0.1, -0.7, -0.2, 0.2, -0.1, 0.1, 0.9] },
  { name: 'Porchlight Distribution', kind: 'boutique', leverage: 0.25, regions: [0, 1], prestige: 0.2, fee: 0.24, max: 9e6, cash: 40e6, acquire: 12, genres: [0.3, 0.7, -0.2, -0.3, 0, 0.1, 0.5, 0.2] },
  { name: 'Harbor & Vine International', kind: 'specialty', leverage: 0.42, regions: [1, 2, 3, 4, 5], prestige: 0.2, fee: 0.22, max: 50e6, cash: 220e6, acquire: 16, genres: [0.1, -0.1, 0.4, 0.4, 0.2, 0.2, 0.1, -0.2] },
  { name: 'Ember Road', kind: 'boutique', leverage: 0.22, regions: [0, 1, 2, 3, 4, 5], prestige: -0.1, fee: 0.28, max: 6e6, cash: 26e6, acquire: 14, genres: [0, 0.2, 0.3, 0.2, 0.3, 0.6, 0, 0] },
] as const;
export const STUDIO_COLORS = ['#2f43c4', '#b4432c', '#1f7a6b', '#8a5a00', '#7a3b8f', '#2b6c9e', '#8c2f4f', '#4d6b1f', '#5b4bb0', '#a14a1a', '#0f6b7d', '#6b4a35', '#96356f', '#3a5a40', '#495a86', '#7d2e2e', '#3c5f8a', '#7a5c10', '#5a3d7a', '#1d6b52', '#8f3f3f'];
