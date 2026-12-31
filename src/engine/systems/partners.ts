import { news, relOf } from '../core';
import type { Film, GameState } from '../types';

/** Two people who have made enough good work together to seek each other out. */
export const PARTNER_FILMS = 2;
export const PARTNER_BOND = 32;
export const isPartnership = (s: GameState, a: number, b: number): boolean => {
  const r = relOf(s, a, b);
  return r !== undefined && r.n >= PARTNER_FILMS && r.v >= PARTNER_BOND;
};
export interface Partner {
  id: number;
  films: number;
  bond: number;
}
/** Everyone a person or studio has a standing partnership with, closest first. */
export function partnersOf(s: GameState, id: number): Partner[] {
  const out: Partner[] = [];
  for (const [k, r] of Object.entries(s.relations)) {
    if (r.n < PARTNER_FILMS || r.v < PARTNER_BOND) continue;
    const [a, b] = k.split('|').map(Number) as [number, number];
    const other = a === id ? b : b === id ? a : null;
    if (other !== null && (s.talent[other] || s.studios[other])) out.push({ id: other, films: r.n, bond: r.v });
  }
  return out.sort((x, y) => y.bond - x.bond);
}
/**
 * Year end: a partnership lives on work. Two people who have not made a film together for three years grow a little less close each year, and in the end they are only two people who used to
 * work together. Another good film brings it back.
 */
export function coolPartners(s: GameState): void {
  for (const r of Object.values(s.relations)) if (r.n >= PARTNER_FILMS && r.v > 0 && s.week - r.w > 156) r.v = Math.round(r.v * 9) / 10 || 0;
}
/** A small lift on set from people who already trust each other. Two partnerships help a little more than one. */
export function partnerSpirit(s: GameState, ids: number[]): number {
  let n = 0;
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) if (isPartnership(s, ids[i]!, ids[j]!)) n++;
  return n ? Math.min(0.12, 0.06 + (n - 1) * 0.02) : 0;
}
/** Says so once, when two known people have become a team. */
export function noteTeam(s: GameState, f: Film, a: number, b: number, was: boolean): void {
  if (was || !isPartnership(s, a, b)) return;
  const A = s.talent[a]!;
  const B = s.talent[b]!;
  if (A.fame + B.fame > (f.studioId === s.playerId ? 24 : 110)) news(s, { kind: 'career', text: `${A.name} and ${B.name} are becoming a regular team.`, talentId: a, filmId: f.id, studioId: f.studioId, weight: 1 });
}
