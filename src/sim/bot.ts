/**
 * Headless players. Each one uses only the commands a human has and sees only what the interface shows.
 * They share the habits of a careful producer: never stake more than the studio can lose, finish what is
 * started, sell for the best expected net, borrow only against income. What differs is the business plan.
 */
import { allModes } from '../engine/systems/authority';
import * as cmd from '../engine/commands';
import type { Genre } from '../engine/config/genres';
import type { Scope, Tone } from '../engine/config/story';
import { activeFilms, filmCost, filmProfit, player, rngFor, spendable, sum } from '../engine/core';
import type { Concept } from '../engine/gen/concept';
import { plannedSpend } from '../engine/insight/finance';
import { readMarket } from '../engine/insight/intel';
import { marketHeat } from '../engine/systems/boxoffice';
import { dealFor } from '../engine/systems/marketing';
import { bestFormat, expectedProducerNet, pickReleaseWeek, planRelease } from '../engine/systems/distribution';
import { digitalValue } from '../engine/systems/digital';
import { expectedHome } from '../engine/systems/results';
import { recutPrice, reshootPrice, screeningCost } from '../engine/systems/screening';
import { liveProposals } from '../engine/systems/proposals';
import { missingRoles } from '../engine/systems/production';
import { roleFit } from '../engine/systems/casting';
import { type BudgetPreset, exposure, fullBudget, suggestedTotal, usualBudget } from '../engine/systems/budget';
import { capacity, inProduction, nextLevel, weeklyPayroll } from '../engine/systems/departments';
import { debt, loanTerms } from '../engine/systems/loans';
import { SPLITS } from '../engine/config/marketing';
import type { CastStrategy, Decision, Film, GameState, Proposal, DepartmentId, TalentKind } from '../engine/types';

export interface Policy {
  name: string;
  genres: Genre[];
  /** Smallest first. The largest one the studio can carry is chosen. */
  scopes: Scope[];
  themes?: string[];
  tone?: Tone;
  strategy: CastStrategy;
  /** Budget as a multiple of what the story calls for, and the least worth making it for. */
  level: number;
  least: number;
  preset: BudgetPreset;
  /** Most of the studio's free money one film may put at risk. */
  bet: number;
  slate: number;
  /** Releases its own films when that looks close to as good. */
  self: boolean;
  /** Most of a film's cost it will let investors carry. It asks for no more than it needs. */
  investors: number;
  /** What its advertising is for. One of the starting points a player is offered. */
  campaign: keyof typeof SPLITS;
  delegate?: boolean;
  series?: boolean;
  /** Script quality worth another draft. */
  script: number;
  /** How much more than usual it pays for a writer. */
  writers?: number;
  /** Signs people it believes in to several films. */
  pacts?: boolean;
  /** Borrows against library income to make the next film sooner. */
  borrows?: boolean;
  /** Changes its plan with what it learns: its own results, what its researchers say and how much money it has. */
  adapts?: boolean;
  /** Makes the same film again whatever happens. */
  repeats?: boolean;
  /** Puts what it earns into larger films while they work, and pulls back when they do not. `mix` keeps small films beside a large one. */
  grows?: 'up' | 'mix';
}
export const POLICIES: Policy[] = [
  { name: 'Low-budget horror', genres: ['horror', 'horror', 'thriller'], scopes: ['contained', 'moderate'], strategy: 'discovery', level: 1, least: 0.8, preset: 'balanced', bet: 0.3, slate: 3, self: false, investors: 0.2, campaign: 'core', series: true, script: 62 },
  { name: 'Feel-good romcoms', genres: ['comedy'], themes: ['romance', 'marriage', 'friendship'], tone: 'feelgood', scopes: ['contained', 'moderate'], strategy: 'balanced', level: 1, least: 0.75, preset: 'balanced', bet: 0.3, slate: 3, self: false, investors: 0.4, campaign: 'reach', script: 64 },
  { name: 'Diversified indie', genres: ['horror', 'comedy', 'drama', 'thriller', 'scifi'], scopes: ['contained', 'moderate'], strategy: 'balanced', level: 1, least: 0.8, preset: 'balanced', bet: 0.27, slate: 4, self: false, investors: 0.4, campaign: 'reach', series: true, script: 64 },
  { name: 'Prestige dramas', genres: ['drama', 'drama', 'thriller', 'documentary'], scopes: ['contained', 'moderate'], strategy: 'craft', level: 1.4, least: 0.95, preset: 'balanced', bet: 0.4, slate: 2, self: false, investors: 0.4, campaign: 'prestige', script: 74, writers: 2.5 },
  { name: 'Talent discovery', genres: ['drama', 'comedy', 'horror', 'thriller'], scopes: ['contained', 'moderate'], strategy: 'discovery', level: 1.1, least: 0.85, preset: 'screen', bet: 0.27, slate: 4, self: false, investors: 0.3, campaign: 'reach', script: 66, pacts: true },
  { name: 'Franchise builder', genres: ['action', 'horror', 'comedy', 'scifi'], scopes: ['contained', 'moderate', 'epic'], strategy: 'balanced', level: 1, least: 0.8, preset: 'balanced', bet: 0.35, slate: 3, self: false, investors: 0.5, campaign: 'usual', series: true, script: 64, pacts: true, borrows: true },
  { name: 'Bigger mainstream', genres: ['action', 'comedy', 'scifi', 'musical'], scopes: ['contained', 'moderate', 'epic'], strategy: 'stars', level: 1, least: 0.7, preset: 'names', bet: 0.4, slate: 2, self: false, investors: 0.65, campaign: 'reach', series: true, script: 66, borrows: true },
  { name: 'Self-releaser', genres: ['comedy', 'horror', 'thriller'], scopes: ['contained', 'moderate'], strategy: 'balanced', level: 1, least: 0.8, preset: 'balanced', bet: 0.25, slate: 3, self: true, investors: 0.35, campaign: 'core', script: 64 },
];

const EVERY: Genre[] = ['horror', 'comedy', 'drama', 'thriller', 'scifi', 'action', 'musical', 'documentary'];
/** Players who learn. Kept apart from the fixed plans above, which stay as they are so that versions can be compared. */
export const LEARNERS: Policy[] = [
  { name: 'Learner, careful', genres: ['comedy', 'thriller', 'horror', 'drama'], scopes: ['contained'], strategy: 'balanced', level: 1, least: 0.8, preset: 'balanced', bet: 0.24, slate: 3, self: false, investors: 0.35, campaign: 'core', script: 66, series: true, pacts: true, adapts: true },
  { name: 'Learner, ambitious', genres: ['thriller', 'scifi', 'comedy', 'action'], scopes: ['contained', 'moderate'], strategy: 'balanced', level: 1.15, least: 0.85, preset: 'balanced', bet: 0.38, slate: 3, self: true, investors: 0.5, campaign: 'core', script: 68, series: true, pacts: true, borrows: true, adapts: true },
  { name: 'Learner, craft first', genres: ['drama', 'thriller', 'documentary', 'comedy'], scopes: ['contained'], strategy: 'craft', level: 1.25, least: 0.9, preset: 'screen', bet: 0.3, slate: 2, self: false, investors: 0.4, campaign: 'prestige', script: 70, writers: 1.5, pacts: true, adapts: true },
  { name: 'Same film every time', genres: ['horror'], themes: ['survival'], tone: 'dark', scopes: ['contained'], strategy: 'thrift', level: 1, least: 0.8, preset: 'balanced', bet: 0.2, slate: 5, self: false, investors: 0.2, campaign: 'core', script: 60, repeats: true },
  { name: 'Same money, one genre', genres: ['horror'], scopes: ['contained'], strategy: 'thrift', level: 1, least: 0.8, preset: 'balanced', bet: 0.2, slate: 5, self: false, investors: 0.2, campaign: 'core', script: 60 },
  { name: 'Same money, five genres', genres: ['horror', 'comedy', 'drama', 'thriller', 'scifi'], scopes: ['contained'], strategy: 'thrift', level: 1, least: 0.8, preset: 'balanced', bet: 0.2, slate: 5, self: false, investors: 0.2, campaign: 'core', script: 60 },
];
const ANY: Scope[] = ['contained', 'moderate', 'epic'];
/** Five ways to build a studio out of what it earns. They know their own results, the market words and their own bank balance, as a player does. */
export const GROWERS: Policy[] = [
  { name: 'Grower, cautious indie', genres: ['drama', 'comedy', 'thriller', 'horror'], scopes: ANY, strategy: 'craft', level: 1.2, least: 0.9, preset: 'balanced', bet: 0.22, slate: 3, self: false, investors: 0.4, campaign: 'core', script: 70, writers: 1.3, series: true, grows: 'up' },
  { name: 'Grower, commercial', genres: ['horror', 'thriller', 'comedy', 'action'], scopes: ANY, strategy: 'balanced', level: 1, least: 0.8, preset: 'balanced', bet: 0.36, slate: 3, self: true, investors: 0.45, campaign: 'core', script: 66, writers: 1.2, series: true, borrows: true, grows: 'up' },
  { name: 'Grower, prestige', genres: ['drama', 'drama', 'thriller', 'documentary'], scopes: ANY, strategy: 'craft', level: 1.35, least: 0.95, preset: 'screen', bet: 0.32, slate: 2, self: false, investors: 0.45, campaign: 'prestige', script: 72, writers: 1.6, grows: 'up' },
  { name: 'Grower, mixed slate', genres: ['thriller', 'comedy', 'scifi', 'drama', 'action', 'horror'], scopes: ANY, strategy: 'balanced', level: 1.1, least: 0.85, preset: 'balanced', bet: 0.3, slate: 4, self: true, investors: 0.45, campaign: 'core', script: 68, writers: 1.3, series: true, grows: 'mix' },
  { name: 'Grower, mainstream', genres: ['action', 'scifi', 'comedy', 'thriller'], scopes: ANY, strategy: 'stars', level: 1.1, least: 0.8, preset: 'names', bet: 0.45, slate: 2, self: true, investors: 0.6, campaign: 'reach', script: 68, writers: 1.3, series: true, borrows: true, grows: 'up' },
];
/** One kind of film and nothing else, to find a recipe that beats every other. */
export const STRESS: Policy[] = [
  { name: 'Only documentaries', genres: ['documentary'], scopes: ['contained', 'moderate'], strategy: 'balanced', level: 1, least: 0.8, preset: 'balanced', bet: 0.27, slate: 4, self: false, investors: 0.35, campaign: 'reach', script: 64 },
  { name: 'Only musicals', genres: ['musical'], scopes: ['contained', 'moderate'], strategy: 'balanced', level: 1, least: 0.8, preset: 'balanced', bet: 0.27, slate: 4, self: false, investors: 0.35, campaign: 'reach', script: 64 },
  { name: 'Only middle budgets', genres: ['comedy', 'thriller', 'drama', 'scifi'], scopes: ['moderate'], strategy: 'balanced', level: 1, least: 0.7, preset: 'balanced', bet: 0.6, slate: 2, self: false, investors: 0.65, campaign: 'reach', script: 66, borrows: true },
];
/** What a player who pays attention would plan for next, from things a player can see. */
function learn(s: GameState, p: Policy): Policy {
  const mine = Object.values(s.films).filter((f) => f.studioId === s.playerId && f.stage === 'library' && !f.archival).slice(-12);
  const cash = player(s).cash;
  const like = (g: Genre) => {
    const own = mine.filter((f) => f.genre === g);
    const back = own.length ? sum(own.map((f) => Math.max(-1, Math.min(2, filmProfit(f) / Math.max(1, filmCost(f)))))) / (own.length + 1) : 0;
    return (readMarket(s, g, null).tier ?? 3) * 0.5 + back + (p.genres.includes(g) ? 0.4 : 0);
  };
  const genres = EVERY.slice().sort((a, b) => like(b) - like(a)).slice(0, 4);
  const scopes: Scope[] = cash > 150e6 ? ['contained', 'moderate', 'epic'] : cash > 14e6 ? ['contained', 'moderate'] : ['contained'];
  // Losing money makes it smaller and more careful. A studio that can afford better people buys them.
  const lately = sum(mine.slice(-4).map(filmProfit));
  return { ...p, genres, scopes, bet: lately < 0 ? p.bet * 0.8 : p.bet, level: p.level + Math.min(0.35, cash / 200e6), writers: (p.writers ?? 1) + Math.min(1.5, cash / 40e6) };
}
/** The next plan of a studio that is building: a little bolder after films that paid, a good deal more careful after films that did not. */
function build(s: GameState, p: Policy): Policy {
  const mine = Object.values(s.films).filter((f) => f.studioId === s.playerId && f.stage === 'library' && !f.archival).slice(-4);
  const cash = player(s).cash;
  const paid = mine.filter((f) => filmProfit(f) > 0).length;
  const lately = sum(mine.map(filmProfit));
  const bet = lately < 0 ? p.bet * 0.7 : mine.length >= 3 && paid >= mine.length * 0.6 ? Math.min(0.6, p.bet + 0.1) : p.bet;
  // One larger film at a time, with small ones round it.
  const big = activeFilms(s).some((f) => f.studioId === s.playerId && f.scope !== 'contained' && !['scheduled', 'released'].includes(f.stage));
  return { ...p, bet, scopes: p.grows === 'mix' && big ? ['contained'] : p.scopes, writers: (p.writers ?? 1) + Math.min(1.5, cash / 50e6), level: p.level + Math.min(0.2, cash / 300e6) };
}
/** Money that no film already under way has a claim on. */
export function freeMoney(s: GameState): number {
  const live = activeFilms(s).filter((f) => f.studioId === s.playerId);
  const claimed = sum(live.map((f) => (['preproduction', 'shooting', 'post'].includes(f.stage) ? exposure(f).committed + Math.max(0, f.budget.contingency - f.costs.overrun) * 0.5 : 0)));
  // Investors' part of a film not yet greenlit is counted once they have agreed to it.
  const planned = plannedSpend(s) - sum(live.filter((f) => f.stage === 'packaging').map((f) => cmd.investorCash(f)));
  return player(s).cash - claimed - Math.max(0, planned) - (weeklyPayroll(s) + sum(s.loans.map((l) => l.payment))) * 40;
}

/** Does everything a player with this plan would do this week. */
export function act(s: GameState, plan: Policy): void {
  const p = plan.grows ? build(s, plan) : plan.adapts ? learn(s, plan) : plan;
  const me = player(s);
  for (const d of s.decisions.slice()) answer(s, d);
  for (const f of activeFilms(s)) if (f.studioId === me.id) work(s, f, p);
  for (const o of s.digitalOffers.filter((x) => s.films[x.filmId]?.studioId === me.id).sort((a, b) => b.price / b.share - a.price / a.share)) if (s.digitalOffers.includes(o)) cmd.takeWindow(s, o.id);
  const mine = activeFilms(s).filter((f) => f.studioId === me.id && !['released', 'scheduled'].includes(f.stage));
  const free = freeMoney(s);
  if (s.week % 4 === 0) manage(s, p, free);
  for (const x of liveProposals(s)) consider(s, x, p, free);
  const slate = Math.min(capacity(s) + 1, p.slate + Math.floor(Math.max(0, me.cash) / 80e6));
  if (mine.length < slate && free > 400_000 && !start(s, p, free) && !mine.length) {
    // Down to the last few million and with nothing in work, the only way back is one small film that takes a bigger part of the money.
    start(s, { ...p, scopes: ['contained'], bet: Math.max(0.6, p.bet), least: 0.6, preset: 'balanced', series: false }, free);
  }
}
/** Makes one film and nothing else, from wherever it stands today, the way `act` would. */
export function carry(s: GameState, f: Film, p: Policy): void {
  for (const d of s.decisions.slice()) answer(s, d);
  work(s, f, p);
}
/** Reads each decision the way a careful producer would: spend a little to protect a lot. */
function answer(s: GameState, d: Decision): void {
  const cash = player(s).cash;
  const f = d.filmId === null ? null : s.films[d.filmId]!;
  const can = (id: string) => d.options.some((o) => o.id === id);
  let pick = d.fallback;
  if (d.kind === 'distress') pick = can('library') ? 'library' : 'rescue';
  else if (d.kind === 'overrun' && can('pay') && (d.data.cost ?? Infinity) < cash * 0.05) pick = 'pay';
  else if (d.kind === 'awardpush') pick = (d.data.big ?? 2.5e6) < cash * 0.03 ? 'big' : (d.data.small ?? 4e5) < cash * 0.04 ? 'small' : 'none';
  else if (d.kind === 'extension' && f && f.release) pick = can('accept') ? 'accept' : pick;
  else if (d.kind === 'agreement' && can('renew') && cash > 20e6) pick = 'renew';
  else if (d.kind === 'test' && f?.test) {
    const p = f.test.weak === null ? 'keep' : f.test.weak === 'post' ? 'recut' : 'reshoot';
    pick = p === 'keep' || (p === 'recut' ? recutPrice(f) : reshootPrice(f)) < cash * 0.05 ? p : 'keep';
  } else if (d.kind === 'creative') {
    // Backs whoever has the better record, when there is a clear difference.
    const [a, b] = [s.talent[d.data.a!]!, s.talent[d.data.b!]!];
    pick = a.skills[0] > b.skills[0] + 6 ? 'backA' : b.skills[0] > a.skills[0] + 6 ? 'backB' : can('extra') && (d.data.cost ?? Infinity) < cash * 0.02 ? 'extra' : 'middle';
  }
  else if (d.kind === 'impasse') pick = ['sell', 'small', 'later', 'theatres'].find(can) ?? 'hold';
  if (!can(pick)) pick = d.fallback;
  if (!cmd.decide(s, d.id, pick).ok) cmd.decide(s, d.id, d.fallback);
}
/** Somebody with several films in mind. Worth it for a person whose work holds up, at a price that would not hurt if none of the films happened. */
function consider(s: GameState, x: Proposal, p: Policy, free: number): void {
  const t = s.talent[x.talentId]!;
  const good = t.skills[0] >= 66 && x.terms.floor < free * 0.2 && x.terms.base < player(s).cash * 0.12;
  if (!p.pacts || !good) return void cmd.passProposal(s, x.id);
  if (x.status === 'open') cmd.counterProposal(s, x.id, Math.round(x.terms.base * 0.92));
  cmd.acceptProposal(s, x.id);
}
/** The office: hires people once there is work for them, and handles debt. */
function manage(s: GameState, p: Policy, free: number): void {
  const me = player(s);
  // Teams have to be paid from money the slate does not need, and only a studio that releases its own films gets much from sales teams.
  const top = Math.max(0, free);
  const out = Object.values(s.films).filter((f) => f.studioId === me.id && f.stage === 'library').length;
  const wants: [DepartmentId, boolean][] = [
    ['production', inProduction(s) >= capacity(s) - 1 || free > 40e6],
    ['development', true],
    ['distribution', out >= 3],
    ['marketing', p.self || !!p.adapts || !!p.grows || me.distributorId !== null],
    ['international', p.self && me.distributorId !== null],
  ];
  for (const [d, when] of wants) {
    const next = nextLevel(s, d);
    if (when && next && !s.departments[d].plan && next.yearly * 8 + next.fee < top) cmd.expandDepartment(s, d);
  }
  const idle = !activeFilms(s).some((f) => f.studioId === me.id && f.stage !== 'released');
  if (free < 0 || idle) for (const [d] of wants) if (s.departments[d].level > 0 && weeklyPayroll(s) * 104 > me.cash) cmd.shrinkDepartment(s, d);
  if (free > debt(s) * 2) for (const l of s.loans.slice()) cmd.payOff(s, l.id, l.balance);
  // Borrows only with proof that its films make money, and never more than half of what the bank offers.
  const done = Object.values(s.films).filter((f) => f.studioId === me.id && f.stage === 'library').slice(-4);
  if (p.borrows && !s.loans.length && done.length >= 3 && sum(done.map(filmProfit)) > 0 && free < 20e6) {
    const { most } = loanTerms(s);
    if (most > 2e6) cmd.borrow(s, most * 0.5);
  }
}
/** A total that keeps the studio's own stake inside its limit, or null when the film cannot be made properly. */
function affordableTotal(s: GameState, p: Policy, want: number, free: number): number | null {
  const stake = free * p.bet;
  const share = Math.min(p.investors, 0.18 + player(s).commercial / 160);
  const reach = stake / (1 - share);
  if (reach < want * p.least) return null;
  return Math.round(Math.min(want, reach));
}
function start(s: GameState, p: Policy, free: number): boolean {
  const rng = rngFor(s, 'ai');
  if (p.series && sequel(s, p, free)) return true;
  // Audiences tire of a studio that repeats itself, so whatever it has made least of lately comes first.
  const recent = [...player(s).recent, ...activeFilms(s).filter((f) => f.studioId === s.playerId)].slice(-5);
  const fresh = (g: Genre) => p.repeats ? 1 : 1 / (1 + recent.filter((x) => x.genre === g).length * 0.7);
  for (const scope of p.scopes.slice().reverse()) {
    // A documentary rarely earns back more than a small budget.
    const genre = rng.weighted(p.genres.filter((g) => g !== 'documentary' || scope === 'contained'), fresh);
    const themes = p.repeats ? p.themes : p.themes?.filter((t) => recent[recent.length - 1]?.theme !== t);
    // Drafts are free, so it looks at a few and keeps the one the market wants most.
    let c: Concept | null = null;
    let best = -1;
    for (let i = 0; i < 3; i++) {
      const x = cmd.draftConcept(s, { genre, scope, format: 'live', ...(themes?.length ? { theme: rng.pick(themes) } : {}), ...(p.tone ? { tone: p.tone } : {}) });
      // The fixed plans keep the shortcut they always had, so that versions can be compared. Players who learn read the same words a person would.
      const heat = p.adapts || p.grows ? (readMarket(s, x.genre, x.theme).tier ?? 3) + rng.next() * 0.5 : marketHeat(s, x);
      if (heat > best) [best, c] = [heat, x];
    }
    const want = suggestedTotal(c!, p.level);
    let total = affordableTotal(s, p, want, free);
    if (total === null) continue;
    // Too rich for the story but not yet for a bigger one: the difference buys better people.
    const extra = Math.min(want * 1.5, free * p.bet * 0.5 - total);
    const rich = extra > want * 0.25;
    if (rich) total = Math.round(total + extra);
    const f = cmd.createProject(s, c!, total, rich ? 'names' : scope === 'contained' && p.preset === 'names' ? 'balanced' : p.preset);
    if (f.ok) setup(s, f.value, p);
    return f.ok;
  }
  return false;
}
function sequel(s: GameState, p: Policy, free: number): boolean {
  for (const f of Object.values(s.films)) if (f.studioId === s.playerId && f.stage === 'library' && !f.franchiseId && (f.reception?.audience ?? 0) > 6.8 && sum(f.gross) > 15e6 && filmProfit(f) > 0) cmd.startFranchise(s, f.id);
  const ready = Object.values(s.franchises).filter((x) => x.ownerId === s.playerId && x.fatigue < 35 && x.popularity > 30 && !x.concluded && s.week - x.lastRelease > 30 && !activeFilms(s).some((f) => f.franchiseId === x.id));
  for (const best of ready.sort((a, b) => b.popularity - a.popularity)) {
    const c = cmd.draftFranchiseFilm(s, best.id, 'sequel');
    if (!c.ok) continue;
    // A sequel costs what its story needs plus what the returning people will ask for.
    const total = affordableTotal(s, p, usualBudget(s, c.value, p.level), free * 1.2);
    if (total === null) continue;
    const f = cmd.createProject(s, c.value, total, p.preset);
    if (f.ok) {
      setup(s, f.value, p);
      return true;
    }
  }
  return false;
}
function setup(s: GameState, f: Film, p: Policy): void {
  cmd.setDelegation(s, f.id, { ...allModes('manual'), casting: p.delegate ? 'delegate' : 'manual' }, { strategy: p.strategy, ...(p.campaign === 'prestige' ? { style: 'awards' as const } : {}) });
}
function work(s: GameState, f: Film, p: Policy): void {
  if (f.stage === 'concept') {
    hire(s, f, 'writer', null, Math.max(30_000, Math.min(spendable(s, player(s)) * 0.1, f.people.development * 1.3 * (p.writers ?? 1))), p);
  } else if (f.stage === 'packaging') {
    if (f.script.quality < p.script && f.script.drafts < 4 && f.directorId === null && cmd.commissionRevision(s, f.id).ok) return;
    // A script that is still weak after every rewrite is not worth a shoot.
    if (f.script.quality < 58 && f.directorId === null && cmd.sellProject(s, f.id).ok) return;
    if (cmd.greenlightProblems(s, f).some((x) => x.startsWith('The shoot must'))) cmd.setShootDate(s, f.id, s.week + f.plan.preWeeks + 3);
    staff(s, f, p);
    // The people cost more than planned: move money from the shoot, or find a little more.
    const over = cmd.overBudget(f);
    if (over > 0 && f.directorId !== null) cmd.setBudget(s, f.id, { ...fullBudget(f), cast: sum(f.characters.map((c) => c.salary)), director: f.directorFee, development: Math.max(f.costs.development, 1), contingency: Math.max(0, f.budget.contingency - over) });
    finance(s, f, p);
    const own = cmd.greenlightCost(f) - cmd.investorCash(f);
    const cautious = own < Math.max(0, player(s).cash) * 0.8;
    const g = cautious ? cmd.greenlight(s, f.id) : { ok: false };
    if (!g.ok && s.week - f.created > 70 && !cmd.sellProject(s, f.id).ok) cmd.abandon(s, f.id);
  } else if (f.stage === 'preproduction') {
    // An overrun elsewhere can cost a film its people after the greenlight.
    if (missingRoles(f).length || f.directorId === null) {
      if (exposure(f).room < f.purse * 0.15) cmd.raiseBudget(s, f.id, Math.round(f.purse * 0.15));
      staff(s, f, p);
    }
  } else if (f.stage === 'finished' && f.screened !== null) sell(s, f, p);
  if (f.stage === 'post' && !f.test && screeningCost(f) < player(s).cash * 0.01) cmd.bookTest(s, f.id);
  if (f.stage === 'released') {
    // A film that is working where it plays may draw buyers for the places it does not.
    const late = s.distributionOffers.filter((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final')).map((o) => ({ o, x: expectedProducerNet(s, f, o.terms).net })).sort((a, b) => b.x - a.x)[0];
    if (late && late.x > 0) cmd.takeDistribution(s, late.o.id);
  }
  if (['post', 'finished', 'scheduled'].includes(f.stage) && !f.deals.length && filmCost(f) > 1.5e6) cmd.useBeat(s, f.id, 'trailer');
}
/** Sells only as much of the film as it takes to keep the studio's own stake inside its limit. */
function finance(s: GameState, f: Film, p: Policy): void {
  const cost = cmd.greenlightCost(f) - f.budget.contingency;
  const limit = Math.max(0, freeMoney(s) + cost - cmd.investorCash(f)) * p.bet;
  const need = Math.max(0, 1 - limit / Math.max(1, cost));
  const share = Math.floor(Math.min(need, p.investors, cmd.investorTerms(s, f).maxShare) * 100) / 100;
  if (Math.abs(share - (f.equityFraction ?? 0)) > 0.02) cmd.setInvestors(s, f.id, share > 0.05 ? share : 0);
}
function staff(s: GameState, f: Film, p: Policy): void {
  if (p.delegate || f.script.drafts === 0) return;
  // Patience runs out: the longer a job stays open, the more the studio will pay.
  const late = 1 + Math.max(0, s.week - f.created - 26) / 26;
  if (f.directorId === null) hire(s, f, 'director', null, f.purse * 0.45 * late, p);
  for (const c of f.characters) if (c.actorId === null && f.directorId !== null) hire(s, f, 'actor', c.id, f.purse * (c.importance === 'lead' ? 0.35 : c.importance === 'supporting' ? 0.12 : 0.03) * late, p);
}
/** Scouts the database for the best willing person inside the price, then uses up to three offers. */
function hire(s: GameState, f: Film, kind: TalentKind, characterId: number | null, cap: number, p: Policy): void {
  const c = f.characters.find((x) => x.id === characterId) ?? null;
  const fame = p.strategy === 'stars' ? 0.5 : p.strategy === 'balanced' ? 0.25 : p.strategy === 'craft' ? 0.08 : 0;
  const list = Object.values(s.talent)
    .filter((t) => t.kind === kind && t.retired === null)
    .map((t) => ({ t, v: (kind === 'actor' ? roleFit(s, t, c!, f) || -999 : t.skills[0] * 0.75 + t.skills[1] * 0.25) + (kind === 'writer' ? 0 : t.fame * fame) }))
    .sort((a, b) => b.v - a.v);
  let talks = 0;
  for (const { t, v } of list) {
    if (v < 0 || talks > 5) return;
    const a = cmd.approach(s, f.id, t.id, characterId);
    if (!a.ok || !a.value.willing || a.value.negotiation!.status !== 'open' || a.value.negotiation!.ask > Math.max(cap, 12_000) * 1.1) continue;
    talks++;
    for (let i = 0; i < 3; i++) {
      const n = a.value.negotiation!;
      const o = cmd.offer(s, f.id, t.id, characterId, Math.round(n.ask * [0.87, 0.94, 1][i]!));
      if (!o.ok) break;
      if (!o.value.accepted) continue;
      // Someone on the rise is cheapest today.
      if (p.pacts && kind !== 'writer' && (c === null || c.importance === 'lead') && t.fame < 60 && t.skills[0] > 62 && t.form >= 0) {
        const deal = cmd.pactTalks(s, t.id, 'multi', 2, 1);
        if (deal.ok && deal.value.willing && deal.value.terms.signing + deal.value.terms.penalty * 2 < player(s).cash * 0.03) cmd.signAgreement(s, t.id, 'multi', 2, 1);
      }
      return;
    }
  }
}
const ALL = [0, 1, 2, 3, 4, 5];
function sell(s: GameState, f: Film, p: Policy): void {
  if (f.deals.length) {
    if (!f.release) cmd.setReleaseDate(s, f.id, pickReleaseWeek(s, f, s.week + 10, 14, 0.8, rngFor(s, 'ai')));
    cmd.confirmRelease(s, f.id);
    return;
  }
  const net = (t: Parameters<typeof expectedProducerNet>[2]) => expectedProducerNet(s, f, t).net;
  const offers = s.distributionOffers.filter((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final')).sort((a, b) => net(b.terms) - net(a.terms));
  const purse = Math.max(100_000, Math.min(Math.max(0, freeMoney(s)) * 0.4, 60e6));
  if (!f.release) cmd.setReleaseType(s, f.id, bestFormat(s, f, ALL, purse));
  const self = planRelease(s, f, ALL, purse, 0.75);
  const selfNet = self.receipts - self.marketing * 1.05;
  const best = offers[0];
  // Doing it alone puts the studio's own money at risk, so it has to look better by some way.
  if (best && net(best.terms) > selfNet * (p.self ? 1.15 : 0.7)) {
    if (best.status === 'open') cmd.haggleDistribution(s, best.id, { feePct: best.terms.feePct - 0.02, marketing: best.terms.marketing, minimumGuarantee: best.terms.minimumGuarantee * 1.05 });
    cmd.takeDistribution(s, best.id);
    return;
  }
  // Streaming pays a flat fee. Theatres have to beat it, and they carry the risk.
  const home = expectedHome(f, sum(self.total), self.receipts, null);
  if (selfNet + home < digitalValue(s, f) * 1.1 || selfNet < -0.2 * self.marketing) return void (cmd.recut(s, f.id).ok || cmd.sellDigital(s, f.id));
  if (!f.release && !cmd.setReleaseDate(s, f.id, pickReleaseWeek(s, f, s.week + 10, 16, 0.85, rngFor(s, 'ai'))).ok) return;
  cmd.setSelfRelease(s, f.id, ALL.filter((r) => !dealFor(f, r)));
  if (!cmd.briefCampaign(s, f.id, self.marketing, SPLITS[p.campaign].split).ok) return void cmd.sellDigital(s, f.id);
  cmd.askCircuits(s, f.id);
  for (const o of s.exhibitionOffers.filter((x) => x.filmId === f.id && x.status === 'open')) cmd.takeExhibition(s, o.id);
  if (!cmd.confirmRelease(s, f.id).ok) cmd.sellDigital(s, f.id);
}
