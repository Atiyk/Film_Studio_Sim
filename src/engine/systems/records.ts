import { A_GENRE_FILM, type Genre } from '../config/genres';
import { activeFilms, domestic, news, sum } from '../core';
import type { Film, Franchise, GameState, RecordHeld } from '../types';

/**
 * The industry's own record book. Each line is written in the week it really happened, and the one it replaced stays above it, so a record that has
 * been beaten is still part of the story. Every company can hold one. Nothing in the game reads these to decide anything.
 */
export interface RecordKind { key: string; label: string; money: boolean; /** A film has to have finished its run, and enough people have to have judged it. */ settled: boolean; read: (f: Film) => number }
const wide = (f: Film) => sum(f.gross);
/** Enough reviews, and enough tickets, for a score to mean something. */
export const judged = (f: Film) => f.reception !== null && f.reception.reviews >= 60 && f.tickets >= 1.5e6;
export const RECORDS: RecordKind[] = [
  { key: 'world', label: 'Highest-grossing film, worldwide', money: true, settled: false, read: wide },
  { key: 'home', label: 'Highest-grossing film, North America', money: true, settled: false, read: (f) => domestic(f.gross) },
  { key: 'opening', label: 'Biggest opening weekend, North America', money: true, settled: false, read: (f) => f.release?.openingWeekend ?? 0 },
  { key: 'critics', label: 'Best reviewed', money: false, settled: true, read: (f) => (judged(f) ? f.reception!.critics : 0) },
  { key: 'audience', label: 'Best liked by audiences', money: false, settled: true, read: (f) => (judged(f) ? f.reception!.audience : 0) },
];
export const holderOf = (s: GameState, key: string): RecordHeld | undefined => s.records?.findLast((x) => x.key === key);
/** Everyone who has held a record, newest first. */
export const succession = (s: GameState, key: string): RecordHeld[] => (s.records ?? []).filter((x) => x.key === key).reverse();

function claim(s: GameState, key: string, value: number, week: number, who: { filmId: number | null; franchiseId: number | null; studioId: number }, live: boolean): boolean {
  const list = (s.records ??= []);
  const now = holderOf(s, key);
  if (value <= 0) return false;
  if (now && now.filmId === who.filmId && now.franchiseId === who.franchiseId) {
    // The same holder going further is one record and not a new one every week. Once somebody else has it, the old figure is never touched again.
    if (live && value > now.value) now.value = value;
    return false;
  }
  if (now && value <= now.value) return false;
  list.push({ key, week, value, ...who });
  return true;
}
/** What one film may have beaten. */
function weigh(s: GameState, f: Film, week: number, over: boolean): string[] {
  const out: string[] = [];
  const who = { filmId: f.id, franchiseId: null, studioId: f.studioId };
  for (const k of RECORDS) if ((!k.settled || over) && claim(s, k.key, k.read(f), week, who, true)) out.push(k.key);
  if (claim(s, `genre:${f.genre}`, wide(f), week, who, true)) out.push(`genre:${f.genre}`);
  return out;
}
/** Everything released under a series' name that has sold a ticket. */
const chapters = (s: GameState, id: number): Film[] => [...new Set([...(s.franchises[id]?.films ?? []).map((x) => s.films[x]).filter((f): f is Film => !!f), ...activeFilms(s).filter((f) => f.franchiseId === id || f.crossId === id)])].filter((f) => f.release && wide(f) > 0);
/**
 * Once a week, after the box office. `over`: films whose runs have just ended. Returns what changed hands, by film.
 */
export function stepRecords(s: GameState, running: Film[], over: Film[]): Map<number, string[]> {
  const out = new Map<number, string[]>();
  if (s.records === null) {
    // An older save, or the first week. Who holds what today can be read from the films. How it passed from one to the next cannot, so nothing is claimed about it.
    s.records = [];
    const old = Object.values(s.films).filter((f) => f.release && (f.stage === 'released' || f.stage === 'library') && !running.includes(f));
    for (const k of [...RECORDS.map((x) => ({ key: x.key, read: x.read, fits: () => true })), ...[...new Set(old.map((f) => f.genre))].map((g) => ({ key: `genre:${g}`, read: wide, fits: (f: Film) => f.genre === g }))]) {
      const best = old.filter(k.fits).reduce<Film | null>((a, f) => (k.read(f) > (a ? k.read(a) : 0) ? f : a), null);
      if (best) s.records.push({ key: k.key, week: best.release!.week, value: k.read(best), filmId: best.id, franchiseId: null, studioId: best.studioId });
    }
  }
  if (!s.records.some((x) => x.key === 'series')) {
    // The first series to be counted is not taking the record from anybody, so whoever is ahead today simply holds it.
    const best = Object.values(s.franchises).map((fr) => ({ fr, films: chapters(s, fr.id) })).filter((x) => x.films.length > 1).map((x) => ({ fr: x.fr, all: sum(x.films.map(wide)) })).reduce<{ fr: Franchise; all: number } | null>((a, x) => (x.all > (a?.all ?? 0) ? x : a), null);
    if (best) claim(s, 'series', best.all, Math.min(s.week, best.fr.lastRelease), { filmId: null, franchiseId: best.fr.id, studioId: best.fr.ownerId }, true);
  }
  const add = (f: Film, over: boolean) => {
    const won = weigh(s, f, s.week, over);
    if (won.length) out.set(f.id, [...(out.get(f.id) ?? []), ...won]);
  };
  for (const f of running) add(f, false);
  for (const f of over) add(f, true);
  // A series is measured by everything released under its name. A film two series share counts toward both, and the screens say so.
  const touched = new Set(running.flatMap((f) => [f.franchiseId, f.crossId]).filter((x): x is number => x !== null));
  for (const id of touched) {
    const fr = s.franchises[id];
    if (!fr) continue;
    const films = chapters(s, id);
    if (films.length < 2) continue;
    if (claim(s, 'series', sum(films.map(wide)), s.week, { filmId: null, franchiseId: id, studioId: fr.ownerId }, true)) out.set(-id, ['series']);
  }
  return out;
}
export const recordLabel = (key: string): string => RECORDS.find((x) => x.key === key)?.label ?? (key === 'series' ? 'Highest-grossing franchise, all films together' : `Highest-grossing ${A_GENRE_FILM[key.slice(6) as Genre].replace(/^an? /, '')}`);
/** A year and a half of releases before a record is worth talking about. */
const NEWS_FROM = 78;
/** Tells the player, in one line for each film, what one of their own has just taken from somebody else. The worldwide record is always news and is told by the trade itself. */
export function recordNotices(s: GameState, taken: Map<number, string[]>): void {
  if (s.week < NEWS_FROM) return;
  for (const [id, keys] of taken) {
    const fr = id < 0 ? s.franchises[-id] : undefined;
    const f = id > 0 ? s.films[id] : undefined;
    if ((fr ? fr.ownerId : f?.studioId) !== s.playerId) continue;
    // Two films can pass the same mark in one week. Only the one that ended it in front has the record.
    const told = keys.filter((k) => k !== 'world' && (fr ? holderOf(s, k)?.franchiseId === fr.id : holderOf(s, k)?.filmId === id) && succession(s, k).length > 1 && !(k.startsWith('genre:') && keys.includes('world')));
    if (!told.length) continue;
    const names = told.map((k) => recordLabel(k).toLowerCase().replace('north america', 'North America'));
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]!;
    const was = succession(s, told[0]!)[1]!;
    const before = was.filmId !== null ? s.films[was.filmId]?.title : was.franchiseId !== null ? s.franchises[was.franchiseId]?.name : undefined;
    news(s, { kind: 'record', text: `${fr ? `The ${fr.name} films hold` : `${f!.title} holds`} a new industry record: ${list}.${before && told.length === 1 ? ` It belonged to ${before}.` : ''}`, studioId: s.playerId, weight: 3, ...(f ? { filmId: f.id } : {}), ...(fr ? { franchiseId: fr.id } : {}) });
  }
}
