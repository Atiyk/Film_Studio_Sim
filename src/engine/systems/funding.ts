import { player, spendable, sum } from '../core';
import type { Film, GameState } from '../types';
import { usd } from '../usd';
import { planned } from './approval';
import { allocate, type BudgetPreset, exposure, type FullBudget, fullBudget } from './budget';

/**
 * What the studio can really put into a film. Money counts once it is there: cash, unused credit, and the part of this film investors have agreed to pay.
 * Box office still to come, offers nobody has signed and investors nobody has asked do not. Every command that approves a production budget asks here, and
 * so does every screen, so a button and the rule behind it cannot disagree.
 */
const EARLY: Film['stage'][] = ['concept', 'writing', 'packaging'];
const MAKING: Film['stage'][] = ['preproduction', 'shooting', 'post'];

/** The studio's own part of a budget that is still to be paid. What the script has cost is gone already, and investors never pay for the reserve. */
export function ownPart(f: Pick<Film, 'costs' | 'equityFraction'> | null, b: FullBudget): number {
  const paid = Math.min(b.development, f?.costs.development ?? 0);
  return Math.max(0, sum(Object.values(b)) - paid - Math.round((b.physical + b.post + b.director + b.cast) * (f?.equityFraction ?? 0)));
}
/** A budget somebody is working to: one the player approved, or one that people have been signed against. */
const standsFor = (x: Film) => x.authorized !== null && (!x.unset || x.directorId !== null || x.characters.some((c) => c.actorId !== null));
/** Money the studio's other films already have a claim on. `all` adds approved films that have not started yet to those that have. */
function claimed(s: GameState, f: Pick<Film, 'id'> | null, all: boolean): number {
  let out = 0;
  for (const x of Object.values(s.films)) {
    if (x.studioId !== s.playerId || x.id === f?.id) continue;
    if (MAKING.includes(x.stage)) out += exposure(x).committed + Math.max(0, x.budget.contingency - x.costs.overrun) + planned(x);
    else if (x.stage === 'finished' || x.stage === 'scheduled' || x.stage === 'released') out += planned(x);
    else if (all && EARLY.includes(x.stage) && standsFor(x)) out += ownPart(x, fullBudget(x));
  }
  return out;
}
/** Dollars the studio could put into this film today. Left out, a film that does not exist yet. */
export const availableFor = (s: GameState, f: Pick<Film, 'id'> | null): number => Math.max(0, Math.floor(spendable(s, player(s)) - claimed(s, f, true)));
/** The same at the moment the money is committed. Films that are only approved can still wait; films being made cannot. */
export const availableToStart = (s: GameState, f: Pick<Film, 'id'>): number => Math.max(0, Math.floor(spendable(s, player(s)) - claimed(s, f, false)));
/** Why this budget cannot be approved, or null when it can. */
export function fundingProblem(s: GameState, f: Film | null, b: FullBudget): string | null {
  const need = ownPart(f, b);
  const have = availableFor(s, f);
  return need <= have ? null : `This budget needs ${usd(need)} from you, and you can put ${usd(have)} into it. Set a lower figure, or find more money first.`;
}
/** The largest total that could be approved today, divided the usual way. */
export function mostFor(s: GameState, f: Film | null, story: Parameters<typeof allocate>[1], preset: BudgetPreset = 'balanced'): number {
  const have = availableFor(s, f);
  let [low, high] = [0, 400e6];
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (ownPart(f, allocate(mid, story, preset)) <= have) low = mid;
    else high = mid;
  }
  return ownPart(f, allocate(high, story, preset)) <= have ? high : low;
}
