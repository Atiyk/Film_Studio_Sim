import { investorTerms } from '../commands';
import { player, spendable, sum } from '../core';
import { exposure, usualBudget } from '../systems/budget';
import type { Film, GameState } from '../types';
import { filmBooks } from './finance';
import { roughCost } from './scale';

/**
 * Whether the budget standing on a film is one anybody meant. A script arrives with a figure nobody has approved, and a draft that changes the size of a
 * story leaves the old figure behind. Until the player has looked at either, hiring is not the next thing to do and the studio's people do none of it.
 * A figure the player has set, however bold, is never questioned here, and nothing here stops the player from doing anything.
 */
export interface PlanCheck {
  /** `beyond`: more than the studio could find. `stale`: from before the story changed size. */
  kind: 'beyond' | 'stale';
  plan: number;
  low: number;
  high: number;
  /** What the studio could put into this film, with the credit it has and what its contracts already take out. */
  reach: number;
  /** A figure to start from that the story fits and the studio could pay. Null when there is none, and the story has to get smaller or wait. */
  suggest: number | null;
}
const EARLY: Film['stage'][] = ['concept', 'writing', 'packaging'];
const round = (x: number) => { const step = x >= 20e6 ? 500_000 : x >= 2e6 ? 100_000 : 25_000; return Math.floor(x / step) * step; };

/** Everything the player could put into one more film today: cash, credit, and money that is owed for films already out, less what is promised to the others. */
export function reachFor(s: GameState, f: Film): number {
  const mine = Object.values(s.films).filter((x) => x.studioId === s.playerId && x.id !== f.id);
  const owed = sum(mine.filter((x) => x.stage === 'released' || x.stage === 'library').map((x) => Math.max(0, filmBooks(s, x).toCome ?? 0)));
  const bound = sum(mine.filter((x) => ['preproduction', 'shooting', 'post'].includes(x.stage)).map((x) => exposure(x).committed));
  return Math.max(0, spendable(s, player(s)) + owed - bound);
}
/** The most a film may cost for the studio to pay its part, with investors covering what they would. */
const withInvestors = (s: GameState, f: Film, reach: number): number => reach / Math.max(0.25, 1 - Math.max(f.equityFraction ?? 0, investorTerms(s, f).maxShare));

export function planCheck(s: GameState, f: Film): PlanCheck | null {
  if (!f.unset || f.studioId !== s.playerId || f.authorized === null || !EARLY.includes(f.stage)) return null;
  const [low, high] = roughCost(f);
  const plan = f.authorized;
  const reach = reachFor(s, f);
  const most = withInvestors(s, f, reach) + f.costs.development;
  const stale = f.unset === 'resized' && (plan < low || plan > high);
  if (!stale && plan <= most) return null;
  const usual = usualBudget(s, f);
  // Something has to be left for advertising and for the next film, so a suggestion never takes everything there is.
  const fits = round(Math.min(usual, most * 0.8));
  return { kind: stale ? 'stale' : 'beyond', plan, low, high, reach, suggest: fits >= low * 0.8 ? Math.max(round(low * 0.8), fits) : null };
}
/** Whether the studio's people should wait for the player before they hire for it. */
export const waits = (s: GameState, f: Film): boolean => planCheck(s, f) !== null;
