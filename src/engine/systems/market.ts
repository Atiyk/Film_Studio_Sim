import { BAL } from '../config/balance';
import { GENRES, GENRE_DEFS, NG } from '../config/genres';
import { NR } from '../config/regions';
import { THEME_DEFS, THEME_IDS, themeIndex } from '../config/themes';
import { news, rngFor, sum } from '../core';
import { clamp, type Rng } from '../rng';
import type { Film, GameState, Market } from '../types';
import { genreIdx } from './filmmath';

export function newMarket(rng: Rng): Market {
  return {
    genre: GENRES.map(() => clamp(rng.normal(1, 0.12), 0.75, 1.28)),
    genreTarget: GENRES.map(() => clamp(rng.normal(1, 0.1), 0.8, 1.22)),
    theme: THEME_IDS.map(() => clamp(rng.normal(1, 0.13), 0.7, 1.35)),
    genreLoad: GENRES.map(() => 0),
    themeLoad: THEME_IDS.map(() => 0),
    comboLoad: {},
    comboHeat: {},
    taste: Array.from({ length: NR }, () => GENRES.map(() => clamp(rng.normal(1, 0.16), 0.62, 1.45))),
    history: [],
    standard: { craft: 63, crowd: 64 },
    totalHistory: [],
  };
}

export function stepMarket(s: GameState): void {
  const M = BAL.market;
  const m = s.market;
  const rng = rngFor(s, 'market');
  for (let g = 0; g < NG; g++) {
    m.genreLoad[g]! *= M.loadDecay;
    // Sustained oversupply drags demand below its long-run level; absence lets it recover above.
    const fatigue = (m.genreLoad[g]! - 3.2) * 0.028;
    m.genre[g] = clamp(m.genre[g]! + (m.genreTarget[g]! - fatigue - m.genre[g]!) * M.revert + rng.normal(0, M.shock), M.min, M.max);
    m.genreTarget[g] = clamp(m.genreTarget[g]! + (1 - m.genreTarget[g]!) * 0.004 + rng.normal(0, 0.006), 0.78, 1.25);
  }
  for (let t = 0; t < THEME_IDS.length; t++) {
    m.themeLoad[t]! *= M.loadDecay;
    m.theme[t] = clamp(m.theme[t]! + (1 - m.themeLoad[t]! * 0.05 - m.theme[t]!) * 0.012 + rng.normal(0, 0.011), 0.6, 1.5);
  }
  for (const k in m.comboLoad) if ((m.comboLoad[k]! *= 0.95) < 0.05) delete m.comboLoad[k];
  for (const k in m.comboHeat) if (Math.abs((m.comboHeat[k]! *= M.heatDecay)) < 0.01) delete m.comboHeat[k];
  if (s.week % 4 === 0) {
    for (let r = 0; r < NR; r++) {
      const g = rng.int(0, NG - 1);
      m.taste[r]![g] = clamp(m.taste[r]![g]! + (1 - m.taste[r]![g]!) * 0.04 + rng.normal(0, 0.06), 0.55, 1.5);
    }
    m.history.push({ week: s.week, genre: m.genre.map((x) => Math.round(x * 100) / 100) });
    if (m.history.length > 13 * 25) m.history.shift();
  }
  // Rare sudden swings, always announced so the player can act on them.
  if (rng.chance(0.012)) {
    const g = rng.int(0, NG - 1);
    const up = rng.chance(0.5);
    m.genreTarget[g] = clamp(m.genreTarget[g]! + (up ? 0.16 : -0.14), 0.75, 1.28);
    m.genre[g] = clamp(m.genre[g]! + (up ? 0.09 : -0.08), M.min, M.max);
    const label = GENRE_DEFS[GENRES[g]!].label.toLowerCase();
    news(s, { kind: 'trend', text: up ? `Audiences are rediscovering ${label}. Exhibitors want more of it.` : `Interest in ${label} is cooling faster than anyone planned for.`, weight: 2 });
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
}

/** Hits teach the market to want more of the same for a while. Misses do the opposite. */
export function noteResult(s: GameState, f: Film, ratio: number): void {
  const w = wideness(f);
  const x = clamp(Math.log(Math.max(0.05, ratio)), -1.2, 1.5);
  const m = s.market;
  const g = genreIdx(f.genre);
  m.genre[g] = clamp(m.genre[g]! + x * 0.022 * w, BAL.market.min, BAL.market.max);
  m.theme[themeIndex[f.theme]!] = clamp(m.theme[themeIndex[f.theme]!]! + x * 0.05 * w, 0.6, 1.5);
  const k = `${f.genre}|${f.theme}`;
  m.comboHeat[k] = clamp((m.comboHeat[k] ?? 0) + x * 0.09 * (0.4 + w), -0.3, 0.35);
}

export type Climate = 'hot' | 'rising' | 'steady' | 'crowded' | 'cold';
/** Plain-language state of a genre and theme pairing. */
export function comboClimate(s: GameState, genre: string, theme: string): Climate {
  const m = s.market;
  const load = m.comboLoad[`${genre}|${theme}`] ?? 0;
  const heat = m.comboHeat[`${genre}|${theme}`] ?? 0;
  const th = m.theme[themeIndex[theme]!]!;
  const g = m.genre[genreIdx(genre)]!;
  if (load > 1.6) return 'crowded';
  if (heat > 0.1 || th * g > 1.28) return 'hot';
  if (th * g > 1.1) return 'rising';
  if (th * g < 0.84 || heat < -0.12) return 'cold';
  return 'steady';
}
export const themeLabel = (id: string) => THEME_DEFS[id]!.label;
