/** Starting shapes for rival studios. They are starting points: every one of them can drift, fail or be replaced. */
export interface StudioSeed {
  archetype: string;
  slate: number;
  /** Typical all-in production budget, dollars. */
  budget: number;
  sigma: number;
  cash: number;
  prestige: number;
  commercial: number;
  risk: number;
  taste: number;
  skill: number;
  marketing: number;
  arm: 'major' | 'specialty' | null;
  /** drama, comedy, action, scifi, thriller, horror, musical, documentary */
  genres: number[];
}
export const STUDIO_SEEDS: StudioSeed[] = [
  { archetype: 'Global franchise powerhouse', slate: 11, budget: 88e6, sigma: 0.85, cash: 1500e6, prestige: 46, commercial: 92, risk: 0.55, taste: 0.2, skill: 0.92, marketing: 1.1, arm: 'major', genres: [0.6, 1, 3.2, 2.6, 0.5, 0.2, 0.9, 0.05] },
  { archetype: 'Diversified major', slate: 13, budget: 48e6, sigma: 1, cash: 1200e6, prestige: 54, commercial: 85, risk: 0.45, taste: 0.4, skill: 0.9, marketing: 1, arm: 'major', genres: [1.4, 1.8, 1.7, 1.2, 1.3, 1, 0.7, 0.1] },
  { archetype: 'Diversified major', slate: 12, budget: 52e6, sigma: 0.95, cash: 1000e6, prestige: 48, commercial: 80, risk: 0.55, taste: 0.35, skill: 0.88, marketing: 1.05, arm: 'major', genres: [1, 1.6, 2, 1.3, 1.4, 1.4, 0.6, 0.1] },
  { archetype: 'Action-focused major', slate: 9, budget: 58e6, sigma: 0.8, cash: 700e6, prestige: 34, commercial: 74, risk: 0.65, taste: 0.15, skill: 0.84, marketing: 1.12, arm: 'major', genres: [0.4, 0.8, 4, 1.8, 1.8, 0.6, 0.1, 0.05] },
  { archetype: 'Family entertainment specialist', slate: 7, budget: 60e6, sigma: 0.75, cash: 800e6, prestige: 50, commercial: 78, risk: 0.4, taste: 0.35, skill: 0.9, marketing: 1, arm: 'major', genres: [0.6, 2.6, 0.9, 0.8, 0.05, 0.02, 2, 0.2] },
  { archetype: 'Mid-budget commercial studio', slate: 9, budget: 24e6, sigma: 0.7, cash: 330e6, prestige: 38, commercial: 62, risk: 0.45, taste: 0.35, skill: 0.85, marketing: 1, arm: 'specialty', genres: [1.2, 2, 1.3, 0.6, 2, 1.2, 0.4, 0.1] },
  { archetype: 'Horror specialist', slate: 8, budget: 7e6, sigma: 0.6, cash: 140e6, prestige: 30, commercial: 55, risk: 0.6, taste: 0.3, skill: 0.9, marketing: 0.95, arm: 'specialty', genres: [0.1, 0.4, 0.2, 0.5, 1.4, 6, 0.02, 0.05] },
  { archetype: 'Prestige independent', slate: 8, budget: 13e6, sigma: 0.65, cash: 130e6, prestige: 76, commercial: 42, risk: 0.5, taste: 0.95, skill: 0.93, marketing: 0.9, arm: 'specialty', genres: [5, 0.9, 0.15, 0.6, 1.4, 0.7, 0.5, 0.7] },
  { archetype: 'Romance and comedy specialist', slate: 7, budget: 15e6, sigma: 0.6, cash: 120e6, prestige: 34, commercial: 54, risk: 0.35, taste: 0.35, skill: 0.86, marketing: 1, arm: null, genres: [1.3, 5, 0.1, 0.1, 0.2, 0.1, 1.2, 0.05] },
  { archetype: 'Genre independent', slate: 6, budget: 11e6, sigma: 0.7, cash: 80e6, prestige: 40, commercial: 42, risk: 0.65, taste: 0.5, skill: 0.84, marketing: 1, arm: null, genres: [0.6, 0.6, 1.2, 1.8, 2.4, 2, 0.1, 0.1] },
  { archetype: 'Prestige independent', slate: 5, budget: 6.5e6, sigma: 0.6, cash: 45e6, prestige: 64, commercial: 26, risk: 0.5, taste: 1, skill: 0.88, marketing: 0.85, arm: null, genres: [5, 0.8, 0.05, 0.4, 0.9, 0.5, 0.4, 1.4] },
  { archetype: 'Documentary house', slate: 5, budget: 2.6e6, sigma: 0.55, cash: 24e6, prestige: 58, commercial: 20, risk: 0.35, taste: 0.95, skill: 0.88, marketing: 0.85, arm: null, genres: [1, 0.1, 0.02, 0.02, 0.1, 0.05, 0.15, 6] },
  { archetype: 'Small independent', slate: 4, budget: 4e6, sigma: 0.7, cash: 22e6, prestige: 26, commercial: 20, risk: 0.6, taste: 0.6, skill: 0.78, marketing: 1, arm: null, genres: [2, 1.6, 0.4, 0.4, 1.4, 1.8, 0.2, 0.4] },
  { archetype: 'Small independent', slate: 4, budget: 3e6, sigma: 0.7, cash: 16e6, prestige: 20, commercial: 16, risk: 0.7, taste: 0.45, skill: 0.75, marketing: 1.05, arm: null, genres: [1, 2, 0.5, 0.5, 1.2, 2.6, 0.2, 0.2] },
  { archetype: 'Music and stage specialist', slate: 4, budget: 17e6, sigma: 0.55, cash: 85e6, prestige: 44, commercial: 40, risk: 0.45, taste: 0.55, skill: 0.85, marketing: 1, arm: null, genres: [1.6, 1.2, 0.05, 0.1, 0.1, 0.05, 5, 0.6] },
];
export const DISTRIBUTOR_SEEDS = [
  { name: 'Northstar Releasing', kind: 'specialty', leverage: 0.5, regions: [0, 1, 4, 5], prestige: 0.5, fee: 0.23, max: 32e6, cash: 160e6, genres: [0.6, 0.2, -0.2, 0, 0.4, 0, 0.2, 0.2] },
  { name: 'Midnight Special', kind: 'specialty', leverage: 0.46, regions: [0, 1, 2, 3, 4, 5], prestige: 0, fee: 0.24, max: 28e6, cash: 140e6, genres: [-0.5, -0.2, 0.3, 0.4, 0.5, 1, -0.6, -0.8] },
  { name: 'Clerestory Films', kind: 'boutique', leverage: 0.27, regions: [0], prestige: 1, fee: 0.21, max: 5e6, cash: 26e6, genres: [0.8, -0.1, -0.7, -0.2, 0.2, -0.1, 0.1, 0.9] },
  { name: 'Porchlight Distribution', kind: 'boutique', leverage: 0.25, regions: [0, 1], prestige: 0.2, fee: 0.24, max: 6e6, cash: 30e6, genres: [0.3, 0.7, -0.2, -0.3, 0, 0.1, 0.5, 0.2] },
  { name: 'Atlas & Vine International', kind: 'specialty', leverage: 0.42, regions: [1, 2, 3, 4, 5], prestige: 0.2, fee: 0.22, max: 34e6, cash: 150e6, genres: [0.1, -0.1, 0.4, 0.4, 0.2, 0.2, 0.1, -0.2] },
  { name: 'Ember Road', kind: 'boutique', leverage: 0.22, regions: [0, 1, 2, 3, 4, 5], prestige: -0.1, fee: 0.28, max: 4e6, cash: 20e6, genres: [0, 0.2, 0.3, 0.2, 0.3, 0.6, 0, 0] },
] as const;
export const STUDIO_COLORS = ['#2f43c4', '#b4432c', '#1f7a6b', '#8a5a00', '#7a3b8f', '#2b6c9e', '#8c2f4f', '#4d6b1f', '#5b4bb0', '#a14a1a', '#0f6b7d', '#6b4a35', '#96356f', '#3a5a40', '#495a86', '#7d2e2e'];
