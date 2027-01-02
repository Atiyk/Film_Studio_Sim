import { isOut, outWeek } from '../core';
import { GENRE_DEFS } from '../config/genres';
import { ARCHETYPES } from '../config/story';
import { demandOf, PLAIN } from '../systems/demands';
import type { Character, Film, GameState, Talent } from '../types';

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

/** What a part asks most of whoever plays it, in a few words. It comes from the kind of part, the story's tone and the people it is tied to, and says nothing about anybody. */
export function partAsks(c: Character, f: Film): string | null {
  if (f.genre === 'documentary') return null;
  const d = demandOf(c, f);
  const over = ([['serious acting', d.acting / PLAIN.acting], ['charm and presence', d.charisma / PLAIN.charisma], ['range', d.versatility / PLAIN.versatility]] as [string, number][]).sort((a, b) => b[1] - a[1]);
  return over[0]![1] >= 1.1 && over[0]![1] - over[1]![1] >= 0.06 ? over[0]![0] : null;
}
/** How somebody has done in one kind of part, from films that have been seen and had it written down. */
export interface Pattern { key: string; label: string; films: number; /** How many were strong or better. */ strong: number; best: { film: Film; word: string; tone: Tone; as: string } }
/**
 * What an actor's own credits say, by the kind of part and by genre, for kinds they have played at least twice. It is a record of what happened. Films from before
 * performances were kept are not in it, and nothing is worked out for them.
 */
export function patternsOf(s: GameState, t: Talent): { parts: Pattern[]; genres: Pattern[]; seen: number } {
  const credits = t.films.flatMap((id) => { const f = s.films[id]; const c = f && seen(s, f) && f.genre !== 'documentary' ? f.characters.find((x) => x.actorId === t.id && x.perf !== undefined) : undefined; return f && c && c.importance !== 'minor' ? [{ f, c, perf: c.perf! }] : []; });
  const group = (key: (x: (typeof credits)[number]) => string, label: (k: string) => string): Pattern[] => {
    const by = new Map<string, typeof credits>();
    for (const x of credits) { const k = key(x); by.set(k, [...(by.get(k) ?? []), x]); }
    return [...by].filter(([, l]) => l.length > 1).map(([k, l]) => {
      const top = l.reduce((a, b) => (b.perf > a.perf ? b : a));
      const [word, tone] = perfWord(top.perf);
      return { key: k, label: label(k), films: l.length, strong: l.filter((x) => x.perf >= 68).length, best: { film: top.f, word, tone, as: top.c.name } };
    }).sort((a, b) => b.films - a.films || b.strong - a.strong || a.label.localeCompare(b.label));
  };
  return { parts: group((x) => x.c.archetype, (k) => ARCHETYPES[k as Character['archetype']].label), genres: group((x) => x.f.genre, (k) => GENRE_DEFS[k as Film['genre']].label), seen: credits.length };
}
/** The performance people will remember from a set of films. Null when none was better than sound, or none was recorded. */
export function standout(s: GameState, films: Film[]): { film: Film; talentId: number; as: string; word: string } | null {
  let top: { film: Film; talentId: number; as: string; perf: number } | null = null;
  for (const f of films) if (seen(s, f) && f.genre !== 'documentary') for (const c of f.characters) if (c.actorId !== null && c.perf !== undefined && c.perf >= 68 && c.perf > (top?.perf ?? 0)) top = { film: f, talentId: c.actorId, as: c.name, perf: c.perf };
  return top && { film: top.film, talentId: top.talentId, as: top.as, word: perfWord(top.perf)[0] };
}
