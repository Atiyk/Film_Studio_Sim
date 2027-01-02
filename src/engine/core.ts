import { BAL } from './config/balance';
import { weekOfYear, yearIndex } from './config/calendar';
import { REGIONS, type RegionVec } from './config/regions';
import { Rng, type StreamName } from './rng';
import type { CostSheet, Film, GameState, LedgerKind, NewsItem, Relation, Studio, Talent } from './types';

export const rngFor = (s: GameState, stream: StreamName) => new Rng(s.rng[stream]);
export const newId = (s: GameState) => s.nextId++;
export const player = (s: GameState): Studio => s.studios[s.playerId]!;
export const calendarYear = (s: GameState, week = s.week) => s.epoch + yearIndex(week);
/** The year as people in the game say it. Saves from before the shared world keep their calendar years. */
export const yearName = (s: Pick<GameState, 'epoch'>, year: number) => (s.epoch < 1000 ? `Year ${year}` : String(year));
export const woy = weekOfYear;
export const ageOf = (s: GameState, t: Talent) => Math.floor((s.week - t.born) / 52);
/**
 * Every film a studio has made that existed when the week began. During a week the list is built once, because twenty studios ask for it
 * many times and a long career holds thousands of films. A film added later that week has no results yet, so nobody asking would count it.
 */
export const filmsMemo = { by: null as Map<number, Film[]> | null, on: false };
export function filmsOf(s: GameState, studioId: number): Film[] {
  if (!filmsMemo.on) return Object.values(s.films).filter((f) => f.studioId === studioId);
  if (!filmsMemo.by) {
    filmsMemo.by = new Map();
    for (const id in s.films) {
      const f = s.films[id]!;
      const list = filmsMemo.by.get(f.studioId);
      if (list) list.push(f);
      else filmsMemo.by.set(f.studioId, [f]);
    }
  }
  return filmsMemo.by.get(studioId) ?? [];
}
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
  // A title that ends in a question or an exclamation already closes the sentence.
  s.news.push({ id: newId(s), week: s.week, ...item, text: item.text.replace(/([?!])\.(?=\s|$)/g, '$1') });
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

/** Money that changes who the studio owes, not how it is doing. Never counted as revenue or cost. */
export const CAPITAL: readonly LedgerKind[] = ['equity', 'loan', 'finance'];
export function book(s: GameState, studio: Studio, amount: number, label: string, kind: LedgerKind, film?: Film): void {
  if (!amount) return;
  amount = Math.round(amount);
  const before = studio.cash;
  studio.cash += amount;
  const year = calendarYear(s);
  let y = studio.yearly[studio.yearly.length - 1];
  if (!y || y.year !== year) {
    y = { year, revenue: 0, costs: 0, films: 0, gross: 0, cash: studio.cash };
    studio.yearly.push(y);
  }
  if (!CAPITAL.includes(kind)) {
    if (amount > 0) y.revenue += amount;
    else y.costs -= amount;
  }
  y.cash = studio.cash;
  if (!studio.isPlayer) return;
  const quarter = Math.min(4, Math.floor((woy(s.week) - 1) / 13) + 1);
  let q = s.books[s.books.length - 1];
  if (!q || q.year !== year || q.quarter !== quarter) s.books.push((q = { year, quarter, open: before, close: before, flows: {} }));
  q.flows[kind] = (q.flows[kind] ?? 0) + amount;
  q.close = studio.cash;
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

const COST_LABEL: Record<keyof CostSheet, [string, LedgerKind]> = {
  rights: ['Rights', 'rights'],
  development: ['Development', 'talent'],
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
    book(s, studio, -cut, 'Investor share', 'payout', film);
  }
  // Talent with a share of the profit is paid as soon as there is one.
  if (film.backend.length) {
    const due = Math.floor(backendShare(film) * Math.max(0, filmProfit(film) + film.backendPaid)) - film.backendPaid;
    if (due > 0) {
      film.backendPaid += due;
      book(s, studio, -due, 'Talent profit share', 'participation', film);
    }
  }
}
/** Profit to the studio: its part of the receipts less its part of every cost. Investors carry the rest of both. */
/** The week the public could first see a film, in theatres or at home. Before that, the week work on it began. */
export const outWeek = (f: Film): number => f.release?.week ?? (f.digitalOnly ? (f.homeWeek ?? f.window?.from ?? f.library?.start) : undefined) ?? f.created;
/** Profit promised to people who signed. An offer someone never took costs nothing. */
export const backendShare = (f: Film) => sum(f.backend.filter((b) => f.directorId === b.talentId || f.characters.some((c) => c.actorId === b.talentId)).map((b) => b.pct));
export const filmProfit = (f: Film) => f.receipts + f.equity.amount - f.investorPaid - f.backendPaid - filmCost(f);

/** Home income still to come from finished films, before investors take their part. */
export const libraryLeft = (f: Film) => (f.library ? Math.max(0, f.library.total - f.library.paid) * (1 - f.equity.share) : 0);
/** Whether the player is keeping an eye on somebody. */
export const follows = (s: GameState, talentId: number): boolean => s.follows.some((x) => x.kind === 'talent' && x.id === talentId);
/** What lenders will cover: standing, plus part of the library income the player already has under contract. */
export function creditLimit(s: GameState, studio: Studio): number {
  const F = BAL.finance;
  const standing = F.creditBase + (studio.commercial * 1.2 + studio.prestige * 0.6) * F.creditPerReputation * (1 + studio.commercial / 25);
  if (!studio.isPlayer) return Math.round(standing);
  let library = 0;
  for (const f of filmsOf(s, studio.id)) if (f.library) library += libraryLeft(f);
  // Bank loans use up the same trust. A rescue is priced on its own.
  const owed = sum(s.loans.filter((l) => l.kind === 'bank').map((l) => l.balance));
  return Math.max(0, Math.round((standing + library * F.library) * BAL.difficulty[s.difficulty].credit - owed));
}
export const spendable = (s: GameState, studio: Studio) => studio.cash + creditLimit(s, studio);
