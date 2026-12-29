import { REGIONS } from '../config/regions';
import { activeFilms, creditLimit, filmCost, filmProfit, libraryLeft, player, sum } from '../core';
import { projectValue } from '../commands';
import { debt } from '../systems/loans';
import { seriesValue } from '../systems/rights';
import { DEPARTMENT_IDS, DEPARTMENTS } from '../config/departments';
import { payOf, weeklyPayroll } from '../systems/departments';
import { entitlement, forecast } from '../systems/boxoffice';
import { exposure } from '../systems/budget';
import { talentCommitments } from '../systems/casting';
import { pactPenalty } from '../systems/agreements';
import { dealFor } from '../systems/marketing';
import { libraryBy, projectedAncillary, yearlyLicence } from '../systems/results';
import type { Film, GameState, LedgerKind } from '../types';

export interface Horizon {
  /** Weeks from now, in steps of `step`. */
  points: { week: number; cash: number }[];
  step: number;
  production: number;
  marketing: number;
  retainers: number;
  /** Penalties due if promised multi-picture films are never made. */
  penalties: number;
  payroll: number;
  /** Loan payments, interest included. */
  loans: number;
  theatrical: number;
  distribution: number;
  library: number;
  /** Lowest point of the projection and when it comes. */
  low: { week: number; cash: number };
}
/** What the player still has to spend on a film's own campaign. Partners pay for theirs. */
export function marketingLeft(f: Film): number {
  if (!f.campaign || !f.release?.selfReleased.length) return 0;
  return Math.max(0, f.campaign.budget - f.campaign.spent - sum(f.deals.map((d) => Math.max(0, d.marketing - d.marketingSpent))));
}
/** Gross a film should still take, per region, from here. An estimate the trade could make. */
export function grossToCome(s: GameState, f: Film): number[] {
  const rel = f.release;
  if (f.stage === 'scheduled' && rel) {
    const screens = REGIONS.map((_, r) => rel.bookings.find((b) => b.region === r)?.openingScreens ?? (dealFor(f, r) ? Math.round(REGIONS[r]!.screens * 0.07) : 0));
    return forecast(s, f, rel.week, { screens }).total.map((t, r) => t * REGIONS[r]!.ticketPrice);
  }
  const last = rel?.weeks[rel.weeks.length - 1];
  if (f.stage !== 'released' || !last) return REGIONS.map(() => 0);
  // A typical film loses a little under half its audience each week.
  return last.gross.map((g, r) => (rel!.bookings.find((b) => b.region === r)?.closed ? 0 : g * 1.05));
}
/** Expected producer income from theatres still to come, split by who pays it. Before investors. `luck` scales what audiences do. */
export function theatreIncome(s: GameState, f: Film, luck = 1): { own: number; partners: number } {
  const more = grossToCome(s, f).map((x) => x * luck);
  let own = 0;
  for (const r of f.release?.selfReleased ?? []) own += more[r]! * (f.release!.bookings.find((b) => b.region === r)?.share ?? REGIONS[r]!.distributorShare);
  let partners = 0;
  for (const d of f.deals) {
    const receipts = d.receipts + sum(d.regions.map((r) => more[r]! * REGIONS[r]!.distributorShare));
    partners += Math.max(0, entitlement({ ...d, receipts }) - d.paidToProducer);
  }
  return { own, partners };
}
const STEP = 4;
/**
 * Cash over the next year if every commitment is met, nothing new is started and films perform as the trade
 * expects. Expected money is an estimate and is never mixed into the ledger.
 */
export function outlook(s: GameState, weeks = 52, luck = 1): Horizon {
  const st = player(s);
  const n = Math.ceil(weeks / STEP);
  const flow = Array.from({ length: n }, () => 0);
  const put = (amount: number, from: number, to: number) => {
    const a = Math.max(0, from - s.week);
    const b = Math.max(a + 1, to - s.week);
    for (let w = a; w < b; w++) if (w < n * STEP) flow[Math.floor(w / STEP)]! += amount / (b - a);
  };
  const h: Horizon = { points: [], step: STEP, production: 0, marketing: 0, retainers: 0, penalties: 0, payroll: weeklyPayroll(s) * weeks, loans: 0, theatrical: 0, distribution: 0, library: 0, low: { week: s.week, cash: st.cash } };
  put(-h.payroll, s.week, s.week + weeks);
  // A bigger team already paid for costs more from the day it opens.
  for (const d of DEPARTMENT_IDS) {
    const p = s.departments[d].plan;
    const left = p ? s.week + weeks - p.ready : 0;
    if (!p || left <= 0) continue;
    const more = Math.round(((DEPARTMENTS[d].yearly[p.to]! - payOf(s, d)) / 52) * left);
    h.payroll += more;
    put(-more, p.ready, s.week + weeks);
  }
  if (s.loans.length) {
    // Close enough for a forecast: level payments until each loan is gone.
    for (const l of s.loans) {
      const left = Math.min(weeks, Math.ceil(l.balance / Math.max(1, l.payment - l.balance * l.rate * 0.5)));
      h.loans += l.payment * left;
      put(-l.payment * left, s.week, s.week + left);
    }
  }
  for (const a of Object.values(s.agreements)) {
    if (a.studioId !== s.playerId) continue;
    const left = Math.max(0, Math.min(weeks, a.end - s.week));
    h.retainers += (a.retainer * left) / 4;
    put((-a.retainer * left) / 4, s.week, s.week + left);
    h.penalties += pactPenalty(a);
  }
  for (const f of activeFilms(s)) {
    if (f.studioId !== s.playerId) continue;
    const keep = 1 - f.equity.share;
    if (['preproduction', 'shooting', 'post'].includes(f.stage)) {
      const due = exposure(f).committed;
      const post = Math.min(due, Math.max(0, f.budget.post - f.costs.post));
      const wrap = f.stage === 'post' ? s.week : f.stage === 'shooting' ? s.week + f.weeksLeft : f.plan.start + f.plan.shootWeeks;
      h.production += due;
      put(-(due - post), f.stage === 'preproduction' ? f.plan.start : s.week, wrap);
      put(-post, wrap, wrap + (f.stage === 'post' ? f.weeksLeft : f.plan.postWeeks));
    }
    const ads = marketingLeft(f);
    if (ads > 0) {
      h.marketing += ads;
      put(-ads, Math.max(s.week, f.campaign!.startWeek), Math.max(s.week + 1, f.release!.week));
    }
    if (f.stage === 'scheduled' || f.stage === 'released') {
      const t = theatreIncome(s, f, luck);
      const open = Math.max(s.week, f.release!.week);
      h.theatrical += t.own * keep;
      h.distribution += t.partners * keep;
      put(t.own * keep * 0.7, open, open + 3);
      put(t.own * keep * 0.3, open + 3, open + 9);
      put(t.partners * keep, open + 3, open + 10);
      const L = { start: open + 12, total: projectedAncillary({ ...f, gross: f.gross.map((g, r) => g + grossToCome(s, f)[r]! * luck) as Film['gross'] }) * keep, paid: 0 };
      const due = libraryBy(L, s.week + weeks);
      h.library += due;
      put(due, L.start, s.week + weeks);
    }
  }
  for (const f of Object.values(s.films)) {
    if (f.studioId !== s.playerId || !f.library || f.library.paid >= f.library.total) continue;
    let had = f.library.paid;
    for (let i = 0; i < n; i++) {
      const by = Math.max(had, libraryBy(f.library, s.week + (i + 1) * STEP));
      const x = (by - had) * (1 - f.equity.share);
      flow[i]! += x;
      h.library += x;
      had = by;
    }
  }
  let cash = st.cash;
  h.points.push({ week: s.week, cash });
  flow.forEach((x, i) => {
    cash += x;
    const p = { week: s.week + (i + 1) * STEP, cash: Math.round(cash) };
    h.points.push(p);
    if (p.cash < h.low.cash) h.low = p;
  });
  return h;
}
export interface FilmBooks {
  film: Film;
  approved: number | null;
  spent: number;
  /** Production, then marketing, still to be paid. */
  committed: number;
  marketing: number;
  received: number;
  /** Expected producer income still to come. Null until there is a release to judge. */
  toCome: number | null;
  /** Investors' part already taken out. */
  result: number | null;
}
/** One line per film: what it has cost, what it still owes and what it should bring in. */
export function filmBooks(s: GameState, f: Film): FilmBooks {
  const x = exposure(f);
  const keep = 1 - f.equity.share;
  const marketing = marketingLeft(f);
  const live = ['preproduction', 'shooting', 'post'].includes(f.stage);
  let toCome: number | null = null;
  if (f.library) toCome = (f.library.total - f.library.paid) * keep;
  else if (f.stage === 'scheduled' || f.stage === 'released') {
    const t = theatreIncome(s, f);
    const gross = f.gross.map((g, r) => g + grossToCome(s, f)[r]!) as Film['gross'];
    toCome = (t.own + t.partners + projectedAncillary({ ...f, gross })) * keep;
  }
  const committed = live ? x.committed : 0;
  return { film: f, approved: f.authorized, spent: filmCost(f), committed, marketing, received: f.receipts, toCome, result: toCome === null ? null : filmProfit(f) + toCome - committed - marketing };
}

/** Whether the projection ends up past the credit limit, or merely on credit. */
export function trouble(s: GameState, h: Horizon): 'limit' | 'credit' | null {
  if (h.low.cash < -creditLimit(s, player(s))) return 'limit';
  return h.low.cash < 0 && player(s).cash >= 0 ? 'credit' : null;
}
/** What the player has promised to spend on films that are not greenlit yet. Nothing is owed until they are. */
export const plannedSpend = (s: GameState) => sum(activeFilms(s).filter((f) => f.studioId === s.playerId && ['concept', 'writing', 'packaging'].includes(f.stage)).map((f) => Math.max(0, (f.authorized ?? 0) - f.costs.development) + Math.max(0, talentCommitments(f) - f.people.director - f.people.cast)));

export interface Worth {
  cash: number;
  /** Bank loans and money drawn on the credit line. */
  debt: number;
  /** Home income finished films still owe, plus what old favorites keep earning. */
  catalogue: number;
  series: number;
  /** Scripts and rights nobody has filmed yet, at what a buyer would pay. */
  scripts: number;
  total: number;
}
/** Years of licence income a buyer pays for. */
const LICENCE_YEARS = 6;
export const catalogueValue = (f: Film): number => Math.round(libraryLeft(f) * 0.8 + yearlyLicence(f) * LICENCE_YEARS * (1 - f.equity.share));
/** What the studio would fetch today. Films still being made count for nothing until they earn, which is how lenders see it. */
export function worth(s: GameState): Worth {
  const cash = Math.max(0, player(s).cash);
  const owed = debt(s);
  let catalogue = 0;
  let scripts = 0;
  for (const f of Object.values(s.films)) {
    if (f.studioId !== s.playerId) continue;
    catalogue += catalogueValue(f);
    if (f.stage === 'packaging' && f.script.drafts > 0) scripts += projectValue(s, f);
  }
  const series = sum(Object.values(s.franchises).filter((x) => x.ownerId === s.playerId).map((x) => seriesValue(x)));
  return { cash, debt: owed, catalogue, series, scripts, total: cash - owed + catalogue + series + scripts };
}
/**
 * Production money the studio could put up every year without borrowing: a year of ordinary income, less what
 * it pays whether or not it makes films, plus a third of the cash it holds. Null until there is a year to judge.
 */
export function sustainableSpend(s: GameState): number | null {
  const last = s.books.slice(-5, -1);
  if (last.length < 4) return null;
  const flow = (k: LedgerKind) => sum(last.map((q) => q.flows[k] ?? 0));
  const income = flow('receipts') + flow('library') + flow('payout') + flow('participation') + flow('marketing');
  return Math.max(0, Math.round((income + flow('payroll') + flow('interest') + flow('overhead') + Math.max(0, player(s).cash) / 3) / 1e5) * 1e5);
}
