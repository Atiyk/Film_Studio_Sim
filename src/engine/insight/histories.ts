import { GENRES, type Genre } from '../config/genres';
import { isOut, isPublic, outWeek, sum } from '../core';
import type { Film, GameState, Talent } from '../types';

/**
 * A career laid out in order: the films, the runs they fall into, and who they were made for. Every line is counted from released credits.
 * Nothing is said about the years before Year 1, which the record does not hold.
 */
export interface Chapter { title: string; from: number; to: number; films: Film[]; gross: number }
export interface History {
  /** Announced films they are signed for or have finished, soonest first. */
  ahead: { film: Film; from: number | null; to: number | null }[];
  done: Film[];
  chapters: Chapter[];
  studios: { studioId: number; films: number; last: number }[];
  genres: { genre: Genre; films: number; critics: number; gross: number }[];
}
const GAP = 52 * 3;
const role = (f: Film, t: Talent) => f.characters.find((c) => c.actorId === t.id)?.importance;
export function careerHistory(s: GameState, t: Talent): History {
  const all = [...new Set(t.films)].map((id) => s.films[id]).filter((f): f is Film => !!f);
  const done = all.filter((f) => isOut(f) && f.reception).sort((a, b) => outWeek(a) - outWeek(b) || a.id - b.id);
  const seen = (f: Film | undefined): f is Film => !!f && !isOut(f) && (isPublic(f) || f.studioId === s.playerId);
  const booked = t.bookings.filter((b) => b.end > s.week).map((b) => ({ film: s.films[b.filmId], from: b.start, to: b.end }));
  const ahead = [...booked.flatMap((b) => (seen(b.film) ? [{ ...b, film: b.film }] : [])), ...all.filter((f) => seen(f) && !booked.some((b) => b.film === f)).map((film) => ({ film, from: null, to: null }))].sort((a, b) => (a.from ?? 0) - (b.from ?? 0) || a.film.id - b.film.id);
  const by = <K>(key: (f: Film) => K) => { const m = new Map<K, Film[]>(); for (const f of done) m.set(key(f), [...(m.get(key(f)) ?? []), f]); return [...m]; };
  return {
    ahead,
    done,
    chapters: chapters(done, t),
    studios: by((f) => f.studioId).map(([studioId, films]) => ({ studioId, films: films.length, last: outWeek(films.at(-1)!) })).sort((a, b) => b.films - a.films || b.last - a.last),
    genres: by((f) => f.genre).map(([genre, films]) => ({ genre, films: films.length, critics: sum(films.map((f) => f.reception!.critics)) / films.length, gross: sum(films.map((f) => sum(f.gross))) })).sort((a, b) => b.films - a.films || GENRES.indexOf(a.genre) - GENRES.indexOf(b.genre)),
  };
}
/** A new chapter opens at something that happened: a first lead, a first big hit, a first prize, or a return after three years or more. */
function chapters(done: Film[], t: Talent): Chapter[] {
  if (done.length < 3) return [];
  const out: Chapter[] = [];
  let [led, hit, won] = [t.kind !== 'actor' || role(done[0]!, t) === 'lead', false, false];
  done.forEach((f, i) => {
    const before = done[i - 1];
    const prize = f.awards.find((a) => a.talentId === t.id && a.won);
    const title = !before ? 'First films on record'
      : outWeek(f) - outWeek(before) >= GAP ? `Back after ${Math.round((outWeek(f) - outWeek(before)) / 52)} years`
      : prize && !won ? `${prize.category} for ${f.title}`
      : !hit && sum(f.gross) >= 250e6 && role(f, t) !== 'minor' ? `The success of ${f.title}`
      : !led && role(f, t) === 'lead' ? `First lead, in ${f.title}`
      : null;
    led ||= role(f, t) === 'lead';
    hit ||= sum(f.gross) >= 250e6 && role(f, t) !== 'minor';
    won ||= !!prize;
    // Two turns in quick succession are one chapter, named for the first.
    const open = out.at(-1);
    if (title && (!open || open.films.length > 1 || outWeek(f) - open.from >= 78)) out.push({ title, from: outWeek(f), to: outWeek(f), films: [f], gross: sum(f.gross) });
    else if (open) { open.films.push(f); open.to = outWeek(f); open.gross += sum(f.gross); }
  });
  return out;
}
