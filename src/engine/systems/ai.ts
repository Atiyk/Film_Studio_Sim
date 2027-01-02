import { hands, jobCode, setModes } from './authority';
import { noteFirsts } from './feats';
import { line } from '../config/lines';
import { BAL } from '../config/balance';
import { DIGITAL_BUYERS } from '../config/digital';
import { reportedBudget } from '../insight/market';
import { GENRE_DEFS, GENRES, type Genre } from '../config/genres';
import { REGIONS } from '../config/regions';
import type { Scope } from '../config/story';
import { GENRE_THEMES, themeIndex } from '../config/themes';
import { THEME_DEMAND } from '../config/demand';
import { activeFilms, bumpRel, creditLimit, filmCost, news, productionCost, receive, rngFor, spend, sum } from '../core';
import { generateConcept } from '../gen/concept';
import { clamp, type Rng } from '../rng';
import type { Character, DistributionOffer, Film, Franchise, GameState, Property, ReleaseStyle, Studio } from '../types';
import { fridayLabel, weekOfYear } from '../config/calendar';
import { autoHire, release, shootPeople, shootWindow, sign } from './casting';
import { pickDirection } from './direction';
import { createFilm, deactivate } from './film';
import { supplyGap, trackRecord } from './brand';
import { genreIdx, productionNeeds, roundMoney, usable } from './filmmath';
import { bidAsOffer, closeListing, showToPlayer } from './filmMarket';
import { franchiseConcept, modesFor, tiring } from './franchise';
import { envy } from './follow';
import { partOf } from './series';
import { linkChapter, nextChapter } from './roadmap';
import { noteRatings } from './reception';
import { effect } from './departments';
import { tell } from './inbox';
import { acceptDistribution, announce, autoBook, bestFormat, bidsFor, expectedProducerNet, pickReleaseWeek, planRelease, scoreWeek, settleWeek } from './distribution';
import { dealFor, jointCampaign, leadWeeks, refreshInterest } from './marketing';
import { approved } from './approval';
import { campaignFrom, campaignRoom, planBrief } from './brief';
import { raise, standsStill } from './impasse';
import { availableProperties, developProperty } from './properties';
import { ask, beginPreproduction, missingRoles, money, moveShoot, recalcPlan, resolveConflict, revisionCost, startRevision, startWriting } from './production';
import { arriveHome, digitalValue, expectOf, hoped, noteBuy, premiereOffers, watchers } from './digital';
import { expectedHome, toLibrary } from './results';
import { honour, standing } from './attached';
import { appraise, forHome, season, type Sketch } from './slate';
import { exposure } from './budget';
import { pending, rivalSends } from './festivals';
import { confidence } from './rivals';
import { crowdedSlate, playOf } from './playbook';


const ALL = REGIONS.map((_, r) => r);

// ---------------------------------------------------------------- originating

function chooseGenre(s: GameState, st: Studio, rng: Rng): Genre {
  const ai = st.ai!;
  const play = playOf(st);
  return rng.weighted(GENRES, (g) => {
    const i = genreIdx(g);
    // Identity first, then a noisy reading of the market. Chasing a trend is how trends get crowded.
    const read = s.market.genre[i]! + rng.normal(0, 0.12 * (1.3 - ai.skill) * BAL.rivalry[s.difficulty].read);
    // What it has done well with, and whether the calendar already has plenty of the same. Better-run companies look harder at both.
    return ai.genreBias[i]! * Math.exp((read - 1) * 3.4 + supplyGap(s, i) * (0.25 + ai.skill * 0.35) * play.gap + trackRecord(s, st, i) * (0.45 + confidence(s, st) * 0.35) * play.record - crowdedSlate(s, st, g) * 1.6 + envy(s, st, g, null) * 0.45) * (0.75 + st.identity.genre[i]! * 0.6);
  });
}
function chooseTheme(s: GameState, g: Genre, st: Studio, rng: Rng): string {
  return rng.weighted(GENRE_THEMES[g]!, (t) => Math.exp((s.market.theme[themeIndex[t]!]! - 1) * 2.6 + (s.market.comboHeat[`${g}|${t}`] ?? 0) * 5 - (s.market.comboLoad[`${g}|${t}`] ?? 0) * 0.35 + envy(s, st, g, t) * 1.1) * (1 + (st.identity.theme[t] ?? 0)) * (st.ai!.themes.includes(t) ? 2.4 : 1) * (THEME_DEMAND[t] ?? 1));
}

export function originate(s: GameState, st: Studio): Film | null {
  const rng = rngFor(s, 'ai');
  const ai = st.ai!;
  const purse = Math.max(0, st.cash + creditLimit(s, st) * 0.3);
  // A run of films that paid makes a company willing to put more of its own money behind one idea. The money still has to be there.
  const sure = confidence(s, st);
  const stake = (0.14 + ai.risk * 0.22) * (1 + sure * 0.2);
  const play = playOf(st);
  // Results that paid earn a company one film well above its usual size now and then. How often it reaches for that is what kind of company it is.
  const bold = rng.chance(play.reach * clamp(sure, 0, 1)) ? Math.log(1.7) : 0;
  let total = Math.exp(rng.normal(ai.budgetMu + sure * 0.08 + bold, ai.budgetSigma));
  total = Math.min(clamp(total, ai.range[0], ai.range[1] * (bold ? 1.5 : 1)), purse * stake);
  if (total < 0.6e6) return null;
  const year = season(s, st);
  let f: Film;
  const mine = Object.values(s.franchises).filter((x) => x.ownerId === st.id && !x.films.some((id) => s.active.includes(id)) && !activeFilms(s).some((y) => partOf(y, x.id)));
  const ripe = mine.filter((x) => !x.rest && s.week - x.lastRelease > 40 && (x.popularity > 30 || x.fatigue < 15));
  // A well-run company lets a series rest until people want it again.
  const ready = (x: Franchise) => clamp(0.4 + (x.hunger - 30) / 45, 0.3, 1.15) ** (ai.skill * 1.2);
  const series = ripe.length ? rng.weighted(ripe, (x) => Math.max(0.1, x.popularity - x.fatigue * 0.75) ** 1.5) : null;
  const appetite = series ? clamp(((series.popularity - series.fatigue * 0.7) / 105) * ready(series), 0.02, 0.85) * (ai.taste > 0.7 ? 0.35 : 1) : 0;
  // A chapter already on a roadmap comes first; otherwise the series has to earn its next film.
  const planned = ripe.map((x) => nextChapter(s, x)).find((x) => x !== undefined) ?? null;
  const pick = planned ? s.franchises[planned.franchiseId]! : series;
  if (pick && total > 2e6 && (planned || rng.chance(Math.min(0.95, appetite * (0.75 + ai.series) * play.series)))) {
    const series = pick;
    const options = modesFor(s, series);
    const mode = planned && options.includes(planned.mode) ? planned.mode : rng.weighted(options, (m) => ({ sequel: series.concluded ? 0.2 : 6, prequel: 0.8, spinoff: 1.4, crossover: series.popularity > 65 ? 0.8 : 0, generation: tiring(s, series) ? 1.6 : 0.15, reboot: series.fatigue > 55 || s.week - series.lastRelease > 52 * 6 ? 4 : 0.05, finale: series.fatigue > 45 ? 1.6 : 0.1, standalone: 0.4 })[m]);
    const c = franchiseConcept(s, rng, series, mode);
    total = Math.max(total, Math.min(purse * 0.35, ai.range[1] * 1.1, Math.exp(ai.budgetMu) * (0.6 + series.popularity / 60)), breakout(s, series, purse));
    c.scope = scopeFor(total / screenCost(c.genre), rng);
    if (planned) c.title = planned.title;
    f = createFilm(s, st.id, c);
    if (planned) linkChapter(planned, f);
    if (series.popularity > 45) news(s, { kind: 'franchise', text: line(s, 'sequel', f.id, { film: f.title, studio: st.name }), filmId: f.id, studioId: st.id, franchiseId: series.id, weight: 1 });
  } else {
    // Several ideas are on the table at once. The company compares what each might bring back with what it would cost, and passes on all of them when none adds up.
    const table: Sketch[] = Array.from({ length: (ai.skill > 0.8 ? 4 : 3) + (sure > 0.6 ? 1 : 0) + BAL.rivalry[s.difficulty].ideas }, () => {
      const genre = chooseGenre(s, st, rng);
      const size = genre === 'documentary' ? Math.max(0.4e6, total * 0.35) : Math.max(0.6e6, total * Math.exp(rng.normal(0, 0.3)));
      return { genre, theme: chooseTheme(s, genre, st, rng), total: Math.min(size, purse * stake, ai.range[1] * (bold ? 1.5 : 1)), scope: scopeFor(size / screenCost(genre), rng) };
    });
    const seen = table.map((k) => appraise(s, st, k, rng));
    const best = Math.max(...seen);
    if (best < BAL.slate.least && year.begun > 0) return null;
    const chosen = rng.weighted(table, (k) => Math.exp(((seen[table.indexOf(k)]! - best) * BAL.slate.reason) / Math.max(0.2, 1.3 - ai.skill)));
    total = chosen.total;
    const g = chosen.genre;
    const props = availableProperties(s).filter((p) => p.genre === g && p.ask < total * 0.12);
    if (props.length && rng.chance(0.1 + ai.adapt * 0.75)) f = developProperty(s, rng, rng.weighted(props, (p) => Math.exp((p.reader - 55) / 12 + p.following / 40)), st.id, props[0]!.ask);
    else f = createFilm(s, st.id, generateConcept(s, rng, { blend: true, genre: g, theme: chosen.theme, scope: chosen.scope, source: 'original', ...(DRAWN.includes(g) && total > 3e6 && rng.chance(ai.animation) ? { format: 'animation' as const } : {}) }));
    f.homeFirst = f.scope === 'contained' && forHome(s, chosen, play.home);
    if (f.scope !== chosen.scope && f.script.drafts > 0) total = Math.max(total, productionNeeds(f).physical);
  }
  return outfit(s, st, f, total, rng);
}
/**
 * What a series that came out of nowhere can carry. A small company with one enormous film can make the next chapter at the size its audience expects, as long as the
 * money is there, and is not held to the budgets it used to make.
 */
function breakout(s: GameState, fr: Franchise, purse: number): number {
  const last = s.films[fr.films.at(-1) ?? -1];
  if (!last || sum(last.gross) < 60e6 || fr.popularity < 45) return 0;
  return Math.min(purse * 0.35, sum(last.gross) * 0.2, filmCost(last) * 3);
}
/** Another company buys a finished script or a story outright and puts it on its own slate. */
export function adoptScript(s: GameState, st: Studio, p: Property, price: number): Film {
  const rng = rngFor(s, 'ai');
  const f = developProperty(s, rng, p, st.id, price);
  const need = productionNeeds(f);
  return outfit(s, st, f, clamp(Math.exp(st.ai!.budgetMu), (need.physical + need.post) * 1.1, (need.physical + need.post) * 1.8), rng);
}
/** Gives a new project its money, its direction and its people's jobs, and counts it in the year's plan. */
function outfit(s: GameState, st: Studio, f: Film, total: number, rng: Rng): Film {
  const ai = st.ai!;
  const year = season(s, st);
  let need = productionNeeds(f);
  // Split the money between the screen and the names.
  const starShare = clamp(rng.normal(0.24 + (1 - ai.taste) * 0.06, 0.07), 0.08, 0.45);
  const below = total * (1 - starShare);
  // A film nobody could pay for properly is made smaller, or given a little more, before anyone is hired.
  if (below < (need.physical + need.post) * 0.8 && f.scope !== 'contained' && !f.franchiseId) {
    f.scope = f.scope === 'epic' ? 'moderate' : 'contained';
    need = productionNeeds(f);
  }
  const short = (need.physical + need.post) * 0.85;
  const k = clamp((below < short ? Math.min(short, below * 1.3) : below) / (need.physical + need.post), 0.45, usable(f) / (need.physical + need.post));
  f.direction = pickDirection(st, f, rng);
  f.budget = { physical: roundMoney(need.physical * k), post: roundMoney(need.post * k), contingency: roundMoney((need.physical + need.post) * k * 0.08) };
  const lean = playOf(st).cast;
  f.castStrategy = rng.weighted(['balanced', 'craft', 'stars', 'discovery'] as const, (x) => lean[x] * ({ balanced: 4, craft: 1 + ai.taste * 4, stars: 3 * (1 - ai.taste) + (total > 60e6 ? 1.5 : 0), discovery: total < 12e6 ? 2 : 0.4 })[x]);
  f.purse = total * starShare;
  recalcPlan(s, f);
  const from = Object.values(s.properties).find((p) => p.ownerId === st.id && p.id === f.art && p.attached.length > 0);
  if (from) honour(s, f, from);
  year.begun++;
  year.spent += Math.round(total);
  return f;
}
/** Genres that studios animate. */
const DRAWN: Genre[] = ['comedy', 'action', 'scifi', 'musical', 'drama'];
/** A space film and a chamber drama of the same size do not cost the same, so the same money buys a different scale. */
const screenCost = (g: Genre) => 0.45 + GENRE_DEFS[g].cost * 0.55;
const scopeFor = (total: number, rng: Rng): Scope => (total < 12e6 ? 'contained' : total < 28e6 ? (rng.chance(0.5) ? 'contained' : 'moderate') : total < 62e6 ? 'moderate' : total < 95e6 ? (rng.chance(0.5) ? 'moderate' : 'epic') : 'epic');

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
  // Once production has begun, a replacement has to fit what is left of the approved budget.
  const room = () => (f.stage === 'preproduction' ? exposure(f).room : Infinity);
  if (f.directorId === null && opts.includeDirector) {
    // A director the player brought to the film is asked first. The team looks elsewhere only if that comes to nothing.
    const asked = s.studios[f.studioId]!.isPlayer ? f.attached.filter((a) => a.role === 'director' && standing(s, a) !== 'gone').map((a) => s.talent[a.talentId]!) : [];
    const part = (left * 0.9) / units;
    // They are worth stretching for, as long as there is money left for a cast.
    const first = asked.length ? autoHire(s, f, 'director', null, { cap: Math.min(room(), Math.max(20_000, Math.min(left, part * 1.5))), strategy: f.castStrategy, skill, window, pool: asked }) : null;
    const hit = first ?? autoHire(s, f, 'director', null, { cap: Math.min(room(), Math.max(20_000, part) * 1.15), strategy: f.castStrategy === 'stars' ? 'balanced' : f.castStrategy, skill, window });
    if (!hit) return false;
    sign(s, f, hit.t, null, hit.fee);
    left -= hit.fee;
    units -= 0.9;
  }
  let budget = 3;
  for (const c of open.sort((a, b) => IMPORTANCE_SHARE[b.importance] - IMPORTANCE_SHARE[a.importance])) {
    if (budget-- <= 0) return false;
    const share = IMPORTANCE_SHARE[c.importance];
    const cap = Math.min(room(), Math.max(4_000, (left * share) / Math.max(share, units)) * 1.2);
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
  // A producer living film to film cannot afford a weak script. A major with a slate to fill sometimes shoots one.
  if (f.script.quality < (st.distributorId === null ? 62 : 54) + BAL.rivalry[s.difficulty].polish && f.script.drafts < 3 && f.directorId === null && rng.chance(0.45) && f.script.writerId !== null && s.talent[f.script.writerId]!.retired === null) {
    if (st.cash > revisionCost(f) * 4) return void startRevision(s, f);
  }
  if (f.plan.start < s.week + 3 || (shootPeople(s, f).length === 0 && f.plan.start < s.week + f.plan.preWeeks)) {
    const start = s.week + Math.max(4, f.plan.preWeeks);
    if (!moveShoot(s, f, start).ok) for (const p of shootPeople(s, f)) if (p.t.bookings.some((b) => b.filmId !== f.id && b.start < start + f.plan.shootWeeks && b.end > start)) release(s, f, p.characterId);
    if (f.plan.start < start) moveShoot(s, f, start);
  }
  const purse = f.purse * (1 + Math.max(0, age - 24) * 0.015);
  if (castStep(s, f, purse, st.ai!.skill * BAL.rivalry[s.difficulty].judge)) {
    if (st.cash + creditLimit(s, st) * 0.5 < (f.budget.physical + f.budget.post) * 0.35) {
      if (age > 60) cancelFilm(s, f);
      return;
    }
    beginPreproduction(s, f);
    if (f.budget.physical > 30e6 || f.franchiseId) {
      const done = f.plan.start + f.plan.shootWeeks + f.plan.postWeeks;
      announce(s, f, pickReleaseWeek(s, f, done + 8, 22, st.ai!.skill, rng));
      if (f.budget.physical > 90e6) news(s, { kind: 'release', text: line(s, 'dated', f.id, { film: f.title, studio: st.name }), filmId: f.id, studioId: st.id, weight: 1 });
    }
  } else if (age > 85) cancelFilm(s, f);
}

// ---------------------------------------------------------------- release

/** Distribution, date and campaign for a finished film, decided by an AI studio or by the player's delegate. `theatres`: the owner has said it must open, so the best route is taken even if a digital sale looks better. */
export function autoRelease(s: GameState, st: Studio, f: Film, rng: Rng, theatres = false): 'dated' | 'digital' | 'waiting' {
  if (s.decisions.some((d) => (d.kind === 'digital' || d.kind === 'plan' || d.kind === 'impasse') && d.filmId === f.id)) return 'waiting';
  // It has been round everybody once. Asking them all again would change nothing.
  if (st.isPlayer && !theatres && standsStill(s, f)) return 'waiting';
  // A festival has it, or is about to say whether it wants it. Nobody sells it before then.
  if (pending(f) && !f.release) return 'waiting';
  if (st.ai && f.screened !== null && s.week - f.screened < 3 && rivalSends(s, st, f)) return 'waiting';
  const skill = st.ai?.skill ?? 0.84 + effect(s, st.id, 'distribution', 'delegate') * 0.66;
  const lean = st.ai?.marketingLean ?? 1;
  refreshInterest(s, f);
  // Producers without a distributor of their own show the film around before they decide.
  if (st.ai && showToPlayer(s, st, f)) return 'waiting';
  const style = STYLES[f.releaseStyle];
  let route: Route;
  // What the player approved is all there is. With no figure yet, the team may work out what it would ask for, and spends none of it before a yes.
  const limit = st.isPlayer && f.brief.budget !== null ? campaignRoom(f) : Infinity;
  if (st.distributorId !== null) {
    f.releaseType = bestFormat(s, f, ALL, Math.min(limit, 40e6));
    const plan = planRelease(s, f, ALL, Math.min(limit, Math.max(3e5, Math.min(170e6, st.cash * 0.45 + creditLimit(s, st) * 0.3))), Math.exp(rng.normal(0, 0.22 * (1.3 - skill))) * lean * style.push);
    if (st.ai && f.homeFirst && !theatres) {
      const flat = digitalValue(s, f);
      if (flat > productionCost(f) * 0.6 && plan.receipts - plan.marketing < flat * 1.35) return skipTheatres(s, f, 'meant');
    }
    if (!theatres && (plan.receipts < (f.scope === 'contained' ? 0.2e6 : 0.5e6) || plan.receipts < plan.marketing * 1.05)) return skipTheatres(s, f, plan.receipts < 0.2e6 ? 'unwanted' : 'paid');
    route = { deals: [], spend: Math.min(limit, plan.marketing * (st.isPlayer ? style.spend : 1)), regions: ALL.slice(), format: f.releaseType };
    if (st.isPlayer && mustAsk(s, f, route)) return askPlan(s, f, route);
    commitRoute(s, st, f, rng, route);
    // A company based abroad that has something good often lets its own audience see it first, and arrives in North America with a story to tell.
    if (st.ai && st.home !== 0 && f.releaseType !== 'event' && f.budget.physical < 60e6 && f.reception!.critics >= 66 && rng.chance(0.5)) f.release!.wait[0] = rng.int(4, 8);
  } else {
    // Offers already on the player's desk stand. A delegate works from those before looking for new ones.
    // A plan that waits for the owner is read next week, so an offer in its last week is no use to it.
    const standing = s.distributionOffers.filter((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final') && (hands(s, f, 'release') || o.expires > s.week));
    const bids = standing.length ? standing : bidsFor(s, f, rng);
    const mine = st.ai ? bidAsOffer(s, f) : null;
    if (mine) bids.push(mine);
    // Rivals misread an offer by about a quarter. The player's team does better or worse than that with its Distribution department.
    const misread = st.ai ? 0.25 : clamp(0.5 - (skill - 0.84) * 2.2, 0.15, 0.5);
    const read = bids.map((b) => {
      const x = expectedProducerNet(s, f, b.terms);
      return { b, e: (x.net + expectedHome(f, x.gross, x.receipts, b.terms)) * Math.exp(rng.normal(0, misread)) + b.terms.minimumGuarantee * 0.6 };
    });
    // One company for everything, or one for home and another abroad, whichever leaves more. Two contracts never cover the same place.
    let best: DistributionOffer[] = [];
    let v = 0;
    for (const x of read) {
      const other = read.filter((y) => y !== x && y.e > 0 && !y.b.terms.regions.some((r) => x.b.terms.regions.includes(r))).sort((a, b) => b.e - a.e)[0];
      const e = x.e + (other?.e ?? 0);
      if (x.e > 0 && e > v) [v, best] = [e, other ? [x.b, other.b] : [x.b]];
    }
    const flat = digitalValue(s, f);
    // Made for home, and a service wants it at a price that pays for it. Theatres get it only when somebody there wants it more.
    if (st.ai && f.homeFirst && !theatres && flat > productionCost(f) * 0.6 && v < flat * 1.35) return skipTheatres(s, f, 'meant', bids);
    // Theatres are the only place a small film can become a big one. Makers who know they have something hold out for them.
    // A film critics love is worth more to its makers on a screen than in a catalogue, and serious producers accept less money for that.
    // A rival's makers know what they have. The player's team knows what the player does: the reviews, and a test audience if there was one.
    const sense = st.ai ? f.craft!.crowd : 62 + (f.reception!.critics - 58) * 0.2 + sum((f.test?.notes ?? []).map((n) => (n.good ? 1 : -1.5)));
    const faith = 0.9 - clamp((sense - 62) / 12, 0, 1) * 0.45 - (['drama', 'documentary'].includes(f.genre) ? clamp((f.reception!.critics - 66) / 20, 0, 1) * 0.3 * (st.ai?.taste ?? 0.5) : 0);
    if (best.length && (theatres || v > flat * faith)) {
      for (const b of best) if (st.isPlayer && !s.distributionOffers.includes(b)) s.distributionOffers.push(b);
      route = { deals: best, spend: 0, regions: [], format: best[0]!.terms.format };
    } else {
      const most = Math.min(limit, Math.max(6e4, Math.min(st.cash * 0.2, 2.5e6 + f.budget.physical * 0.25)));
      f.releaseType = bestFormat(s, f, [0], most);
      const plan = planRelease(s, f, [0], most, 0.9);
      if (theatres || plan.receipts - plan.marketing + expectedHome(f, plan.receipts / REGIONS[0]!.distributorShare, plan.receipts, null) > flat * faith && plan.receipts > 1e5) {
        route = { deals: [], spend: plan.marketing, regions: [0], format: f.releaseType };
      } else return skipTheatres(s, f, bids.length || plan.receipts > plan.marketing ? 'paid' : 'unwanted', bids);
    }
    if (st.isPlayer && mustAsk(s, f, route)) {
      // The owner may want to choose, so everything that was bid goes on the desk with the plan.
      for (const b of bids) if (!s.distributionOffers.includes(b)) s.distributionOffers.push(b);
      return askPlan(s, f, route);
    }
    commitRoute(s, st, f, rng, route);
  }
  return 'dated';
}
/** One way out for a finished film: contracts to sign, or places to open it in and what to spend there. */
interface Route {
  deals: DistributionOffer[];
  spend: number;
  regions: number[];
  format: Film['releaseType'];
  /** The opening that was put to the player with the plan. */
  week?: number;
}
/** Signs, dates and starts the campaign. Everything a release commits happens here, once. */
function commitRoute(s: GameState, st: Studio, f: Film, rng: Rng, x: Route): void {
  const style = STYLES[f.releaseStyle];
  for (const o of x.deals) acceptDistribution(s, o);
  if (!x.deals.length) f.releaseType = x.format;
  const spendPlan = x.deals.length ? Math.max(...x.deals.map((o) => o.terms.marketing)) : x.spend;
  const aim = f.pencil;
  const boss = x.deals.find((o) => o.terms.timing === 'distributor' && o.terms.week !== undefined);
  ensureDate(s, st, f, rng, leadWeeks(spendPlan) + 2, boss ? settleWeek(s, f, boss.terms) : (aim ?? x.week));
  if (aim !== undefined && aim !== f.release!.week) tell(s, f, `${f.title} opens on ${fridayLabel(f.release!.week)}, not ${fridayLabel(aim)} as you had planned.`);
  if (!x.deals.length) f.release!.selfReleased = x.regions.slice();
  if (st.ai) closeListing(s, f);
  if (f.digitalWhy === 'unwanted') f.digitalWhy = null;
  const own = f.release!.selfReleased.filter((r) => !dealFor(f, r));
  // The player's team follows the brief it was given, on every route that leaves the campaign to the studio.
  f.campaign = st.isPlayer && own.length ? campaignFrom(s, f, planBrief(s, f, Math.min(x.spend, campaignRoom(f)), f.brief.split, f.brief)) : jointCampaign(s, f, own.length ? x.spend : 0, own, f.release!.week - s.week);
  if (style.abroad !== 1) tilt(f, style.abroad);
  f.stage = 'scheduled';
}
/**
 * A plan waits for a yes when the release is only the team's to advise on, when it spends money on advertising that nobody has approved, and when a contract
 * in it commits somebody to advertising a film the player has approved none for.
 */
const mustAsk = (s: GameState, f: Film, x: Route): boolean => !hands(s, f, 'release') || (x.deals.length ? approved(f) <= 0 : x.spend > 0 && f.brief.budget === null);
const FORMATS = ['wide', 'limited', 'platform', 'event'] as const;
const HOW: Record<Film['releaseType'], string> = { wide: 'Everywhere at once', limited: 'In selected theatres', platform: 'In a few theatres, and more if they fill', event: 'For a few special nights' };
/** The player's team has a plan and no right to sign it. It lays out what would be signed and spent, and waits. */
function askPlan(s: GameState, f: Film, x: Route): 'waiting' {
  const places = (regions: number[]) => (regions.length === ALL.length ? 'worldwide' : regions.map((r) => REGIONS[r]!.name).join(', '));
  const body = x.deals.length
    ? x.deals.map((o) => `${s.distributors[o.distributorId]!.name}, ${places(o.terms.regions)}: ${Math.round(o.terms.feePct * 1000) / 10}% fee, ${money(o.terms.marketing)} campaign${o.terms.recoupPct ? ' that it recovers first' : ' at its own cost'}, ${o.terms.minimumGuarantee ? `${money(o.terms.minimumGuarantee)} guaranteed to you` : 'no guarantee'}.`).join(' ')
    : `Your studio releases it itself, ${places(x.regions)}, ${x.spend ? `and spends up to ${money(x.spend)} of its own money on advertising` : 'with no paid advertising'}.`;
  // The team names a week with the plan, the player's own if there is one. It is set only when the plan is approved.
  const boss = x.deals.find((o) => o.terms.timing === 'distributor');
  const lead = s.week + leadWeeks(x.deals.length ? Math.max(...x.deals.map((o) => o.terms.marketing)) : x.spend) + 2;
  const week = f.release?.week ?? boss?.terms.week ?? (f.pencil !== undefined && f.pencil >= lead ? f.pencil : undefined) ?? x.deals[0]?.terms.week ?? pickReleaseWeek(s, f, lead, 16, 0.9, rngFor(s, 'ai'));
  const d = ask(s, {
    kind: 'plan',
    film: f,
    title: `Your team has a release plan for ${f.title}`,
    body,
    options: [
      { id: 'go', label: 'Approve it', detail: x.deals.length ? `Signs ${x.deals.length > 1 ? 'both contracts' : 'the contract'}, sets the date and starts the campaign.` : x.spend ? `Sets the date, books theatres and approves ${money(x.spend)} for advertising.` : 'Sets the date and books theatres.' },
      { id: 'keep', label: 'I will arrange it', detail: 'Nothing is signed. Offers stay open for you to compare.' },
    ],
    fallback: 'keep',
    // A plan is only good for as long as the contracts in it are.
    weeks: clamp(Math.min(...x.deals.map((o) => o.expires - s.week)), 1, 3),
    data: { job: jobCode('release'), forced: 1, ...Object.fromEntries(x.deals.map((o, i) => [`o${i}`, o.id])), spend: x.spend, week, format: FORMATS.indexOf(x.format), ...Object.fromEntries(x.regions.map((r) => [`r${r}`, 1])) },
  });
  d.terms = [
    ...x.deals.flatMap((o): [string, string][] => [[s.distributors[o.distributorId]!.name, `${places(o.terms.regions)}, ${Math.round(o.terms.feePct * 1000) / 10}% fee, ${o.terms.minimumGuarantee ? `${money(o.terms.minimumGuarantee)} guaranteed` : 'no guarantee'}, ${o.terms.rightsYears} years`]]),
    ...(x.deals.length ? [] : [['Released by', `Your studio, ${places(x.regions)}`] as [string, string]]),
    ['How it opens', HOW[x.format]],
    ['Opening', `${fridayLabel(week)}, ${boss ? 'their choice and it may still move' : 'not booked yet'}`],
    ['Campaign', x.deals.length ? x.deals.map((o) => `${money(o.terms.marketing)}, paid by them${o.terms.recoupPct ? ' and recovered first' : ''}`).join('. ') : x.spend ? `Up to ${money(x.spend)} of your money` : 'No paid advertising'],
    ...(x.deals.length ? [] : [['Cash left after it', money(Math.max(0, s.studios[f.studioId]!.cash - x.spend))] as [string, string]]),
  ];
  return 'waiting';
}
/** Carries out the plan exactly as it was put to the player. If a contract in it is gone, nothing is signed and the team looks again. */
export function answerPlan(s: GameState, f: Film, d: Record<string, number>, choice: string): void {
  if (f.stage !== 'finished' || f.deals.length) return;
  if (choice !== 'go') {
    setModes(s, f, { release: 'manual' });
    return;
  }
  const ids = [d.o0, d.o1].filter((x) => x !== undefined);
  const deals = ids.map((id) => s.distributionOffers.find((o) => o.id === id && (o.status === 'open' || o.status === 'final'))).filter((o): o is DistributionOffer => !!o);
  if (deals.length < ids.length) {
    news(s, { kind: 'release', text: `A contract in the plan for ${f.title} has lapsed. Nothing was signed, and your team is looking again.`, filmId: f.id, studioId: f.studioId, weight: 2 });
    return;
  }
  const st = s.studios[f.studioId]!;
  if (d.spend! > st.cash + creditLimit(s, st)) {
    setModes(s, f, { release: 'manual' });
    news(s, { kind: 'release', text: `The studio can no longer pay for the plan for ${f.title}. Nothing was committed.`, filmId: f.id, studioId: st.id, weight: 2 });
    return;
  }
  // The price was on the page. This is where it becomes approved.
  if (!deals.length && f.brief.budget === null) f.brief = { ...f.brief, budget: Math.ceil(f.adsPaid + d.spend!) };
  commitRoute(s, st, f, rngFor(s, 'ai'), { deals, spend: d.spend!, regions: ALL.filter((r) => d[`r${r}`]), format: FORMATS[d.format!]!, ...(d.week !== undefined ? { week: d.week } : {}) });
}
/** How often an unsold film is shown around again, and the weeks after which its owner stops trying. */
const UNSOLD = { again: 8, giveUp: 40 };
/** Rivals decide this for themselves. For the player it ends the film's life in theatres, so the team asks first. */
function skipTheatres(s: GameState, f: Film, why: 'paid' | 'unwanted' | 'meant', bids: DistributionOffer[] = []): 'digital' | 'waiting' {
  if (f.studioId !== s.playerId) {
    if (goDigital(s, f, why)) return 'digital';
    // Nobody wants it, in theatres or at home. It has not been released, and nothing about it is known outside the company. It is shown around again now and then,
    // and after most of a year it goes on the shelf.
    closeListing(s, f);
    f.digitalWhy = 'unwanted';
    if (s.week - (f.screened ?? s.week) >= UNSOLD.giveUp) {
      f.stage = 'shelved';
      f.release = null;
      f.campaign = null;
      deactivate(s, f);
      if (f.budget.physical > 8e6) news(s, { kind: 'studio', text: `${s.studios[f.studioId]!.name} finished ${f.title} and found nobody to release it.`, filmId: f.id, studioId: f.studioId, weight: 1 });
    }
    return 'waiting';
  }
  for (const b of bids) if (!s.distributionOffers.includes(b)) s.distributionOffers.push(b);
  // Leaving theatres out is never the team's to decide, whatever else has been handed over.
  raise(s, f, why === 'meant' ? 'paid' : why);
  return 'waiting';
}
function ensureDate(s: GameState, st: Studio, f: Film, rng: Rng, lead: number, want?: number): void {
  const min = s.week + lead;
  if (f.release && f.release.week >= min) return;
  if (want !== undefined && want >= min) return void announce(s, f, want);
  const span = f.budget.physical > 30e6 ? 22 : 16;
  // Awards campaigns want the last quarter of the year, if it is close enough to wait for.
  const autumn = min + ((41 - weekOfYear(min) + 52) % 52);
  if (st.isPlayer && f.releaseStyle === 'awards' && autumn - min < 34) announce(s, f, pickReleaseWeek(s, f, weekOfYear(min) > 41 && weekOfYear(min) < 49 ? min : autumn, 8, 0.9, rng));
  else announce(s, f, pickReleaseWeek(s, f, min, span, st.ai?.skill ?? 0.9, rng));
}
/** How each release style leans on money and markets. Rivals always use the first one. */
export const STYLES: Record<ReleaseStyle, { label: string; note: string; push: number; spend: number; abroad: number }> = {
  return: { label: 'Best expected return', note: 'Spends until the next dollar would not come back.', push: 1, spend: 1, abroad: 1 },
  awareness: { label: 'Reach as many as possible', note: 'Spends about 40% more to be the film everyone has heard of.', push: 1.25, spend: 1.4, abroad: 1 },
  conservative: { label: 'Spend carefully', note: 'Spends about 40% less and relies on word of mouth.', push: 0.85, spend: 0.6, abroad: 1 },
  international: { label: 'Look abroad', note: 'Moves money from North America to the rest of the world.', push: 1, spend: 1, abroad: 1.7 },
  awards: { label: 'Awards season', note: 'Waits for autumn when it can and spends a little less.', push: 0.95, spend: 0.85, abroad: 1 },
};
function tilt(f: Film, abroad: number): void {
  const c = f.campaign!;
  const w = c.regions.map((x, r) => x * (r === 0 ? 1 : abroad));
  const t = sum(w) || 1;
  c.regions = w.map((x) => x / t) as typeof c.regions;
}
/** Sells a finished film to a service instead of opening it. Without a buyer there is no sale and no release, and this says so by doing nothing. */
export function goDigital(s: GameState, f: Film, why: NonNullable<Film['digitalWhy']> = 'chosen', buyer?: number): boolean {
  const offers = premiereOffers(s, f);
  // Somebody who was chosen by name is the one it goes to, or nobody.
  const taken = buyer === undefined ? offers[0] : offers.find((o) => o.buyer === buyer);
  if (!taken) return false;
  closeListing(s, f);
  delete f.pencil;
  const v = taken.price;
  noteBuy(s, taken.buyer, v, 'premiere', f.genre);
  f.window = { buyer: taken.buyer, price: v, from: s.week, until: s.week + taken.years * 52 };
  noteFirsts(s, f);
  f.release = null;
  f.digitalOnly = true;
  f.homeWeek = s.week;
  delete f.stuck;
  // Every question about how to release it has been answered by this.
  s.decisions = s.decisions.filter((d) => !(['impasse', 'digital', 'plan'].includes(d.kind) && d.filmId === f.id));
  s.exhibitionOffers = s.exhibitionOffers.filter((o) => o.filmId !== f.id);
  f.digitalWhy = why;
  f.reception!.audience = Math.round(clamp(6.35 + (f.craft!.crowd - 65) / 8.4, 1.2, 9.4) * 10) / 10;
  f.reception!.fans = Math.round(clamp(3.05 + (f.craft!.total - 63) / 12, 0.6, 4.8) * 10) / 10;
  f.reception!.votes = 0;
  f.reception!.fanVotes = 0;
  // Everybody who will watch it does so in the first months, and votes as they do. What the service makes of it waits until they have.
  arriveHome(s, f, watchers(s, f, taken.buyer, v));
  expectOf(s, f, taken.buyer, hoped(taken.buyer, v));
  noteRatings(s, f);
  if (f.studioId !== s.playerId && reportedBudget(s, f) >= 20e6) news(s, { kind: 'release', text: line(s, 'straightHome', f.id, { film: f.title, studio: s.studios[f.studioId]!.name, service: DIGITAL_BUYERS[taken.buyer]!.name }), filmId: f.id, studioId: f.studioId, weight: 1 });
  receive(s, f, v, 'ancillary', 'Digital licence');
  toLibrary(s, f);
  // What the contract leaves the studio to sell elsewhere differs from one service to the next.
  f.library!.total = Math.round(v * DIGITAL_BUYERS[taken.buyer]!.rights.later);
  return true;
}

/**
 * Rivals watch the calendar. They leave a crowded week, take an opening that suits the film better, or
 * wait when the campaign is not landing. Moving loses part of what was spent and unsettles partners.
 */
function reconsiderDate(s: GameState, st: Studio, f: Film, rng: Rng): void {
  const rel = f.release!;
  const until = rel.week - s.week;
  if (until < 7 || until > 40 || rel.moves > 1 || !rng.chance(0.06)) return;
  const skill = st.ai!.skill;
  const rival = activeFilms(s).find((g) => g.id !== f.id && g.release?.week === rel.week && g.budget.physical > f.budget.physical * 0.8 && (g.genre === f.genre || g.theme === f.theme || g.franchiseId !== null));
  const next = pickReleaseWeek(s, f, Math.max(s.week + 7, rel.week - 6), 18, skill, rng);
  if (next === rel.week) return;
  const gain = scoreWeek(s, f, next).score / scoreWeek(s, f, rel.week).score - 1;
  const cold = until < 12 && f.campaign !== null && s.week > f.campaign.startWeek + 1 && f.awareness[0] < 0.25 && f.interest[0] < 0.16;
  let why: string | null = null;
  // Whoever has the stronger film has less reason to move. How firmly it stands its ground is a matter of nerve.
  const mineIs = rival ? f.budget.physical / Math.max(1, rival.budget.physical) : 0;
  const stay = 0.4 * st.ai!.risk + 0.2 + (mineIs > 0.9 ? BAL.rivalry[s.difficulty].hold * 0.35 : 0);
  if (rival && !rng.chance(Math.min(0.9, stay))) why = `out of the way of ${rival.title}`;
  else if (cold && next > rel.week && rng.chance(0.5)) why = 'back to give its campaign more time';
  else if (gain > 0.16 && rng.chance(0.4 * skill)) why = next < rel.week ? 'up to take a clearer week' : 'to a clearer week';
  if (!why) return;
  announce(s, f, next);
  if (f.campaign) {
    f.campaign.startWeek = Math.max(s.week, next - leadWeeks(f.campaign.budget));
    // Bookings, trailers and posters with the old date on them.
    if (!f.deals.length) spend(s, f, 'marketing', Math.min(st.cash * 0.05, f.campaign.spent * 0.25 + (until < 10 ? 60_000 : 15_000)));
  }
  for (const d of f.deals) bumpRel(s, d.distributorId, st.id, -3);
  if (f.budget.physical > 15e6 || rival?.studioId === s.playerId) news(s, { kind: 'release', text: `${st.name} moves ${f.title} ${why}.`, filmId: f.id, studioId: st.id, weight: f.budget.physical > 50e6 || rival?.studioId === s.playerId ? 2 : 1 });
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
  const year = season(s, st);
  // The year's plan is a plan: once its films are begun or its money is committed, the rest waits for January.
  if (developing.length < target && s.week >= ai.nextProject && healthy && year.begun < year.films && year.spent < year.money) {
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
    } else if (f.stage === 'finished' && f.screened !== null && (f.digitalWhy !== 'unwanted' || (s.week - f.screened) % UNSOLD.again === 0)) autoRelease(s, st, f, rng);
    else if (f.stage === 'scheduled') reconsiderDate(s, st, f, rng);
  }
}

/** Everything that must be true by opening day, for any film with a date. */
export function prepareRelease(s: GameState, f: Film, rng: Rng): void {
  const rel = f.release!;
  if (rel.week - s.week === 4 || (rel.week - s.week < 4 && rel.bookings.length === 0)) {
    const auto = !s.studios[f.studioId]!.isPlayer || hands(s, f, 'release');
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
