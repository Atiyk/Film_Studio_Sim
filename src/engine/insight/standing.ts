import { GENRE_DEFS, type Genre } from '../config/genres';
import { isOut, outWeek, sum } from '../core';
import type { Film, GameState, Pin, PinMeasure, Studio } from '../types';
import { usd } from '../usd';

/**
 * Where companies stand, by several measures that do not add up to one. Each is counted from films anybody could look up, over a stated time.
 * Nothing here knows what a company earned or has in the bank, and nothing in the business reads it.
 */
export interface Measure {
  label: string;
  /** What is being counted, for the line under a table. */
  note: string;
  /** Fewest films before a studio is placed at all. One good film is not a record. */
  least: number;
  /** "first for ...", in the middle of a sentence. */
  short: string;
}
export const MEASURES: Record<PinMeasure, Measure> = {
  gross: { label: 'Theatrical gross', note: 'Worldwide tickets for films that opened in the period. Films sold straight to a digital service have none.', least: 1, short: 'theatrical gross' },
  audience: { label: 'Audience score', note: 'The average FilmIndex score, for studios with at least three films.', least: 3, short: 'audience score' },
  critics: { label: 'Critics', note: 'The average share of critics who approve, for studios with at least three films.', least: 3, short: 'reviews' },
  awards: { label: 'Awards', note: 'Awards won by films from the period, then nominations.', least: 1, short: 'awards' },
  steady: { label: 'Consistency', note: 'The share of films that audiences gave 6.5 or more, for studios with at least five.', least: 5, short: 'consistency' },
  series: { label: 'Franchise gross', note: 'Worldwide tickets for films in series with at least two chapters out.', least: 1, short: 'franchises' },
};
export const MEASURE_IDS = Object.keys(MEASURES) as PinMeasure[];
/** Years looked back on. 0 is everything since the game began. */
export const SPANS = [{ id: 3, label: 'Past three years' }, { id: 1, label: 'Past 12 months' }, { id: 0, label: 'All years' }] as const;
const SCORED = 200;

export interface Place {
  st: Studio;
  place: number;
  value: number;
  show: string;
  films: number;
  best: Film;
}
/** One of the few that own worldwide distribution. The rest are measured against each other when somebody asks for that. */
export const isMajor = (s: GameState, st: Studio): boolean => st.distributorId !== null && s.distributors[st.distributorId]?.kind === 'major';
const gross = (f: Film) => sum(f.gross);
const mean = (a: number[]) => sum(a) / Math.max(1, a.length);
const wins = (f: Film) => f.awards.filter((a) => a.won).length;

/** Films that count, by the studio that made them. */
function pool(s: GameState, q: Pick<Pin, 'genre' | 'span' | 'small'>): Map<Studio, Film[]> {
  const by = new Map<Studio, Film[]>();
  for (const f of Object.values(s.films)) {
    if (!isOut(f) || !f.reception || f.archival || (q.genre && f.genre !== q.genre) || (q.span > 0 && s.week - outWeek(f) > q.span * 52)) continue;
    const st = s.studios[f.studioId]!;
    if (q.small && isMajor(s, st)) continue;
    const list = by.get(st);
    if (list) list.push(f);
    else by.set(st, [f]);
  }
  return by;
}
function rate(s: GameState, m: PinMeasure, films: Film[]): { value: number; show: string; counted: Film[] } | null {
  const top = (list: Film[], get: (f: Film) => number) => [...list].sort((a, b) => get(b) - get(a) || a.id - b.id);
  if (m === 'gross' || m === 'series') {
    const list = films.filter((f) => !f.digitalOnly && gross(f) > 0 && (m === 'gross' || (f.franchiseId !== null && (s.franchises[f.franchiseId]?.films.filter((id) => s.films[id] && isOut(s.films[id]!)).length ?? 0) > 1)));
    const value = sum(list.map(gross));
    return value > 0 ? { value, show: usd(value), counted: top(list, gross) } : null;
  }
  if (m === 'awards') {
    const named = films.filter((f) => f.awards.length);
    const [won, all] = [sum(named.map(wins)), sum(named.map((f) => f.awards.length))];
    return all ? { value: won * 1000 + all, show: `${won} of ${all}`, counted: top(named, (f) => wins(f) * 100 + f.awards.length) } : null;
  }
  const seen = films.filter((f) => f.reception!.votes >= SCORED);
  const list = m === 'critics' ? films : seen;
  if (list.length < MEASURES[m].least) return null;
  if (m === 'critics') { const value = mean(list.map((f) => f.reception!.critics)); return { value, show: `${Math.round(value)}%`, counted: top(list, (f) => f.reception!.critics) }; }
  if (m === 'audience') { const value = mean(list.map((f) => f.reception!.audience)); return { value, show: value.toFixed(1), counted: top(list, (f) => f.reception!.audience) }; }
  const liked = list.filter((f) => f.reception!.audience >= 6.5);
  return { value: liked.length / list.length, show: `${liked.length} of ${list.length}`, counted: top(list, (f) => f.reception!.audience) };
}
function ranked(s: GameState, m: PinMeasure, by: Map<Studio, Film[]>): Place[] {
  const rows = [...by].flatMap(([st, films]) => { const r = rate(s, m, films); return r ? [{ st, place: 0, value: r.value, show: r.show, films: r.counted.length, best: r.counted[0]! }] : []; });
  // Equal shares go to whoever did it more often.
  rows.sort((a, b) => b.value - a.value || b.films - a.films || a.st.id - b.st.id);
  rows.forEach((x, i) => { x.place = i > 0 && rows[i - 1]!.value === x.value && rows[i - 1]!.films === x.films ? rows[i - 1]!.place : i + 1; });
  return rows;
}
/** One table, best first. Studios with too little to go on are not in it. */
export const places = (s: GameState, q: Pick<Pin, 'measure' | 'genre' | 'span' | 'small'>): Place[] => ranked(s, q.measure, pool(s, q));
export const placeOf = (s: GameState, q: Pick<Pin, 'measure' | 'genre' | 'span' | 'small'>, id: number): { at: Place | null; of: number; first: Place | null } => {
  const rows = places(s, q);
  return { at: rows.find((x) => x.st.id === id) ?? null, of: rows.length, first: rows[0] ?? null };
};
/** What a comparison is called wherever it is listed. */
export const pinName = (q: Pick<Pin, 'measure' | 'genre' | 'span' | 'small'>): string =>
  `${q.genre ? `${GENRE_DEFS[q.genre].label}, ${MEASURES[q.measure].label.toLowerCase()}` : MEASURES[q.measure].label}. ${SPANS.find((x) => x.id === q.span)!.label}${q.small ? ', outside the majors' : ''}`;
export const samePin = (a: Pick<Pin, 'measure' | 'genre' | 'span' | 'small'>, b: Pick<Pin, 'measure' | 'genre' | 'span' | 'small'>) => a.measure === b.measure && a.genre === b.genre && a.span === b.span && a.small === b.small;

export interface Strength { text: string; place: number; of: number; pin: Pick<Pin, 'measure' | 'genre' | 'span' | 'small'>; show: string }
const TH = ['', 'First', 'Second', 'Third'];
/** What a company is among the best at, over the past three years. A handful at most, and for many companies nothing. */
export function strengths(s: GameState, st: Studio, n = 3): Strength[] {
  const out: (Strength & { x: number })[] = [];
  const look = (q: Pick<Pin, 'measure' | 'genre' | 'span' | 'small'>, by: Map<Studio, Film[]>, worth: number) => {
    const rows = ranked(s, q.measure, by);
    const at = rows.find((x) => x.st === st);
    // A place means something when there are enough others to be ahead of, and when it was not won with a single film.
    if (!at || at.place > 3 || rows.length < 5 || at.films < 2 || (q.measure === 'awards' && at.value < 1000)) return;
    const what = q.genre ? (q.measure === 'gross' ? `${GENRE_DEFS[q.genre].label.toLowerCase()} at the box office` : `${MEASURES[q.measure].short} in ${GENRE_DEFS[q.genre].label.toLowerCase()}`) : MEASURES[q.measure].short;
    out.push({ text: `${TH[at.place]} of ${rows.length}${q.small ? ' outside the majors' : ''} for ${what}`, place: at.place, of: rows.length, pin: q, show: at.show, x: worth - at.place * 1.1 + rows.length * 0.05 });
  };
  const small = !isMajor(s, st);
  const [all, others] = [pool(s, { genre: null, span: 3, small: false }), small ? pool(s, { genre: null, span: 3, small: true }) : null];
  for (const m of MEASURE_IDS) {
    look({ measure: m, genre: null, span: 3, small: false }, all, 6);
    if (others) look({ measure: m, genre: null, span: 3, small: true }, others, 4);
  }
  const main = new Map<Genre, number>();
  for (const f of all.get(st) ?? []) main.set(f.genre, (main.get(f.genre) ?? 0) + 1);
  for (const [genre, made] of main) {
    if (made < 2) continue;
    const by = pool(s, { genre, span: 3, small: false });
    for (const m of ['gross', 'audience', 'critics'] as const) look({ measure: m, genre, span: 3, small: false }, by, 4.6);
  }
  const seen = new Set<string>();
  return out.sort((a, b) => b.x - a.x).filter((a) => { const k = a.pin.measure + (a.pin.genre ?? ''); return !seen.has(k) && !!seen.add(k); }).slice(0, n).map(({ text, place, of, pin, show }) => ({ text, place, of, pin, show }));
}
