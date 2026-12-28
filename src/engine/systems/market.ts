import { BAL } from '../config/balance';
import { comboDemand, GENRE_DEMAND, genreRegion, THEME_DEMAND } from '../config/demand';
import { type Genre, GENRES, GENRE_DEFS, NG } from '../config/genres';
import { NR } from '../config/regions';
import { THEME_DEFS, THEME_IDS, themeIndex } from '../config/themes';
import { news, rngFor, sum } from '../core';
import { clamp } from '../rng';
import type { Film, GameState, Market } from '../types';
import { genreIdx } from './filmmath';

/** Films a market of this size is used to. Every game starts with its audience neither starved nor tired. */
const usualLoad = (g: number) => BAL.market.usualLoad[g]!;
export function newMarket(): Market {
  return {
    genre: GENRES.map(() => 1),
    genreTarget: GENRES.map(() => 1),
    genreDrift: GENRES.map(() => 0),
    theme: THEME_IDS.map(() => 1),
    themeTarget: THEME_IDS.map(() => 1),
    themeDrift: THEME_IDS.map(() => 0),
    genreLoad: GENRES.map((_, g) => usualLoad(g)),
    themeLoad: THEME_IDS.map(() => 0.5),
    comboLoad: {},
    comboHeat: {},
    taste: Array.from({ length: NR }, (_, r) => GENRES.map((_, g) => genreRegion(g, r))),
    history: [],
    told: GENRES.map(() => -999),
    standard: { craft: 63, crowd: 64 },
    totalHistory: [],
  };
}

/**
 * Demand has three speeds. Targets drift for years (structural). The level follows its target and sinks
 * under sustained oversupply (fatigue). What is playing this month is handled in the box office, not here.
 */
export function stepMarket(s: GameState): void {
  const M = BAL.market;
  const m = s.market;
  const rng = rngFor(s, 'market');
  const wander = (target: number[], drift: number[], i: number, k: number, lo: number, hi: number) => {
    drift[i] = drift[i]! * M.driftKeep + (1 - target[i]!) * M.driftHome + rng.normal(0, M.driftShock * k);
    target[i] = clamp(target[i]! + drift[i]!, lo, hi);
    if (target[i] === lo || target[i] === hi) drift[i] = 0;
  };
  for (let g = 0; g < NG; g++) {
    m.genreLoad[g]! *= M.loadDecay;
    wander(m.genreTarget, m.genreDrift, g, 1, 0.74, 1.3);
    m.genre[g] = clamp(m.genre[g]! + (m.genreTarget[g]! - fatigueOf(s, g) - m.genre[g]!) * M.revert + rng.normal(0, M.shock), M.min, M.max);
  }
  for (let t = 0; t < THEME_IDS.length; t++) {
    m.themeLoad[t]! *= M.loadDecay;
    wander(m.themeTarget, m.themeDrift, t, 1.3, 0.68, 1.38);
    m.theme[t] = clamp(m.theme[t]! + (m.themeTarget[t]! - Math.max(0, m.themeLoad[t]! - 1.2) * 0.05 - m.theme[t]!) * M.revert + rng.normal(0, M.shock), 0.6, 1.5);
  }
  for (const k in m.comboLoad) if ((m.comboLoad[k]! *= 0.95) < 0.05) delete m.comboLoad[k];
  for (const k in m.comboHeat) if (Math.abs((m.comboHeat[k]! *= M.heatDecay)) < 0.01) delete m.comboHeat[k];
  if (s.week % 4 !== 0) return;
  for (let r = 0; r < NR; r++) {
    const g = rng.int(0, NG - 1);
    m.taste[r]![g] = clamp(m.taste[r]![g]! + (genreRegion(g, r) - m.taste[r]![g]!) * 0.05 + rng.normal(0, 0.025), 0.6, 1.5);
  }
  m.history.push({ week: s.week, genre: m.genre.map(r2), theme: m.theme.map(r2) });
  if (m.history.length > 13 * 31) m.history.shift();
  if (s.week % 12 === 0) reportTrends(s);
}
const r2 = (x: number) => Math.round(x * 100) / 100;
/** How far sustained oversupply is holding a genre below its long-run level. Negative when it has been scarce. */
export const fatigueOf = (s: GameState, g: number) => clamp((s.market.genreLoad[g]! - usualLoad(g)) * BAL.market.fatigue, -0.08, 0.3);

/** Tells the trade about a trend once it has been building for a year, so it is news and never a surprise. */
function reportTrends(s: GameState): void {
  const m = s.market;
  const then = m.history[m.history.length - 14];
  if (!then) return;
  for (let g = 0; g < NG; g++) {
    const move = m.genre[g]! - then.genre[g]!;
    if (Math.abs(move) < 0.08 || s.week - m.told[g]! < 78) continue;
    m.told[g] = s.week;
    const label = GENRE_DEFS[GENRES[g]!].label;
    const tired = fatigueOf(s, g) > 0.06;
    news(s, { kind: 'trend', text: move > 0 ? `${label} has been gaining ground for a year. Interest is up about ${Math.round((move / then.genre[g]!) * 100)}%.` : tired ? `${label} is wearing thin after a crowded year. Interest is down about ${Math.round((-move / then.genre[g]!) * 100)}%.` : `Audiences are slowly drifting away from ${label.toLowerCase()}. Interest is down about ${Math.round((-move / then.genre[g]!) * 100)}% on last year.`, weight: 2 });
  }
}

export const wideness = (f: Film) => clamp(sum(f.release?.promised ?? []) / 14_000, 0.05, 1.6);

export function noteSupply(s: GameState, f: Film): void {
  const w = wideness(f);
  const m = s.market;
  m.genreLoad[genreIdx(f.genre)]! += w;
  if (f.genre2) m.genreLoad[genreIdx(f.genre2)]! += w * 0.3;
  m.themeLoad[themeIndex[f.theme]!]! += w;
  if (f.theme2) m.themeLoad[themeIndex[f.theme2]!]! += w * 0.4;
  const k = `${f.genre}|${f.theme}`;
  m.comboLoad[k] = (m.comboLoad[k] ?? 0) + w;
  const st = s.studios[f.studioId]!;
  st.recent = st.recent.filter((x) => s.week - x.week < 104);
  st.recent.push({ week: s.week, genre: f.genre, theme: f.theme });
}

/** Hits teach the market to want more of the same for a while. Misses do the opposite. */
export function noteResult(s: GameState, f: Film, ratio: number): void {
  const w = wideness(f);
  const x = clamp(Math.log(Math.max(0.05, ratio)), -1.2, 1.5);
  const m = s.market;
  const g = genreIdx(f.genre);
  // A result nudges where demand is heading. The level follows over the coming months.
  m.genreTarget[g] = clamp(m.genreTarget[g]! + x * 0.012 * w, 0.74, 1.3);
  const t = themeIndex[f.theme]!;
  m.themeTarget[t] = clamp(m.themeTarget[t]! + x * 0.03 * w, 0.68, 1.38);
  const k = `${f.genre}|${f.theme}`;
  m.comboHeat[k] = clamp((m.comboHeat[k] ?? 0) + x * 0.06 * (0.4 + w), -0.25, 0.25);
}

export type Climate = 'hot' | 'rising' | 'steady' | 'crowded' | 'cold';
/** Plain-language state of a genre and theme pairing. */
export function comboClimate(s: GameState, genre: string, theme: string): Climate {
  const m = s.market;
  const load = m.comboLoad[`${genre}|${theme}`] ?? 0;
  const heat = m.comboHeat[`${genre}|${theme}`] ?? 0;
  const th = m.theme[themeIndex[theme]!]! * (THEME_DEMAND[theme] ?? 1) * comboDemand(genre, theme);
  const g = m.genre[genreIdx(genre)]! * GENRE_DEMAND[genre as Genre];
  if (load > 1.6) return 'crowded';
  if (heat > 0.1 || th * g > 1.28) return 'hot';
  if (th * g > 1.1) return 'rising';
  if (th * g < 0.84 || heat < -0.12) return 'cold';
  return 'steady';
}
export const themeLabel = (id: string) => THEME_DEFS[id]!.label;
