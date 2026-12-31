import type { Genre } from './genres';
import type { RegionVec } from './regions';

/**
 * Where the starting audience comes from. A frozen snapshot of published aggregates, retrieved in December 2026. Nothing here is fetched while the
 * game runs, no film or person is named, and nothing in the engine compares results with these figures or pulls toward them once a game has begun.
 *
 * Source: The Numbers, "Market Performance by Genre" and yearly market summaries (the-numbers.com/market), domestic gross.
 * Thresholds: Box Office Mojo and The Numbers worldwide tables by release year. docs/SIMULATION.md lists every page and what was assumed.
 */
export const CALIBRATION_VERSION = 2;
/** Domestic year: tickets sold, gross and average ticket price, all as published. 2026 runs to week 51. */
export const PUBLIC_YEARS = [
  { year: 2023, tickets: 819.0e6, gross: 8.96e9, price: 10.94 },
  { year: 2024, tickets: 760.8e6, gross: 8.605e9, price: 11.31 },
  { year: 2025, tickets: 728.8e6, gross: 8.716e9, price: 11.96 },
  { year: 2026, tickets: 868.0e6, gross: 10.384e9, price: 11.96 },
] as const;
/** Published genre rows: share of domestic gross and number of films, 2023 to 2026. Null where the table printed no figure we could read. */
export const PUBLIC_GENRES: Record<string, { share: (number | null)[]; films: (number | null)[] }> = {
  Action: { share: [0.2891, 0.2937, 0.3122, 0.3111], films: [62, 84, 69, 68] },
  Adventure: { share: [0.2219, 0.1992, 0.2198, 0.2556], films: [50, 75, 59, 48] },
  Comedy: { share: [0.1225, 0.1028, 0.0456, 0.0674], films: [74, 94, 79, 75] },
  Horror: { share: [0.1006, 0.0984, 0.1552, 0.1253], films: [55, 53, 64, 66] },
  Drama: { share: [0.0999, 0.0897, 0.0725, 0.1216], films: [157, 194, 183, 169] },
  Musical: { share: [0.0551, 0.1337, 0.0915, 0.0174], films: [11, 20, 20, 8] },
  Thriller: { share: [0.0488, 0.0585, 0.0582, 0.0633], films: [52, 68, 73, 57] },
  Concert: { share: [0.0263, null, null, 0.006], films: [13, null, null, 13] },
  'Romantic comedy': { share: [0.0153, 0.01, 0.0069, null], films: [14, 9, 18, null] },
  'Black comedy': { share: [0.0094, 0.0036, 0.0265, 0.0085], films: [7, 6, 20, 15] },
  Western: { share: [0.0076, null, null, null], films: [4, null, null, null] },
  Documentary: { share: [0.0032, 0.0044, 0.0068, 0.0154], films: [86, 80, 82, 87] },
};
/** Assumption: how each published genre divides over the eight used here. Adventure is mostly spectacle, animated comedy and fantasy. Each row adds up to 1. */
export const CROSSWALK: Record<string, Partial<Record<Genre, number>>> = {
  Action: { action: 0.76, scifi: 0.24 },
  Adventure: { action: 0.32, scifi: 0.24, comedy: 0.24, musical: 0.1, drama: 0.1 },
  Comedy: { comedy: 1 },
  Horror: { horror: 1 },
  Drama: { drama: 1 },
  Musical: { musical: 1 },
  Thriller: { thriller: 1 },
  Concert: { documentary: 0.5, musical: 0.5 },
  'Romantic comedy': { comedy: 1 },
  'Black comedy': { comedy: 1 },
  Western: { drama: 0.5, action: 0.5 },
  Documentary: { documentary: 1 },
};
/** Assumption: recent years say more about the audience a studio meets on day one, and no single year decides it. */
export const YEAR_WEIGHTS = [0.2, 0.25, 0.27, 0.28];

/** Mapped mix of domestic admissions, averaged over the years. It is a check on the first years of a simulation and the source of `USUAL_TICKETS`. */
export function publicMix(): Record<Genre, number> {
  const out: Record<Genre, number> = { drama: 0, comedy: 0, action: 0, scifi: 0, thriller: 0, horror: 0, musical: 0, documentary: 0 };
  let all = 0;
  for (const [name, row] of Object.entries(PUBLIC_GENRES)) {
    const share = row.share.reduce<number>((a, x, i) => a + (x ?? 0) * YEAR_WEIGHTS[i]!, 0);
    for (const [g, k] of Object.entries(CROSSWALK[name]!)) {
      out[g as Genre] += share * k;
      all += share * k;
    }
  }
  for (const g of Object.keys(out) as Genre[]) out[g] = Math.round((out[g] / all) * 1000) / 1000;
  return out;
}
/** Tickets a North American year usually sells, from the same table. */
export const USUAL_YEAR = Math.round(PUBLIC_YEARS.reduce((a, y, i) => a + y.tickets * YEAR_WEIGHTS[i]!, 0) / 1e6) * 1e6;

/** Films released in a year that passed each worldwide total, in millions, as published. Only for checking simulations. Prices here are higher, so these are a guide and not a target. */
export const PUBLIC_THRESHOLDS: { over: number; perYear: number[] }[] = [
  { over: 100, perYear: [65, 54, 56, 56] },
  { over: 250, perYear: [31, 26, 23, 22] },
  { over: 500, perYear: [10, 9, 13, 12] },
  { over: 1000, perYear: [2, 3, 4, 6] },
  { over: 2000, perYear: [0, 0, 1, 1] },
];

/**
 * How many people there are for each kind of film, as two separate things. `interest`: who likes such films at all, wherever they watch them.
 * `goes`: how ready those people are to leave home for one. The product is what theatres can sell to. Digital services and home release look at `interest`.
 */
export const AUDIENCE_BASE: Record<Genre, { interest: number; goes: number }> = {
  drama: { interest: 1.2, goes: 0.88 },
  comedy: { interest: 1.12, goes: 0.86 },
  action: { interest: 1.12, goes: 1.08 },
  scifi: { interest: 1.03, goes: 1.06 },
  thriller: { interest: 1, goes: 0.84 },
  horror: { interest: 0.92, goes: 1.08 },
  musical: { interest: 0.88, goes: 1 },
  documentary: { interest: 0.9, goes: 0.66 },
};
/** How each region leans on whether a film is a reason to go out at all: North America, Europe, East Asia, South Asia, Latin America, other. */
export const GOES_REGION: RegionVec = [1, 0.98, 1.02, 1.04, 1.02, 1];
