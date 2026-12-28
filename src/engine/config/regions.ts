/** Regions, screens and theatre circuits. These are game-design assumptions, not real-world inventory. */
export const REGION_IDS = ['na', 'eu', 'ea', 'sa', 'la', 'ot'] as const;
export type RegionId = (typeof REGION_IDS)[number];
export type RegionVec = [number, number, number, number, number, number];

export interface RegionDef {
  id: RegionId;
  name: string;
  short: string;
  domestic: boolean;
  screens: number;
  ticketPrice: number;
  /** Potential moviegoers, in people. */
  population: number;
  /** Weekly moviegoing occasions the market can comfortably absorb before films crowd each other out. */
  weeklyOccasions: number;
  /** Cost of buying one point of awareness, relative to North America. */
  mediaCost: number;
  /** Default share of the gross that goes to the distributor. */
  distributorShare: number;
  /** How strongly this market follows the North American calendar. */
  seasonality: number;
}

export const REGIONS: readonly RegionDef[] = [
  { id: 'na', name: 'North America', short: 'N. America', domestic: true, screens: 50_000, ticketPrice: 15, population: 210e6, weeklyOccasions: 17e6, mediaCost: 1, distributorShare: 0.5, seasonality: 1 },
  { id: 'eu', name: 'Europe', short: 'Europe', domestic: false, screens: 25_000, ticketPrice: 10, population: 150e6, weeklyOccasions: 11.5e6, mediaCost: 0.42, distributorShare: 0.4, seasonality: 0.75 },
  { id: 'ea', name: 'East Asia', short: 'East Asia', domestic: false, screens: 45_000, ticketPrice: 10, population: 185e6, weeklyOccasions: 14.5e6, mediaCost: 0.46, distributorShare: 0.4, seasonality: 0.45 },
  { id: 'sa', name: 'South Asia', short: 'South Asia', domestic: false, screens: 15_000, ticketPrice: 10, population: 66e6, weeklyOccasions: 5e6, mediaCost: 0.14, distributorShare: 0.4, seasonality: 0.35 },
  { id: 'la', name: 'Latin America', short: 'Latin Am.', domestic: false, screens: 10_000, ticketPrice: 10, population: 72e6, weeklyOccasions: 5.6e6, mediaCost: 0.16, distributorShare: 0.4, seasonality: 0.6 },
  { id: 'ot', name: 'Other markets', short: 'Other', domestic: false, screens: 5_000, ticketPrice: 10, population: 36e6, weeklyOccasions: 2.8e6, mediaCost: 0.09, distributorShare: 0.4, seasonality: 0.5 },
];
export const NR = REGIONS.length;
/** Index of the home market. */
export const NA = 0;

export interface ChainDef {
  name: string;
  region: number;
  screens: number;
  /** 0 = pure multiplex, 1 = art house. */
  specialty: number;
}

/** Screen counts per region must add up to the region's inventory (checked by a test). */
export const CHAINS: readonly ChainDef[] = [
  { name: 'Crestline Cinemas', region: 0, screens: 14_000, specialty: 0.1 },
  { name: 'Grand Avenue Theatres', region: 0, screens: 11_500, specialty: 0.15 },
  { name: 'Starling Multiplex', region: 0, screens: 9_500, specialty: 0.05 },
  { name: 'Harbor & Pine', region: 0, screens: 7_000, specialty: 0.35 },
  { name: 'Paragon Picture Houses', region: 0, screens: 5_000, specialty: 0.5 },
  { name: 'Lantern Arthouse Group', region: 0, screens: 3_000, specialty: 0.95 },
  { name: 'Kinoplan', region: 1, screens: 10_500, specialty: 0.2 },
  { name: 'Palais Réunis', region: 1, screens: 9_000, specialty: 0.5 },
  { name: 'Northlight Cinemas', region: 1, screens: 5_500, specialty: 0.3 },
  { name: 'Jade Lantern Cinemas', region: 2, screens: 20_000, specialty: 0.1 },
  { name: 'Skybridge Screens', region: 2, screens: 15_000, specialty: 0.15 },
  { name: 'Tidewater Cineplex', region: 2, screens: 10_000, specialty: 0.35 },
  { name: 'Monsoon Talkies', region: 3, screens: 9_000, specialty: 0.15 },
  { name: 'Peacock Screens', region: 3, screens: 6_000, specialty: 0.3 },
  { name: 'Cine Aurora', region: 4, screens: 6_000, specialty: 0.2 },
  { name: 'Salas del Sur', region: 4, screens: 4_000, specialty: 0.4 },
  { name: 'Southern Cross Exhibition', region: 5, screens: 5_000, specialty: 0.25 },
];
export const NC = CHAINS.length;
export const CHAINS_BY_REGION: readonly (readonly number[])[] = REGIONS.map((_, r) => CHAINS.flatMap((c, i) => (c.region === r ? [i] : [])));
