import { ARM_YEARLY, BASE_CAPACITY, ROLES } from '../config/staff';
import { activeFilms } from '../core';
import { personName } from '../gen/names';
import { clamp, Rng, seedState } from '../rng';
import type { GameState, Staff, StaffRole } from '../types';

export const staffIn = (s: GameState, role: StaffRole): Staff | null => s.staff.find((x) => x.role === role) ?? null;
/** 0 with nobody in the job, up to 1 for the best there is. */
export const staffSkill = (s: GameState, studioId: number, role: StaffRole): number => (studioId === s.playerId ? (staffIn(s, role)?.skill ?? 0) / 100 : 0);

export type Candidate = Omit<Staff, 'id' | 'hired'>;
/**
 * Three people looking for the job this quarter. Worked out from the calendar, so looking at the list
 * changes nothing and looking again shows the same people.
 */
export function candidates(s: GameState, role: StaffRole): Candidate[] {
  const quarter = Math.floor(s.week / 13);
  const rng = new Rng(seedState(`${s.seed}/staff/${role}/${quarter}`));
  const [lo, hi] = ROLES[role].pay;
  return [0.2, 0.5, 0.85].map((at) => {
    const skill = Math.round(clamp(at + rng.range(-0.14, 0.14), 0.08, 1) * 60 + 38);
    const price = clamp((skill - 38) / 60 + rng.range(-0.12, 0.12), 0, 1);
    return { role, name: personName(rng, rng.chance(0.5) ? 'f' : 'm', {}), skill, salary: Math.round((lo + (hi - lo) * price) / 5_000) * 5_000 };
  });
}
export const yearlyPayroll = (s: GameState): number => s.staff.reduce((a, x) => a + x.salary, 0) + (s.studios[s.playerId]?.distributorId != null ? ARM_YEARLY : 0);
/** What the player pays every week whether or not anything is in production. Zero until someone is hired. */
export const weeklyPayroll = (s: GameState): number => Math.round(yearlyPayroll(s) / 52);

const BUSY = ['preproduction', 'shooting', 'post'];
export const inProduction = (s: GameState): number => activeFilms(s).filter((f) => f.studioId === s.playerId && BUSY.includes(f.stage)).length;
/** Films the player's studio can carry at once. Experience and a coordinator raise it. */
export const capacity = (s: GameState): number => BASE_CAPACITY + Math.floor(s.studios[s.playerId]!.commercial / 22) + Math.round(staffSkill(s, s.playerId, 'coordinator') * 4);
/** Films beyond what the studio can look after. Each one makes every set a little rougher. */
export const strain = (s: GameState, studioId: number): number => (studioId === s.playerId ? Math.max(0, inProduction(s) - capacity(s)) : 0);
