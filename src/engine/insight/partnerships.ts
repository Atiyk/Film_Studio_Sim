import { isOut, outWeek, sum } from '../core';
import { earliestFree } from '../systems/casting';
import { partnersOf } from '../systems/partners';
import type { Film, GameState, Talent } from '../types';

/** What two people have made together, read from the credits. Nothing here is a feeling and nothing is worked out ahead of time. */
export interface Together {
  other: Talent;
  /** Released films, newest first, with what each of them did. */
  films: { film: Film; mine: string; theirs: string }[];
  gross: number;
  /** Awards and nominations won by those films, by anybody. */
  won: number;
  nominated: number;
  best: Film;
  /** A standing partnership today. */
  team: boolean;
  /** Week they could next both start on something, or null when either has retired. */
  free: number | null;
}
export function creditOf(f: Film, id: number): string {
  const c = f.characters.find((x) => x.actorId === id);
  return [f.directorId === id && 'Director', f.script.writerId === id && 'Writer', c && c.name].filter(Boolean).join(', ');
}
const people = (f: Film) => [f.directorId, f.script.writerId, ...f.characters.filter((c) => c.importance !== 'minor').map((c) => c.actorId)].filter((x): x is number => x !== null);
const released = (s: GameState, t: Talent) => t.films.map((id) => s.films[id]).filter((f): f is Film => !!f && isOut(f) && f.reception !== null);

/** Everyone someone has made at least two released films with, longest partnerships first. */
export function collaborations(s: GameState, t: Talent): Together[] {
  const by = new Map<number, Film[]>();
  for (const f of released(s, t)) for (const id of new Set(people(f))) if (id !== t.id && s.talent[id]) by.set(id, [...(by.get(id) ?? []), f]);
  const team = new Set(partnersOf(s, t.id).map((p) => p.id));
  const out: Together[] = [];
  for (const [id, films] of by) {
    if (films.length < 2) continue;
    const o = s.talent[id]!;
    films.sort((a, b) => outWeek(b) - outWeek(a));
    const awards = films.flatMap((f) => f.awards);
    out.push({
      other: o,
      films: films.map((film) => ({ film, mine: creditOf(film, t.id), theirs: creditOf(film, id) })),
      gross: sum(films.map((f) => sum(f.gross))),
      won: awards.filter((a) => a.won).length,
      nominated: awards.length,
      best: films.reduce((a, f) => (sum(f.gross) > sum(a.gross) ? f : a)),
      team: team.has(id),
      free: t.retired !== null || o.retired !== null ? null : Math.max(earliestFree(t, s.week, 6), earliestFree(o, s.week, 6)),
    });
  }
  return out.sort((a, b) => b.films.length - a.films.length || b.gross - a.gross || a.other.id - b.other.id);
}
/** The people a studio keeps coming back to, by films released together. */
export function regulars(s: GameState, studioId: number, least = 3): { t: Talent; films: Film[]; gross: number; won: number }[] {
  const by = new Map<number, Film[]>();
  for (const f of Object.values(s.films)) if (f.studioId === studioId && isOut(f) && !f.archival) for (const id of new Set(people(f))) if (s.talent[id]) by.set(id, [...(by.get(id) ?? []), f]);
  return [...by].filter(([, films]) => films.length >= least).map(([id, films]) => ({ t: s.talent[id]!, films: films.sort((a, b) => outWeek(b) - outWeek(a)), gross: sum(films.map((f) => sum(f.gross))), won: films.reduce((n, f) => n + f.awards.filter((a) => a.won && (a.talentId === id || a.talentId === null)).length, 0) })).sort((a, b) => b.films.length - a.films.length || b.gross - a.gross);
}

export interface Found { t: Talent; film: Film; part: string }
/** People whose very first film was one of the studio's, and who have since become a name. Told from credits alone. */
export function discoveries(s: GameState, studioId: number, least = 40): Found[] {
  return Object.values(s.talent)
    .flatMap((t) => {
      const film = t.fame >= least && t.films.length ? s.films[t.films[0]!] : undefined;
      return film && film.studioId === studioId && isOut(film) && !film.archival ? [{ t, film, part: creditOf(film, t.id) }] : [];
    })
    .sort((a, b) => b.t.fame - a.t.fame || a.t.id - b.t.id);
}
