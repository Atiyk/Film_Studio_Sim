import { clamp, type Rng } from '../rng';
import type { Direction, Film, GameState, Studio } from '../types';
import { productionNeeds, spectacleOf } from './filmmath';

export interface Lean {
  script: number;
  direction: number;
  cast: number;
  production: number;
  crowd: number;
  /** How much wider the director's result may swing. */
  swing: number;
}
const NONE: Lean = { script: 0, direction: 0, cast: 0, production: 0, crowd: 0, swing: 1 };
/**
 * Points a creative direction adds to and takes from the finished film. Every gain is tied to something the film really has:
 * the director's ability, the cast, or the money on screen. None of them is better than the others for every film.
 */
export function directionLean(s: GameState, f: Film): Lean {
  const d = f.directorId !== null ? s.talent[f.directorId]! : null;
  const skill = d ? d.skills[0] : 50;
  const cast = f.characters.filter((c) => c.actorId !== null && c.importance !== 'minor').map((c) => s.talent[c.actorId!]!.skills[0]);
  const acting = cast.length ? cast.reduce((a, x) => a + x, 0) / cast.length : 48;
  const serious = f.genre === 'drama' || f.genre === 'documentary';
  if (f.direction === 'commercial') return { ...NONE, script: -1.6, direction: -1, crowd: serious ? 1 : 2.4 };
  if (f.direction === 'artistic') return { ...NONE, script: 1, direction: 2.6 * clamp((skill - 54) / 22, -1, 1), crowd: serious ? -1 : -2.2, swing: 1.15 };
  if (f.direction === 'character') return { ...NONE, cast: 2.4 * clamp((acting - 52) / 18, -1, 1), script: 0.6, production: -2, crowd: f.scope === 'epic' ? -1.2 : 0 };
  if (f.direction === 'spectacle') {
    const need = productionNeeds(f);
    const full = clamp(((f.budget.physical + f.budget.post) / (need.physical + need.post) - 0.88) / 0.2, -1, 1);
    return { ...NONE, script: -1.4, production: 3.4 * full, crowd: 3 * spectacleOf(f) * full - (spectacleOf(f) < 0.25 ? 1.2 : 0) };
  }
  if (f.direction === 'filmmaker') return { ...NONE, direction: 2.8 * clamp((skill - 58) / 18, -1, 1), swing: 1.3 };
  return NONE;
}
/** What people make of the direction when they are asked to join. Small next to the part, the script and the fee. */
export function directionPull(f: Film, kind: 'actor' | 'director' | 'writer', skill: number): number {
  if (f.direction === 'filmmaker') return kind === 'director' ? 5 : 0;
  if (f.direction === 'artistic') return kind === 'writer' || kind === 'director' ? 3.2 : 0;
  if (f.direction === 'character') return kind === 'actor' && skill > 55 ? 3.2 : 0;
  return 0;
}
/** Rivals ask for what suits the film and the kind of company they are. */
export function pickDirection(st: Studio, f: Pick<Film, 'genre' | 'genre2' | 'theme' | 'theme2' | 'scope' | 'format'>, rng: Rng): Direction {
  const taste = st.ai?.taste ?? 0.4;
  const show = spectacleOf(f);
  const serious = f.genre === 'drama' || f.genre === 'documentary';
  const w: Record<Direction, number> = {
    balanced: 3,
    commercial: 2.6 * (1 - taste) * (serious ? 0.3 : 1),
    artistic: 2.4 * taste ** 1.5 * (serious ? 1.5 : 0.8),
    character: (serious ? 1.6 : f.genre === 'comedy' || f.genre === 'thriller' ? 0.9 : 0.3) * (f.scope === 'epic' ? 0.3 : 1),
    spectacle: show > 0.45 ? 2.6 * show : 0,
    filmmaker: 1.6 * taste,
  };
  return rng.weighted(Object.keys(w) as Direction[], (k) => w[k]);
}
