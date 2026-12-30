import { outWeek } from '../core';
import { crossWith } from '../systems/franchise';
import { blend, favourite, originOf, partOf } from '../systems/series';
import type { Character, Film, Franchise, FranchiseCharacter, GameState, Portrayal, Talent } from '../types';

/** What a casting desk or a fan would say about a character. Words only: how attached people are is never shown as a figure. */
export function characterWord(c: FranchiseCharacter): { word: string; tone: 'good' | '' } {
  if (c.popularity >= 74) return { word: 'Fan favorite', tone: 'good' };
  if (c.appearances >= 2 || c.popularity >= 58) return { word: 'Established', tone: '' };
  return { word: 'New character', tone: '' };
}
export interface PartContext {
  o: FranchiseCharacter;
  from: string;
  word: string;
  /** Everyone who has played the part, latest first. */
  faces: { who: Talent; films: number; now: boolean }[];
  /** The version people know best, when they have made up their minds. */
  known: Talent | null;
}
/** The history behind a returning part, for the people casting it. Null for a part nobody has played. */
export function partContext(s: GameState, f: Pick<Film, 'franchiseId' | 'crossId'>, c: Pick<Character, 'originId'>): PartContext | null {
  const hit = originOf(s, f, c.originId);
  if (!hit) return null;
  const { o, fr } = hit;
  const best = favourite(o);
  return {
    o, from: fr.name, word: characterWord(o).word,
    faces: [...o.faces].sort((a, b) => b.last - a.last).flatMap((x) => (s.talent[x.actorId] ? [{ who: s.talent[x.actorId]!, films: x.films.length, now: x.actorId === o.actorId }] : [])),
    known: best && (best.love ?? 0) >= 50 ? (s.talent[best.actorId] ?? null) : null,
  };
}
/** What it means for this person to take a part that has a past. Facts from the credits, never what it is worth. */
export function returning(s: GameState, f: Pick<Film, 'franchiseId' | 'crossId'>, c: Pick<Character, 'originId'>, t: Talent): string | null {
  const x = partContext(s, f, c);
  if (!x) return null;
  const mine = x.o.faces.find((p) => p.actorId === t.id);
  const n = (p: Portrayal) => (p.films.length === 1 ? 'once' : p.films.length === 2 ? 'twice' : `${p.films.length} times`);
  if (mine?.films.length) return x.known && x.known.id !== t.id ? `Has played ${x.o.name} ${n(mine)}. Audiences think of ${x.known.name} first` : `Has played ${x.o.name} ${n(mine)}`;
  if (!x.faces.length) return null;
  return x.known ? `New to the part. Audiences know ${x.known.name} as ${x.o.name}` : `New to the part, last played by ${x.faces[0]!.who.name}`;
}
/** Chapters in the order audiences saw them, split wherever new people took over or the story began again. */
export interface Era { title: string; note: string; films: Film[] }
export function eras(s: GameState, fr: Franchise): Era[] {
  const films = [...new Set([...fr.films, ...Object.values(s.films).filter((f) => partOf(f, fr.id) && f.stage === 'released').map((f) => f.id)])].map((id) => s.films[id]).filter((f): f is Film => !!f && f.release !== null).sort((a, b) => outWeek(a) - outWeek(b));
  const out: Era[] = [];
  let turns = 0;
  for (const f of films) {
    if (!out.length) out.push({ title: 'The original', note: '', films: [] });
    else if (f.franchiseId === fr.id && (f.mode === 'generation' || f.mode === 'reboot')) out.push({ title: f.mode === 'reboot' ? 'A new start' : turns++ ? 'Another generation' : 'The next generation', note: f.mode === 'reboot' ? 'The story told again from the beginning.' : 'New people take the story on.', films: [] });
    out.at(-1)!.films.push(f);
  }
  return out;
}
/** The other series sharing a film, when there is one. */
export const sharedWith = (s: GameState, f: Film, fr: Franchise): Franchise | null => (f.crossId === null ? null : (s.franchises[f.franchiseId === fr.id ? f.crossId : f.franchiseId!] ?? null));

export interface Partner { fr: Franchise; word: string; tone: 'good' | '' | 'warn'; note: string }
/** Franchises that could share a film with this one, and how naturally the two sit together. */
export function partnersFor(s: GameState, fr: Franchise): Partner[] {
  return crossWith(s, fr).map((x) => {
    const top = (y: Franchise) => y.characters.filter((c) => c.status !== 'dead' && c.generation === y.generation).sort((a, b) => b.popularity - a.popularity).slice(0, 2);
    const cast = [...top(fr), ...top(x)].map((c, i) => ({ originId: c.id, importance: i % 2 ? 'supporting' : 'lead' }) as Character);
    const last = s.films[fr.films.at(-1) ?? -1];
    const k = blend(s, { genre: fr.genre, genre2: fr.genre2, theme: fr.theme, theme2: fr.theme2, tone: last?.tone ?? 'serious', characters: cast, franchiseId: fr.id, crossId: x.id });
    const names = top(x).map((c) => c.name).join(' and ');
    return { fr: x, word: k >= 0.75 ? 'A natural match' : k >= 0.5 ? 'Could work' : 'An odd pairing', tone: k >= 0.75 ? 'good' : k >= 0.5 ? '' : 'warn', note: names ? `Brings ${names}.` : '' };
  });
}
