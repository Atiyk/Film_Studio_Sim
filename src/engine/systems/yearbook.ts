import { yearIndex } from '../config/calendar';
import { GENRES } from '../config/genres';
import { calendarYear, news, sum, yearName } from '../core';
import type { Film, GameState, Yearbook } from '../types';
import { livingTalent } from './talent';
import { shareTable } from './shares';

const top = (films: Film[], v: (f: Film) => number, n: number) => films.slice().sort((a, b) => v(b) - v(a) || a.id - b.id).slice(0, n).map((f) => f.id);

/** Writes up the year that is ending from its own records. Runs before people age, so careers are compared with a year ago. */
export function writeYearbook(s: GameState): void {
  const year = calendarYear(s);
  const y = s.years.find((x) => x.year === year);
  if (!y) return;
  const at = yearIndex(s.week);
  const films = Object.values(s.films).filter((f) => f.release && f.release.weeks.length > 0 && f.reception && yearIndex(f.release.week) === at);
  const gross = (f: Film) => sum(f.gross);
  // Enough people have to have seen it before a score means anything.
  const seen = films.filter((f) => gross(f) > 1e6);
  const judged = seen.filter((f) => f.expected > 1e6);
  const overs = (f: Film) => sum(f.release!.weeks[0]!.gross) / f.expected;
  const surprise = judged.sort((a, b) => overs(b) - overs(a))[0];
  const actors = livingTalent(s, 'actor').filter((t) => t.prev[4] > 0 || t.debut > s.week - 52);
  const rise = (t: (typeof actors)[number]) => t.fame - t.prev[4];
  const breakout = actors.sort((a, b) => rise(b) - rise(a))[0];
  const directors = new Map<number, number>();
  for (const f of seen) if (f.directorId !== null) directors.set(f.directorId, Math.max(directors.get(f.directorId) ?? 0, f.reception!.critics * 0.6 + f.reception!.audience * 6 + Math.log10(gross(f)) * 4));
  const director = [...directors].sort((a, b) => b[1] - a[1])[0];
  const themes = new Map<string, { gross: number; films: number }>();
  const series = new Map<number, number>();
  for (const f of films) {
    const t = themes.get(f.theme) ?? { gross: 0, films: 0 };
    themes.set(f.theme, { gross: t.gross + gross(f), films: t.films + 1 });
    if (f.franchiseId !== null) series.set(f.franchiseId, (series.get(f.franchiseId) ?? 0) + gross(f));
  }
  const mine = films.filter((f) => f.studioId === s.playerId);
  const me = s.studios[s.playerId];
  const book: Yearbook = {
    year,
    domestic: Math.round(y.gross[0]),
    worldwide: Math.round(sum(y.gross)),
    tickets: Math.round(y.tickets),
    films: y.films,
    top: top(films, gross, 10),
    critics: top(seen, (f) => f.reception!.critics + f.reception!.fans, 5),
    audience: top(seen, (f) => f.reception!.audience + f.reception!.fans / 10, 5),
    surprise: surprise && overs(surprise) > 1.4 ? surprise.id : null,
    breakout: breakout && rise(breakout) > 6 ? breakout.id : null,
    director: director?.[0] ?? null,
    genres: GENRES.map((id, i) => ({ id, gross: Math.round(y.genreGross[i] ?? 0), films: y.genreFilms[i] ?? 0 })).sort((a, b) => b.gross - a.gross),
    themes: [...themes].map(([id, t]) => ({ id, gross: Math.round(t.gross), films: t.films })).sort((a, b) => b.gross - a.gross).slice(0, 8),
    shares: shareTable(s, [year]).slice(0, 10).map((x) => ({ name: x.name, studioId: x.studioId, share: Math.round(x.share * 1000) / 1000 })),
    franchises: [...series].map(([id, g]) => ({ id, gross: Math.round(g) })).sort((a, b) => b.gross - a.gross).slice(0, 5),
    player: me ? { films: mine.length, gross: Math.round(sum(mine.map(gross))), best: top(mine, gross, 1)[0] ?? null, cash: me.cash } : null,
  };
  s.yearbooks.push(book);
  if (me) news(s, { kind: 'record', text: `The industry yearbook for ${yearName(s, year)} is out. Theatres worldwide took $${(book.worldwide / 1e9).toFixed(1)}B from ${book.films} new films.`, weight: 2 });
}
