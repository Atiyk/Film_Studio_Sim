import { RESEARCH } from '../config/departments';
import { NG } from '../config/genres';
import { NR } from '../config/regions';
import { noiseN } from '../rng';
import type { GameState, Research } from '../types';
import { levelOf } from './departments';

/** The market exactly as it stands, in the same form a survey takes. */
export function truth(s: GameState): Research {
  const m = s.market;
  return { week: s.week, level: levelOf(s, s.playerId, 'marketing'), genre: m.genre.slice(), theme: m.theme.slice(), taste: m.taste.map((row) => row.slice()), heat: { ...m.comboHeat } };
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
  // The same people make much the same mistake twice, so only half of each miss is new in every survey.
  const miss = (kind: number, i: number, k = 1) => (noiseN(s.seedNum, kind * 1000 + i, 0, 77) * 0.7 + noiseN(s.seedNum, kind * 1000 + i, t.week, 77) * 0.7) * e * k;
  return {
    ...t,
    genre: t.genre.map((x, i) => r3(x + miss(1, i))),
    theme: t.theme.map((x, i) => r3(x + miss(4, i))),
    taste: Array.from({ length: NR }, (_, r) => Array.from({ length: NG }, (_, g) => r3(t.taste[r]![g]! + miss(7 + r, g, 0.8)))),
    heat: t.level >= RESEARCH.pairs ? Object.fromEntries(Object.entries(t.heat).map(([k, x]) => [k, r3(x)])) : {},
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
