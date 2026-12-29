import { GENRES, NG, type Genre } from '../config/genres';
import { BAL } from '../config/balance';
import { activeFilms, isPublic, news, outWeek, sum } from '../core';
import { clamp } from '../rng';
import type { Film, GameState, Studio } from '../types';
import { genreIdx, weekMemo } from './filmmath';

/** What a company is known for, in words the trade would use. Read from the films it has put out, never chosen by anyone. */
export type Brand = 'Family entertainment' | 'Event movies' | 'Prestige cinema' | 'Feel-good entertainment' | 'Independent commercial studio' | 'Broad studio' | `${string} specialist`;
export interface Identity {
  /** Null until there are enough films to say anything. */
  main: Brand | null;
  second: Brand | null;
  /** Releases the reading rests on. */
  films: number;
  /** How well moviegoers know the name. */
  reach: 'Unknown' | 'Known in the trade' | 'Recognized' | 'Household name';
}
/** Fewest releases before anybody draws conclusions. */
export const BRAND_FILMS = 3;
const MEMORY = 52 * 6;
const LABEL: Record<Genre, string> = { drama: 'Drama', comedy: 'Comedy', action: 'Action', scifi: 'Science fiction', thriller: 'Thriller', horror: 'Horror', musical: 'Musical', documentary: 'Documentary' };
const WARM = new Set(['feelgood', 'inspirational']);

export function catalogue(s: GameState, st: Studio): Film[] {
  return Object.values(s.films).filter((f) => f.studioId === st.id && f.reception !== null && f.reception.audience > 0 && s.week - outWeek(f) < MEMORY && s.week >= outWeek(f));
}
export function identityOf(s: GameState, st: Studio): Identity {
  const films = catalogue(s, st);
  const n = films.length;
  const big = st.ai !== null && st.distributorId !== null && s.distributors[st.distributorId]?.kind === 'major';
  const reach = n === 0 && !st.ai ? 'Unknown' : st.recognition >= 62 ? 'Household name' : st.recognition >= 30 ? 'Recognized' : st.recognition >= 9 || st.ai ? 'Known in the trade' : 'Unknown';
  if (n < BRAND_FILMS) return { main: big ? 'Broad studio' : null, second: null, films: n, reach };
  // Newer films and films people liked say more. A flop still says something about what a company makes.
  const weigh = (f: Film) => Math.exp((outWeek(f) - s.week) / 170) * (0.55 + clamp((f.reception!.audience - 5) / 3.5, 0, 1) * 0.9);
  const all = sum(films.map(weigh));
  const share = (fits: (f: Film) => boolean) => sum(films.filter(fits).map(weigh)) / all;
  const mean = (get: (f: Film) => number) => sum(films.map((f) => get(f) * weigh(f))) / all;
  const top = GENRES.map((g) => ({ g, x: share((f) => f.genre === g) })).sort((a, b) => b.x - a.x)[0]!;
  const cost = mean((f) => f.budget.physical + f.budget.post);
  const out: { b: Brand; x: number }[] = [];
  const leans: typeof out = [];
  const add = (b: Brand, x: number, bar: number) => {
    if (x >= bar) out.push({ b, x: x / bar });
    if (x >= bar * 0.55) leans.push({ b, x: x / bar });
  };
  add(`${LABEL[top.g]} specialist`, top.x, big ? 0.6 : 0.46);
  add('Family entertainment', share((f) => ['G', 'PG'].includes(f.rating) && (f.format === 'animation' || ['family', 'animals', 'fantasy', 'adventure', 'school'].includes(f.theme))), 0.34);
  add('Event movies', share((f) => f.budget.physical + f.budget.post >= 90e6 && (f.scope === 'epic' || f.franchiseId !== null)), 0.4);
  add('Prestige cinema', share((f) => f.reception!.critics >= 72 && ['drama', 'documentary', 'thriller', 'musical', 'scifi'].includes(f.genre)) + (films.some((f) => f.awards.some((a) => a.won)) ? 0.08 : 0), 0.42);
  add('Feel-good entertainment', share((f) => WARM.has(f.tone) && f.reception!.audience >= 6.2), 0.4);
  add('Independent commercial studio', !big && cost < 60e6 ? share((f) => !f.digitalOnly && sum(f.gross) > (f.budget.physical + f.budget.post) * 2.2) : 0, 0.4);
  out.sort((a, b) => b.x - a.x);
  const main = out[0]?.b ?? null;
  // Many kinds of film and no single name for them is a name of its own, once there are enough of them.
  if (big && (!main || top.x < 0.4)) return { main: 'Broad studio', second: main ?? leans.sort((a, b) => b.x - a.x)[0]?.b ?? null, films: n, reach };
  if (!main) return { main: n >= 6 && top.x < 0.4 ? 'Broad studio' : null, second: null, films: n, reach };
  return { main, second: out[1]?.b ?? null, films: n, reach };
}
/** Year end: the trade settles on what each company stands for, and says so when that has changed. */
export function settleBrands(s: GameState): void {
  for (const st of Object.values(s.studios)) {
    if (st.closed !== null) continue;
    const now = identityOf(s, st).main;
    const was = st.brand;
    st.brand = now;
    if (!now || now === was || (!was && st.ai)) continue;
    const kind = now === 'Broad studio' ? 'a studio that makes a bit of everything' : now.toLowerCase();
    news(s, { kind: 'studio', text: was ? `${st.name} used to mean ${was.toLowerCase()}. These days it means ${kind}.` : `People have started to associate ${st.name} with ${kind}.`, studioId: st.id, weight: st.isPlayer ? 3 : 1 });
  }
}
/** Once a quarter a company that has put nothing out for a year is thought of a little less. Nothing is lost for trying something new. */
export function fadeBrands(s: GameState): void {
  for (const st of Object.values(s.studios)) {
    const last = Math.max(-999, ...st.recent.map((x) => x.week));
    if (st.closed !== null || s.week - last < 52 || !st.recent.length) continue;
    st.identity.genre = st.identity.genre.map((x) => Math.round(x * 950) / 1000);
    for (const k in st.identity.pair) if ((st.identity.pair[k] = Math.round(st.identity.pair[k]! * 950) / 1000) < 0.03) delete st.identity.pair[k];
    for (const k in st.identity.theme) if ((st.identity.theme[k]! *= 0.95) < 0.03) delete st.identity.theme[k];
    st.recognition = Math.round(st.recognition * 985) / 1000;
  }
}

/** How a company's last few films of a kind did, from -1 to 1. 0 when it has made none. Every studio can see its own books. */
export function trackRecord(s: GameState, st: Studio, g: number): number {
  let x = 0;
  let n = 0;
  for (const f of catalogue(s, st)) {
    if (genreIdx(f.genre) !== g || f.stage !== 'library' || f.digitalOnly) continue;
    const w = Math.exp((outWeek(f) - s.week) / 120);
    const cost = Math.max(1, sum(Object.values(f.costs)));
    x += w * clamp(Math.log(Math.max(0.1, (f.receipts + (f.library?.total ?? 0)) / cost)), -1, 1);
    n += w;
  }
  return n ? x / (n + 1.2) : 0;
}
/** Positive when audiences are being given less of a genre than usual, counting what has been announced. Public knowledge. */
export function supplyGap(s: GameState, g: number): number {
  const ahead = (weekMemo.on ? weekMemo.ahead : null) ?? dated(s);
  if (weekMemo.on) weekMemo.ahead = ahead;
  const usual = BAL.market.usualLoad[g]!;
  const now = clamp((usual - s.market.genreLoad[g]!) / (usual + 1), -1, 1);
  const total = Math.max(1, sum(ahead));
  // Set against a genre's normal part of the calendar, so an ordinary schedule counts for nothing either way.
  const soon = clamp(1 - ahead[g]! / total / (usual / sum(BAL.market.usualLoad)), -1, 1);
  return now * 0.6 + soon * 0.4;
}
function dated(s: GameState): number[] {
  const out = new Array<number>(NG).fill(0);
  for (const f of activeFilms(s)) if (isPublic(f) && f.stage !== 'released') out[genreIdx(f.genre)]!++;
  return out;
}
