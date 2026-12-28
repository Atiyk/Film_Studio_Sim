import { spend, sum } from '../core';
import { clamp } from '../rng';
import type { Budget, Film, GameState, PeopleBudget } from '../types';
import { seriesBill } from './casting';
import { productionNeeds } from './filmmath';

export interface FullBudget extends Budget, PeopleBudget {}
export const BUDGET_KEYS = ['development', 'director', 'cast', 'physical', 'post', 'contingency'] as const;
export type BudgetKey = (typeof BUDGET_KEYS)[number];
export const BUDGET_LABEL: Record<BudgetKey, string> = { development: 'Script', director: 'Director', cast: 'Cast', physical: 'Production', post: 'Post-production', contingency: 'Contingency' };
export type BudgetPreset = 'balanced' | 'screen' | 'names' | 'lean';
export const PRESETS: Record<BudgetPreset, { label: string; note: string; people: number; contingency: number }> = {
  balanced: { label: 'Balanced', note: 'A sensible split for most films.', people: 0.27, contingency: 0.08 },
  screen: { label: 'On the screen', note: 'More for the shoot and effects, less for names.', people: 0.17, contingency: 0.08 },
  names: { label: 'Star power', note: 'Room for bigger names in front of a plainer shoot.', people: 0.42, contingency: 0.07 },
  lean: { label: 'Safe', note: 'A larger reserve against trouble.', people: 0.22, contingency: 0.15 },
};
/** Smallest budget anyone can shoot a feature on. */
export const MIN_BUDGET = 100_000;

export const fullBudget = (f: Pick<Film, 'budget' | 'people'>): FullBudget => ({ ...f.people, ...f.budget });
export const budgetTotal = (f: Pick<Film, 'budget' | 'people'>) => sum(Object.values(f.budget)) + sum(Object.values(f.people));

/** Splits an exact total. The parts always add up to it, to the dollar. */
export function allocate(total: number, f: Parameters<typeof productionNeeds>[0], preset: BudgetPreset = 'balanced'): FullBudget {
  total = Math.max(0, Math.round(total));
  const p = PRESETS[preset];
  const need = productionNeeds(f);
  const post = need.post / (need.physical + need.post);
  // Scripts do not get proportionally dearer as films grow.
  const development = Math.min(total * 0.12, 18_000 + total ** 0.82 * 0.45);
  const contingency = total * p.contingency;
  const people = total * p.people;
  const below = total - development - contingency - people;
  const parts: FullBudget = { development: Math.round(development), director: Math.round(people * 0.28), cast: Math.round(people * 0.72), physical: 0, post: Math.round(below * post), contingency: Math.round(contingency) };
  parts.physical = total - parts.development - parts.director - parts.cast - parts.post - parts.contingency;
  return parts;
}
export function applyBudget(f: Film, b: FullBudget): void {
  f.budget = { physical: Math.round(b.physical), post: Math.round(b.post), contingency: Math.round(b.contingency) };
  f.people = { development: Math.round(b.development), director: Math.round(b.director), cast: Math.round(b.cast) };
  f.authorized = budgetTotal(f);
  f.purse = f.people.director + f.people.cast;
}
/** A total that suits the film as written: enough for the shoot it describes and people to match. */
export function suggestedTotal(f: Parameters<typeof productionNeeds>[0], level = 1): number {
  const n = productionNeeds(f);
  const x = ((n.physical + n.post) * level) / 0.61;
  const step = x >= 20e6 ? 500_000 : x >= 2e6 ? 100_000 : 25_000;
  return Math.max(MIN_BUDGET, Math.round(x / step) * step);
}

/** The same, with room for people who know what the last chapter made. */
export function usualBudget(s: GameState, f: Parameters<typeof productionNeeds>[0] & { franchiseId?: number | null }, level = 1): number {
  const base = suggestedTotal(f, level);
  const bill = seriesBill(s, f.franchiseId ?? null);
  const people = base * PRESETS.balanced.people;
  return bill > people ? Math.round((base + bill - people) / 100_000) * 100_000 : base;
}

export interface Exposure {
  /** Production money already gone. */
  spent: number;
  /** Promised but not yet paid: fees, the rest of the shoot, post. */
  committed: number;
  /** Where the production cost is heading. */
  projected: number;
  authorized: number | null;
  /** Still free inside the approved budget. */
  room: number;
}
export function exposure(f: Film): Exposure {
  const c = f.costs;
  const spent = c.development + c.talent + c.physical + c.post + c.overrun;
  const fees = sum(f.characters.map((x) => x.salary)) + f.directorFee;
  const live = ['preproduction', 'shooting', 'post'].includes(f.stage);
  const committed = live ? Math.max(0, Math.max(fees, f.castPromise) - c.talent) + (f.stage === 'post' ? 0 : Math.max(0, f.budget.physical - c.physical)) + Math.max(0, f.budget.post - c.post) : Math.max(0, fees - c.talent);
  const projected = spent + committed;
  return { spent, committed, projected, authorized: f.authorized, room: f.authorized === null ? Infinity : Math.max(0, f.authorized - projected) };
}
/**
 * Pays for trouble on set out of the money already approved. What does not fit is cut from the film
 * rather than charged: the approved budget never grows on its own. Returns what could not be covered.
 */
export function absorb(s: GameState, f: Film, cost: number): number {
  const paid = Math.round(Math.min(cost, exposure(f).room));
  spend(s, f, 'overrun', paid);
  const short = Math.max(0, Math.round(cost) - paid);
  if (short > 0) f.adjust.production -= clamp((short / Math.max(1, f.budget.physical)) * 32, 0, 8);
  return short;
}
/** The player agrees to spend more. The only way an approved budget goes up. */
export function approveMore(f: Film, amount: number): void {
  if (f.authorized === null || amount <= 0) return;
  f.authorized += Math.round(amount);
  f.budget.contingency += Math.round(amount);
}
