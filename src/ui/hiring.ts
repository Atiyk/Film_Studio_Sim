import type { Film, TalentKind } from '../engine/types';
import type { Lens } from './talentTools';

/** Where the player was in a hire when they went to read somebody's page, so that coming back finds the same list, filter and person. */
export interface Hiring { filmId: number; kind: TalentKind; roleId: number | null; lens: Lens; who: number | null }
let held: Hiring | null = null;
export const holdHiring = (h: Hiring): void => { held = h; };
export const hiringNow = (): Hiring | null => held;
/** Anything but a person's page or the film itself means the player has moved on. */
export const forgetHiring = (page: string): void => { if (page !== 'person' && page !== 'film') held = null; };
/** Picks the hire up again, once. */
export function resumeHiring(f: Film, writer: boolean): Hiring | null {
  const h = held;
  if (!h || h.filmId !== f.id || (h.kind === 'writer') !== writer) return null;
  return h;
}
export const doneHiring = (): void => { held = null; };
