import { REGIONS } from '../config/regions';
import { filmCost, sum } from '../core';
import { yearIndex, weekOfYear } from '../config/calendar';
import type { Film, GameState, LedgerKind } from '../types';
import { libraryBy } from '../systems/results';
import { filmBooks } from './finance';

/**
 * Two views of the same money. Cash flow is what went in and out of the bank. Profit puts a film's costs next
 * to the income they brought in: money spent on a film is carried forward until the film earns, then counted
 * in step with what it earns. Loans and investors' contributions are never profit.
 */
export function carriedCost(s: GameState, f: Film): number {
  if (f.stage === 'abandoned') return 0;
  const cost = Math.max(0, filmCost(f) - f.equity.amount);
  if (!f.library && !f.release?.weeks.length) return f.digitalOnly ? 0 : cost;
  const left = Math.max(0, filmBooks(s, f).toCome ?? 0);
  const had = Math.max(0, f.receipts - f.investorPaid - f.backendPaid);
  // Never worth more than what is still expected to come in.
  return left <= 0 ? 0 : Math.min(left, (cost * left) / (left + had));
}
export const carried = (s: GameState): number => Math.round(sum(Object.values(s.films).filter((f) => f.studioId === s.playerId).map((f) => carriedCost(s, f))));

export type Flows = Partial<Record<LedgerKind, number>>;
export interface Period {
  id: string;
  year: number;
  /** 0 for a whole year. */
  quarter: number;
  open: number;
  close: number;
  flows: Flows;
  /** Change in film costs carried forward. Null for periods from before accounts were kept. */
  carried: number | null;
  /** Still under way. */
  now: boolean;
}
/** The player's books by quarter or by year, newest first. */
export function periods(s: GameState, by: 'year' | 'quarter'): Period[] {
  const year = s.epoch + yearIndex(s.week);
  const quarter = Math.min(4, Math.floor((weekOfYear(s.week) - 1) / 13) + 1);
  let before: number | null = 0;
  const all = s.books.map((q, i): Period => {
    const now = i === s.books.length - 1 && q.year === year && q.quarter === quarter;
    const at = q.carried ?? (now || i === s.books.length - 1 ? carried(s) : null);
    const change = at === null || before === null ? null : at - before;
    before = at;
    return { id: `${q.year}-${q.quarter}`, year: q.year, quarter: q.quarter, open: q.open, close: q.close, flows: q.flows, carried: change, now };
  });
  if (by === 'quarter') return all.reverse();
  const out: Period[] = [];
  for (const q of all) {
    const y = out[out.length - 1];
    if (!y || y.year !== q.year) {
      out.push({ ...q, id: String(q.year), quarter: 0, flows: { ...q.flows }, now: q.year === year });
      continue;
    }
    y.close = q.close;
    y.carried = y.carried === null || q.carried === null ? null : y.carried + q.carried;
    for (const k of Object.keys(q.flows) as LedgerKind[]) y.flows[k] = (y.flows[k] ?? 0) + q.flows[k]!;
  }
  return out.reverse();
}
export interface Statement {
  theatrical: number;
  home: number;
  other: number;
  /** Production, talent, rights and marketing, counted as the films earn. Negative. */
  films: number;
  /** Investors' and profit participants' shares. Negative. */
  shares: number;
  payroll: number;
  interest: number;
  profit: number;
}
export function statement(p: Period): Statement | null {
  if (p.carried === null) return null;
  const x = (k: LedgerKind) => p.flows[k] ?? 0;
  const st = { theatrical: x('receipts'), home: x('library'), other: x('other') + x('overhead'), films: x('production') + x('talent') + x('rights') + x('marketing') + x('equity') + p.carried, shares: x('payout') + x('participation'), payroll: x('payroll'), interest: x('interest') };
  return { ...st, profit: sum(Object.values(st)) };
}
/** Cash the business itself brought in, leaving out loans and investors. */
export const operatingCash = (p: Period) => p.close - p.open - financingCash(p);
export const financingCash = (p: Period) => (p.flows.equity ?? 0) + (p.flows.loan ?? 0) + (p.flows.finance ?? 0);

/** From tickets to the bank, step by step. Every line but the totals is what somebody else kept or was paid. */
export interface Waterfall {
  domestic: number;
  international: number;
  theatres: number;
  /** What theatres paid over, to whoever released the film. */
  rentals: number;
  fees: number;
  recouped: number;
  /** Guarantees above what the film earned out, less anything not paid over yet. */
  balance: number;
  /** Paid to the producer. */
  theatrical: number;
  home: number;
  /** Home income by where it came from. Empty when the rights were sold in one piece. */
  homeParts: { digital: number; television: number; licensing: number } | null;
  investors: number;
  talent: number;
  investment: number;
  production: number;
  marketing: number;
  net: number;
  toCome: number;
}
/** Splits home income the same way the ledger labels it: the first half year, the next year and a half, then the long tail. */
function homeParts(f: Film): Waterfall['homeParts'] {
  const L = f.library;
  if (!L || L.sold || f.digitalOnly) return null;
  const digital = Math.min(L.paid, libraryBy(L, L.start + 22));
  const television = Math.min(L.paid, libraryBy(L, L.start + 100)) - digital;
  return { digital, television, licensing: f.ancillary - digital - television };
}
export function waterfall(s: GameState, f: Film): Waterfall {
  const rentals = sum(f.gross.map((g, r) => {
    const d = f.deals.find((x) => x.regions.includes(r));
    const b = f.release?.bookings.find((x) => x.region === r);
    return g * (b && f.release?.selfReleased.includes(r) ? b.share : d ? d.receipts / Math.max(1, sum(d.regions.map((x) => f.gross[x]!))) : REGIONS[r]!.distributorShare);
  }));
  const fees = sum(f.deals.map((d) => d.receipts * d.feePct));
  const recouped = sum(f.deals.map((d) => Math.min(d.receipts * (1 - d.feePct), d.marketingSpent * d.recoupPct)));
  const gross = sum(f.gross);
  const marketing = f.costs.marketing;
  const production = filmCost(f) - marketing;
  const round = Math.round;
  return {
    domestic: f.gross[0], international: gross - f.gross[0], theatres: -round(gross - rentals), rentals: round(rentals), fees: -round(fees), recouped: -round(recouped), balance: round(f.theatrical - (rentals - fees - recouped)), theatrical: f.theatrical, home: f.ancillary, homeParts: homeParts(f),
    investors: -f.investorPaid, talent: -f.backendPaid, investment: f.equity.amount, production: -production, marketing: -marketing, net: f.receipts - f.investorPaid - f.backendPaid + f.equity.amount - production - marketing, toCome: round(filmBooks(s, f).toCome ?? 0),
  };
}

export interface Group {
  key: string;
  films: Film[];
  cost: number;
  /** Counting home income still to come. */
  profit: number;
  back: number;
  /** Share of films that made money. */
  hits: number;
  gross: number;
  marketing: number;
}
/** How the studio's own money has done, by any way of sorting its films. Only films whose run is over. */
export function allocation(s: GameState, by: (f: Film) => string | string[]): Group[] {
  const map = new Map<string, Film[]>();
  for (const f of Object.values(s.films)) {
    if (f.studioId !== s.playerId || !f.library) continue;
    for (const k of [by(f)].flat()) map.set(k, [...(map.get(k) ?? []), f]);
  }
  const end = (f: Film) => filmBooks(s, f).result ?? 0;
  return [...map].map(([key, films]) => {
    const cost = sum(films.map((f) => filmCost(f) - f.equity.amount));
    const profit = sum(films.map(end));
    return { key, films, cost, profit, back: profit / Math.max(1, cost), hits: films.filter((f) => end(f) > 0).length / films.length, gross: sum(films.map((f) => sum(f.gross))), marketing: sum(films.map((f) => f.costs.marketing + sum(f.deals.map((d) => d.marketingSpent)))) };
  }).sort((a, b) => b.profit - a.profit);
}
/** Everything ever made on films whose run is over, against everything put into them. */
export function lifetime(s: GameState): { cost: number; profit: number; back: number | null } {
  const [g] = allocation(s, () => 'all');
  return g ? { cost: g.cost, profit: g.profit, back: g.cost > 0 ? g.back : null } : { cost: 0, profit: 0, back: null };
}
