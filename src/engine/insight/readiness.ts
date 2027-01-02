import { allocate, fullBudget, usualBudget } from '../systems/budget';
import { availableFor, mostFor, ownPart } from '../systems/funding';
import type { Film, GameState } from '../types';
import { roughCost } from './scale';

/**
 * Whether the budget standing on a film is one the studio has approved and can pay for. A script arrives with a figure nobody has approved, and a draft that
 * changes the size of a story leaves the old figure behind. Until that is settled, hiring is not the next thing to do and the studio's people do none of it.
 * A production budget the studio cannot fund can be looked at, held and planned around. It cannot be approved: `systems/funding.ts` decides that for every command.
 */
export interface PlanCheck {
  /** `beyond`: more than the studio can fund. `stale`: from before the story changed size. */
  kind: 'beyond' | 'stale';
  plan: number;
  low: number;
  high: number;
  /** What the studio can put into this film today. */
  reach: number;
  /** A figure to start from that the story fits and the studio could pay. Null when there is none, and the story has to get smaller or wait. */
  suggest: number | null;
}
const EARLY: Film['stage'][] = ['concept', 'writing', 'packaging'];
const round = (x: number) => { const step = x >= 20e6 ? 500_000 : x >= 2e6 ? 100_000 : 25_000; return Math.floor(x / step) * step; };
/** An approved budget gets this much slack before it has to be looked at again, because cash moves a little every week. The greenlight has none. */
const SLACK = 1.15;

/** Everything the player could put into this film today. */
export const reachFor = (s: GameState, f: Film): number => availableFor(s, f);

export function planCheck(s: GameState, f: Film): PlanCheck | null {
  if (f.studioId !== s.playerId || f.authorized === null || !EARLY.includes(f.stage)) return null;
  const reach = availableFor(s, f);
  const own = ownPart(f, fullBudget(f));
  const beyond = own > (f.unset ? reach : reach * SLACK);
  if (!f.unset && !beyond) return null;
  const [low, high] = roughCost(f);
  const plan = f.authorized;
  const stale = f.unset === 'resized' && (plan < low || plan > high);
  if (!stale && !beyond) return null;
  // Something has to be left for advertising and for the next film, so a suggestion never takes everything there is.
  const most = mostFor(s, f, f);
  const fits = round(Math.min(usualBudget(s, f), most * 0.8));
  const suggest = fits >= low * 0.8 ? fits : ownPart(f, allocate(round(low * 0.8), f)) <= reach ? round(low * 0.8) : null;
  return { kind: beyond ? 'beyond' : 'stale', plan, low, high, reach, suggest };
}
/** Whether the studio's people should wait for the player before they hire for it. */
export const waits = (s: GameState, f: Film): boolean => planCheck(s, f) !== null;
