import { RESEARCH } from '../config/departments';
import { GENRES, NG } from '../config/genres';
import { NR } from '../config/regions';
import { THEME_IDS } from '../config/themes';
import { BAL } from '../config/balance';
import { noiseN } from '../rng';
import type { GameState, Research } from '../types';
import { levelOf } from './departments';
import { fatigueOf } from './market';

/** The market exactly as it stands, in the same form a survey takes. */
export function truth(s: GameState): Research {
  const m = s.market;
  const back = m.history[Math.max(0, m.history.length - 7)];
  // Where demand is heading: what it has done over the past half year and where the pull is now.
  const drift = (now: number, then: number | undefined, target: number) => (now - (then ?? now)) * 0.6 + (target - now) * 0.7;
  return {
    week: s.week,
    level: levelOf(s, s.playerId, 'marketing'),
    genre: m.genre.slice(),
    genreTrend: GENRES.map((_, g) => drift(m.genre[g]!, back?.genre[g], m.genreTarget[g]! - fatigueOf(s, g))),
    genreSupply: GENRES.map((_, g) => m.genreLoad[g]! / BAL.market.usualLoad[g]! - 1),
    theme: m.theme.slice(),
    themeTrend: THEME_IDS.map((_, t) => drift(m.theme[t]!, back?.theme[t], m.themeTarget[t]!)),
    themeSupply: m.themeLoad.slice(),
    taste: m.taste.map((row) => row.slice()),
    heat: { ...m.comboHeat },
    load: { ...m.comboLoad },
  };
}
const r3 = (x: number) => Math.round(x * 1000) / 1000 + 0;
/**
 * One survey. Its mistakes are fixed by the seed, the week and the question, and are written down with the result, so opening
 * a screen again, reloading or changing tabs never gives a second opinion.
 */
export function survey(s: GameState): Research {
  const t = truth(s);
  const e = RESEARCH.error[t.level]!;
  if (e === 0) return t;
  const miss = (kind: number, i: number, k = 1) => noiseN(s.seedNum, kind * 1000 + i, t.week, 77) * e * k;
  return {
    ...t,
    genre: t.genre.map((x, i) => r3(x + miss(1, i))),
    genreTrend: t.genreTrend.map((x, i) => r3(x + miss(2, i, 0.55))),
    genreSupply: t.genreSupply.map((x, i) => r3(x + miss(3, i, 2))),
    theme: t.theme.map((x, i) => r3(x + miss(4, i))),
    themeTrend: t.themeTrend.map((x, i) => r3(x + miss(5, i, 0.55))),
    themeSupply: t.themeSupply.map((x, i) => r3(Math.max(0, x + miss(6, i, 2)))),
    taste: Array.from({ length: NR }, (_, r) => Array.from({ length: NG }, (_, g) => r3(t.taste[r]![g]! + miss(7 + r, g, 0.8)))),
    heat: t.level >= RESEARCH.pairs ? Object.fromEntries(Object.entries(t.heat).map(([k, x]) => [k, r3(x)])) : {},
    load: t.level >= RESEARCH.pairs ? Object.fromEntries(Object.entries(t.load).map(([k, x]) => [k, r3(x)])) : {},
  };
}
/** Orders a new survey when the last one is old enough, or as soon as a better team is in place. */
export function stepResearch(s: GameState): void {
  if (!s.studios[s.playerId]) return;
  const level = levelOf(s, s.playerId, 'marketing');
  const r = s.research;
  if (r && r.level === level && s.week - r.week < RESEARCH.refresh[level]!) return;
  s.research = survey(s);
}
