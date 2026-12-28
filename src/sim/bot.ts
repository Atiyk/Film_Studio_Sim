/**
 * Headless players. Each one uses only the commands a human has, sees only what the interface shows,
 * and follows one simple business plan. They exist to show that several plans can work and none is automatic.
 */
import * as cmd from '../engine/commands';
import type { Genre } from '../engine/config/genres';
import type { Scope, Tone } from '../engine/config/story';
import { activeFilms, creditLimit, player, rngFor, spendable, sum } from '../engine/core';
import { dealFor } from '../engine/systems/marketing';
import { expectedProducerNet, pickReleaseWeek, planRelease } from '../engine/systems/distribution';
import { missingRoles } from '../engine/systems/production';
import { roleFit } from '../engine/systems/casting';
import { type BudgetPreset, exposure, fullBudget, suggestedTotal, usualBudget } from '../engine/systems/budget';
import type { CastStrategy, Film, GameState, TalentKind } from '../engine/types';

export interface Policy {
  name: string;
  genres: Genre[];
  scopes: Scope[];
  themes?: string[];
  tone?: Tone;
  strategy: CastStrategy;
  /** Budget as a multiple of what the story calls for. */
  level: number;
  preset: BudgetPreset;
  /** Share of reachable cash one film may take. */
  bet: number;
  slate: number;
  self: boolean;
  investors: number;
  /** Hands casting to studio staff instead of scouting personally. */
  delegate?: boolean;
  /** Seeks sequels to its own hits. */
  series?: boolean;
}
export const POLICIES: Policy[] = [
  { name: 'Low-budget horror', genres: ['horror', 'horror', 'thriller'], scopes: ['contained'], strategy: 'discovery', level: 0.9, preset: 'balanced', bet: 0.5, slate: 3, self: false, investors: 0, series: true },
  { name: 'Feel-good romcoms', genres: ['comedy'], themes: ['romance', 'marriage', 'friendship'], tone: 'feelgood', scopes: ['contained', 'moderate'], strategy: 'balanced', level: 0.95, preset: 'balanced', bet: 0.55, slate: 3, self: false, investors: 0.2 },
  { name: 'Diversified indie', genres: ['horror', 'comedy', 'drama', 'thriller', 'scifi'], scopes: ['contained', 'moderate'], strategy: 'balanced', level: 0.95, preset: 'balanced', bet: 0.45, slate: 4, self: false, investors: 0.3, series: true },
  { name: 'Prestige dramas', genres: ['drama', 'documentary', 'drama'], scopes: ['contained', 'moderate'], strategy: 'craft', level: 1, preset: 'balanced', bet: 0.55, slate: 3, self: false, investors: 0.4 },
  { name: 'Talent discovery', genres: ['drama', 'comedy', 'horror', 'thriller'], scopes: ['contained'], strategy: 'discovery', level: 1.1, preset: 'screen', bet: 0.45, slate: 4, self: false, investors: 0.2 },
  { name: 'Franchise builder', genres: ['action', 'horror', 'comedy'], scopes: ['contained', 'moderate', 'epic'], strategy: 'balanced', level: 0.95, preset: 'balanced', bet: 0.6, slate: 3, self: false, investors: 0.4, series: true },
  { name: 'Bigger mainstream', genres: ['action', 'comedy', 'scifi'], scopes: ['contained', 'moderate', 'epic'], strategy: 'stars', level: 1, preset: 'names', bet: 0.95, slate: 1, self: false, investors: 0.7, delegate: true, series: true },
  { name: 'Self-releaser', genres: ['comedy', 'horror', 'thriller'], scopes: ['contained', 'moderate'], strategy: 'balanced', level: 0.85, preset: 'balanced', bet: 0.4, slate: 3, self: true, investors: 0.2 },
];

/** Does everything a player with this plan would do this week. */
export function act(s: GameState, p: Policy): void {
  const me = player(s);
  for (const d of s.decisions.slice()) cmd.decide(s, d.id, d.kind === 'distress' && d.options[0]!.id === 'library' ? 'library' : d.kind === 'distress' ? 'rescue' : d.fallback);
  for (const f of activeFilms(s)) if (f.studioId === me.id) work(s, f, p);
  const mine = activeFilms(s).filter((f) => f.studioId === me.id && !['released', 'scheduled'].includes(f.stage));
  const size = Math.max(0, me.cash) + creditLimit(s, me) * 0.3;
  if (mine.length < p.slate && me.cash > 350_000 && (mine.length === 0 || me.cash > 2.5e6)) start(s, p, size);
}
function start(s: GameState, p: Policy, purse: number): void {
  const rng = rngFor(s, 'ai');
  if (p.series) {
    const hit = Object.values(s.franchises).filter((x) => x.ownerId === s.playerId && x.fatigue < 40 && !x.concluded && !activeFilms(s).some((f) => f.franchiseId === x.id));
    const best = hit.sort((a, b) => b.popularity - a.popularity)[0];
    if (best && best.popularity > 35) {
      const c = cmd.draftFranchiseFilm(s, best.id, 'sequel');
      if (c.ok && usualBudget(s, c.value, p.level) < purse * p.bet) {
        const f = cmd.createProject(s, c.value, usualBudget(s, c.value, p.level), p.preset);
        if (f.ok) return setup(s, f.value, p);
      }
    }
    for (const f of Object.values(s.films)) if (f.studioId === s.playerId && f.stage === 'library' && !f.franchiseId && (f.reception?.audience ?? 0) > 6.7 && sum(f.gross) > 15e6) cmd.startFranchise(s, f.id);
  }
  for (const scope of p.scopes.slice().reverse()) {
    const c = cmd.draftConcept(s, { genre: rng.pick(p.genres), scope, format: 'live', ...(p.themes ? { theme: rng.pick(p.themes) } : {}), ...(p.tone ? { tone: p.tone } : {}) });
    const want = suggestedTotal(c, p.level);
    // A producer who wants a bigger film than the studio can carry makes it for less, down to half.
    const reach = (purse * p.bet) / (1 - p.investors);
    const total = Math.round(Math.max(want * 0.5, Math.min(want, reach)));
    if (total > reach && scope !== p.scopes[0]) continue;
    const f = cmd.createProject(s, c, total, p.preset);
    if (f.ok) setup(s, f.value, p);
    return;
  }
}
function setup(s: GameState, f: Film, p: Policy): void {
  cmd.setDelegation(s, f.id, { casting: !!p.delegate }, { strategy: p.strategy });
}
function work(s: GameState, f: Film, p: Policy): void {
  if (f.stage === 'concept') {
    hire(s, f, 'writer', null, Math.max(30_000, Math.min(spendable(s, player(s)) * 0.1, f.people.development * 1.3)), p);
  } else if (f.stage === 'packaging') {
    if (f.script.quality < 64 && f.script.drafts < 3 && f.directorId === null) cmd.commissionRevision(s, f.id);
    if (cmd.greenlightProblems(s, f).some((x) => x.startsWith('The shoot must'))) cmd.setShootDate(s, f.id, s.week + f.plan.preWeeks + 3);
    if (p.investors && !f.equityFraction) cmd.setInvestors(s, f.id, Math.min(p.investors, cmd.investorTerms(s, f).maxShare));
    staff(s, f, p);
    // The people cost more than planned: move money from the shoot, or find a little more.
    const over = cmd.overBudget(f);
    if (over > 0 && f.directorId !== null) cmd.setBudget(s, f.id, { ...fullBudget(f), cast: sum(f.characters.map((c) => c.salary)), director: f.directorFee, development: Math.max(f.costs.development, 1), contingency: Math.max(0, f.budget.contingency - over) });
    const g = cmd.greenlight(s, f.id);
    if (!g.ok && s.week - f.created > 70) cmd.abandon(s, f.id);
  } else if (f.stage === 'preproduction') {
    // An overrun elsewhere can cost a film its people after the greenlight.
    if (missingRoles(f).length || f.directorId === null) {
      if (exposure(f).room < f.purse * 0.15) cmd.raiseBudget(s, f.id, Math.round(f.purse * 0.15));
      staff(s, f, p);
    }
  } else if (f.stage === 'finished' && f.screened !== null) sell(s, f, p);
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
      if (o.value.accepted) return;
    }
  }
}
function sell(s: GameState, f: Film, p: Policy): void {
  if (f.deals.length) {
    if (!f.release) cmd.setReleaseDate(s, f.id, pickReleaseWeek(s, f, s.week + 10, 14, 0.8, rngFor(s, 'ai')));
    cmd.confirmRelease(s, f.id);
    return;
  }
  const net = (t: Parameters<typeof expectedProducerNet>[2]) => expectedProducerNet(s, f, t).net;
  const offers = s.distributionOffers.filter((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final')).sort((a, b) => net(b.terms) - net(a.terms));
  const all = [0, 1, 2, 3, 4, 5];
  const self = planRelease(s, f, all, Math.max(100_000, Math.min(spendable(s, player(s)) * 0.25, 20e6)), 0.75);
  const selfNet = self.receipts - self.marketing * 1.05;
  const best = offers[0];
  if (best && (!p.self || net(best.terms) > selfNet * 1.6)) {
    if (best.status === 'open') cmd.haggleDistribution(s, best.id, { feePct: best.terms.feePct - 0.03, marketing: best.terms.marketing, minimumGuarantee: best.terms.minimumGuarantee * 1.1 });
    if (cmd.takeDistribution(s, best.id).ok) return;
    return;
  }
  if (selfNet < 60_000) return void (cmd.recut(s, f.id).ok || cmd.sellDigital(s, f.id));
  if (!f.release && !cmd.setReleaseDate(s, f.id, pickReleaseWeek(s, f, s.week + 10, 16, 0.85, rngFor(s, 'ai'))).ok) return;
  cmd.setSelfRelease(s, f.id, all.filter((r) => !dealFor(f, r)));
  const draft = cmd.setCampaign(s, f.id, { budget: self.marketing, angle: 'emotion', mix: cmd.suggestedMix(s, f, self.marketing), holdback: 0.12 });
  if (!draft.ok) return void cmd.sellDigital(s, f.id);
  cmd.setCampaign(s, f.id, { budget: self.marketing, angle: cmd.adviseAngle(s, f), mix: draft.value.mix, holdback: 0.12 });
  cmd.askCircuits(s, f.id);
  for (const o of s.exhibitionOffers.filter((x) => x.filmId === f.id && x.status === 'open')) cmd.takeExhibition(s, o.id);
  if (!cmd.confirmRelease(s, f.id).ok) cmd.sellDigital(s, f.id);
}
