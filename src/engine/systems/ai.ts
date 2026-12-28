import { BAL } from '../config/balance';
import { GENRES, type Genre } from '../config/genres';
import { REGIONS } from '../config/regions';
import type { Scope } from '../config/story';
import { GENRE_THEMES, themeIndex } from '../config/themes';
import { activeFilms, creditLimit, filmCost, news, receive, rngFor, sum } from '../core';
import { generateConcept } from '../gen/concept';
import { clamp, type Rng } from '../rng';
import type { Character, Film, GameState, Studio } from '../types';
import { autoHire, release, shootPeople, shootWindow, sign } from './casting';
import { createFilm, deactivate } from './film';
import { genreIdx, productionNeeds, roundMoney } from './filmmath';
import { franchiseConcept, modesFor } from './franchise';
import { acceptDistribution, announce, autoBook, bidsFor, expectedProducerNet, pickReleaseWeek, planRelease } from './distribution';
import { leadWeeks, makeCampaign, refreshInterest } from './marketing';
import { availableProperties, developProperty } from './properties';
import { beginPreproduction, missingRoles, moveShoot, recalcPlan, resolveConflict, revisionCost, startRevision, startWriting } from './production';
import { digitalValue, expectedHome, toLibrary } from './results';


const ALL = REGIONS.map((_, r) => r);

// ---------------------------------------------------------------- originating

function chooseGenre(s: GameState, st: Studio, rng: Rng): Genre {
  const ai = st.ai!;
  return rng.weighted(GENRES, (g) => {
    const i = genreIdx(g);
    // Identity first, then a noisy reading of the market. Chasing a trend is how trends get crowded.
    const read = s.market.genre[i]! - s.market.genreLoad[i]! * 0.012 + rng.normal(0, 0.12 * (1.3 - ai.skill));
    return ai.genreBias[i]! * Math.exp((read - 1) * 3.2) * (0.75 + st.identity.genre[i]! * 0.6);
  });
}
function chooseTheme(s: GameState, g: Genre, st: Studio, rng: Rng): string {
  return rng.weighted(GENRE_THEMES[g]!, (t) => Math.exp((s.market.theme[themeIndex[t]!]! - 1) * 2.6 + (s.market.comboHeat[`${g}|${t}`] ?? 0) * 5 - (s.market.comboLoad[`${g}|${t}`] ?? 0) * 0.35) * (1 + (st.identity.theme[t] ?? 0)));
}

export function originate(s: GameState, st: Studio): Film | null {
  const rng = rngFor(s, 'ai');
  const ai = st.ai!;
  const purse = Math.max(0, st.cash + creditLimit(s, st) * 0.3);
  let total = Math.exp(rng.normal(ai.budgetMu, ai.budgetSigma));
  total = Math.min(total, purse * (0.14 + ai.risk * 0.22), 330e6);
  if (total < 0.6e6) return null;
  let f: Film;
  const mine = Object.values(s.franchises).filter((x) => x.ownerId === st.id && !x.films.some((id) => s.active.includes(id)) && !activeFilms(s).some((y) => y.franchiseId === x.id));
  const ripe = mine.filter((x) => s.week - x.lastRelease > 40 && (x.popularity > 30 || x.fatigue < 15));
  const series = ripe.length ? rng.weighted(ripe, (x) => Math.max(0.1, x.popularity - x.fatigue * 0.75) ** 1.5) : null;
  const appetite = series ? clamp((series.popularity - series.fatigue * 0.7) / 105, 0.02, 0.85) * (ai.taste > 0.7 ? 0.35 : 1) : 0;
  if (series && total > 6e6 && rng.chance(appetite)) {
    const options = modesFor(s, series);
    const mode = rng.weighted(options, (m) => ({ sequel: series.concluded ? 0.2 : 6, prequel: 0.8, spinoff: 1.4, crossover: series.popularity > 65 ? 0.8 : 0, reboot: series.fatigue > 55 || s.week - series.lastRelease > 52 * 6 ? 4 : 0.05, finale: series.fatigue > 45 ? 1.6 : 0.1, standalone: 0.4 })[m]);
    const c = franchiseConcept(s, rng, series, mode);
    total = Math.max(total, Math.min(purse * 0.35, 25e6 + series.popularity * 1.5e6));
    c.scope = scopeFor(total, rng);
    f = createFilm(s, st.id, c);
    if (series.popularity > 45) news(s, { kind: 'franchise', text: `${st.name} is developing ${f.title}.`, filmId: f.id, studioId: st.id, franchiseId: series.id, weight: 1 });
  } else {
    const g = chooseGenre(s, st, rng);
    const props = availableProperties(s).filter((p) => p.genre === g && p.ask < total * 0.12);
    if (props.length && rng.chance(0.4)) f = developProperty(s, rng, rng.weighted(props, (p) => Math.exp((p.reader - 55) / 12 + p.following / 40)), st.id, props[0]!.ask);
    else f = createFilm(s, st.id, generateConcept(s, rng, { genre: g, theme: chooseTheme(s, g, st, rng), scope: scopeFor(total, rng), source: 'original' }));
    if (f.scope !== scopeFor(total, rng) && f.script.drafts > 0) total = Math.max(total, productionNeeds(f).physical);
  }
  const need = productionNeeds(f);
  // Split the money between the screen and the names.
  const starShare = clamp(rng.normal(0.24 + (1 - ai.taste) * 0.06, 0.07), 0.08, 0.45);
  const below = total * (1 - starShare);
  const k = clamp(below / (need.physical + need.post), 0.45, 1.7);
  f.budget = { physical: roundMoney(need.physical * k), post: roundMoney(need.post * k), contingency: roundMoney((need.physical + need.post) * k * 0.08) };
  f.castStrategy = rng.weighted(['balanced', 'craft', 'stars', 'discovery'] as const, (x) => ({ balanced: 4, craft: 1 + ai.taste * 4, stars: 3 * (1 - ai.taste) + (total > 60e6 ? 1.5 : 0), discovery: total < 12e6 ? 2 : 0.4 })[x]);
  f.delegate = { casting: true, production: true, release: true };
  f.purse = total * starShare;
  recalcPlan(s, f);
  return f;
}
const scopeFor = (total: number, rng: Rng): Scope => (total < 7e6 ? 'contained' : total < 24e6 ? (rng.chance(0.3) ? 'contained' : 'moderate') : total < 62e6 ? 'moderate' : total < 95e6 ? (rng.chance(0.5) ? 'moderate' : 'epic') : 'epic');

// ---------------------------------------------------------------- packaging, shared by AI studios and the player's delegated casting

export const IMPORTANCE_SHARE = { lead: 1, supporting: 0.32, minor: 0.08 } as const;

/** One week of casting effort. Returns true when director and every named role are filled. */
export function castStep(s: GameState, f: Film, purse: number, skill: number, opts: { includeDirector: boolean } = { includeDirector: true }): boolean {
  const window = shootWindow(f);
  const people = shootPeople(s, f);
  const taken = new Set(people.map((p) => p.t.id));
  const spent = sum(f.characters.map((c) => c.salary)) + f.directorFee;
  const open = missingRoles(f);
  let units = f.directorId === null ? 0.9 : 0;
  for (const c of open) units += IMPORTANCE_SHARE[c.importance];
  let left = Math.max(purse * 0.05, purse - spent);
  if (f.directorId === null && opts.includeDirector) {
    const hit = autoHire(s, f, 'director', null, { cap: Math.max(20_000, (left * 0.9) / units) * 1.15, strategy: f.castStrategy === 'stars' ? 'balanced' : f.castStrategy, skill, window });
    if (!hit) return false;
    sign(s, f, hit.t, null, hit.fee);
    left -= hit.fee;
    units -= 0.9;
  }
  let budget = 3;
  for (const c of open.sort((a, b) => IMPORTANCE_SHARE[b.importance] - IMPORTANCE_SHARE[a.importance])) {
    if (budget-- <= 0) return false;
    const share = IMPORTANCE_SHARE[c.importance];
    const cap = Math.max(4_000, (left * share) / Math.max(share, units)) * 1.2;
    const hit = autoHire(s, f, 'actor', c, { cap, strategy: f.castStrategy, skill, window, avoid: taken });
    if (!hit) {
      loosen(c);
      continue;
    }
    sign(s, f, hit.t, c, hit.fee);
    taken.add(hit.t.id);
    left -= hit.fee;
    units -= share;
  }
  return missingRoles(f).length === 0 && f.directorId !== null;
}
/** A role nobody will take gets rewritten a little wider. */
function loosen(c: Character): void {
  if (c.originId !== null) return;
  c.ageMin = Math.max(16, c.ageMin - 2);
  c.ageMax += 2;
}

export function hireWriter(s: GameState, f: Film, cap: number, skill: number): boolean {
  const hit = autoHire(s, f, 'writer', null, { cap, strategy: f.castStrategy === 'stars' ? 'balanced' : f.castStrategy, skill, window: [s.week, s.week + 14] });
  if (!hit) return false;
  startWriting(s, f, hit.t, hit.fee);
  return true;
}

export function cancelFilm(s: GameState, f: Film): void {
  for (const p of shootPeople(s, f)) release(s, f, p.characterId);
  const w = f.script.writerId !== null ? s.talent[f.script.writerId] : undefined;
  if (w) w.bookings = w.bookings.filter((b) => b.filmId !== f.id);
  f.conflicts = [];
  f.stage = 'abandoned';
  s.decisions = s.decisions.filter((d) => d.filmId !== f.id);
  deactivate(s, f);
}

function packageAi(s: GameState, st: Studio, f: Film, rng: Rng): void {
  const age = s.week - f.created;
  if (f.script.quality < 52 && f.script.drafts < 3 && f.directorId === null && rng.chance(0.45) && f.script.writerId !== null && s.talent[f.script.writerId]!.retired === null) {
    if (st.cash > revisionCost(f) * 4) return void startRevision(s, f);
  }
  if (f.plan.start < s.week + 3 || (shootPeople(s, f).length === 0 && f.plan.start < s.week + f.plan.preWeeks)) {
    const start = s.week + Math.max(4, f.plan.preWeeks);
    if (!moveShoot(s, f, start).ok) for (const p of shootPeople(s, f)) if (p.t.bookings.some((b) => b.filmId !== f.id && b.start < start + f.plan.shootWeeks && b.end > start)) release(s, f, p.characterId);
    if (f.plan.start < start) moveShoot(s, f, start);
  }
  const purse = f.purse * (1 + Math.max(0, age - 24) * 0.015);
  if (castStep(s, f, purse, st.ai!.skill)) {
    if (st.cash + creditLimit(s, st) * 0.5 < (f.budget.physical + f.budget.post) * 0.35) {
      if (age > 60) cancelFilm(s, f);
      return;
    }
    beginPreproduction(s, f);
    if (f.budget.physical > 30e6 || f.franchiseId) {
      const done = f.plan.start + f.plan.shootWeeks + f.plan.postWeeks;
      announce(s, f, pickReleaseWeek(s, f, done + 8, 22, st.ai!.skill, rng));
      if (f.budget.physical > 90e6) news(s, { kind: 'release', text: `${st.name} plants a flag: ${f.title} is dated.`, filmId: f.id, studioId: st.id, weight: 1 });
    }
  } else if (age > 85) cancelFilm(s, f);
}

// ---------------------------------------------------------------- release

/** Distribution, date and campaign for a finished film, decided by an AI studio or by the player's delegate. */
export function autoRelease(s: GameState, st: Studio, f: Film, rng: Rng): 'dated' | 'digital' {
  const skill = st.ai?.skill ?? BAL.difficulty[s.difficulty].aiSkill;
  const lean = st.ai?.marketingLean ?? 1;
  refreshInterest(s, f);
  let spendPlan = 0;
  if (st.distributorId !== null) {
    const plan = planRelease(s, f, ALL, Math.max(3e5, Math.min(170e6, st.cash * 0.45 + creditLimit(s, st) * 0.3)), Math.exp(rng.normal(0, 0.22 * (1.3 - skill))) * lean);
    if (plan.receipts < 0.5e6 || plan.receipts < plan.marketing * 1.05) return goDigital(s, f);
    spendPlan = plan.marketing;
    ensureDate(s, st, f, rng, leadWeeks(spendPlan) + 2);
    f.release!.selfReleased = ALL.slice();
  } else {
    // Offers already on the player's desk stand. A delegate works from those before looking for new ones.
    const standing = s.distributionOffers.filter((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final'));
    const bids = standing.length ? standing : bidsFor(s, f, rng);
    let best = null as (typeof bids)[number] | null;
    let v = 0;
    for (const b of bids) {
      const x = expectedProducerNet(s, f, b.terms);
      const e = (x.net + expectedHome(f, x.gross, x.receipts, b.terms)) * Math.exp(rng.normal(0, 0.25)) + b.terms.minimumGuarantee * 0.6;
      if (e > v) [v, best] = [e, b];
    }
    const flat = digitalValue(s, f);
    if (best && v > flat * 0.9) {
      acceptDistribution(s, best);
      spendPlan = best.terms.marketing;
      ensureDate(s, st, f, rng, leadWeeks(spendPlan) + 2);
    } else {
      const plan = planRelease(s, f, [0], Math.max(6e4, Math.min(st.cash * 0.2, 2.5e6 + f.budget.physical * 0.25)), 0.9);
      if (plan.receipts - plan.marketing + expectedHome(f, plan.receipts / REGIONS[0]!.distributorShare, plan.receipts, null) > flat && plan.receipts > 1e5) {
        spendPlan = plan.marketing;
        ensureDate(s, st, f, rng, leadWeeks(spendPlan) + 2);
        f.release!.selfReleased = [0];
      } else return goDigital(s, f);
    }
  }
  const covered = ALL.filter((r) => f.release!.selfReleased.includes(r) || f.deals.some((d) => d.regions.includes(r)));
  f.campaign = makeCampaign(s, f, spendPlan, covered, f.release!.week - s.week);
  f.stage = 'scheduled';
  return 'dated';
}
function ensureDate(s: GameState, st: Studio, f: Film, rng: Rng, lead: number): void {
  const min = s.week + lead;
  if (f.release && f.release.week >= min) return;
  announce(s, f, pickReleaseWeek(s, f, min, f.budget.physical > 30e6 ? 22 : 16, st.ai?.skill ?? 0.9, rng));
}
export function goDigital(s: GameState, f: Film): 'digital' {
  const v = digitalValue(s, f);
  f.release = null;
  f.digitalOnly = true;
  f.reception!.audience = Math.round(clamp(6.35 + (f.craft!.crowd - 65) / 8.4, 1.2, 9.4) * 10) / 10;
  f.reception!.fans = Math.round(clamp(3.05 + (f.craft!.total - 63) / 12, 0.6, 4.8) * 10) / 10;
  f.reception!.votes = 400 + Math.round(v / 900);
  f.reception!.fanVotes = 200 + Math.round(v / 2500);
  receive(s, f, v, 'ancillary', 'Digital licence');
  toLibrary(s, f);
  f.library!.total = Math.round(v * 0.15);
  return 'digital';
}

/** Rivals watch the calendar and get out of the way, or decide not to. */
function reconsiderDate(s: GameState, st: Studio, f: Film, rng: Rng): void {
  const rel = f.release!;
  const until = rel.week - s.week;
  if (until < 9 || until > 40 || rel.moves > 1 || !rng.chance(0.05)) return;
  const rival = activeFilms(s).find((g) => g.id !== f.id && g.release?.week === rel.week && g.budget.physical > f.budget.physical * 0.8 && (g.genre === f.genre || g.theme === f.theme || g.franchiseId !== null));
  if (!rival || rng.chance(0.4 * st.ai!.risk + 0.2)) return;
  const next = pickReleaseWeek(s, f, Math.max(s.week + 8, rel.week - 5), 16, st.ai!.skill, rng);
  if (next === rel.week) return;
  announce(s, f, next);
  if (f.campaign) f.campaign.startWeek = Math.max(s.week, next - leadWeeks(f.campaign.budget));
  news(s, { kind: 'release', text: `${st.name} moves ${f.title} out of the way of ${rival.title}.`, filmId: f.id, studioId: st.id, weight: 2 });
}

// ---------------------------------------------------------------- the weekly routine

export function stepStudio(s: GameState, st: Studio): void {
  const ai = st.ai!;
  const rng = rngFor(s, 'ai');
  const mine = activeFilms(s).filter((f) => f.studioId === st.id);
  const developing = mine.filter((f) => ['concept', 'writing', 'packaging', 'preproduction', 'shooting', 'post', 'finished'].includes(f.stage));
  const target = ai.slate * BAL.ai.projectOverlap;
  const committed = sum(developing.map((f) => Math.max(0, f.budget.physical + f.budget.post - filmCost(f))));
  const healthy = st.cash + creditLimit(s, st) * 0.4 > committed * 0.55;
  if (developing.length < target && s.week >= ai.nextProject && healthy) {
    originate(s, st);
    ai.nextProject = s.week + Math.max(1, Math.round((52 / ai.slate) * rng.range(0.5, 1.2)));
  }
  for (const f of mine) {
    if (f.stage === 'concept') {
      const cap = Math.max(35_000, (f.budget.physical + f.purse) * 0.09);
      if (!hireWriter(s, f, cap, ai.skill) && s.week - f.created > 20) cancelFilm(s, f);
    } else if (f.stage === 'packaging') packageAi(s, st, f, rng);
    else if (f.stage === 'preproduction') {
      if (f.conflicts.length) for (const c of f.conflicts.slice()) resolveConflict(s, f, c.talentId, c.freeFrom - f.plan.start <= 5 ? 'wait' : 'recast');
      if (missingRoles(f).length || f.directorId === null) {
        const before = sum(f.characters.map((c) => c.salary)) + f.directorFee;
        castStep(s, f, Math.max(f.castPromise * 1.15, before * 1.2), ai.skill);
        f.castPromise = Math.max(f.costs.talent, sum(f.characters.map((c) => c.salary)) + f.directorFee);
      }
    } else if (f.stage === 'finished' && f.screened !== null) autoRelease(s, st, f, rng);
    else if (f.stage === 'scheduled') reconsiderDate(s, st, f, rng);
  }
}

/** Everything that must be true by opening day, for any film with a date. */
export function prepareRelease(s: GameState, f: Film, rng: Rng): void {
  const rel = f.release!;
  if (rel.week - s.week === 4 || (rel.week - s.week < 4 && rel.bookings.length === 0)) {
    const auto = !s.studios[f.studioId]!.isPlayer || f.delegate.release;
    if (auto) {
      const filled = autoBook(s, f, rng);
      // Shut out by a crowded calendar: a sensible studio waits rather than open on scraps.
      if (filled < 0.4 && rel.moves < 4 && !s.studios[f.studioId]!.isPlayer) {
        rel.bookings = [];
        rel.promised.fill(0);
        announce(s, f, pickReleaseWeek(s, f, s.week + 6, 10, 0.95, rng));
      }
    }
    else {
      const own = rel.selfReleased;
      rel.selfReleased = [];
      autoBook(s, f, rng); // only the territories held by distributors
      rel.selfReleased = own;
    }
  }
}
