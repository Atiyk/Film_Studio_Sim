import { GOES_REGION } from '../config/calibration';
import type { Genre } from '../config/genres';
import { REGIONS, NR } from '../config/regions';
import { BAL } from '../config/balance';
import { weekOfYear } from '../config/calendar';
import { DIGITAL_BUYERS } from '../config/digital';
import { used } from './digital';
import { calendarYear, creditLimit } from '../core';
import { clamp, type Rng } from '../rng';
import type { GameState, Studio } from '../types';
import { marketHeat } from './boxoffice';
import { productionNeeds, genreIdx } from './filmmath';
import { themeRegion } from '../config/demand';
import { SCOPE_DEFS, type Scope } from '../config/story';

export interface Sketch {
  genre: Genre;
  theme: string;
  scope: Scope;
  /** What the whole film would cost, names included. */
  total: number;
}
/** Regions weighed by the money they bring in. */
const WORTH = REGIONS.map((x, r) => x.population * x.ticketPrice * x.distributorShare * GOES_REGION[r]!);
const ALL = WORTH.reduce((a, b) => a + b, 0);
/** How large the audience in theatres is for this kind of film now, against an ordinary one. Reads the market as it stands, with what has lately been released. */
export function appetite(s: GameState, k: { genre: Genre; theme: string }): number {
  const heat = marketHeat(s, { genre: k.genre, genre2: null, theme: k.theme, theme2: null });
  let x = 0;
  for (let r = 0; r < NR; r++) x += WORTH[r]! * s.market.taste[r]![genreIdx(k.genre)]! * themeRegion(k.theme, r);
  return (heat * x) / ALL;
}
/**
 * What a company with ordinary luck gets back for each dollar in a film like this, marketing included. Bigger films sell more tickets, but not in
 * proportion, and a small audience runs out long before a big budget has been earned back. It knows nothing about other companies' unannounced plans.
 */
export function promise(s: GameState, k: Sketch): number {
  const need = productionNeeds({ ...k, genre2: null, theme2: null, format: 'live', characters: [], runtime: 110 });
  // Money below what the story needs shows on the screen.
  const thin = clamp(k.total / ((need.physical + need.post) * 1.25), 0.3, 1);
  return Math.max(inTheatres(s, k, thin), Math.min(1.05, atHome(s, k) * thin ** 0.8));
}
/** The other way out: a service pays a flat price, less as its year fills up. It is a floor under a small film and no more than that. */
const atHome = (s: GameState, k: Sketch) => (BAL.digital[k.scope] * BAL.home[k.genre] * (0.35 + 0.65 * openings(s))) / k.total;
const inTheatres = (s: GameState, k: Sketch, thin: number) => {
  const P = BAL.slate;
  return P.back * (appetite(s, k) / P.usual) ** P.keen * SCOPE_DEFS[k.scope].event ** 0.3 * (k.total / 20e6) ** (P.size - 1) * thin ** 0.5;
};
/**
 * Whether a small film is developed for people at home: fewer than usual would go out for this kind of story now, and a service that likes the result could pay for most
 * of it. It is a plan and not a sale. The finished film still has to be wanted by somebody, at home or in theatres.
 */
export const forHome = (s: GameState, k: Sketch, lean = 1): boolean => k.scope === 'contained' && atHome(s, k) > 0.4 / lean && appetite(s, k) < BAL.slate.usual * 1.1 * lean;
/** How much room digital services have left this year against the calendar, 0 to 1. The trade can see this. */
const openings = (s: GameState) => clamp(1 - DIGITAL_BUYERS.reduce((a, _, i) => a + used(s, i), 0) / DIGITAL_BUYERS.length + weekOfYear(s.week) / 60, 0, 1);
/** How a company sees it: the figure itself, read with error, less a charge for how much of its money would ride on one film. */
export function appraise(s: GameState, st: Studio, k: Sketch, rng: Rng): number {
  const ai = st.ai!;
  const read = promise(s, k) * Math.exp(rng.normal(0, 0.3 * (1.35 - ai.skill) * BAL.rivalry[s.difficulty].read));
  const purse = Math.max(1, st.cash + creditLimit(s, st) * 0.5);
  const risk = clamp(k.total / purse, 0, 1) * (1.1 - ai.risk);
  // A company that makes films to be proud of accepts less money for the kind of film critics take seriously.
  const pride = ai.taste * (['drama', 'documentary', 'thriller'].includes(k.genre) ? 0.35 : 0);
  return read * (1 + pride) - risk;
}

/** Starts a new year's plan: how many films to begin and how much to commit to them. Money that is not there cannot be planned. */
export function season(s: GameState, st: Studio): NonNullable<Studio['ai']>['season'] {
  const ai = st.ai!;
  const year = calendarYear(s);
  if (ai.season.year !== year) {
    const usual = Math.exp(ai.budgetMu + ai.budgetSigma ** 2 / 2) * ai.slate;
    ai.season = { year, begun: 0, spent: 0, films: Math.max(1, Math.round(ai.slate * 1.25)), money: Math.round(Math.min(usual * 1.5, Math.max(usual * 0.35, st.cash * 0.75 + creditLimit(s, st) * 0.4))) };
  }
  return ai.season;
}
