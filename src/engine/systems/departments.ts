import { ARM_LEVEL, BASE_CAPACITY, DEPARTMENT_IDS, DEPARTMENTS, EFFECT, LEVEL_NAMES, NOTICE_WEEKS, SETUP_SHARE, SETUP_WEEKS, TOP_LEVEL } from '../config/departments';
import { NG } from '../config/genres';
import { activeFilms, book, news, newId } from '../core';
import type { Department, DepartmentId, Departments, GameState } from '../types';

export const newDepartments = (): Departments => Object.fromEntries(DEPARTMENT_IDS.map((d) => [d, { level: 0, plan: null, pay: null } satisfies Department])) as Departments;

/** The level that counts for a studio's work today. Rivals have their own judgement instead and no departments. */
export const levelOf = (s: GameState, studioId: number, d: DepartmentId): number => (studioId === s.playerId ? s.departments[d].level : 0);
export const effect = (s: GameState, studioId: number, d: DepartmentId, what: keyof typeof EFFECT): number => EFFECT[what][levelOf(s, studioId, d)]!;

/** Yearly cost of one department as it stands. Teams carried over from an older save keep the pay they were hired at until they change. */
export const payOf = (s: GameState, d: DepartmentId): number => s.departments[d].pay ?? DEPARTMENTS[d].yearly[s.departments[d].level]!;
export const yearlyPayroll = (s: GameState): number => DEPARTMENT_IDS.reduce((a, d) => a + payOf(s, d), 0);
/** What the player pays every week whether or not anything is in production. Zero until a department opens. */
export const weeklyPayroll = (s: GameState): number => Math.round(yearlyPayroll(s) / 52);

export interface LevelChange {
  to: number;
  /** Paid today. */
  fee: number;
  /** Yearly cost after the change, and the difference from today. */
  yearly: number;
  more: number;
  weeks: number;
}
/** What one step up would cost. Null at the top. */
export function nextLevel(s: GameState, d: DepartmentId): LevelChange | null {
  const to = s.departments[d].level + 1;
  if (to > TOP_LEVEL) return null;
  const yearly = DEPARTMENTS[d].yearly[to]!;
  return { to, fee: Math.round((yearly - DEPARTMENTS[d].yearly[to - 1]!) * SETUP_SHARE), yearly, more: yearly - payOf(s, d), weeks: SETUP_WEEKS[to]! };
}
export function lowerLevel(s: GameState, d: DepartmentId): LevelChange | null {
  const to = s.departments[d].level - 1;
  if (to < 0) return null;
  const yearly = DEPARTMENTS[d].yearly[to]!;
  const saved = Math.max(0, payOf(s, d) - yearly);
  return { to, fee: Math.round((saved / 52) * NOTICE_WEEKS), yearly, more: yearly - payOf(s, d), weeks: 0 };
}
/** Changes that were paid for take effect on their date. Until then the old level works and is paid as before. */
export function stepDepartments(s: GameState): string[] {
  const done: string[] = [];
  for (const d of DEPARTMENT_IDS) {
    const x = s.departments[d];
    if (!x.plan || s.week < x.plan.ready) continue;
    setLevel(s, d, x.plan.to);
    const text = `Your ${DEPARTMENTS[d].label} department is now ${LEVEL_NAMES[x.level]}.`;
    done.push(text);
    news(s, { kind: 'studio', text, studioId: s.playerId, weight: 1 });
  }
  return done;
}
export function setLevel(s: GameState, d: DepartmentId, level: number): void {
  s.departments[d] = { level, plan: null, pay: null };
  if (d === 'distribution') syncArm(s);
}
/** The releasing team that comes with a strong enough Distribution department. The same company comes back if it is closed and reopened. */
export function syncArm(s: GameState): void {
  const st = s.studios[s.playerId];
  if (!st) return;
  if (s.departments.distribution.level < ARM_LEVEL) {
    st.distributorId = null;
    s.filmMarket = [];
    return;
  }
  const had = Object.values(s.distributors).find((d) => d.studioId === st.id);
  const id = had?.id ?? newId(s);
  if (!had) s.distributors[id] = { id, name: `${st.name} Distribution`, kind: 'specialty', studioId: st.id, leverage: 0.5, regions: [0, 1, 2, 3, 4, 5], genreBias: Array.from({ length: NG }, () => 0), prestigeTaste: 0, fee: 0.22, maxMarketing: 0, cash: 0, acquire: 0, pickups: [] };
  // Leverage grows with the department, and never beyond what a major company has.
  s.distributors[id]!.leverage = [0, 0, 0, 0.5, 0.62, 0.74][s.departments.distribution.level]!;
  st.distributorId = id;
}
export function payFee(s: GameState, d: DepartmentId, amount: number, what: string): void {
  if (amount > 0) book(s, s.studios[s.playerId]!, -amount, `${DEPARTMENTS[d].label} department, ${what}`, 'payroll');
}

const BUSY = ['preproduction', 'shooting', 'post'];
export const inProduction = (s: GameState): number => activeFilms(s).filter((f) => f.studioId === s.playerId && BUSY.includes(f.stage)).length;
/** Films the player's studio can carry at once. Experience and a Production department raise it. */
export const capacity = (s: GameState): number => BASE_CAPACITY + Math.floor(s.studios[s.playerId]!.commercial / 22) + EFFECT.capacity[s.departments.production.level]!;
/** Films beyond what the studio can look after. Each one makes every set a little rougher. */
export const strain = (s: GameState, studioId: number): number => (studioId === s.playerId ? Math.max(0, inProduction(s) - capacity(s)) : 0);
/** How good the player's own people are at a job they have been handed, from 0.8 with no department up to just over 1. It decides how many people they look at and how well they judge them. */
export const teamSkill = (s: GameState, id: DepartmentId): number => 0.8 + effect(s, s.playerId, id, 'delegate');
