import { yearIndex } from '../config/calendar';
import { GENRES } from '../config/genres';
import { activeFilms, calendarYear, filmCost, filmProfit, isOut, libraryLeft, news, outWeek, sum, yearName } from '../core';
import type { Film, GameState, StudioYear, Yearbook } from '../types';
import { factsOf } from '../insight/review';
import { isPartnership } from './partners';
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
  const miss = judged.filter((f) => filmCost(f) > 60e6).sort((a, b) => overs(a) - overs(b) || a.id - b.id)[0];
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
    took: top(films, gross, 10).map((id) => Math.round(gross(s.films[id]!))),
    over: [100e6, 250e6, 500e6, 1e9].map((x) => films.filter((f) => gross(f) >= x).length),
    miss: miss && overs(miss) < 0.6 ? miss.id : null,
    critics: top(seen, (f) => f.reception!.critics + f.reception!.fans, 5),
    audience: top(seen, (f) => f.reception!.audience + f.reception!.fans / 10, 5),
    surprise: surprise && overs(surprise) > 1.4 ? surprise.id : null,
    breakout: breakout && rise(breakout) > 6 ? breakout.id : null,
    director: director?.[0] ?? null,
    genres: GENRES.map((id, i) => ({ id, gross: Math.round(y.genreGross[i] ?? 0), films: y.genreFilms[i] ?? 0 })).sort((a, b) => b.gross - a.gross),
    themes: [...themes].map(([id, t]) => ({ id, gross: Math.round(t.gross), films: t.films })).sort((a, b) => b.gross - a.gross).slice(0, 8),
    shares: shareTable(s, [year]).slice(0, 10).map((x) => ({ name: x.name, studioId: x.studioId, share: Math.round(x.share * 1000) / 1000 })),
    franchises: [...series].map(([id, g]) => ({ id, gross: Math.round(g) })).sort((a, b) => b.gross - a.gross).slice(0, 5),
    studio: me ? studioYear(s, year) : null,
    facts: factsOf(s, films, year),
    player: me ? { films: mine.length, gross: Math.round(sum(mine.map(gross))), best: top(mine, gross, 1)[0] ?? null, cash: me.cash } : null,
  };
  s.yearbooks.push(book);
  if (me) news(s, { kind: 'record', text: `The industry yearbook for ${yearName(s, year)} is out. Theatres worldwide took $${(book.worldwide / 1e9).toFixed(1)}B from ${book.films} new films.`, weight: 2 });
}

/** The player's own year, from records that already exist. Nothing here is an estimate, and nothing is written about a year with nothing in it. */
export function studioYear(s: GameState, year: number): StudioYear {
  const y = s.years.find((x) => x.year === year);
  const me = s.playerId;
  const within = (week: number) => yearIndex(week) === yearIndex(s.week);
  const mine = Object.values(s.films).filter((f) => f.studioId === me);
  const out = mine.filter((f) => isOut(f) && within(outWeek(f))).sort((a, b) => outWeek(a) - outWeek(b) || a.id - b.id);
  const takings = Object.entries(y?.studioGross ?? {}).filter(([, g]) => g > 0).sort((a, b) => b[1] - a[1]);
  const at = takings.findIndex(([id]) => Number(id) === me);
  // A run is judged once, in the year it ends, by what the studio was left with.
  const ended = mine.filter((f) => f.stage === 'library' && f.release && f.release.weeks.length > 0 && within(f.release.weeks.at(-1)!.week));
  const back = (f: Film) => (filmProfit(f) + libraryLeft(f)) / Math.max(1, filmCost(f));
  const ranked = ended.slice().sort((a, b) => back(b) - back(a) || a.id - b.id);
  const best = ranked[0];
  const worst = ranked.at(-1);
  const shows = s.awards.filter((a) => within(a.week));
  const up = shows.flatMap((a) => a.categories.flatMap((c) => c.nominees.map((n, i) => ({ a, c, n, won: i === c.winner })))).filter((x) => s.films[x.n.filmId]?.studioId === me);
  const teams = new Map<string, [number, number]>();
  for (const f of out) {
    const crew = [f.directorId, f.script.writerId, ...f.characters.filter((c) => c.importance !== 'minor').map((c) => c.actorId)].filter((x): x is number => x !== null && s.talent[x] !== undefined);
    // Only pairs whose latest film together, this one, is what made them a team.
    crew.forEach((a, i) => crew.slice(i + 1).forEach((b) => {
      if (a === b || !isPartnership(s, a, b)) return;
      const shared = s.talent[a]!.films.filter((id) => s.talent[b]!.films.includes(id) && s.films[id] && isOut(s.films[id]!));
      if (shared.length === 2) teams.set(`${Math.min(a, b)}|${Math.max(a, b)}`, [a, b]);
    }));
  }
  return {
    opened: out.filter((f) => !f.digitalOnly).map((f) => f.id),
    digital: out.filter((f) => f.digitalOnly).map((f) => f.id),
    making: activeFilms(s).filter((f) => f.studioId === me && f.stage !== 'released').length,
    gross: Math.round(y?.studioGross[me] ?? 0),
    rank: at < 0 ? null : at + 1,
    companies: takings.length,
    share: Math.round(((y?.studioGross[me] ?? 0) / Math.max(1, sum(takings.map((x) => x[1])))) * 10_000) / 10_000,
    breakout: best && back(best) >= 1 ? best.id : null,
    letdown: worst && worst !== best && back(worst) <= -0.25 ? worst.id : null,
    nominations: up.length,
    wins: up.filter((x) => x.won).map((x) => ({ filmId: x.n.filmId, category: x.c.name, show: x.a.show, talentId: x.n.talentId })),
    feats: (s.feats ?? []).filter((x) => !x.old && within(x.week)).map((x) => x.key),
    records: (s.records ?? []).filter((x) => x.studioId === me && within(x.week)).map((x) => x.key),
    teams: [...teams.values()].slice(0, 6),
  };
}
