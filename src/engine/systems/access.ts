import { GENRE_DEFS, type Genre } from '../config/genres';
import { filmsOf, isOut } from '../core';
import { clamp } from '../rng';
import type { Film, GameState, Studio, Talent } from '../types';
import { weekMemo } from './filmmath';
import { standingOf } from './standing';

/**
 * What a studio has earned with its films, in the two kinds that open different doors. Lenders, investors and the largest distributors go by what paid
 * (`systems/standing.ts`). People who choose their work, and companies that live on reviews, go by what was admired. Both are read from finished films, count most for
 * the kind of film they were earned in, fade over the years, and say nothing about the film on the table. Money in the bank and years in business count for neither.
 */
export interface Regard { films: number; admired: number; /** 0 to 1. */ proof: number }
const ADMIRED = 70;
export function regardOf(s: GameState, studioId: number, genre?: Genre): Regard {
  const key = `${studioId}|regard|${genre ?? ''}`;
  const kept = weekMemo.on ? weekMemo.proven.get(key) : undefined;
  if (kept) return kept as Regard;
  const out: Regard = { films: 0, admired: 0, proof: 0 };
  let [good, all] = [0, 0];
  for (const f of filmsOf(s, studioId)) {
    if (!isOut(f) || !f.reception || s.week - (f.release?.week ?? s.week) > 520) continue;
    const w = Math.exp(-(s.week - (f.release?.week ?? s.week)) / 220) * (genre && f.genre !== genre && f.genre2 !== genre ? 0.5 : 1);
    out.films++;
    all += w;
    if (f.reception.critics < ADMIRED) continue;
    out.admired++;
    good += w;
  }
  out.proof = all > 0 ? Math.round((1 - Math.exp(-all / 2.2)) * clamp((good / all - 0.15) / 0.45, 0, 1) * 1000) / 1000 : 0;
  if (weekMemo.on) weekMemo.proven.set(key, out);
  return out;
}
const kind = (g: Genre) => GENRE_DEFS[g].label.toLowerCase();
/**
 * What a studio's record in this kind of film is worth to somebody deciding whether to join it, in points of interest. People known for their work look at the reviews,
 * people known for their name at the tickets. The better of the two counts, so a film that did both is not counted twice.
 */
export function recordPull(s: GameState, studio: Studio, t: Talent, f: Pick<Film, 'genre'>): { x: number; why: string } {
  const art = clamp(0.5 + (t.reputation - t.fame) / 50 + (t.traits.includes('creative') ? 0.25 : 0) - (t.traits.includes('mercenary') ? 0.3 : 0), 0.15, 1);
  const a = regardOf(s, studio.id, f.genre).proof * art * 9;
  const b = standingOf(s, studio.id, f.genre).proof * (1.15 - art) * 9;
  return a >= b ? { x: a, why: `Has seen what critics made of your ${kind(f.genre)} films` } : { x: b, why: `Your ${kind(f.genre)} films have found an audience` };
}
/** What investors know about a studio before they read the script: whether films like this one have paid there. In points of faith, out of about a hundred. */
export const investorFaith = (s: GameState, studioId: number, genre: Genre): number => standingOf(s, studioId, genre).proof * 20;
const own = (s: GameState, studioId: number, genre: Genre) => filmsOf(s, studioId).filter((f) => f.stage === 'library' && f.release && !f.digitalOnly && f.genre === genre && s.week - f.release.week <= 520).length;
/** The record a lender or an investor is looking at, in one sentence. Null when there is none to look at. */
export function recordLine(s: GameState, studioId: number, genre?: Genre): string | null {
  const x = standingOf(s, studioId, genre);
  if (!x.films) return null;
  const here = genre ? own(s, studioId, genre) : 0;
  const all = x.films === 1 ? (x.paid ? 'Your one finished film paid for itself' : 'Your one finished film did not pay for itself') : `${x.paid === 0 ? 'None' : x.paid} of your last ${x.films} films paid for ${x.paid === 1 ? 'itself' : 'themselves'}`;
  return `${all}${genre ? (here ? `, and ${here === x.films ? (here === 1 ? 'it was' : 'all were') : `${here} ${here === 1 ? 'was' : 'were'}`} ${kind(genre)}` : `, and none was ${kind(genre)}`) : ''}.`;
}
