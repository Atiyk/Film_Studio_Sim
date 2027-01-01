import { isOut, outWeek } from '../core';
import type { Film, GameState } from '../types';

/** What was on screen, told only once a film has been seen. Every figure was settled when the film was finished and is read back from its record. */

export type Tone = 'good' | 'warn' | 'bad' | '';
export const perfWord = (perf: number): [string, Tone] => (perf >= 80 ? ['Superb', 'good'] : perf >= 68 ? ['Strong', 'good'] : perf >= 52 ? ['Solid', ''] : perf >= 42 ? ['Uneven', 'warn'] : ['Weak', 'bad']);
export const chemWord = (v: number): [string, Tone] => (v > 0.45 ? ['They lit up the screen', 'good'] : v > 0.2 ? ['Good together', 'good'] : v < -0.35 ? ['They never connected', 'bad'] : v < -0.12 ? ['Little spark', 'warn'] : ['Professional, no more', '']);
/** The player has seen their own film once critics have. Everybody else's is seen when it opens. */
export const seen = (s: GameState, f: Film): boolean => isOut(f) || (f.studioId === s.playerId && f.screened !== null);

export interface Pair { a: number; b: number; names: [string, string]; word: string; tone: Tone }
/** How the cast worked together in a film that has been seen. Null when the film was made before this was kept. */
export function pairsOf(s: GameState, f: Film): Pair[] | null {
  if (!seen(s, f) || !f.chem) return null;
  return f.chem.flatMap((p) => {
    const [a, b] = [p.a, p.b].map((id) => f.characters.find((c) => c.id === id));
    if (!a || !b || a.actorId === null || b.actorId === null) return [];
    const [word, tone] = chemWord(p.v);
    return [{ a: a.actorId, b: b.actorId, names: [a.name, b.name] as [string, string], word, tone, size: Math.abs(p.v) }];
  }).sort((x, y) => y.size - x.size).map(({ size, ...p }) => (void size, p));
}
/** The last time two actors shared the screen, and how that went. It is a record, and says nothing about the next time. */
export function lastTogether(s: GameState, a: number, b: number): { film: Film; word: string | null; tone: Tone } | null {
  const other = s.talent[b];
  const films = (s.talent[a]?.films ?? []).flatMap((id) => { const f = s.films[id]; return f && isOut(f) && other?.films.includes(id) ? [f] : []; }).sort((x, y) => outWeek(y) - outWeek(x));
  if (!films[0]) return null;
  for (const film of films) {
    const p = pairsOf(s, film)?.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
    if (p) return { film, word: p.word, tone: p.tone };
  }
  return { film: films[0], word: null, tone: '' };
}
