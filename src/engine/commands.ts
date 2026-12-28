/**
 * Every action a player can take. Commands validate, change state and return a Result; they never throw
 * for an ordinary refusal, so the interface can show the reason. Nothing here advances time.
 */
import { BAL } from './config/balance';
import { CHANNEL_IDS } from './config/marketing';
import { REGIONS, type RegionVec } from './config/regions';
import { ARCHETYPES, isDocStructure, type RelationType, STRUCTURES } from './config/story';
import { activeFilms, bumpRel, creditLimit, book, newId, news, player, relValue, rngFor, spend, spendable, sum, vec } from './core';
import { type Concept, type ConceptPrefs, castFromStructure, generateConcept, makeCharacter } from './gen/concept';
import { clamp, noise01 } from './rng';
import { cancelFilm, goDigital } from './systems/ai';
import { acceptDistribution, announce, bookRegion, circuitOffers, counterDistribution, counterExhibition, passedOver, pickReleaseWeek } from './systems/distribution';
import { interest, isFree, makeOffer, negotiationOf, openNegotiation, release, shootPeople, shootWindow, sign, talentCommitments } from './systems/casting';
import { acceptExtension, applyDecision, declineExtension } from './systems/decisions';
import { createFilm } from './systems/film';
import { castFame, productionNeeds, roundMoney } from './systems/filmmath';
import { canFound, foundFranchise, franchiseConcept, modesFor } from './systems/franchise';
import { angleMismatch, autoMix, dealFor, leadWeeks, makeCampaign, refreshInterest } from './systems/marketing';
import { beginPreproduction, missingRoles, moveShoot, recalcPlan, revisionCost, startRevision, startWriting, writingWeeks } from './systems/production';
import { developProperty, OPTION_WEEKS, optionPrice } from './systems/properties';
import { digitalValue } from './systems/results';
import type { Angle, Budget, Campaign, Channel, Character, Film, FilmDelegation, Franchise, FranchiseMode, GameState, Negotiation, Settings, Talent } from './types';

export type Result<T = undefined> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fine: Result = { ok: true, value: undefined };
const no = (error: string): { ok: false; error: string } => ({ ok: false, error });

function mine(s: GameState, id: number): Film {
  const f = s.films[id];
  if (!f || f.studioId !== s.playerId) throw new Error('Not your film');
  return f;
}
const affordable = (s: GameState, cost: number) => spendable(s, player(s)) >= cost;
const broke = (s: GameState, cost: number) => no(`You need ${usd(cost)} and can reach ${usd(Math.max(0, spendable(s, player(s))))}, credit included.`);
const usd = (x: number) => (x >= 1e6 ? `$${(x / 1e6).toFixed(1).replace(/\.0$/, '')}M` : `$${Math.round(x / 1000).toLocaleString('en-US')}K`);

// ---------------------------------------------------------------- projects

/** Draws a concept from the player's preferences without creating a project yet. */
export const draftConcept = (s: GameState, prefs: ConceptPrefs): Concept => generateConcept(s, rngFor(s, 'names'), prefs);

export function createProject(s: GameState, c: Concept): Result<Film> {
  if (!c.title.trim()) return no('Give the film a title.');
  if (!c.characters.length) return no('Add at least one character.');
  if (!c.characters.some((x) => x.importance === 'lead')) return no('At least one character must be a lead.');
  const f = createFilm(s, s.playerId, { ...c, title: c.title.trim() });
  s.usedTitles[f.title] = 1;
  if (c.characters[0]) f.art = c.characters[0].id;
  f.purse = roundMoney(productionNeeds(f).physical * 0.35);
  return ok(f);
}
export type ProjectPatch = Partial<Pick<Film, 'title' | 'synopsis' | 'genre' | 'genre2' | 'theme' | 'theme2' | 'tone' | 'structure' | 'runtime' | 'rating' | 'format' | 'scope'>>;
const SHAPE: (keyof ProjectPatch)[] = ['genre', 'genre2', 'theme', 'theme2', 'tone', 'structure', 'format', 'scope', 'runtime'];
export function editProject(s: GameState, id: number, patch: ProjectPatch): Result {
  const f = mine(s, id);
  if (!['concept', 'writing', 'packaging'].includes(f.stage)) return no('The film is already in production.');
  if (f.stage !== 'concept' && SHAPE.some((k) => k in patch && patch[k] !== f[k])) return no('The screenplay is written around these choices now.');
  if (patch.title !== undefined && !patch.title.trim()) return no('Give the film a title.');
  Object.assign(f, patch);
  if (f.genre2 === f.genre) f.genre2 = null;
  if (f.theme2 === f.theme) f.theme2 = null;
  if (f.stage === 'concept') {
    const n = productionNeeds(f);
    f.budget = { physical: roundMoney(n.physical), post: roundMoney(n.post), contingency: roundMoney((n.physical + n.post) * 0.1) };
  }
  recalcPlan(s, f);
  return fine;
}
/** A new story structure brings its own characters and relationships. Only while nothing is written. */
export function restructure(s: GameState, id: number, structure: string): Result {
  const f = mine(s, id);
  if (f.stage !== 'concept') return no('The screenplay is written around this structure now.');
  if (!STRUCTURES[structure] || isDocStructure(structure) !== (f.genre === 'documentary')) return no('That structure does not suit this kind of film.');
  f.structure = structure;
  const c = castFromStructure(s, rngFor(s, 'names'), structure, f.theme);
  f.characters = c.characters;
  f.relations = c.relations;
  return editProject(s, id, {});
}
export function addCharacter(s: GameState, id: number): Result<Character> {
  const f = mine(s, id);
  if (f.stage !== 'concept') return no('New characters need a new draft. Do this before the script is written.');
  if (f.characters.length >= 14) return no('Fourteen named characters is the limit.');
  const c = makeCharacter(s, rngFor(s, 'names'), f.genre === 'documentary' ? 'interviewee' : 'supporting', 'supporting');
  f.characters.push(c);
  return ok(c);
}
export function editCharacter(s: GameState, id: number, characterId: number, patch: Partial<Pick<Character, 'name' | 'archetype' | 'importance' | 'gender' | 'ageMin' | 'ageMax' | 'fate'>>): Result {
  const f = mine(s, id);
  const c = f.characters.find((x) => x.id === characterId);
  if (!c) return no('No such character.');
  if (!['concept', 'writing', 'packaging'].includes(f.stage)) return no('The film is already in production.');
  if (f.stage !== 'concept' && (patch.archetype || patch.importance)) return no('The screenplay is written around this role now.');
  if (c.actorId !== null && (patch.gender || patch.ageMin || patch.ageMax)) return no('This role is already cast.');
  if (patch.archetype && !(patch.archetype in ARCHETYPES)) return no('Unknown role type.');
  if (patch.importance && patch.importance !== 'lead' && c.importance === 'lead' && f.characters.filter((x) => x.importance === 'lead').length === 1) return no('The film needs at least one lead.');
  Object.assign(c, patch);
  if (c.ageMin > c.ageMax) [c.ageMin, c.ageMax] = [c.ageMax, c.ageMin];
  return fine;
}
export function removeCharacter(s: GameState, id: number, characterId: number): Result {
  const f = mine(s, id);
  const c = f.characters.find((x) => x.id === characterId);
  if (!c) return no('No such character.');
  if (f.stage !== 'concept') return no('Characters can only be cut before the script is written.');
  if (c.importance === 'lead' && f.characters.filter((x) => x.importance === 'lead').length === 1) return no('The film needs at least one lead.');
  f.characters = f.characters.filter((x) => x !== c);
  f.relations = f.relations.filter((r) => r.a !== characterId && r.b !== characterId);
  return fine;
}
export function setRelation(s: GameState, id: number, a: number, b: number, type: RelationType | null): Result {
  const f = mine(s, id);
  if (f.stage !== 'concept') return no('The screenplay is written around these relationships now.');
  if (a === b) return no('Pick two different characters.');
  f.relations = f.relations.filter((r) => !((r.a === a && r.b === b) || (r.a === b && r.b === a)));
  if (type) f.relations.push({ a, b, type });
  return fine;
}

// ---------------------------------------------------------------- hiring

export interface Talks {
  negotiation: Negotiation | null;
  willing: boolean;
  reasons: { good: boolean; text: string }[];
}
/** Whether this person can be approached for this job, and where talks stand. Reading it commits nothing. */
export function approach(s: GameState, filmId: number, talentId: number, characterId: number | null): Result<Talks> {
  const f = mine(s, filmId);
  const t = s.talent[talentId]!;
  const c = characterId === null ? null : (f.characters.find((x) => x.id === characterId) ?? null);
  const err = blocked(s, f, t, c);
  if (err) return no(err);
  const prior = negotiationOf(s, filmId, talentId);
  const i = interest(s, t, f, player(s), c);
  if (prior?.status === 'dead') return ok({ negotiation: prior, willing: false, reasons: i.reasons });
  // Someone already at the table does not leave because the package changed.
  if (!i.willing && !(prior && prior.attempts > 0)) return ok({ negotiation: null, willing: false, reasons: i.reasons });
  return ok({ negotiation: openNegotiation(s, f, t, c), willing: true, reasons: i.reasons });
}
function blocked(s: GameState, f: Film, t: Talent, c: Character | null): string | null {
  if (t.retired !== null) return `${t.name} has retired.`;
  if (t.kind === 'writer') {
    if (f.stage !== 'concept' && !(f.stage === 'packaging' && !f.directorId && f.characters.every((x) => x.actorId === null))) return 'The script is not open for a new writer.';
    if (!isFree(t, s.week, s.week + writingWeeks(f, t))) return `${t.name} is writing something else.`;
    return null;
  }
  if (!['packaging', 'preproduction'].includes(f.stage)) return f.stage === 'concept' || f.stage === 'writing' ? 'Finish the screenplay first. Nobody signs on to a blank page.' : 'Casting is closed.';
  if (t.kind === 'director' && f.directorId !== null) return 'The film has a director.';
  if (t.kind === 'actor') {
    if (!c) return 'Choose a role.';
    if (c.actorId !== null) return 'That role is cast.';
    if (f.characters.some((x) => x.actorId === t.id)) return `${t.name} is already in this film.`;
  }
  const [a, b] = shootWindow(f);
  if (!isFree(t, a, b)) return `${t.name} is committed elsewhere during your shoot.`;
  return null;
}
export function offer(s: GameState, filmId: number, talentId: number, characterId: number | null, amount: number): Result<{ accepted: boolean; negotiation: Negotiation }> {
  const talks = approach(s, filmId, talentId, characterId);
  if (!talks.ok) return talks;
  const n = talks.value.negotiation;
  if (!n || !talks.value.willing || n.status !== 'open') return no(n?.status === 'dead' ? 'These talks are over for this film.' : 'They will not discuss it.');
  if (!Number.isFinite(amount) || amount <= 0) return no('Enter an offer.');
  amount = Math.round(amount);
  const f = mine(s, filmId);
  const t = s.talent[talentId]!;
  if (t.kind === 'writer' && !affordable(s, amount)) return broke(s, amount);
  const accepted = makeOffer(s, n, amount);
  if (accepted) {
    if (t.kind === 'writer') startWriting(s, f, t, amount);
    else {
      sign(s, f, t, characterId === null ? null : f.characters.find((x) => x.id === characterId)!, amount);
      if (f.stage === 'preproduction') f.castPromise = Math.max(f.costs.talent, f.castPromise) + amount;
    }
  }
  return ok({ accepted, negotiation: n });
}
/** Letting someone go before cameras roll costs a tenth of the fee and a good deal of goodwill. */
export function dismiss(s: GameState, filmId: number, characterId: number | null): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'packaging' && f.stage !== 'preproduction') return no('It is too late to change the cast.');
  const fee = characterId === null ? f.directorFee : (f.characters.find((c) => c.id === characterId)?.salary ?? 0);
  const t = release(s, f, characterId);
  if (!t) return no('Nobody holds that job.');
  spend(s, f, 'talent', fee * 0.1);
  if (f.stage === 'preproduction') f.castPromise = Math.max(f.costs.talent, f.castPromise - fee);
  bumpRel(s, t.id, s.playerId, -16);
  const n = negotiationOf(s, filmId, t.id);
  if (n) n.status = 'dead';
  return fine;
}
export function commissionRevision(s: GameState, filmId: number): Result<number> {
  const f = mine(s, filmId);
  if (f.stage !== 'packaging') return no('There is no finished draft to revise.');
  if (f.script.writerId === null || s.talent[f.script.writerId]!.retired !== null) return no('The writer is no longer available.');
  if (f.directorId !== null || f.characters.some((c) => c.actorId !== null)) return no('People have signed on to this draft. Revise before casting.');
  const cost = revisionCost(f);
  if (!affordable(s, cost)) return broke(s, cost);
  return ok(startRevision(s, f));
}

// ---------------------------------------------------------------- package and greenlight

export function setBudget(s: GameState, filmId: number, b: Budget): Result {
  const f = mine(s, filmId);
  if (!['concept', 'writing', 'packaging'].includes(f.stage)) return no('The budget is locked once pre-production begins.');
  f.budget = { physical: Math.max(50_000, Math.round(b.physical)), post: Math.max(20_000, Math.round(b.post)), contingency: Math.max(0, Math.round(b.contingency)) };
  recalcPlan(s, f);
  return fine;
}
export function setShootDate(s: GameState, filmId: number, start: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'packaging' && f.stage !== 'preproduction' && f.stage !== 'concept' && f.stage !== 'writing') return no('The shoot is under way.');
  const min = s.week + (f.stage === 'preproduction' ? 1 : f.plan.preWeeks);
  if (start < min) return no(`Pre-production needs at least ${min - s.week} weeks.`);
  if (start > s.week + 156) return no('That is too far ahead to hold anyone.');
  const r = moveShoot(s, f, start);
  if (!r.ok) return no(`${r.blockers.join(' and ')} cannot make those dates.`);
  if (f.stage === 'preproduction') f.weeksLeft = start - s.week;
  return fine;
}
export function setDelegation(s: GameState, filmId: number, patch: Partial<FilmDelegation>, opts: { purse?: number; strategy?: Film['castStrategy'] } = {}): Result {
  const f = mine(s, filmId);
  Object.assign(f.delegate, patch);
  if (opts.purse !== undefined) f.purse = Math.max(0, Math.round(opts.purse));
  if (opts.strategy) f.castStrategy = opts.strategy;
  return fine;
}

/** What outside investors would put in, and what they would want for it. */
export function investorTerms(s: GameState, f: Film): { maxShare: number; premium: number } {
  const st = player(s);
  const director = f.directorId !== null ? s.talent[f.directorId]! : null;
  const faith = st.commercial * 0.35 + st.prestige * 0.2 + st.reliability * 0.12 + castFame(f, s.talent) * 0.35 + (director ? director.reputation * 0.2 : 0) + (f.script.quality - 50) * 0.5 + (f.franchiseId ? 15 : 0);
  return { maxShare: clamp(0.15 + faith / 130, 0.1, 0.75), premium: clamp(1.42 - faith / 240 + noise01(s.seedNum, f.id, 91) * 0.08, 1.04, 1.45) };
}
export function setInvestors(s: GameState, filmId: number, fraction: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'packaging') return no('Investors come in once there is a script and before the greenlight.');
  const t = investorTerms(s, f);
  if (fraction < 0 || fraction > t.maxShare + 0.001) return no(`Investors will cover at most ${Math.round(t.maxShare * 100)}% of this film.`);
  f.equity = fraction > 0 ? { share: Math.round(Math.min(0.9, fraction * t.premium) * 1000) / 1000, amount: 0 } : { share: 0, amount: 0 };
  f.equityFraction = fraction;
  return fine;
}
export const greenlightCost = (f: Film) => f.budget.physical + f.budget.post + f.budget.contingency + talentCommitments(f);
export function greenlightProblems(s: GameState, f: Film): string[] {
  const out: string[] = [];
  if (f.script.drafts === 0) out.push('The screenplay is not finished.');
  if (f.directorId === null) out.push('No director.');
  for (const c of missingRoles(f)) out.push(`${c.name} is not cast.`);
  if (f.conflicts.length) out.push('A scheduling conflict is unresolved.');
  if (f.plan.start < s.week + f.plan.preWeeks) out.push(`The shoot must start at least ${f.plan.preWeeks} weeks from now.`);
  const cost = greenlightCost(f) * (1 - (f.equityFraction ?? 0));
  if (!affordable(s, cost)) out.push(`You need ${usd(cost)} and can reach ${usd(Math.max(0, spendable(s, player(s))))}, credit included.`);
  return out;
}
export function greenlight(s: GameState, filmId: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'packaging') return no('This film is not ready to greenlight.');
  const p = greenlightProblems(s, f);
  if (p.length) return no(p[0]!);
  if (f.equityFraction) {
    f.equity.amount = Math.round(greenlightCost(f) * f.equityFraction);
    book(s, player(s), f.equity.amount, 'Investor money', 'finance', f);
  }
  beginPreproduction(s, f);
  return fine;
}
export function abandon(s: GameState, filmId: number): Result {
  const f = mine(s, filmId);
  if (['released', 'library', 'abandoned'].includes(f.stage)) return no('This film cannot be abandoned.');
  if (f.deals.length) return no('You have sold the rights. The film has to be delivered.');
  const people = shootPeople(s, f);
  for (const { t } of people) bumpRel(s, t.id, s.playerId, -9);
  if (f.stage === 'preproduction' || f.stage === 'shooting') player(s).reliability = Math.max(0, player(s).reliability - 8);
  // Investors get back whatever has not been spent.
  if (f.equity.amount > 0) {
    const left = Math.max(0, f.equity.amount - sum(Object.values(f.costs)) * (f.equityFraction ?? 0));
    if (left > 0) {
      f.investorPaid += Math.round(left);
      book(s, player(s), -left, 'Returned to investors', 'finance', f);
    }
  }
  cancelFilm(s, f);
  return fine;
}
/** Sells an unmade project to whoever wants it. The script goes with it. */
export function projectValue(s: GameState, f: Film): number {
  return Math.round((f.costs.rights + f.costs.development) * clamp(0.35 + (f.script.quality - 45) / 55, 0.1, 1.5) * (0.85 + noise01(s.seedNum, f.id, 5) * 0.3) * 0.001) * 1000;
}
export function sellProject(s: GameState, filmId: number): Result<number> {
  const f = mine(s, filmId);
  if (f.stage !== 'packaging' || f.script.drafts === 0) return no('Only a project with a finished script can be sold.');
  if (f.franchiseId) return no('This story belongs to one of your franchises.');
  const v = projectValue(s, f);
  const a = abandon(s, filmId);
  if (!a.ok) return a;
  book(s, player(s), v, 'Project sold', 'other', f);
  const id = newId(s);
  s.properties[id] = { id, kind: 'turnaround', title: f.title, synopsis: f.synopsis, genre: f.genre, genre2: f.genre2, theme: f.theme, theme2: f.theme2, tone: f.tone, structure: f.structure, scope: f.scope, following: 0, quality: Math.round(f.script.quality), reader: Math.round(f.script.quality), originality: f.script.originality, ask: Math.max(10_000, v), ownerId: null, optionUntil: null, optionedBy: null, optionPaid: 0, created: s.week, writerId: f.script.writerId, sourceFilmId: null, franchiseId: null };
  return ok(v);
}

// ---------------------------------------------------------------- distribution

const openOffer = <T extends { id: number }>(list: T[], id: number) => list.find((o) => o.id === id);
export function takeDistribution(s: GameState, offerId: number): Result {
  const o = openOffer(s.distributionOffers, offerId);
  if (!o || (o.status !== 'open' && o.status !== 'final')) return no('That offer is no longer available.');
  const f = mine(s, o.filmId);
  if (f.stage !== 'finished') return no('This film already has a release plan.');
  acceptDistribution(s, o);
  const d = s.distributors[o.distributorId]!;
  news(s, { kind: 'deal', text: `${d.name} picks up ${f.title} from ${player(s).name}.`, filmId: f.id, studioId: s.playerId, weight: 1 });
  if (f.release) f.release.selfReleased = f.release.selfReleased.filter((r) => !dealFor(f, r));
  if (f.campaign) f.campaign = null;
  const boss = f.deals.find((x) => x.timing === 'distributor');
  if (boss) announce(s, f, pickReleaseWeek(s, f, s.week + leadWeeks(boss.marketing) + 2, 20, 0.95, rngFor(s, 'ai')));
  return fine;
}
export function haggleDistribution(s: GameState, offerId: number, ask: { feePct: number; marketing: number; minimumGuarantee: number }): Result<string> {
  const o = openOffer(s.distributionOffers, offerId);
  if (!o || o.status !== 'open') return no('There is no counteroffer left to make.');
  mine(s, o.filmId);
  counterDistribution(s, o, { feePct: clamp(ask.feePct, 0.05, 0.5), marketing: Math.max(0, ask.marketing), minimumGuarantee: Math.max(0, ask.minimumGuarantee) });
  return ok(o.note);
}
export function refuseDistribution(s: GameState, offerId: number): Result {
  const o = openOffer(s.distributionOffers, offerId);
  if (!o || (o.status !== 'open' && o.status !== 'final')) return no('That offer is no longer available.');
  o.status = 'declined';
  return fine;
}
export const uncovered = (f: Film) => REGIONS.map((_, r) => r).filter((r) => !dealFor(f, r));

/** Chooses which unsold territories the studio will release itself. */
export function setSelfRelease(s: GameState, filmId: number, regions: number[]): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'finished') return no('The release plan is locked.');
  if (!f.release) return no('Pick a release date first.');
  const next = regions.filter((r) => !dealFor(f, r));
  f.release.bookings = f.release.bookings.filter((b) => next.includes(b.region));
  f.release.selfReleased = next;
  if (f.campaign) f.campaign = null;
  return fine;
}
export function rescheduleCost(s: GameState, f: Film): number {
  if (!f.release || f.stage !== 'scheduled') return 0;
  const near = f.release.week - s.week;
  return roundMoney((f.campaign?.spent ?? 0) * 0.25 + (near < 6 ? 60_000 : 15_000) + sum(f.release.bookings.map((b) => b.openingScreens)) * 25);
}
export function setReleaseDate(s: GameState, filmId: number, week: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'finished' && f.stage !== 'scheduled') return no('Finish the film first.');
  if (f.screened === null) return no('Critics have not seen it yet.');
  if (f.deals.some((d) => d.timing === 'distributor')) return no('Your distributor controls the date.');
  if (week < s.week + 3) return no('A release needs at least three weeks of notice.');
  if (week > s.week + 104) return no('Pick a date within two years.');
  if (f.release?.week === week) return fine;
  const cost = rescheduleCost(s, f);
  if (f.stage === 'scheduled') {
    if (!affordable(s, cost)) return broke(s, cost);
    spend(s, f, 'marketing', cost);
    player(s).reliability = Math.max(0, player(s).reliability - 3);
    for (const d of f.deals) bumpRel(s, d.distributorId, s.playerId, -4);
  }
  const rel = f.release;
  const wanted = rel?.bookings.map((b) => ({ ...b })) ?? [];
  announce(s, f, week);
  // Booked theatres move with the film, as far as they have room in the new week.
  f.release!.bookings = [];
  for (const b of wanted) bookRegion(s, f, b.region, Math.round(b.openingScreens * 0.92), b.share, b.guaranteeWeeks);
  if (f.campaign) f.campaign.startWeek = Math.max(s.week, week - leadWeeks(f.campaign.budget));
  // Circuits quoted for the old week, so anything not yet booked is quoted again.
  s.exhibitionOffers = s.exhibitionOffers.filter((o) => o.filmId !== f.id || o.kind !== 'opening' || o.status === 'accepted');
  for (const o of s.exhibitionOffers) if (o.filmId === f.id && o.kind === 'opening') o.expires = week;
  return fine;
}
/** Invites circuits in the self-released territories to bid for the date. Each region answers once per film. */
export function askCircuits(s: GameState, filmId: number): Result {
  const f = mine(s, filmId);
  if (!f.release?.selfReleased.length) return no('Choose the territories you will release yourself.');
  if (!f.campaign) return no('Set a campaign first. Circuits want to know how you will sell the film.');
  refreshInterest(s, f);
  // How each circuit reads a film is fixed, so asking again only helps if the plan itself is stronger.
  s.exhibitionOffers = s.exhibitionOffers.filter((o) => o.filmId !== f.id || !passedOver(o));
  s.exhibitionOffers.push(...circuitOffers(s, f));
  return fine;
}
export const bookingFee = (s: GameState, screens: number) => (player(s).distributorId !== null ? 0 : Math.round(screens * 260));
export function takeExhibition(s: GameState, offerId: number): Result<number> {
  const o = openOffer(s.exhibitionOffers, offerId);
  if (!o || (o.status !== 'open' && o.status !== 'final')) return no('That offer is no longer available.');
  const f = mine(s, o.filmId);
  if (o.kind === 'extension') {
    acceptExtension(s, o);
    return ok(o.screens);
  }
  if (!f.release) return no('Pick a release date first.');
  const cost = bookingFee(s, o.screens);
  if (!affordable(s, cost)) return broke(s, cost);
  const got = bookRegion(s, f, o.region, o.screens, o.share, o.weeks);
  if (!got) return no('Those screens have gone to another film.');
  spend(s, f, 'marketing', cost);
  o.status = 'accepted';
  o.screens = got;
  return ok(got);
}
export function haggleExhibition(s: GameState, offerId: number, ask: { screens: number; share: number; weeks: number }): Result<string> {
  const o = openOffer(s.exhibitionOffers, offerId);
  if (!o || o.status !== 'open') return no('There is no counteroffer left to make.');
  const f = mine(s, o.filmId);
  const answer = counterExhibition(s, o, ask);
  if (answer === 'withdrawn' && o.kind === 'extension') {
    declineExtension(s, o);
    o.note = 'The circuits pulled the offer. The run ends here.';
  } else if (o.kind === 'extension') {
    const d = s.decisions.find((x) => x.data.offerId === o.id);
    if (d) d.body = `Final terms: ${o.screens.toLocaleString('en-US')} screens for ${o.weeks} more week${o.weeks > 1 ? 's' : ''} of ${f.title}, with ${Math.round(o.share * 1000) / 10}% of the gross to you.`;
  }
  return ok(o.note);
}
export function refuseExhibition(s: GameState, offerId: number): Result {
  const o = openOffer(s.exhibitionOffers, offerId);
  if (!o || (o.status !== 'open' && o.status !== 'final')) return no('That offer is no longer available.');
  if (o.kind === 'extension') declineExtension(s, o);
  else o.status = 'declined';
  return fine;
}

// ---------------------------------------------------------------- marketing

export interface CampaignPlan {
  budget: number;
  angle: Angle;
  mix: Partial<Record<Channel, number>>;
  /** Weights across the self-released regions. */
  regions?: RegionVec;
  holdback: number;
}
export function setCampaign(s: GameState, filmId: number, p: CampaignPlan): Result<Campaign> {
  const f = mine(s, filmId);
  if (!f.release) return no('Pick a release date first.');
  const own = f.release.selfReleased;
  if (!own.length) return no('Your distributor is running this campaign.');
  if (f.stage !== 'finished' && f.stage !== 'scheduled') return no('The film is already out. Add to the campaign instead.');
  const spent = f.campaign?.spent ?? 0;
  const theirs = sum(f.deals.map((d) => d.marketing));
  if (p.budget < 0 || !Number.isFinite(p.budget)) return no('Enter a budget.');
  if (p.budget + theirs < spent) return no('You have already spent more than that.');
  if (!affordable(s, p.budget)) return broke(s, p.budget);
  const channels = sum(CHANNEL_IDS.map((c) => Math.max(0, p.mix[c] ?? 0)));
  if (channels <= 0) return no('Choose at least one channel.');
  const base = makeCampaign(s, f, Math.max(1, p.budget), own, f.release.week - s.week);
  const share = p.regions && sum(own.map((r) => p.regions![r]!)) > 0 ? p.regions.map((x, r) => (own.includes(r) ? x : 0)) : base.regions;
  const t = sum(share) || 1;
  const dollars = share.map((x) => (x / t) * p.budget);
  for (const d of f.deals) {
    const dc = makeCampaign(s, f, Math.max(1, d.marketing), d.regions, 0);
    d.regions.forEach((r) => (dollars[r]! += dc.regions[r]! * d.marketing));
  }
  const budget = sum(dollars);
  f.campaign = {
    ...base,
    budget,
    spent,
    angle: p.angle,
    // Shares of spend, whatever scale they were entered on.
    mix: Object.fromEntries(CHANNEL_IDS.filter((c) => (p.mix[c] ?? 0) > 0).map((c) => [c, (p.mix[c]! / channels) * 100])),
    regions: (budget > 0 ? dollars.map((x) => x / budget) : base.regions) as RegionVec,
    holdback: clamp(p.holdback, 0, 0.5),
    mismatch: angleMismatch(s, f, p.angle),
    reach: f.campaign?.reach ?? vec(),
    startWeek: f.stage === 'scheduled' ? (f.campaign?.startWeek ?? base.startWeek) : Math.max(s.week, f.release.week - leadWeeks(budget)),
  };
  refreshInterest(s, f);
  return ok(f.campaign);
}
export const suggestedMix = (s: GameState, f: Film, budget: number) => autoMix(s, f, budget);
/** Extra spending while the film is in theatres. */
export function boostCampaign(s: GameState, filmId: number, amount: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'released' || !f.campaign || !f.release) return no('The film is not in theatres.');
  if (!f.release.selfReleased.length) return no('Your distributor is running this campaign.');
  if (s.week - f.release.week > 3) return no('Paid marketing stops helping after the first month.');
  if (!affordable(s, amount)) return broke(s, amount);
  const c = f.campaign;
  const left = c.budget - c.spent;
  const own = c.regions.map((x, r) => (f.release!.selfReleased.includes(r) ? x : 0));
  const t = sum(own) || 1;
  const dollars = c.regions.map((x, r) => x * left + (own[r]! / t) * amount);
  c.budget = c.spent + left + amount;
  c.regions = dollars.map((x) => x / Math.max(1, left + amount)) as RegionVec;
  c.holdback = Math.max(c.holdback, Math.min(1, (left + amount) / c.budget));
  return fine;
}

export function releaseProblems(s: GameState, f: Film): string[] {
  const out: string[] = [];
  if (!f.release) return ['Pick a release date.'];
  const rel = f.release;
  if (!f.deals.length && !rel.selfReleased.length) out.push('Sell the film to a distributor or choose territories to release yourself.');
  if (rel.selfReleased.length && !f.campaign) out.push('Set a marketing campaign for your own territories.');
  const booked = rel.selfReleased.filter((r) => rel.bookings.some((b) => b.region === r));
  if (rel.selfReleased.length && !booked.length && !f.deals.length) out.push('No theatre circuit has agreed terms yet.');
  if (rel.week < s.week + 1) out.push('The release date has passed. Pick another.');
  return out;
}
export function confirmRelease(s: GameState, filmId: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'finished') return no('This film already has a release plan.');
  const p = releaseProblems(s, f);
  if (p.length) return no(p[0]!);
  const rel = f.release!;
  if (!f.campaign) {
    const budget = sum(f.deals.map((d) => d.marketing));
    const c = makeCampaign(s, f, budget, f.deals.flatMap((d) => d.regions), rel.week - s.week);
    const dollars = vec();
    for (const d of f.deals) {
      const dc = makeCampaign(s, f, d.marketing, d.regions, 0);
      d.regions.forEach((r) => (dollars[r]! += dc.regions[r]! * d.marketing));
    }
    c.regions = dollars.map((x) => x / Math.max(1, budget)) as RegionVec;
    f.campaign = c;
  }
  f.stage = 'scheduled';
  for (const o of s.distributionOffers) if (o.filmId === f.id && (o.status === 'open' || o.status === 'final')) o.status = 'declined';
  news(s, { kind: 'release', text: `${player(s).name} dates ${f.title}.`, filmId: f.id, studioId: s.playerId, weight: 1 });
  return fine;
}
export function sellDigital(s: GameState, filmId: number): Result<number> {
  const f = mine(s, filmId);
  if (f.stage !== 'finished' && f.stage !== 'shelved') return no('Only an unreleased film can go straight to digital.');
  if (f.screened === null) return no('Critics have not seen it yet.');
  if (f.deals.length) return no('You have already sold theatrical rights.');
  const v = digitalValue(s, f);
  if (f.stage === 'shelved') s.active.push(f.id);
  goDigital(s, f);
  return ok(v);
}
export const recutCost = (f: Film) => Math.max(40_000, Math.round((f.budget.post * 0.3) / 1000) * 1000);
/** One chance to go back to the edit. It may help; critics see it again and buyers bid again. */
export function recut(s: GameState, filmId: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'finished' || f.screened === null) return no('There is no finished film to recut.');
  if (f.recut) return no('This film has already been recut once.');
  if (f.deals.length) return no('The version you sold is the version they get.');
  const cost = recutCost(f);
  if (!affordable(s, cost)) return broke(s, cost);
  const rng = rngFor(s, 'production');
  spend(s, f, 'post', cost);
  const c = f.craft!;
  const d = rng.normal(2.2 + (f.script.quality - c.total) * 0.06, 2.6);
  c.total = Math.round(clamp(c.total + d, 4, 99) * 10) / 10;
  c.crowd = Math.round(clamp(c.crowd + d + rng.normal(0.6, 1.2), 4, 99) * 10) / 10;
  c.post = Math.round(clamp(c.post + d * 1.5, 4, 97) * 10) / 10;
  f.recut = true;
  f.screened = null;
  f.reception = null;
  f.release = null;
  f.campaign = null;
  f.weeksLeft = 4;
  f.incidents.push({ week: s.week, text: 'Went back to the edit after the first screenings.', good: d > 0 });
  s.distributionOffers = s.distributionOffers.filter((o) => o.filmId !== f.id);
  s.exhibitionOffers = s.exhibitionOffers.filter((o) => o.filmId !== f.id);
  return fine;
}
export function shelve(s: GameState, filmId: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'finished' || f.screened === null) return no('Only a finished film can be shelved.');
  if (f.deals.length) return no('A distributor is waiting for this film.');
  f.stage = 'shelved';
  f.release = null;
  f.campaign = null;
  s.active = s.active.filter((x) => x !== f.id);
  return fine;
}
export function unshelve(s: GameState, filmId: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'shelved') return no('This film is not on the shelf.');
  f.stage = 'finished';
  s.active.push(f.id);
  return fine;
}

// ---------------------------------------------------------------- material, series, studio

export function buyProperty(s: GameState, offerId: number): Result<Film | Franchise> {
  const o = openOffer(s.propertyOffers, offerId);
  if (!o || (o.status !== 'open' && o.status !== 'final')) return no('That offer is gone.');
  return purchase(s, o.propertyId, o.ask, () => (o.status = 'accepted'));
}
function purchase(s: GameState, propertyId: number, price: number, done: () => void): Result<Film | Franchise> {
  const p = s.properties[propertyId]!;
  if (p.ownerId !== null || (p.optionedBy !== null && p.optionedBy !== s.playerId)) return no('Someone else holds the rights.');
  const cost = Math.max(0, price - (p.optionedBy === s.playerId ? p.optionPaid : 0));
  if (!affordable(s, cost)) return broke(s, cost);
  done();
  const f = developProperty(s, rngFor(s, 'names'), p, s.playerId, cost);
  f.purse = roundMoney(productionNeeds(f).physical * 0.35);
  return ok(f);
}
/** One counteroffer, like every company-to-company negotiation. */
export function haggleProperty(s: GameState, offerId: number, amount: number): Result<string> {
  const o = openOffer(s.propertyOffers, offerId);
  if (!o || o.status !== 'open' || o.countered) return no('There is no counteroffer left to make.');
  if (!(amount > 0)) return no('Enter an amount.');
  o.countered = true;
  const rng = rngFor(s, 'negotiation');
  if (amount >= o.floor) {
    o.ask = Math.round(amount);
    o.status = 'final';
    o.note = 'They accept your price.';
  } else if (rng.chance(clamp((o.floor - amount) / o.floor + 0.05, 0.05, 0.95))) {
    o.status = 'withdrawn';
    o.note = 'They have taken it elsewhere.';
  } else {
    o.ask = Math.round((o.floor + (o.ask - o.floor) * rng.range(0.2, 0.8)) / 1000) * 1000;
    o.status = 'final';
    o.note = 'This is their final price.';
  }
  return ok(o.note);
}
export function refuseProperty(s: GameState, offerId: number): Result {
  const o = openOffer(s.propertyOffers, offerId);
  if (!o) return no('That offer is gone.');
  s.propertyOffers = s.propertyOffers.filter((x) => x !== o);
  return fine;
}
/** Pays a small sum now for a year of exclusivity at today's price. */
export function optionProperty(s: GameState, offerId: number): Result {
  const o = openOffer(s.propertyOffers, offerId);
  if (!o || (o.status !== 'open' && o.status !== 'final')) return no('That offer is gone.');
  const p = s.properties[o.propertyId]!;
  if (p.ownerId !== null || p.optionedBy !== null) return no('Someone else holds the rights.');
  const cost = optionPrice(o.ask);
  if (!affordable(s, cost)) return broke(s, cost);
  book(s, player(s), -cost, `Option on ${p.title}`, 'rights');
  p.optionedBy = s.playerId;
  p.optionUntil = s.week + OPTION_WEEKS;
  p.optionPaid = cost;
  p.ask = o.ask;
  o.status = 'accepted';
  return fine;
}
export const optionsHeld = (s: GameState) => Object.values(s.properties).filter((p) => p.optionedBy === s.playerId && p.ownerId === null && (p.optionUntil ?? -1) >= s.week);
export const exerciseOption = (s: GameState, propertyId: number) => purchase(s, propertyId, s.properties[propertyId]!.ask, () => undefined);

export function startFranchise(s: GameState, filmId: number): Result<Franchise> {
  const f = mine(s, filmId);
  if (f.franchiseId) return ok(s.franchises[f.franchiseId]!);
  if (!canFound(s, f)) return no('Only a released, scripted film can start a series.');
  return ok(foundFranchise(s, f));
}
export function draftFranchiseFilm(s: GameState, franchiseId: number, mode: FranchiseMode): Result<Concept> {
  const fr = s.franchises[franchiseId];
  if (!fr || fr.ownerId !== s.playerId) return no('You do not own this series.');
  if (!modesFor(s, fr).includes(mode)) return no('The story so far does not allow that.');
  return ok(franchiseConcept(s, rngFor(s, 'names'), fr, mode));
}
/** Price another studio would take for a series, or null when it is not for sale. */
export function franchisePrice(s: GameState, fr: Franchise): number | null {
  const owner = s.studios[fr.ownerId]!;
  if (owner.isPlayer) return null;
  const value = 2.5e6 * Math.exp(fr.popularity * 0.052) * (1 - fr.fatigue / 260);
  const eager = owner.cash < 0 || fr.popularity < 38 || s.week - fr.lastRelease > 52 * 6;
  if (!eager && fr.popularity > 60) return null;
  return roundMoney(value * (eager ? 1.05 : 1.9));
}
export function buyFranchise(s: GameState, franchiseId: number): Result {
  const fr = s.franchises[franchiseId]!;
  const price = franchisePrice(s, fr);
  if (price === null) return no('The owner will not sell.');
  if (activeFilms(s).some((f) => f.franchiseId === fr.id)) return no('The owner has a new chapter in the works.');
  if (relValue(s, fr.ownerId, s.playerId) < -40) return no('The owner will not deal with you.');
  if (!affordable(s, price)) return broke(s, price);
  book(s, player(s), -price, `Bought ${fr.name}`, 'rights');
  book(s, s.studios[fr.ownerId]!, price, `Sold ${fr.name}`, 'rights');
  bumpRel(s, fr.ownerId, s.playerId, 6);
  fr.ownerId = s.playerId;
  news(s, { kind: 'franchise', text: `${player(s).name} buys the ${fr.name} series.`, franchiseId: fr.id, studioId: s.playerId, weight: 3 });
  return fine;
}

export const ARM_COST = 18e6;
/** A standing sales and booking team: no booking fees, better terms, for a real weekly cost. */
export function openArm(s: GameState): Result {
  const st = player(s);
  if (st.distributorId !== null) return no('You already have a distribution arm.');
  if (st.commercial < 30) return no('Circuits need to see a few successful releases before they will work with you directly.');
  if (st.cash < ARM_COST) return no(`Opening an arm costs ${usd(ARM_COST)} in cash.`);
  book(s, st, -ARM_COST, 'Opened a distribution arm', 'other');
  const id = newId(s);
  s.distributors[id] = { id, name: `${st.name} Distribution`, kind: 'specialty', studioId: st.id, leverage: 0.5, regions: [0, 1, 2, 3, 4, 5], genreBias: Array.from({ length: 8 }, () => 0), prestigeTaste: 0, fee: 0.22, maxMarketing: 0, cash: 0 };
  st.distributorId = id;
  return fine;
}

export function decide(s: GameState, decisionId: number, option: string): Result {
  const d = s.decisions.find((x) => x.id === decisionId);
  if (!d) return no('That decision has passed.');
  applyDecision(s, decisionId, option);
  return fine;
}
export function setSettings(s: GameState, patch: Partial<Settings>): Result {
  Object.assign(s.settings, patch);
  return fine;
}
export const debtRoom = (s: GameState) => ({ limit: creditLimit(s, player(s)), interest: BAL.difficulty[s.difficulty].interest });

export { bestAngle as adviseAngle } from './systems/marketing';
