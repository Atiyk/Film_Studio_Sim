import { BAL } from '../config/balance';
import { activeFilms, book, creditLimit, filmCost, filmProfit, libraryLeft, news, rngFor, sum } from '../core';
import { clamp } from '../rng';
import { weeklyPayroll } from './departments';
import type { Film, GameState, Stance, Studio } from '../types';
import { supplyGap, trackRecord } from './brand';

/** What the public can see of a company's direction. Nothing here speaks of its money. */
export const STANCE_LABEL: Record<Stance, string> = { expanding: 'Making more and bigger films', growing: 'Growing its slate', steady: 'Keeping to its usual slate', trimming: 'Making fewer films', rebuilding: 'Rebuilding on smaller, safer films' };

/** Return on every film whose run ended in the last three years, on a scale where 0 is ordinary and 1 a clear success. Null before there is a record. */
export function recentForm(s: GameState, st: Studio): number | null {
  const films = Object.values(s.films).filter((f) => f.studioId === st.id && (f.stage === 'library' || f.stage === 'shelved') && s.week - releasedAt(f) <= 156);
  if (films.length < 3) return null;
  // Newer films say more about the company as it is now.
  const weight = (f: Film) => 1 - (s.week - releasedAt(f)) / 260;
  const cost = sum(films.map((f) => filmCost(f) * weight(f)));
  const back = sum(films.map((f) => (filmProfit(f) + libraryLeft(f)) * weight(f))) / Math.max(1, cost);
  // A producer who sells each film to somebody keeps less of every dollar than a company with its own distribution, in good years too.
  return clamp((back - (st.distributorId === null ? BAL.ai.parIndie : BAL.ai.par)) / BAL.ai.spread, -1.5, 1.5);
}
const releasedAt = (f: Film) => f.release?.week ?? f.library?.start ?? f.screened ?? f.created;

/**
 * Year end for every rival. A company answers several years of results, never one film: long success brings more and bigger films,
 * long failure fewer, cheaper and safer ones. Nobody is wiped out. A company that runs out of money is refinanced on terms that hurt,
 * keeps a small slate, and grows back toward what it was once its films earn again.
 */
export function adaptRivals(s: GameState): void {
  const A = BAL.ai;
  const rng = rngFor(s, 'ai');
  for (const st of Object.values(s.studios)) {
    const ai = st.ai;
    if (!ai || st.closed !== null) continue;
    st.prestige = clamp(st.prestige * 0.985, 0, 100);
    st.commercial = clamp(st.commercial * 0.985, 0, 100);
    const now = recentForm(s, st);
    if (now !== null) ai.form = r3(ai.form * A.memory + now * (1 - A.memory));
    const limit = creditLimit(s, st);
    const short = st.cash < -limit * 0.4;
    const poor = short || st.cash < Math.exp(ai.budgetMu) * 0.6;
    const was = ai.stance;
    ai.stance = poor && ai.form < 0.4 ? 'rebuilding' : ai.form < -0.7 ? 'rebuilding' : ai.form < -0.25 ? 'trimming' : ai.form > 0.7 && !poor ? 'expanding' : ai.form > 0.25 && !poor ? 'growing' : 'steady';
    resize(st, ai.stance);
    refinance(s, st, limit);
    // Now and then a company tries something new: more often when the old plan is failing, and usually where it has seen room. It reads the
    // market through the same trade papers as everybody else, so two companies seldom pick the same thing.
    if (rng.chance(0.06 + clamp(-ai.form, 0, 1) * 0.12)) {
      const top = Math.max(...ai.genreBias);
      const g = rng.weighted(ai.genreBias.map((_, i) => i), (i) => (ai.genreBias[i]! > top * 0.6 ? 0.05 : 1) * Math.exp(supplyGap(s, i) * 1.2 + (s.market.genre[i]! - 1) * 2 + rng.normal(0, 0.6)));
      ai.genreBias[g] = top * rng.range(0.4, 0.9);
      ai.strategyShift = s.week;
    }
    // What a kind of film did for the company lately counts for more than habit, in both directions. A specialist stays one.
    ai.genreBias = ai.genreBias.map((x, i) => Math.max(0.01, x * Math.exp(trackRecord(s, st, i) * 0.12)));
    // Money for selling films follows results: a company whose openings pay for themselves pushes a little harder.
    ai.marketingLean = r3(clamp(ai.marketingLean * (1 + clamp(ai.form, -1, 1) * 0.015), 0.75, 1.3));
    // Success breeds more of the same.
    st.identity.genre.forEach((x, i) => (ai.genreBias[i] = Math.max(0.01, ai.genreBias[i]! * (0.9 + x * 0.3))));
    if (ai.stance !== was) announceStance(s, st, was);
  }
}

/** What a studio's standing staff cost each week. The player pays exactly for the people they have hired. */
export const weeklyOverhead = (s: GameState, st: Studio): number =>
  st.isPlayer ? weeklyPayroll(s) : Math.round(st.ai!.slate * (4_000 + Math.exp(st.ai!.budgetMu) * 0.0013) + (st.distributorId !== null ? 150_000 + Math.exp(st.ai!.budgetMu) * 0.006 : 0));

/** What a usual year of films costs a company. */
const yearly = (st: Studio) => Math.exp(st.ai!.budgetMu + st.ai!.budgetSigma ** 2 / 2) * st.ai!.slate;
/**
 * The money a company cannot give away: half a year of staff, part of what is still to be paid on films it has begun and on selling them, what it has promised people, the
 * films it means to begin next, and room to grow when it is growing. A producer doing well enough to open its own distribution keeps what that takes.
 */
export function reserveOf(s: GameState, st: Studio): number {
  const K = BAL.ai.keep;
  const own = st.distributorId !== null;
  let owed = 0;
  for (const f of activeFilms(s)) {
    if (f.studioId !== st.id) continue;
    const plan = f.budget.physical + f.budget.post + f.budget.contingency + f.purse;
    if (f.stage !== 'released') owed += Math.max(0, plan - filmCost(f));
    if (own) owed += f.campaign ? Math.max(0, f.campaign.budget - f.campaign.spent) : (f.budget.physical + f.budget.post) * 0.5;
  }
  for (const a of Object.values(s.agreements)) if (a.studioId === st.id && a.end > s.week) owed += (Math.max(0, a.end - s.week) / 4) * a.retainer;
  const year = yearly(st);
  const grow = st.ai!.stance === 'expanding' ? K.growth : st.ai!.stance === 'growing' ? K.growth / 2 : 0;
  const arm = !own && st.commercial > 52 && st.ai!.form > 0.25 ? 260e6 : 0;
  return Math.max(arm, weeklyOverhead(s, st) * 26 + owed * K.due + year * (K.ahead + (own ? K.release : 0) + grow));
}
/** Every quarter, money the company has no use for goes to its owners. Nothing like it ever happens to the player. */
export function distribute(s: GameState): void {
  for (const st of Object.values(s.studios)) {
    if (!st.ai || st.closed !== null || st.cash <= 0) continue;
    const extra = st.cash - reserveOf(s, st) * 1.1;
    if (extra > 1e6) book(s, st, -extra * BAL.ai.keep.pay, 'Dividends', 'finance');
  }
}

/**
 * Moves the slate and budgets one step. A step is bounded by the company's usual size, and that size follows what it has really been doing: a producer whose
 * films keep paying becomes a larger company over the years, and a major that keeps losing money becomes a smaller one. Neither is ever a promise.
 */
function resize(st: Studio, stance: Stance): void {
  const A = BAL.ai;
  const ai = st.ai!;
  const step = { expanding: [1.07, 0.08], growing: [1.03, 0.035], steady: [1, 0], trimming: [0.95, -0.05], rebuilding: [0.84, -0.16] }[stance] as [number, number];
  // Without a strong pull either way, a company settles back toward its usual size.
  const home = stance === 'steady' ? 0.2 : stance === 'growing' && ai.slate < ai.base.slate ? 0.12 : 0;
  ai.slate = clamp(ai.slate * step[0] + (ai.base.slate - ai.slate) * home, Math.max(1.5, ai.base.slate * A.floor.slate), Math.max(ai.base.slate * A.roof.slate, 3));
  ai.budgetMu = clamp(ai.budgetMu + step[1] + (ai.base.budgetMu - ai.budgetMu) * home, Math.max(Math.log(0.8e6), ai.base.budgetMu + Math.log(A.floor.budget)), ai.base.budgetMu + Math.log(A.roof.budget));
  const D = A.drift;
  const more = ai.slate - ai.base.slate;
  const dearer = ai.budgetMu - ai.base.budgetMu;
  // Growing takes results. One good year moves nothing here, because form is several years long.
  ai.base.slate = r3(clamp(ai.base.slate + more * (more > 0 ? (ai.form > 0.25 ? D.rise * clamp(1.4 - ai.base.slate / D.slate, 0.1, 1) : 0) : ai.form < -0.25 ? D.fall : 0), 1.5, D.slate));
  // The bigger a company's usual film already is, the less there is to gain from a bigger one still.
  const lift = dearer * (dearer > 0 ? (ai.form > 0.25 ? D.rise * clamp(1.5 - Math.exp(ai.base.budgetMu) / D.usual, 0.1, 1) : 0) : ai.form < -0.25 ? D.fall : 0);
  ai.base.budgetMu = r3(ai.base.budgetMu + lift);
  ai.base.range = [Math.round(ai.base.range[0] * Math.exp(lift)), Math.round(Math.min(D.most, ai.base.range[1] * Math.exp(lift * 0.8)))];
  // The range of budgets it will consider moves with its usual one.
  const k = Math.exp(ai.budgetMu - ai.base.budgetMu);
  ai.range = [Math.round(ai.base.range[0] * Math.min(1, k)), Math.round(Math.min(D.most, ai.base.range[1] * k ** 0.8))];
}

/** Owners put in enough for a small slate, and take their price in ambition and standing. Repeated help buys less each time. */
function refinance(s: GameState, st: Studio, limit: number): void {
  const ai = st.ai!;
  const typical = Math.exp(ai.budgetMu);
  const stuck = st.cash < typical * 0.6 && !activeFilms(s).some((f) => f.studioId === st.id && f.stage !== 'released' && f.stage !== 'scheduled');
  if (!stuck && st.cash > -limit) return;
  ai.rescues++;
  book(s, st, Math.max(0, -st.cash) + (typical * BAL.ai.support) / (1 + Math.min(4, ai.rescues - 1) * 0.12), 'New money from owners', 'finance');
  st.distressWeeks = 0;
  st.commercial = clamp(st.commercial * 0.93, 0, 100);
  st.talentStanding = clamp(st.talentStanding - 4, 0, 100);
  ai.stance = 'rebuilding';
  ai.strategyShift = s.week;
}

function announceStance(s: GameState, st: Studio, was: Stance): void {
  const big = st.distributorId !== null;
  const up = ['growing', 'expanding'];
  const to = st.ai!.stance;
  if (to === 'steady' && was !== 'rebuilding') return;
  if (to === 'trimming' && !big) return;
  const text = to === 'rebuilding' ? `${st.name} is starting over with fewer, smaller films.` : to === 'expanding' ? `${st.name} is planning more films after a long good run, and bigger ones.` : to === 'growing' ? `${st.name} is making more films again.` : to === 'steady' ? `${st.name} is back to its usual slate.` : `${st.name} is cutting back after a weak few years.`;
  if (up.includes(to) && up.includes(was)) return;
  // One company growing a little is not a story.
  if (to === 'growing' && was === 'steady') return;
  news(s, { kind: 'studio', text, studioId: st.id, weight: big ? 2 : 1 });
}
const r3 = (x: number) => Math.round(x * 1000) / 1000;
