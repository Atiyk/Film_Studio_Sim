import { GENRES } from '../engine/config/genres';
import { filmCost, sum } from '../engine/core';
import { shareTable } from '../engine/systems/shares';
import type { Film, GameState } from '../engine/types';

export interface IndustryReport {
  years: { year: number; domestic: number; worldwide: number; films: number }[];
  films: number;
  /** Production plus marketing, whoever paid for it. */
  medianCost: number;
  medianGross: number;
  medianRoi: number;
  hitRate: number;
  lossRate: number;
  bigLoss: number;
  sleepers: number;
  topOpeningDay: number;
  topOpeningWeekend: number;
  topWorldwide: number;
  medianRunWeeks: number;
  medianMultiple: number;
  medianSecondDrop: number;
  avgUtil: number;
  peakTicketsPerScreen: number;
  digitalShare: number;
  criticsMean: number;
  criticsSd: number;
  audienceMean: number;
  audienceSd: number;
  criticsAudienceCorr: number;
  criticsGrossCorr: number;
  costGrossCorr: number;
  byGenre: Record<string, { n: number; roi: number; gross: number }>;
  concentration: number;
  studiosAlive: number;
  studiosClosed: number;
  franchises: number;
  breakouts: number;
  /** Mean domestic distribution share by company over the window, against what the trade expected at the start. */
  shares: { name: string; expected: number | null; first: number; mean: number; films: number }[];
  others: { first: number; mean: number; films: number };
  /** Share of gross and films a year by primary genre. */
  mix: Record<string, { gross: number; films: number }>;
  /** What happens to films of each quality band. */
  outcomes: Record<Band, { n: number; severe: number; under: number; meets: number; breakout: number }>;
  talent: { actors: number; directors: number; writers: number; fameTop10: number; fameOver60: number; newStars: number; actingMean: number };
  studios: { best: number; worst: number; median: number };
  ceremonies: number;
}
export type Band = 'poor' | 'average' | 'strong' | 'exceptional';
/** Bands by finished quality. Average is what a competent film of ordinary ambition turns out to be. */
export const bandOf = (f: Film): Band => (f.craft!.total < 52 ? 'poor' : f.craft!.total < 66 ? 'average' : f.craft!.total < 77 ? 'strong' : 'exceptional');
/** Return on every dollar spent by producer and distributor, home revenue included. */
export const outcomeOf = (s: GameState, f: Film): 'severe' | 'under' | 'meets' | 'breakout' => {
  const x = totalReturn(s, f) / Math.max(1, totalCost(f));
  return x < 0.5 ? 'severe' : x < 0.95 ? 'under' : x < 2.2 ? 'meets' : 'breakout';
};

export const totalCost = (f: Film) => filmCost(f) + sum(f.deals.map((d) => d.marketingSpent));
/** Everything the film earned for producer and distributor together, including expected home revenue. */
export const totalReturn = (s: GameState, f: Film) => {
  let r = f.release ? f.release.weeks.reduce((a, w) => a + w.gross.reduce((x, g, i) => x + g * (f.release!.bookings.find((b) => b.region === i)?.share ?? 0), 0), 0) : 0;
  r += f.library ? f.library.total : f.ancillary;
  void s;
  return r;
};
export const median = (a: number[]) => (a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1]! : 0);
const mean = (a: number[]) => (a.length ? sum(a) / a.length : 0);
const sd = (a: number[]) => Math.sqrt(mean(a.map((x) => (x - mean(a)) ** 2)));
export function corr(a: number[], b: number[]): number {
  const ma = mean(a);
  const mb = mean(b);
  let n = 0;
  let da = 0;
  let db = 0;
  a.forEach((x, i) => {
    n += (x - ma) * (b[i]! - mb);
    da += (x - ma) ** 2;
    db += (b[i]! - mb) ** 2;
  });
  return n / Math.sqrt(da * db || 1);
}

/** Mean craft of the films that opened in the past year. Compared year against year, it shows whether quality is creeping. */
export const craftOfYear = (s: GameState): number => mean(Object.values(s.films).filter((f) => f.craft && f.release?.weeks.length && f.release.week >= s.week - 52).map((f) => f.craft!.total));

export function measure(s: GameState, fromWeek = 0): IndustryReport {
  const all = Object.values(s.films).filter((f) => !f.archival && f.stage === 'library' );
  const films = all.filter((f) => f.release && f.release.weeks.length && f.release.week >= Math.max(fromWeek, s.week - 208));
  const g = (f: Film) => sum(f.gross);
  const roi = films.map((f) => totalReturn(s, f) / Math.max(1, totalCost(f)) - 1);
  const wide = films.filter((f) => (f.release!.weeks[0]?.screens[0] ?? 0) > 2000 && f.release!.weeks.length > 1);
  const drops = wide.map((f) => 1 - f.release!.weeks[1]!.gross[0] / Math.max(1, f.release!.weeks[0]!.gross[0]));
  const years = s.years.filter((y) => y.year >= s.epoch + Math.ceil(fromWeek / 52) && y.year < s.epoch + Math.floor(s.week / 52));
  const byGenre: IndustryReport['byGenre'] = {};
  for (const x of GENRES) {
    const l = films.filter((f) => f.genre === x);
    byGenre[x] = { n: l.length, roi: median(l.map((f) => totalReturn(s, f) / Math.max(1, totalCost(f)) - 1)), gross: median(l.map(g)) };
  }
  const last = years[years.length - 1];
  const shares = last ? Object.values(last.studioGross).sort((a, b) => b - a) : [];
  let peak = 0;
  for (const f of films) for (const w of f.release!.weeks) w.tickets.forEach((t, r) => (peak = Math.max(peak, w.screens[r]! ? t / 7 / w.screens[r]! : 0)));
  const table = shareTable(s, years.map((y) => y.year));
  const start = years[0] ? shareTable(s, [years[0].year]) : [];
  const first = (k: number) => start.find((x) => x.key === k)?.share ?? 0;
  const named = table.filter((x) => x.expected !== null);
  const rest = table.filter((x) => x.expected === null);
  const span = Math.max(1, years.length);
  const world = sum(years.map((y) => sum(y.gross))) || 1;
  const mix = Object.fromEntries(GENRES.map((x, i) => [x, { gross: sum(years.map((y) => y.genreGross[i] ?? 0)) / world, films: sum(years.map((y) => y.genreFilms[i] ?? 0)) / span }]));
  const outcomes = Object.fromEntries((['poor', 'average', 'strong', 'exceptional'] as const).map((b) => {
    const l = films.filter((f) => bandOf(f) === b).map((f) => outcomeOf(s, f));
    const p = (k: string) => l.filter((x) => x === k).length / Math.max(1, l.length);
    return [b, { n: l.length, severe: p('severe'), under: p('under'), meets: p('meets'), breakout: p('breakout') }];
  })) as IndustryReport['outcomes'];
  const people = Object.values(s.talent).filter((t) => t.retired === null);
  const actors = people.filter((t) => t.kind === 'actor');
  const cash = Object.values(s.studios).filter((x) => x.closed === null && x.ai).map((x) => x.cash);
  const cr = films.map((f) => f.reception!.critics);
  const au = films.map((f) => f.reception!.audience);
  const lg = films.map((f) => Math.log(g(f) + 1));
  return {
    years: years.map((y) => ({ year: y.year, domestic: y.gross[0], worldwide: sum(y.gross), films: y.films })),
    films: films.length,
    medianCost: median(films.map(totalCost)),
    medianGross: median(films.map(g)),
    medianRoi: median(roi),
    hitRate: roi.filter((x) => x > 1).length / Math.max(1, roi.length),
    lossRate: roi.filter((x) => x < 0).length / Math.max(1, roi.length),
    bigLoss: Math.min(0, ...films.map((f) => totalReturn(s, f) - totalCost(f))),
    sleepers: films.filter((f) => f.release!.openingWeekend > 2e5 && f.gross[0] / f.release!.openingWeekend > 5.5).length,
    topOpeningDay: Math.max(0, ...films.map((f) => f.release!.openingDay)),
    topOpeningWeekend: Math.max(0, ...films.map((f) => f.release!.openingWeekend)),
    topWorldwide: Math.max(0, ...films.map(g)),
    medianRunWeeks: median(films.map((f) => f.release!.weeks.length)),
    medianMultiple: median(wide.map((f) => f.gross[0] / Math.max(1, f.release!.openingWeekend))),
    medianSecondDrop: median(drops),
    avgUtil: mean(s.market.totalHistory.slice(-104).map((x) => x.util)),
    peakTicketsPerScreen: peak,
    digitalShare: all.filter((f) => f.digitalOnly).length / Math.max(1, all.length),
    criticsMean: mean(cr),
    criticsSd: sd(cr),
    audienceMean: mean(au),
    audienceSd: sd(au),
    criticsAudienceCorr: corr(cr, au),
    criticsGrossCorr: corr(cr, lg),
    costGrossCorr: corr(films.map((f) => Math.log(totalCost(f))), lg),
    byGenre,
    concentration: sum(shares.slice(0, 3)) / Math.max(1, sum(shares)),
    studiosAlive: Object.values(s.studios).filter((x) => x.closed === null).length,
    studiosClosed: Object.values(s.studios).filter((x) => x.closed !== null).length,
    franchises: Object.values(s.franchises).length,
    breakouts: s.news.filter((n) => n.kind === 'breakout').length,
    shares: named.map((x) => ({ name: x.name, expected: x.expected, first: first(x.key), mean: x.share, films: x.films / span })),
    others: { first: sum(rest.map((x) => first(x.key))), mean: sum(rest.map((x) => x.share)), films: sum(rest.map((x) => x.films)) / span },
    mix,
    outcomes,
    talent: { actors: actors.length, directors: people.filter((t) => t.kind === 'director').length, writers: people.filter((t) => t.kind === 'writer').length, fameTop10: mean(actors.map((t) => t.fame).sort((a, b) => b - a).slice(0, 10)), fameOver60: actors.filter((t) => t.fame > 60).length, newStars: actors.filter((t) => t.fame > 60 && t.debut > 0).length, actingMean: mean(actors.map((t) => t.skills[0])) },
    studios: { best: Math.max(...cash), worst: Math.min(...cash), median: median(cash) },
    ceremonies: s.awards.length,
  };
}
