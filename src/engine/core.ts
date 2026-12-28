import { BAL } from './config/balance';
import { weekOfYear, yearIndex } from './config/calendar';
import { REGIONS, type RegionVec } from './config/regions';
import { Rng, type StreamName } from './rng';
import type { CostSheet, Film, GameState, LedgerEntry, NewsItem, Relation, Studio, Talent } from './types';

export const rngFor = (s: GameState, stream: StreamName) => new Rng(s.rng[stream]);
export const newId = (s: GameState) => s.nextId++;
export const player = (s: GameState): Studio => s.studios[s.playerId]!;
export const calendarYear = (s: GameState, week = s.week) => s.epoch + yearIndex(week);
/** The year as people in the game say it. Saves from before the shared world keep their calendar years. */
export const yearName = (s: Pick<GameState, 'epoch'>, year: number) => (s.epoch < 1000 ? `Year ${year}` : String(year));
export const woy = weekOfYear;
export const ageOf = (s: GameState, t: Talent) => Math.floor((s.week - t.born) / 52);
export const activeFilms = (s: GameState): Film[] => s.active.map((id) => s.films[id]!);
export const vec = (x = 0): RegionVec => [x, x, x, x, x, x];
export const sum = (a: readonly number[]) => {
  let t = 0;
  for (let i = 0; i < a.length; i++) t += a[i]!;
  return t;
};
export const domestic = (v: readonly number[]) => v[0]!;
export const international = (v: readonly number[]) => sum(v) - v[0]!;
/** Population-weighted popularity: baseline 0-100 times a regional index centred on 100. */
export const regionalScore = (base: number, regional: RegionVec, r: number) => Math.min(100, (base * regional[r]!) / 100);
export const isDomestic = (r: number) => REGIONS[r]!.domestic;

export function news(s: GameState, item: Omit<NewsItem, 'id' | 'week'>): void {
  s.news.push({ id: newId(s), week: s.week, ...item });
}

// ---------------------------------------------------------------- relationships

export const relKey = (a: number, b: number) => (a < b ? `${a}|${b}` : `${b}|${a}`);
/** Theatre circuits have no entity id, so they get negative ones. */
export const chainId = (chain: number) => -(chain + 1);
export const relOf = (s: GameState, a: number, b: number): Relation | undefined => s.relations[relKey(a, b)];
export const relValue = (s: GameState, a: number, b: number) => s.relations[relKey(a, b)]?.v ?? 0;
export function bumpRel(s: GameState, a: number, b: number, dv: number, together = 0): void {
  if (a === b) return;
  const key = relKey(a, b);
  const r = (s.relations[key] ??= { v: 0, n: 0, w: s.week });
  // Moves get smaller near the ends of the scale.
  const room = dv > 0 ? 1 - Math.max(0, r.v) / 110 : 1 + Math.min(0, r.v) / 110;
  r.v = Math.max(-100, Math.min(100, Math.round((r.v + dv * room) * 10) / 10)) || 0; // Never -0, which JSON would change.
  r.n += together;
  r.w = s.week;
}

// ---------------------------------------------------------------- money

export function book(s: GameState, studio: Studio, amount: number, label: string, kind: LedgerEntry['kind'], film?: Film): void {
  if (!amount) return;
  amount = Math.round(amount);
  studio.cash += amount;
  const year = calendarYear(s);
  let y = studio.yearly[studio.yearly.length - 1];
  if (!y || y.year !== year) {
    y = { year, revenue: 0, costs: 0, films: 0, gross: 0, cash: studio.cash };
    studio.yearly.push(y);
  }
  if (amount > 0) y.revenue += amount;
  else y.costs -= amount;
  y.cash = studio.cash;
  if (!studio.isPlayer) return;
  // Merge repeated weekly entries so the ledger stays readable.
  for (let i = s.ledger.length - 1; i >= 0 && s.ledger[i]!.week === s.week; i--) {
    const e = s.ledger[i]!;
    if (e.label === label && e.filmId === film?.id) {
      e.amount += amount;
      return;
    }
  }
  s.ledger.push({ week: s.week, amount, label, kind, ...(film ? { filmId: film.id } : {}) });
}

const COST_LABEL: Record<keyof CostSheet, [string, LedgerEntry['kind']]> = {
  rights: ['Rights', 'rights'],
  development: ['Script development', 'talent'],
  talent: ['Talent fees', 'talent'],
  physical: ['Physical production', 'production'],
  post: ['Post-production', 'production'],
  overrun: ['Overruns', 'production'],
  marketing: ['Marketing and release', 'marketing'],
};
/** The only way money is spent on a film, so the cost sheet and the studio's cash always agree. */
export function spend(s: GameState, film: Film, category: keyof CostSheet, amount: number): void {
  amount = Math.round(amount);
  if (amount <= 0) return;
  film.costs[category] += amount;
  const [label, kind] = COST_LABEL[category];
  book(s, s.studios[film.studioId]!, -amount, label, kind, film);
}
export const filmCost = (f: Film) => sum(Object.values(f.costs));
/** Films the trade already knows about. Rival scripts in development stay private. */
export const isPublic = (f: Film) => ['preproduction', 'shooting', 'post', 'finished', 'scheduled', 'released', 'library'].includes(f.stage);
export const isOut = (f: Film) => f.stage === 'released' || f.stage === 'library';
export const productionCost = (f: Film) => filmCost(f) - f.costs.marketing;

/** Producer-side income. Investors are paid their share out of it in the same step. */
export function receive(s: GameState, film: Film, amount: number, kind: 'theatrical' | 'ancillary', label: string): void {
  amount = Math.round(amount);
  if (amount <= 0) return;
  film.receipts += amount;
  film[kind] += amount;
  const studio = s.studios[film.studioId]!;
  book(s, studio, amount, label, kind === 'theatrical' ? 'receipts' : 'library', film);
  if (film.equity.share > 0) {
    const cut = Math.round(amount * film.equity.share);
    film.investorPaid += cut;
    book(s, studio, -cut, 'Investor share', 'finance', film);
  }
}
/** Profit to the studio: receipts and investor money in, every cost and investor payout out. */
export const filmProfit = (f: Film) => f.receipts + f.equity.amount - f.investorPaid - filmCost(f);

export function creditLimit(s: GameState, studio: Studio): number {
  const d = BAL.difficulty[s.difficulty];
  return Math.round((BAL.finance.creditBase + (studio.commercial * 1.2 + studio.prestige * 0.6) * BAL.finance.creditPerReputation * (1 + studio.commercial / 25)) * (studio.isPlayer ? d.credit : 1));
}
export const spendable = (s: GameState, studio: Studio) => studio.cash + creditLimit(s, studio);
