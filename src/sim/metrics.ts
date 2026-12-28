import { GENRES } from '../engine/config/genres';
import { filmCost, sum } from '../engine/core';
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
}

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

export function measure(s: GameState, fromWeek = 104): IndustryReport {
  const all = Object.values(s.films).filter((f) => !f.archival && f.stage === 'library' && f.created >= 0);
  const films = all.filter((f) => f.release && f.release.weeks.length && f.release.week >= Math.max(fromWeek, s.week - 208));
  const g = (f: Film) => sum(f.gross);
  const roi = films.map((f) => totalReturn(s, f) / totalCost(f) - 1);
  const wide = films.filter((f) => (f.release!.weeks[0]?.screens[0] ?? 0) > 2000 && f.release!.weeks.length > 1);
  const drops = wide.map((f) => 1 - f.release!.weeks[1]!.gross[0] / Math.max(1, f.release!.weeks[0]!.gross[0]));
  const years = s.years.filter((y) => y.year >= s.epoch + Math.ceil(fromWeek / 52) && y.year < s.epoch + Math.floor(s.week / 52));
  const byGenre: IndustryReport['byGenre'] = {};
  for (const x of GENRES) {
    const l = films.filter((f) => f.genre === x);
    byGenre[x] = { n: l.length, roi: median(l.map((f) => totalReturn(s, f) / totalCost(f) - 1)), gross: median(l.map(g)) };
  }
  const last = years[years.length - 1];
  const shares = last ? Object.values(last.studioGross).sort((a, b) => b - a) : [];
  let peak = 0;
  for (const f of films) for (const w of f.release!.weeks) w.tickets.forEach((t, r) => (peak = Math.max(peak, w.screens[r]! ? t / 7 / w.screens[r]! : 0)));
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
  };
}
