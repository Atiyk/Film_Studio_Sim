import { GENRE_DEFS } from '../config/genres';
import { THEME_DEFS } from '../config/themes';
import { activeFilms, filmCost, isPublic, news, sum } from '../core';
import { clamp, noise01 } from '../rng';
import type { Film, GameState, Studio } from '../types';
import { weekMemo } from './filmmath';

/**
 * Success is seen by everybody. A film that took many times what such films cost makes other companies wonder whether they should have one too.
 * They see only what the trade papers print, they need most of a year to have a film ready, and each company sees itself in different hits.
 */
export interface Hit {
  film: Film;
  /** How far it stood out, 0 to 1. */
  size: number;
}
/** Weeks before anyone acts on a hit, and before it is old news. */
const FROM = 8;
const UNTIL = 104;
export function publicHits(s: GameState): Hit[] {
  if (weekMemo.on && weekMemo.hits) return weekMemo.hits as Hit[];
  const out: Hit[] = [];
  for (const f of Object.values(s.films)) {
    if (!f.release || f.digitalOnly || (f.stage !== 'released' && f.stage !== 'library')) continue;
    const age = s.week - f.release.week;
    if (age < FROM || age > UNTIL) continue;
    const gross = sum(f.gross);
    // The trade knows roughly what a film like that costs, and not what it left its owner.
    const times = gross / Math.max(1e6, f.budget.physical + f.budget.post);
    if (gross < 25e6 || times < 4) continue;
    out.push({ film: f, size: clamp(Math.log(times / 4) / 2 + Math.log10(gross / 25e6) / 4, 0.1, 1) * (1 - (age - FROM) / (UNTIL - FROM) / 1.6) });
  }
  if (weekMemo.on) weekMemo.hits = out;
  return out;
}
/** How much one company would like a film of this kind of its own because of what has been working, 0 to about 1. */
export function envy(s: GameState, st: Studio, genre: string, theme: string | null): number {
  const ai = st.ai!;
  let best = 0;
  for (const h of publicHits(s)) {
    const f = h.film;
    if (f.studioId === st.id || f.genre !== genre || (theme !== null && f.theme !== theme)) continue;
    // A company looks at hits it could have made: its own kind of budget, and work it respects.
    const near = Math.exp(-(((Math.log(Math.max(1e6, f.budget.physical + f.budget.post)) - ai.budgetMu) / 1.3) ** 2));
    const eye = noise01(s.seedNum, st.id, f.id, 88);
    best = Math.max(best, h.size * near * (eye < 0.45 ? 0 : (eye - 0.45) / 0.55) * (1.15 - ai.taste * 0.6));
  }
  return best;
}
/** Four times a year: tells the player, once for each hit, that others are now making what it made popular. */
export function nicheNews(s: GameState): void {
  if (s.week % 13 !== 7) return;
  for (const { film: f } of publicHits(s)) {
    const age = s.week - f.release!.week;
    if (f.studioId !== s.playerId || age < 40 || age >= 53) continue;
    const after = activeFilms(s).filter((g) => g.studioId !== s.playerId && isPublic(g) && g.stage !== 'released' && g.genre === f.genre && g.theme === f.theme && g.created > f.release!.week && filmCost(g) + g.budget.physical > f.budget.physical * 0.5);
    const makers = [...new Set(after.map((g) => s.studios[g.studioId]!.name))];
    if (makers.length < 2) continue;
    news(s, { kind: 'trend', text: `${makers[0]} and ${makers.length === 2 ? makers[1] : `${makers.length - 1} other studios`} are making ${THEME_DEFS[f.theme]!.label.toLowerCase()} ${GENRE_DEFS[f.genre].label.toLowerCase()} films of their own after ${f.title}.`, filmId: f.id, studioId: s.playerId, weight: 2 });
  }
}
