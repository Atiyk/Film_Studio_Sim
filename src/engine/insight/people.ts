import { GENRES, type Genre } from '../config/genres';
import { isOut, sum } from '../core';
import type { Film, GameState, Studio, Talent } from '../types';
import { reportedBudget } from './market';

export interface Career {
  films: Film[];
  leads: number;
  supporting: number;
  gross: number;
  best: Film | null;
  critics: number | null;
  audience: number | null;
  budget: number | null;
  /** Fees from every film they have finished or signed for. */
  earned: number;
  wins: number;
  nominations: number;
  genres: { genre: Genre; n: number }[];
  perf: { film: Film; perf: number }[];
}
const mean = (a: number[]) => (a.length ? sum(a) / a.length : null);
/** Fee paid to someone on a film, whatever they did on it. */
export const feeOn = (f: Film, t: Talent): number => (f.directorId === t.id ? f.directorFee : 0) + (f.script.writerId === t.id ? f.script.writerFee : 0) + sum(f.characters.filter((c) => c.actorId === t.id).map((c) => c.salary));
/** A person's record, from the films themselves. */
export function career(s: GameState, t: Talent): Career {
  const all = t.films.map((id) => s.films[id]).filter((f): f is Film => !!f);
  const films = all.filter((f) => isOut(f) && f.reception);
  const role = (f: Film) => f.characters.find((c) => c.actorId === t.id);
  const count = new Map<Genre, number>();
  for (const f of films) count.set(f.genre, (count.get(f.genre) ?? 0) + 1);
  const mine = films.flatMap((f) => f.awards.filter((a) => a.talentId === t.id));
  return {
    films,
    leads: films.filter((f) => role(f)?.importance === 'lead').length,
    supporting: films.filter((f) => role(f) && role(f)!.importance !== 'lead').length,
    gross: sum(films.map((f) => sum(f.gross))),
    best: films.reduce<Film | null>((a, f) => (!a || sum(f.gross) > sum(a.gross) ? f : a), null),
    critics: mean(films.map((f) => f.reception!.critics)),
    audience: mean(films.filter((f) => f.reception!.votes > 0).map((f) => f.reception!.audience)),
    budget: mean(films.map((f) => reportedBudget(s, f))),
    earned: sum(all.map((f) => feeOn(f, t))),
    wins: mine.filter((a) => a.won).length,
    nominations: mine.length,
    genres: [...count].map(([genre, n]) => ({ genre, n })).sort((a, b) => b.n - a.n || GENRES.indexOf(a.genre) - GENRES.indexOf(b.genre)),
    perf: films.flatMap((f) => (role(f)?.perf ? [{ film: f, perf: role(f)!.perf! }] : [])).sort((a, b) => (a.film.release?.week ?? a.film.created) - (b.film.release?.week ?? b.film.created)),
  };
}
export interface StudioRecord {
  films: Film[];
  gross: number;
  critics: number | null;
  wins: number;
  hits: number;
}
export function studioRecord(s: GameState, st: Studio, films = Object.values(s.films)): StudioRecord {
  const mine = films.filter((f) => f.studioId === st.id && isOut(f) && f.reception);
  return { films: mine, gross: sum(mine.map((f) => sum(f.gross))), critics: mean(mine.map((f) => f.reception!.critics)), wins: sum(mine.map((f) => f.awards.filter((a) => a.won).length)), hits: mine.filter((f) => sum(f.gross) > reportedBudget(s, f) * 2.5).length };
}
/** Gross over reported budget. Only the player's own films have exact books. */
export const multipleOf = (s: GameState, f: Film) => sum(f.gross) / Math.max(1, reportedBudget(s, f));
