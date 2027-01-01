import { player, spendable } from '../core';
import { suggestedTotal } from '../systems/budget';
import { usualSize } from '../systems/properties';
import type { Film, GameState } from '../types';

type Written = Parameters<typeof suggestedTotal>[0];
/** What a film of this story usually costs to make, as a bracket anybody could name after reading it. It is no minimum, no maximum and no forecast. */
const STEPS = [0.25, 0.5, 1, 2, 3, 5, 8, 12, 20, 30, 45, 70, 100, 150, 200, 300, 400].map((x) => x * 1e6);
export function roughCost(f: Written): [low: number, high: number] {
  const x = suggestedTotal(f);
  const low = [...STEPS].reverse().find((y) => y <= x * 0.75) ?? STEPS[0]!;
  return [low, STEPS.find((y) => y >= x * 1.3 && y > low) ?? STEPS.at(-1)!];
}
const EFFECTS = new Set(['superhero', 'space', 'fantasy', 'mythology', 'monsters', 'disaster', 'aliens', 'supernatural', 'timetravel']);
/** What kind of production it is, in two or three words. */
export function scaleWord(f: Written): string {
  const parts = f.characters.filter((c) => c.importance !== 'minor').length;
  if (f.format === 'animation') return 'Animated';
  if ((f.staged ?? 1) < 0.9 && f.scope !== 'epic') return 'A few settings';
  if (f.scope === 'contained') return parts >= 6 ? 'Contained, large cast' : 'Contained';
  if ([f.genre, f.genre2].includes('scifi') || [f.theme, f.theme2].some((t) => t !== null && EFFECTS.has(t))) return 'Effects-heavy';
  if (f.scope === 'epic') return 'Location-heavy';
  return parts >= 6 ? 'Ensemble' : 'Mid-sized';
}
/** How its size sits with a studio that has made films of a certain size and has so much to spend. Null when there is nothing to say. Nothing here stops a purchase. */
export function sizeNote(s: GameState, f: Written): string | null {
  const [low] = roughCost(f);
  const me = player(s);
  const room = spendable(s, me);
  if (low > room) return f.scope === 'contained' ? 'Written for more money than you can reach today. It can wait.' : 'Written for a larger production than you can pay for today. It can wait, or be adapted to a smaller one.';
  if (Object.values(s.films).some((x) => x.studioId === me.id && x.authorized !== null && x.stage !== 'abandoned') && low > usualSize(s, me) * 2.5) return f.scope === 'contained' ? 'Larger than the films you usually make.' : 'Larger than the films you usually make. It could be adapted to a smaller version.';
  return null;
}
/** The same story after a draft that changes its size, to compare before paying for one. */
export function asAdapted(f: Film, change: Partial<Pick<Film, 'scope' | 'staged'>>): Written {
  return { genre: f.genre, genre2: f.genre2, theme: f.theme, theme2: f.theme2, format: f.format, scope: change.scope ?? f.scope, characters: f.characters, runtime: f.runtime, lift: f.lift, staged: change.staged ?? f.staged ?? 1 };
}
