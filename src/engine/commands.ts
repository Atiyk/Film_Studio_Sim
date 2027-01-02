/**
 * Every action a player can take. Commands validate, change state and return a Result; they never throw
 * for an ordinary refusal, so the interface can show the reason. Nothing here advances time.
 */
import { type Before, noteRun } from './insight/period';
import { dropStale, hands, setModes } from './systems/authority';
import { usd } from './usd';
import { BAL } from './config/balance';
import { CHANNEL_IDS } from './config/marketing';
import { CHAINS_BY_REGION, REGIONS, type RegionVec } from './config/regions';
import { ARCHETYPES, IMPORTANCE, isDocStructure, type RelationType, STRUCTURES, type Tone } from './config/story';
import { backendShare, activeFilms, bumpRel, creditLimit, book, newId, news, player, receive, relValue, rngFor, spend, spendable, sum, vec, isPublic } from './core';
import { GENRES } from './config/genres';
import { MEASURES, placeOf, samePin, SPANS } from './insight/standing';
import { type Concept, type ConceptPrefs, followLead, followShape, generateConcept, makeCharacter, newFaces, newNames, newTitle, reshape, restory, type Story } from './gen/concept';
import { inStory, linkNames, relink, type Seed } from './gen/synopsis';
import { clamp, noise01 } from './rng';
import { openLate, unsold } from './systems/late';
import { cancelFilm, goDigital } from './systems/ai';
import { askAgainFrom, askAround } from './systems/impasse';
import { fridayLabel } from './config/calendar';
import { earliestOpening } from './insight/ready';
import { tell } from './systems/inbox';
import { briefChanged } from './systems/vision';
import { acceptDistribution, announce, alreadyOpen, bookRegion, circuitOffers, counterDistribution, counterExhibition, passedOver, pickReleaseWeek, rebooking, refreshOffer, settleWeek } from './systems/distribution';
import { beatState, runBeat } from './systems/beats';
import { agreePlan, approveAds, planned, unplanned } from './systems/approval';
import { type Aimed, campaignRoom, planBrief, redirect, splitProblem } from './systems/brief';
import { investorFaith } from './systems/access';
import { loanTerms, repay, takeLoan } from './systems/loans';
import { lowerLevel, nextLevel, payFee, setLevel } from './systems/departments';
import { ARM_LEVEL, DEPARTMENTS, LEVEL_NAMES } from './config/departments';
import { initialsOf } from './gen/world';
import { AUDITION_FAME, auditionCost, backendDiscount, interest, isFree, makeOffer, MAX_BACKEND, negotiationOf, nice, openNegotiation, release, shareFits, shootPeople, shootWindow, sign, talentCommitments } from './systems/casting';
import { answerCounter, close as closeProposal } from './systems/proposals';
import { endPact, heldElsewhere, pactFee, pactInterest, type PactExtras, type PactKind, pactOf, pactTerms, type PactTerms, signPact } from './systems/agreements';
import { addMoney } from './systems/buzz';
import { planCheck } from './insight/readiness';
import { availableToStart, fundingProblem, availableFor, ownPart } from './systems/funding';
import { allocate, applyBudget, approveMore, BUDGET_KEYS, BUDGET_LABEL, type BudgetPreset, budgetTotal, exposure, type FullBudget, fullBudget, MIN_BUDGET, usualBudget } from './systems/budget';
import { acceptExtension, applyDecision, declineExtension, extensionAsk } from './systems/decisions';
import { canAcquire, valuation } from './systems/filmMarket';
import { franchisePrice, haggleSeries, list, listingOf, seriesValue, transfer } from './systems/rights';
import { announceChapter, cancelChapter, linkChapter, planChapter } from './systems/roadmap';
import { noteForecast } from './systems/tracking';
import { createFilm } from './systems/film';
import { castFame, roundMoney } from './systems/filmmath';
import { canFound, crossWith, foundFranchise, franchiseConcept, modesFor } from './systems/franchise';
import { crossBlock, partOf } from './systems/series';
import { angleMismatch, autoMix, dealFor, leadWeeks, jointCampaign, refreshInterest } from './systems/marketing';
import { beginPreproduction, missingRoles, moveShoot, recalcPlan, revisionCost, startRevision, startWriting, writingWeeks } from './systems/production';
import { honour, standing } from './systems/attached';
import { FESTIVAL } from './config/festivals';
import { festivalBlock, pending, sendTo } from './systems/festivals';
import { priceToWin } from './systems/bidding';
import { developProperty, OPTION_WEEKS, optionPrice, scriptWorth } from './systems/properties';
import { premiereOffers, sellWindow } from './systems/digital';
import { book as bookScreening, screeningCost } from './systems/screening';
import type { Angle, Beat, Campaign, CastStrategy, Channel, Character, Direction, Film, Job, Mode, Focus, Franchise, FranchiseMode, GameState, Loan, Negotiation, Split, ReleaseStyle, ReleaseType, RoadmapItem, Settings, DepartmentId, Talent, FestivalRun, Follow, Pin } from './types';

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
export const MAX_BUDGET = 400e6;

// ---------------------------------------------------------------- projects

/** Draws a concept from the player's preferences without creating a project yet. */
export const draftConcept = (s: GameState, prefs: ConceptPrefs): Concept => {
  const own = prefs.own ?? Object.keys(prefs).filter((k) => !['source', 'cast', 'blend', 'idea'].includes(k));
  return generateConcept(s, rngFor(s, 'names'), { blend: !prefs.genre && !prefs.theme, ...prefs, own });
};
/** Another concept, with everything the player chose, wrote or cast left as it is. */
export function redraftConcept(s: GameState, c: Concept): Concept {
  // An empty box is not something the player wrote.
  const own = c.own.filter((k) => !((k === 'title' || k === 'synopsis') && !c[k].trim()));
  const kept = Object.fromEntries(own.filter((k) => k in c && k !== 'characters').map((k) => [k, c[k as keyof Concept]])) as ConceptPrefs;
  // A premise names its people, and a story shape belongs to fiction or to documentary. Each keeps what it depends on.
  const cast = own.includes('characters') || own.includes('synopsis');
  const shaped = cast || own.includes('structure');
  return draftConcept(s, { blend: !own.includes('genre') && !own.includes('theme'), ...kept, own, source: c.source, ...(shaped ? { genre: c.genre } : {}), ...(cast ? { structure: c.structure, cast: { characters: c.characters, relations: c.relations } } : {}) });
}
const claim = (own: string[], keys: string[]) => [...new Set([...own, ...keys])];
/** Any change to a draft by hand. It becomes the player's own, and generated words around it follow. */
export function editDraft(s: GameState, c: Concept, patch: Partial<Concept>): Concept {
  const next = { ...c, ...patch, own: claim(c.own, Object.keys(patch)) };
  return { ...next, ...followShape(rngFor(s, 'names'), c, next, s.usedTitles) };
}

/** Changes to a concept that is not a project yet. The premise always follows its characters. */
export const reshapeDraft = (s: GameState, c: Concept, structure: string): Concept => {
  const next = { ...c, ...reshape(s, rngFor(s, 'names'), c, structure), own: claim(c.own, ['structure']) };
  return { ...next, title: followLead(c, c.characters, next.characters), ...pick(followShape(rngFor(s, 'names'), c, next, s.usedTitles)) };
};
const pick = (x: Story) => ({ synopsis: x.synopsis, idea: x.idea, characters: x.characters });
export const recastDraft = (s: GameState, c: Concept): Concept => {
  const next = { ...c, ...newFaces(s, rngFor(s, 'names'), c), own: c.own.filter((k) => k !== 'characters') };
  return { ...next, title: followLead(c, c.characters, next.characters) };
};
export const repremiseDraft = (s: GameState, c: Concept): Concept => ({ ...c, own: c.own.filter((k) => k !== 'synopsis'), ...restory(rngFor(s, 'names'), c, s.usedTitles, true, true) });
export const retitleDraft = (s: GameState, c: Concept): Concept => ({ ...c, title: newTitle(rngFor(s, 'names'), c, s.usedTitles), own: c.own.filter((k) => k !== 'title') });
export const renameDraft = (s: GameState, c: Concept): Concept => { const characters = newNames(rngFor(s, 'names'), c.characters, c.relations); return { ...c, characters, title: followLead(c, c.characters, characters) }; };
export const editDraftCast = (c: Concept, characters: Character[], relations: Concept['relations']): Concept => ({ ...c, characters: characters.map((x) => (x.who && c.characters.some((y) => y.id === x.id && y.archetype !== x.archetype) ? { ...x, who: undefined } : x)).map(({ who, ...x }) => (who ? { ...x, who } : x)), relations, own: claim(c.own, ['characters']), title: followLead(c, c.characters, characters), synopsis: relink(c.synopsis, c.characters, characters) });
/** A project seen as a concept, so both follow the same rules. */
const seedOf = (x: Seed): Seed => ({ idea: x.idea, place: x.place, ...(x.kind ? { kind: x.kind } : {}) });
const told = (f: Film) => ({ ...f, idea: f.idea ? seedOf(f.idea) : null, own: f.idea?.own ?? ['title', 'synopsis'] });
function retell(s: GameState, f: Film, x: Story, own: string[]): void {
  f.title = x.title;
  s.usedTitles[x.title] = 1;
  f.synopsis = x.synopsis;
  f.characters = x.characters;
  f.idea = x.idea ? { ...seedOf(x.idea), own } : null;
}

/**
 * `total`: the exact production budget. Left out, the film starts from what its story calls for. A figure the studio cannot fund is refused, unless the
 * player asks to start without approving one (`approve` false). Then it stands on the film as a plan, and is approved later or not at all.
 */
export function createProject(s: GameState, c: Concept, total?: number, preset: BudgetPreset = 'balanced', approve = true): Result<Film> {
  if (!c.title.trim()) return no('Give the film a title.');
  if (!c.characters.length) return no('Add at least one character.');
  if (!c.characters.some((x) => x.importance === 'lead')) return no('At least one character must be a lead.');
  if (total !== undefined && !(total >= MIN_BUDGET && total <= MAX_BUDGET)) return no(`Enter a budget between ${usd(MIN_BUDGET)} and ${usd(MAX_BUDGET)}.`);
  const cross = crossBlock(s, { mode: c.mode ?? null, characters: c.characters, franchiseId: c.franchiseId ?? null, crossId: c.crossId ?? null }, s.playerId);
  if (cross) return no(cross);
  if (total !== undefined && approve) {
    const short = fundingProblem(s, null, allocate(total, c, preset));
    if (short) return no(short);
  }
  const f = createFilm(s, s.playerId, { ...c, title: c.title.trim() });
  s.usedTitles[f.title] = 1;
  if (c.characters[0]) f.art = c.characters[0].id;
  const b = allocate(total ?? usualBudget(s, f), f, preset);
  applyBudget(f, b);
  if (!approve || fundingProblem(s, f, b)) f.unset = 'proposed';
  recalcPlan(s, f);
  if (s.settings.tour.state === 'on' && s.settings.tour.filmId === null) s.settings.tour.filmId = f.id;
  return ok(f);
}
export type ProjectPatch = Partial<Pick<Film, 'title' | 'synopsis' | 'genre' | 'genre2' | 'theme' | 'theme2' | 'tone' | 'structure' | 'runtime' | 'rating' | 'format' | 'scope'>>;
const SHAPE: (keyof ProjectPatch)[] = ['genre', 'genre2', 'theme', 'theme2', 'tone', 'structure', 'format', 'scope', 'runtime'];
export function editProject(s: GameState, id: number, patch: ProjectPatch): Result {
  const f = mine(s, id);
  if (!['concept', 'writing', 'packaging'].includes(f.stage)) return no('The film is already in production.');
  if (f.stage !== 'concept' && SHAPE.some((k) => k in patch && patch[k] !== f[k])) return no('The screenplay is written around these choices now.');
  if (patch.title !== undefined && !patch.title.trim()) return no('Give the film a title.');
  const before = told({ ...f });
  Object.assign(f, patch);
  // Somebody who writes the premise says who people are in it.
  if (patch.synopsis !== undefined) Object.assign(f, { synopsis: linkNames(patch.synopsis, f.characters), characters: inStory(f.characters, null) });
  if (f.idea) f.idea.own = claim(f.idea.own, Object.keys(patch));
  if (f.stage === 'concept' && f.idea) retell(s, f, followShape(rngFor(s, 'names'), before, told(f), s.usedTitles), f.idea.own);
  if (f.genre2 === f.genre) f.genre2 = null;
  if (f.theme2 === f.theme) f.theme2 = null;
  // The approved budget stays exactly as entered. The film page says when it no longer suits the story.
  recalcPlan(s, f);
  return fine;
}
/** A new story structure brings its own characters and relationships. Only while nothing is written. */
export function restructure(s: GameState, id: number, structure: string): Result {
  const f = mine(s, id);
  if (f.stage !== 'concept') return no('The screenplay is written around this structure now.');
  if (!STRUCTURES[structure] || isDocStructure(structure) !== (f.genre === 'documentary')) return no('That structure does not suit this kind of film.');
  const before = told({ ...f });
  Object.assign(f, reshape(s, rngFor(s, 'names'), f, structure));
  f.title = followLead(before, before.characters, f.characters);
  if (f.idea) { const x = followShape(rngFor(s, 'names'), before, told(f), s.usedTitles); Object.assign(f, { synopsis: x.synopsis, characters: x.characters }); if (x.idea) f.idea = { ...seedOf(x.idea), own: f.idea.own }; }
  return editProject(s, id, {});
}
/** New people in the same parts. The premise follows them. */
export function recastStory(s: GameState, id: number): Result {
  const f = mine(s, id);
  if (f.stage !== 'concept') return no('The screenplay is written around these characters now.');
  const before = told({ ...f });
  Object.assign(f, newFaces(s, rngFor(s, 'names'), f));
  f.title = followLead(before, before.characters, f.characters);
  return fine;
}
const WORDS_OPEN: Film['stage'][] = ['concept', 'writing', 'packaging'];
/** A new premise about the same people. The title stays. */
export function rewritePremise(s: GameState, id: number): Result {
  const f = mine(s, id);
  if (f.stage !== 'concept') return no('The screenplay is written around this premise now.');
  const x = told(f);
  retell(s, f, restory(rngFor(s, 'names'), x, s.usedTitles, true, true), x.own.filter((k) => k !== 'synopsis'));
  return fine;
}
/** Material with a name of its own keeps it unless the player types another. */
export const ownName = (f: Pick<Film, 'source' | 'franchiseId'>) => !['book', 'graphic', 'remake', 'franchise'].includes(f.source) && f.franchiseId === null;
export function newFilmTitle(s: GameState, id: number): Result {
  const f = mine(s, id);
  if (!WORDS_OPEN.includes(f.stage)) return no('The film is already in production.');
  if (!ownName(f)) return no('It is known by this title.');
  f.title = newTitle(rngFor(s, 'names'), told(f), s.usedTitles);
  if (f.idea) f.idea.own = f.idea.own.filter((k) => k !== 'title');
  return fine;
}
export function renameCharacters(s: GameState, id: number): Result {
  const f = mine(s, id);
  if (!WORDS_OPEN.includes(f.stage)) return no('The film is already in production.');
  const before = f.characters;
  if (before.every((c) => c.actorId !== null || c.originId !== null)) return no('Everybody in it is cast, or known from an earlier film.');
  f.characters = newNames(rngFor(s, 'names'), before, f.relations);
  f.title = followLead(told(f), before, f.characters);
  return fine;
}
/** The words of a story as they stood, so that a generated change can be taken back. */
export type Words = Pick<Film, 'title' | 'synopsis' | 'idea' | 'characters' | 'relations'>;
export const wordsOf = (f: Film): Words => JSON.parse(JSON.stringify({ title: f.title, synopsis: f.synopsis, idea: f.idea, characters: f.characters, relations: f.relations })) as Words;
export function restoreWords(s: GameState, id: number, was: Words): Result {
  const f = mine(s, id);
  if (!WORDS_OPEN.includes(f.stage)) return no('The film is already in production.');
  const same = was.characters.length === f.characters.length && was.characters.every((c) => f.characters.some((x) => x.id === c.id));
  if (!same && (f.stage !== 'concept' || f.characters.some((c) => c.actorId !== null))) return no('The people in the story have changed since.');
  if (same) for (const c of f.characters) {
    const old = was.characters.find((x) => x.id === c.id)!;
    if (c.actorId === null) c.name = old.name;
    // Who they are goes with the premise, whoever plays them.
    if (old.who) c.who = old.who;
    else delete c.who;
  }
  else Object.assign(f, { characters: was.characters, relations: was.relations });
  Object.assign(f, { title: was.title, synopsis: was.synopsis, idea: was.idea });
  recalcPlan(s, f);
  return fine;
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
  const lead = f.characters.map((x) => ({ ...x }));
  // Somebody given another part is no longer who the story said.
  if (patch.archetype && patch.archetype !== c.archetype) delete c.who;
  Object.assign(c, patch);
  if (f.stage === 'concept' && patch.name) f.title = followLead(told(f), lead, f.characters);
  if (c.ageMin > c.ageMax) [c.ageMin, c.ageMax] = [c.ageMax, c.ageMin];
  return fine;
}
export function removeCharacter(s: GameState, id: number, characterId: number): Result {
  const f = mine(s, id);
  const c = f.characters.find((x) => x.id === characterId);
  if (!c) return no('No such character.');
  if (f.stage !== 'concept') return no('Characters can only be cut before the script is written.');
  if (c.importance === 'lead' && f.characters.filter((x) => x.importance === 'lead').length === 1) return no('The film needs at least one lead.');
  const before = f.characters;
  f.characters = f.characters.filter((x) => x !== c);
  f.synopsis = relink(f.synopsis, before, f.characters);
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
  if (heldElsewhere(s, t, s.playerId)) return `${t.name} works only for ${s.studios[pactOf(s, t)!.studioId]!.name}.`;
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
/** How long a director who likes an idea keeps it in mind. */
const MINDED = 52;
/**
 * Takes a film to a director before it has a script, or before anybody has been cast. They say whether it interests them as it stands. A yes books nothing,
 * costs nothing and can lapse: the contract is made in the usual way once there is a screenplay and a date.
 */
export function courtDirector(s: GameState, filmId: number, talentId: number): Result<{ keen: boolean; reasons: { good: boolean; text: string }[] }> {
  const f = mine(s, filmId);
  const t = s.talent[talentId];
  if (!t || t.kind !== 'director') return no('Only a director can be asked to lead a film.');
  if (!['concept', 'writing', 'packaging'].includes(f.stage)) return no('This film is past that point.');
  if (f.directorId !== null) return no('The film has a director.');
  if (t.retired !== null) return no(`${t.name} has retired.`);
  if (heldElsewhere(s, t, s.playerId)) return no(`${t.name} works only for ${s.studios[pactOf(s, t)!.studioId]!.name}.`);
  const had = f.attached.find((a) => a.role === 'director' && standing(s, a) !== 'gone');
  if (had?.talentId === talentId) return no(`${t.name} already knows about this film.`);
  if (had && had.status !== 'interested') return no(`${s.talent[had.talentId]!.name} came with this script.`);
  const i = interest(s, t, f, player(s), null);
  if (i.willing) {
    f.attached = f.attached.filter((a) => a.role !== 'director');
    f.attached.push({ talentId, role: 'director', status: 'interested', budget: null, fee: 0, until: s.week + MINDED, asked: true });
  }
  return ok({ keen: i.willing, reasons: i.reasons });
}
/** A budget the studio cannot pay: one nobody approved, or one from before the money went elsewhere. People can be met and a script can be written, but nobody is signed against it. */
const unfunded = (s: GameState, f: Film): boolean => planCheck(s, f)?.kind === 'beyond';
const UNFUNDED = 'Settle the budget first. The plan on this film is more than you can fund.';
export function offer(s: GameState, filmId: number, talentId: number, characterId: number | null, amount: number): Result<{ accepted: boolean; negotiation: Negotiation }> {
  if (!Number.isFinite(amount) || amount <= 0) return no('Enter an offer.');
  const talks = approach(s, filmId, talentId, characterId);
  if (!talks.ok) return talks;
  const n = talks.value.negotiation;
  if (!n || !talks.value.willing || n.status !== 'open') return no(n?.status === 'dead' ? 'These talks are over for this film.' : 'They will not discuss it.');
  amount = Math.round(amount);
  const f = mine(s, filmId);
  const t = s.talent[talentId]!;
  if (t.kind === 'writer' && !affordable(s, amount)) return broke(s, amount);
  if (t.kind !== 'writer' && unfunded(s, f)) return no(UNFUNDED);
  if (t.kind !== 'writer' && !shareFits(s, f, t, characterId === null ? null : f.characters.find((x) => x.id === characterId))) return no(`All profit shares together can be at most ${MAX_BACKEND * 100}%. Offer a smaller one.`);
  const room = t.kind !== 'writer' && f.stage === 'preproduction' ? exposure(f).room : Infinity;
  if (amount > room) return no(`Only ${usd(room)} is left in the approved budget. Raise the budget or offer less.`);
  const accepted = makeOffer(s, n, amount);
  if (accepted) {
    // Hiring against a plan that fits is the player's yes to it.
    if (f.unset && !planCheck(s, f)) delete f.unset;
    if (t.kind === 'writer') startWriting(s, f, t, amount);
    else {
      sign(s, f, t, characterId === null ? null : f.characters.find((x) => x.id === characterId)!, amount);
    }
  }
  return ok({ accepted, negotiation: n });
}
/** People whose contract already covers a job on this film: who, for what, at what price, and what stands in the way. */
export interface Promised {
  t: Talent;
  characterId: number | null;
  part: string;
  fee: number;
  problem: string | null;
}
export function promisedTo(s: GameState, f: Film): Promised[] {
  if (f.stage !== 'packaging' && f.stage !== 'preproduction') return [];
  const out: Promised[] = [];
  const fr = f.franchiseId === null ? undefined : s.franchises[f.franchiseId];
  const add = (t: Talent, c: Character | null) => {
    const fee = pactFee(s, t, f, c ? IMPORTANCE[c.importance].pay : 1, c);
    if (fee === null) return;
    const over = f.stage === 'preproduction' && nice(fee) > exposure(f).room;
    const problem = blocked(s, f, t, c) ?? (negotiationOf(s, f.id, t.id)?.status === 'dead' ? 'These talks are over for this film.' : !shareFits(s, f, t, c) ? 'Too much of the profit is already promised.' : over ? 'There is not enough left in the approved budget.' : null);
    out.push({ t, characterId: c?.id ?? null, part: c?.name ?? 'Director', fee: nice(fee), problem });
  };
  for (const a of Object.values(s.agreements)) {
    // A deal for any film does not say which part. Only a series deal does.
    if (a.studioId !== s.playerId || a.kind !== 'multi' || a.franchiseId === null || a.franchiseId !== f.franchiseId || a.used.includes(f.id)) continue;
    const t = s.talent[a.talentId]!;
    if (t.kind === 'director' && f.directorId === null) add(t, null);
    if (t.kind !== 'actor') continue;
    const part = a.role ?? fr?.characters.find((x) => x.actorId === t.id)?.id;
    const c = f.characters.find((x) => x.actorId === null && x.originId !== null && x.originId === part);
    if (c) add(t, c);
  }
  return out;
}
/** Calls in the people already under contract for this series, at the price agreed when they signed. */
export function callPromised(s: GameState, filmId: number, talentId: number): Result {
  const f = mine(s, filmId);
  const p = promisedTo(s, f).find((x) => x.t.id === talentId);
  if (!p) return no('No contract covers this.');
  if (p.problem) return no(p.problem);
  const r = offer(s, filmId, talentId, p.characterId, p.fee);
  if (!r.ok) return r;
  return r.value.accepted ? fine : no('Talks are open. See them to settle the price.');
}
/** A paid reading for one part. It says how they play it with the people already cast, a week from now. It commits nobody. */
export function holdAudition(s: GameState, filmId: number, talentId: number, characterId: number): Result<number> {
  const f = mine(s, filmId);
  const t = s.talent[talentId];
  const c = f.characters.find((x) => x.id === characterId);
  if (!t || t.kind !== 'actor' || !c) return no('Only actors read for a part.');
  const err = blocked(s, f, t, c);
  if (err) return no(err);
  if (c.importance === 'minor') return no('Small parts are cast without a reading.');
  if (f.auditions.some((x) => x.talentId === t.id && x.characterId === c.id)) return no(`${t.name} has already read for this part.`);
  if (t.fame >= AUDITION_FAME) return no(`${t.name} does not audition. Their films speak for them.`);
  if (negotiationOf(s, f.id, t.id)?.status === 'dead' || !interest(s, t, f, player(s), c).willing) return no(`${t.name} is not interested in this one.`);
  if (f.auditions.filter((x) => x.ready > s.week).length >= 6) return no('Six readings a week is all the casting room can hold.');
  const cost = auditionCost(t);
  if (!affordable(s, cost)) return broke(s, cost);
  if (f.stage === 'preproduction' && cost > exposure(f).room) return no(`Only ${usd(exposure(f).room)} is left in the approved budget.`);
  spend(s, f, 'development', cost);
  f.auditions.push({ characterId: c.id, talentId: t.id, ready: s.week + 1, cost });
  return ok(cost);
}
/** Promises someone a share of the studio's profit on this film. It lowers what they ask for up front. Only while nothing is signed. */
export function setBackend(s: GameState, filmId: number, talentId: number, pct: number): Result {
  const f = mine(s, filmId);
  const t = s.talent[talentId];
  if (!t || t.kind === 'writer') return no('Writers are paid when they start work.');
  if (f.directorId === talentId || f.characters.some((c) => c.actorId === talentId)) return no('Their deal is signed.');
  if (pactFee(s, t, f, 1) !== null) return no('Your multi-picture deal already sets their fee and their share.');
  if (!(pct >= 0 && pct <= 0.1)) return no('A profit share can be up to 10%.');
  const others = backendShare(f);
  if (others + pct > MAX_BACKEND + 1e-9) return no(`All profit shares together can be at most ${MAX_BACKEND * 100}%.`);
  const before = 1 - backendDiscount(s, f, t);
  f.backend = f.backend.filter((b) => b.talentId !== talentId);
  if (pct > 0) f.backend.push({ talentId, pct });
  const n = negotiationOf(s, filmId, talentId);
  if (n?.status === 'open') {
    const k = (1 - backendDiscount(s, f, t)) / before;
    n.ask = nice(n.ask * k);
    n.floor = Math.round(n.floor * k);
  }
  return fine;
}
/** Letting someone go before cameras roll costs a tenth of the fee and a good deal of goodwill. */
export function dismiss(s: GameState, filmId: number, characterId: number | null): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'packaging' && f.stage !== 'preproduction') return no('It is too late to change the cast.');
  const fee = characterId === null ? f.directorFee : (f.characters.find((c) => c.id === characterId)?.salary ?? 0);
  const t = release(s, f, characterId);
  if (!t) return no('Nobody holds that job.');
  spend(s, f, 'talent', fee * 0.1);
  bumpRel(s, t.id, s.playerId, -16);
  const n = negotiationOf(s, filmId, t.id);
  if (n) n.status = 'dead';
  s.decisions = s.decisions.filter((d) => !(d.kind === 'talent' && d.filmId === f.id && d.data.talentId === t.id));
  return fine;
}
export function commissionRevision(s: GameState, filmId: number, focus: Focus = 'polish', tone: Tone | null = null): Result<number> {
  const f = mine(s, filmId);
  if (f.stage !== 'packaging') return no('There is no finished draft to revise.');
  if (f.script.writerId === null || s.talent[f.script.writerId]!.retired !== null) return no('The writer is no longer available.');
  if (f.directorId !== null || f.characters.some((c) => c.actorId !== null)) return no('People have signed on to this draft. Revise before casting.');
  const why = revisionBlock(f, focus);
  if (why) return no(why);
  if (focus === 'tone' && (!tone || tone === f.tone)) return no('Pick a different tone.');
  const cost = revisionCost(f, focus);
  if (!affordable(s, cost)) return broke(s, cost);
  return ok(startRevision(s, f, focus, focus === 'tone' ? tone : null));
}

/** Why a draft cannot be asked to do this, or null when it can. */
export function revisionBlock(f: Film, focus: Focus): string | null {
  if (focus === 'smaller' && f.scope === 'contained') return 'It is already as small as it gets.';
  if (focus === 'bigger' && f.scope === 'epic') return 'It is already as big as it gets.';
  if ((focus === 'places' || focus === 'people') && f.script.log.some((x) => x.focus === focus)) return 'An earlier draft has already done that.';
  if (focus === 'places' && f.scope === 'contained') return 'It already keeps to a few places.';
  if (focus === 'broaden' && f.aim === 'broad') return 'It is already written that way.';
  if (focus === 'sharpen' && f.aim === 'core') return 'It is already written that way.';
  return null;
}
/**
 * Puts an unmade project aside. The script and what was paid for it stay as they are, so nothing about it is drawn again when work restarts. People
 * who had signed are let go on the usual terms, and nobody's calendar stays blocked.
 */
export function holdProject(s: GameState, filmId: number): Result {
  const f = mine(s, filmId);
  if (f.stage === 'writing') return no('Wait for the writer to hand in the draft.');
  if (f.stage !== 'concept' && f.stage !== 'packaging') return no('Only a project that has not been greenlit can be put on hold.');
  const people = shootPeople(s, f);
  const cost = Math.round(sum(people.map((p) => holdFee(f, p.characterId))));
  if (!affordable(s, cost)) return broke(s, cost);
  for (const p of people) {
    spend(s, f, 'talent', holdFee(f, p.characterId));
    release(s, f, p.characterId);
    bumpRel(s, p.t.id, s.playerId, -6);
    const n = negotiationOf(s, filmId, p.t.id);
    if (n) n.status = 'dead';
  }
  f.held = { week: s.week, stage: f.stage };
  f.stage = 'held';
  s.active = s.active.filter((x) => x !== f.id);
  s.decisions = s.decisions.filter((d) => d.filmId !== f.id);
  return fine;
}
const holdFee = (f: Film, characterId: number | null) => Math.round((characterId === null ? f.directorFee : (f.characters.find((c) => c.id === characterId)?.salary ?? 0)) * 0.1);
export const holdCost = (s: GameState, f: Film) => sum(shootPeople(s, f).map((p) => holdFee(f, p.characterId)));
export function resumeProject(s: GameState, filmId: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'held' || !f.held) return no('This project is not on hold.');
  f.stage = f.held.stage;
  f.held = null;
  f.plan.start = Math.max(f.plan.start, s.week + f.plan.preWeeks + 4);
  s.active.push(f.id);
  recalcPlan(s, f);
  // The money may have gone to something else in the meantime. Then the old figure is only a plan again.
  if (!f.unset && f.authorized !== null && fundingProblem(s, f, fullBudget(f))) f.unset = 'proposed';
  return fine;
}

/** Lets the writer go and hands the draft to whoever is hired next. The draft is their starting point. */
export function replaceWriter(s: GameState, filmId: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'packaging') return no('There is no finished draft to hand over.');
  if (f.directorId !== null || f.characters.some((c) => c.actorId !== null)) return no('People have signed on to this draft. Change writers before casting.');
  if (f.script.writerId !== null) bumpRel(s, f.script.writerId, s.playerId, -4);
  f.script.writerId = null;
  f.stage = 'concept';
  return fine;
}

// ---------------------------------------------------------------- package and greenlight

/** Sets every part of the budget to the dollar. The approved total is their sum. */
export function setBudget(s: GameState, filmId: number, b: FullBudget): Result {
  const f = mine(s, filmId);
  if (!['concept', 'writing', 'packaging'].includes(f.stage)) return no('The budget is locked once pre-production begins.');
  for (const k of BUDGET_KEYS) if (!Number.isFinite(b[k]) || b[k] < 0) return no(`Enter an amount for ${BUDGET_LABEL[k].toLowerCase()}.`);
  if (b.physical < 20_000 || b.post < 5_000) return no('Production and post-production both need some money.');
  const total = sum(BUDGET_KEYS.map((k) => Math.round(b[k])));
  if (total > MAX_BUDGET) return no(`No film can cost more than ${usd(MAX_BUDGET)}.`);
  const short = fundingProblem(s, f, b);
  if (short) return no(short);
  applyBudget(f, b);
  delete f.unset;
  recalcPlan(s, f);
  return fine;
}
/** The player has looked at the budget that came with a script, or at one from before the story changed size, and approves it as it is. */
export function keepBudget(s: GameState, filmId: number): Result {
  const f = mine(s, filmId);
  if (!f.unset) return no('This budget is already yours.');
  if (!['concept', 'writing', 'packaging'].includes(f.stage)) return no('Pick the project up again before you approve its budget.');
  const short = fundingProblem(s, f, fullBudget(f));
  if (short) return no(short);
  delete f.unset;
  return fine;
}
/** Splits an exact total by preset. */
export function setBudgetTotal(s: GameState, filmId: number, total: number, preset: BudgetPreset = 'balanced'): Result {
  const f = mine(s, filmId);
  if (!Number.isFinite(total) || total < MIN_BUDGET || total > MAX_BUDGET) return no(`Enter a budget between ${usd(MIN_BUDGET)} and ${usd(MAX_BUDGET)}.`);
  return setBudget(s, filmId, allocate(total, f, preset));
}
/** Adds to the reserve of a film already in production. Budgets grow only this way or when an overrun is approved. */
export function raiseBudget(s: GameState, filmId: number, amount: number): Result {
  const f = mine(s, filmId);
  if (!['preproduction', 'shooting', 'post'].includes(f.stage)) return no('Change the budget itself while the film is not yet in production.');
  if (!(amount > 0)) return no('Enter an amount.');
  if (budgetTotal(f) + amount > MAX_BUDGET) return no(`No film can cost more than ${usd(MAX_BUDGET)}.`);
  // What was promised before and not yet spent still has to be found as well.
  const promised = amount + exposure(f).committed + Math.max(0, f.budget.contingency - f.costs.overrun);
  const have = availableFor(s, f);
  if (promised > have) return no(`Finishing this film would need ${usd(promised)} from you, and you can put ${usd(have)} into it.`);
  if (f.authorized === null) f.authorized = exposure(f).projected;
  approveMore(f, amount);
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
export function setDelegation(s: GameState, filmId: number, patch: Partial<Record<Job, Mode | null>>, opts: { strategy?: CastStrategy; style?: ReleaseStyle; brief?: Film['brief'] } = {}): Result {
  const f = mine(s, filmId);
  const next = opts.brief;
  if (next) {
    if (next.budget !== null && !(Number.isFinite(next.budget) && next.budget >= 0)) return no('Enter a budget.');
    if ((next.budget ?? 0) < f.adsPaid) return no(`${usd(f.adsPaid)} has already been spent on advertising.`);
    const bad = splitProblem(next.split);
    if (bad) return no(bad);
  }
  setModes(s, f, patch);
  const changed = opts.brief && JSON.stringify(opts.brief) !== JSON.stringify(f.brief);
  if (opts.brief) f.brief = { ...opts.brief };
  if (opts.strategy) f.castStrategy = opts.strategy;
  if (opts.style) f.releaseStyle = opts.style;
  // A campaign already planned follows the new brief. What has been spent stays spent.
  if (f.campaign && (changed || (patch.marketing === 'delegate' && !hands(s, f, 'release'))) && f.brief.budget !== null && f.release?.selfReleased.length && (f.stage === 'finished' || f.stage === 'scheduled')) {
    const { budget } = f.brief;
    const r = briefCampaign(s, filmId, campaignRoom(f), f.brief.split, f.brief);
    if (!r.ok) return r;
    f.brief.budget = budget;
  }
  return fine;
}

/** What outside investors would put in, and what they would want for it. */
export function investorTerms(s: GameState, f: Film): { maxShare: number; premium: number } {
  const st = player(s);
  const director = f.directorId !== null ? s.talent[f.directorId]! : null;
  const faith = st.commercial * 0.24 + st.prestige * 0.12 + investorFaith(s, st.id, f.genre) + st.reliability * 0.12 + castFame(f, s.talent) * 0.35 + (director ? director.reputation * 0.2 : 0) + (f.script.quality - 50) * 0.5 + (f.franchiseId ? 15 : 0);
  const climate = BAL.difficulty[s.difficulty].investors;
  return { maxShare: clamp(0.15 + faith / 130 + climate, 0.1, 0.75), premium: clamp(1.42 - faith / 240 - climate + noise01(s.seedNum, f.id, 91) * 0.08, 1.04, 1.5) };
}
export function setInvestors(s: GameState, filmId: number, fraction: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'packaging') return no('Investors come in once there is a script and before the greenlight.');
  const t = investorTerms(s, f);
  if (!Number.isFinite(fraction)) return no('Enter a share.');
  // Less of their money means more of the studio's, and an approved budget has to stay one the studio can pay.
  if (!f.unset && fraction < (f.equityFraction ?? 0) && f.authorized !== null) {
    const need = ownPart({ costs: f.costs, equityFraction: fraction }, fullBudget(f));
    if (need > availableFor(s, f) && need > ownPart(f, fullBudget(f))) return no(`Without that money the budget needs ${usd(need)} from you, and you can put ${usd(availableFor(s, f))} into it. Lower the budget first.`);
  }
  if (fraction < 0 || fraction > t.maxShare + 0.001) return no(`Investors will cover at most ${Math.round(t.maxShare * 100)}% of this film.`);
  f.equity = fraction > 0 ? { share: Math.round(Math.min(0.9, fraction * t.premium) * 1000) / 1000, amount: 0 } : { share: 0, amount: 0 };
  f.equityFraction = fraction;
  return fine;
}
/** Investors pay their part of the planned costs up front. The contingency may never be spent, so it stays the studio's to find. */
export const investorCash = (f: Film) => Math.round((greenlightCost(f) - f.budget.contingency) * (f.equityFraction ?? 0));
export const greenlightCost = (f: Film) => f.budget.physical + f.budget.post + f.budget.contingency + talentCommitments(f);
/** How far the script, the signed fees and the planned shoot exceed the approved total. */
export const overBudget = (f: Film) => (f.authorized === null ? 0 : Math.max(0, f.costs.development + greenlightCost(f) - f.authorized));
export function greenlightProblems(s: GameState, f: Film): string[] {
  const out: string[] = [];
  if (f.script.drafts === 0) out.push('The screenplay is not finished.');
  if (f.directorId === null) out.push('No director.');
  for (const c of missingRoles(f)) out.push(`${c.name} is not cast.`);
  if (f.conflicts.length) out.push('A scheduling conflict is unresolved.');
  const cross = crossBlock(s, f, f.studioId);
  if (cross) out.push(cross);
  if (f.plan.start < s.week + f.plan.preWeeks) out.push(`The shoot must start at least ${f.plan.preWeeks} weeks from now.`);
  const over = overBudget(f);
  if (over > 0) out.push(`The package costs ${usd(over)} more than the ${usd(f.authorized!)} you approved. Raise the budget or trim it.`);
  const cost = greenlightCost(f) - investorCash(f);
  const have = availableToStart(s, f);
  if (f.unset && unfunded(s, f)) out.push('Its budget is not approved. It is more than you can fund.');
  else if (cost > have) out.push(`You need ${usd(cost)} and can put ${usd(have)} into it. That counts your cash, your credit and what films in production still need.`);
  return out;
}
/** Why the player's team may not start a finished package by itself. It follows the same rules, and never spends money the studio would have to borrow. */
export const teamCannotStart = (s: GameState, f: Film): string | null =>
  greenlightProblems(s, f)[0] ?? (greenlightCost(f) - investorCash(f) > player(s).cash ? 'The studio would have to borrow for it.' : null);
export function greenlight(s: GameState, filmId: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'packaging') return no('This film is not ready to greenlight.');
  const p = greenlightProblems(s, f);
  if (p.length) return no(p[0]!);
  delete f.unset;
  if (f.equityFraction) {
    f.equity.amount = investorCash(f);
    book(s, player(s), f.equity.amount, 'Investor money', 'equity', f);
  }
  beginPreproduction(s, f);
  return fine;
}
export function abandon(s: GameState, filmId: number): Result {
  const f = mine(s, filmId);
  if (['released', 'library', 'abandoned'].includes(f.stage)) return no('This film cannot be abandoned.');
  if (['finished', 'scheduled', 'shelved'].includes(f.stage)) return no('The film is finished. Release it, sell it, or leave it waiting.');
  if (f.deals.length) return no('You have sold the rights. The film has to be delivered.');
  const people = shootPeople(s, f);
  for (const { t } of people) bumpRel(s, t.id, s.playerId, -9);
  if (f.stage === 'preproduction' || f.stage === 'shooting') player(s).reliability = Math.max(0, player(s).reliability - 8);
  // Investors get back whatever has not been spent.
  if (f.equity.amount > 0) {
    const left = Math.max(0, f.equity.amount - sum(Object.values(f.costs)) * (f.equityFraction ?? 0));
    if (left > 0) {
      f.investorPaid += Math.round(left);
      book(s, player(s), -left, 'Returned to investors', 'payout', f);
    }
  }
  cancelFilm(s, f);
  f.held = null;
  for (const n of Object.values(s.negotiations)) if (n.filmId === f.id && n.status === 'open') n.status = 'dead';
  return fine;
}
/** Sells an unmade project to whoever wants it. The script goes with it. */
export function projectValue(s: GameState, f: Film): number {
  // A buyer pays for the script. Readings for a cast that never signed are worth nothing to anyone else.
  const script = f.costs.rights + f.costs.development - sum(f.auditions.map((x) => x.cost));
  const paid = script * clamp(0.35 + (f.script.quality - 45) / 55, 0.1, 1.5) * (0.85 + noise01(s.seedNum, f.id, 5) * 0.3);
  // A bargain can be sold for what such a script fetches anywhere. Paying a writer far too much does not make the script worth more to anybody else.
  return Math.round(Math.min(paid, Math.max(script * 0.9, scriptWorth(f.script.quality, f.scope))) * 0.001) * 1000;
}
export function sellProject(s: GameState, filmId: number): Result<number> {
  const f = mine(s, filmId);
  if ((f.stage !== 'packaging' && f.stage !== 'held') || f.script.drafts === 0) return no('Only a project with a finished script can be sold.');
  if (f.franchiseId) return no('This story belongs to one of your franchises.');
  const v = projectValue(s, f);
  const a = abandon(s, filmId);
  if (!a.ok) return a;
  book(s, player(s), v, 'Project sold', 'other', f);
  const id = newId(s);
  s.properties[id] = { id, kind: 'turnaround', title: f.title, synopsis: f.synopsis, characters: f.characters.map((x) => ({ ...x, actorId: null, salary: 0 })), relations: f.relations.map((x) => ({ ...x })), genre: f.genre, genre2: f.genre2, theme: f.theme, theme2: f.theme2, tone: f.tone, structure: f.structure, scope: f.scope, format: f.format, runtime: f.runtime, rating: f.rating, following: f.following ?? 0, quality: Math.round(f.script.quality), reader: Math.round(f.script.quality), originality: f.script.originality, ...(f.staged !== undefined ? { staged: f.staged } : {}), ask: Math.max(10_000, v), ownerId: null, optionUntil: null, optionedBy: null, optionPaid: 0, created: s.week, writerId: f.script.writerId, sourceFilmId: null, franchiseId: null, attached: [] };
  return ok(v);
}

// ---------------------------------------------------------------- distribution

const openOffer = <T extends { id: number }>(list: T[], id: number) => list.find((o) => o.id === id);
export function takeDistribution(s: GameState, offerId: number): Result {
  const o = openOffer(s.distributionOffers, offerId);
  if (!o || (o.status !== 'open' && o.status !== 'final')) return no('That offer is no longer available.');
  const f = mine(s, o.filmId);
  const d = s.distributors[o.distributorId]!;
  if (f.stage === 'released') {
    // A buyer for places the film has not reached. Everything already sold or playing stays as it is.
    if (o.terms.regions.some((r) => !unsold(f).includes(r))) return no('Those rights are already sold.');
    openLate(s, f, o, s.week);
    news(s, { kind: 'deal', text: `${d.name} takes ${f.title} to new territories.`, filmId: f.id, studioId: s.playerId, weight: 2 });
    return fine;
  }
  if (f.stage !== 'finished') return no('This film already has a release plan.');
  acceptDistribution(s, o);
  news(s, { kind: 'deal', text: `${d.name} picks up ${f.title} from ${player(s).name}.`, filmId: f.id, studioId: s.playerId, weight: 1 });
  if (f.release) f.release.selfReleased = f.release.selfReleased.filter((r) => !dealFor(f, r));
  if (f.campaign) f.campaign = null;
  const boss = f.deals.find((x) => x.timing === 'distributor');
  const aim = f.pencil;
  if (boss) {
    announce(s, f, boss.week !== undefined ? settleWeek(s, f, boss) : pickReleaseWeek(s, f, s.week + leadWeeks(boss.marketing) + 2, 20, 0.95, rngFor(s, 'ai')));
    if (aim !== undefined && aim !== f.release!.week) tell(s, f, `${d.name} will open ${f.title} on ${fridayLabel(f.release!.week)}, not ${fridayLabel(aim)} as you had planned.`);
  } else if (!f.release && aim === undefined && o.terms.week !== undefined) f.pencil = o.terms.week;
  return fine;
}
export function haggleDistribution(s: GameState, offerId: number, ask: { feePct: number; marketing: number; minimumGuarantee: number }): Result<string> {
  const o = openOffer(s.distributionOffers, offerId);
  if (!o || o.status !== 'open') return no('There is no counteroffer left to make.');
  mine(s, o.filmId);
  if (![ask.feePct, ask.marketing, ask.minimumGuarantee].every(Number.isFinite)) return no('Enter an amount.');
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
  // Leaving a territory gives its screens back, so it can be booked again from the start.
  const left = f.release.selfReleased.filter((r) => !next.includes(r));
  s.exhibitionOffers = s.exhibitionOffers.filter((o) => !(o.filmId === f.id && left.includes(o.region)));
  for (const r of left) for (const c of CHAINS_BY_REGION[r]!) f.release.promised[c] = 0;
  f.release.bookings = f.release.bookings.filter((b) => next.includes(b.region));
  f.release.selfReleased = next;
  for (const r of left) delete f.release.wait[r];
  if (next.length && next.every((r) => f.release!.wait[r])) f.release.wait = {};
  if (f.campaign) f.campaign = null;
  return fine;
}
/** Wide, limited or platform. Theatres and money are planned around this, so changing it starts the booking again. */
export function setReleaseType(s: GameState, filmId: number, type: ReleaseType): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'finished') return no('The release plan is locked.');
  if (f.deals.length) return no('The format is part of the deal you signed.');
  if (f.releaseType === type) return fine;
  f.releaseType = type;
  s.exhibitionOffers = s.exhibitionOffers.filter((o) => o.filmId !== f.id);
  if (f.release) {
    f.release.bookings = [];
    f.release.promised.fill(0);
  }
  if (f.campaign) refreshInterest(s, f);
  return fine;
}
/** Holds a territory back so it opens some weeks after the rest. Theatres are booked for a week, so any booking there starts again. */
export function setTerritoryWait(s: GameState, filmId: number, r: number, weeks: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'finished' || !f.release) return no(f.release ? 'The release plan is locked.' : 'Pick a release date first.');
  if (!f.release.selfReleased.includes(r)) return no('You are not releasing it there yourself.');
  if (!Number.isInteger(weeks) || weeks < 0 || weeks > 12) return no('A territory can wait up to twelve weeks.');
  if (weeks > 0 && !f.release.selfReleased.some((x) => x !== r && !f.release!.wait[x])) return no('Somewhere has to go first.');
  if ((f.release.wait[r] ?? 0) === weeks) return fine;
  if (weeks) f.release.wait[r] = weeks;
  else delete f.release.wait[r];
  s.exhibitionOffers = s.exhibitionOffers.filter((o) => !(o.filmId === f.id && o.region === r && o.kind === 'opening'));
  for (const c of CHAINS_BY_REGION[r]!) f.release.promised[c] = 0;
  f.release.bookings = f.release.bookings.filter((b) => b.region !== r);
  return fine;
}
/** Uses one of a film's campaign moments. */
export function useBeat(s: GameState, filmId: number, beat: Beat): Result {
  const f = mine(s, filmId);
  const b = beatState(s, f, beat);
  if (b.why) return no(b.why);
  if (beat === 'extension' || beat === 'awards') return no('Choose how much to spend first.');
  if (!affordable(s, b.cost)) return broke(s, b.cost);
  approveAds(s, f, Math.max(0, b.cost - unplanned(s, f)));
  runBeat(s, f, beat);
  if (f.campaign && f.release) refreshInterest(s, f);
  return fine;
}
/** Approves a budget for the campaign and plans it. Zero is an answer: the film opens with no paid advertising. */
export function briefCampaign(s: GameState, filmId: number, budget: number, shares: Split, aimed: Aimed = {}): Result<Campaign> {
  const f = mine(s, filmId);
  if (!(Number.isFinite(budget) && budget >= 0)) return no('Enter a budget.');
  const bad = splitProblem(shares);
  if (bad) return no(bad);
  if (!f.release) return no('Pick a release date first.');
  if (!f.release.selfReleased.length) return no('Your distributor is running this campaign.');
  const plan = planBrief(s, f, budget, shares, aimed);
  const r = setCampaign(s, filmId, plan);
  if (r.ok) f.brief = { budget: f.brief.budget, split: { ...shares }, ...(aimed.audience?.length ? { audience: aimed.audience } : {}), ...(aimed.regions?.length ? { regions: aimed.regions } : {}), ...(aimed.angle ? { angle: aimed.angle } : {}) };
  return r;
}
export function rescheduleCost(s: GameState, f: Film): number {
  if (!f.release || f.stage !== 'scheduled') return 0;
  const near = f.release.week - s.week;
  return roundMoney((f.campaign?.spent ?? 0) * 0.25 + (near < 6 ? 60_000 : 15_000) + sum(f.release.bookings.map((b) => b.openingScreens)) * 25);
}
/** Pencils in an opening. It is the studio's own note: nobody is told, nothing is booked and it can be changed or dropped for nothing. */
export function setAim(s: GameState, filmId: number, week: number | null): Result {
  const f = mine(s, filmId);
  if (week === null) {
    delete f.pencil;
    return fine;
  }
  if (!AIMS.includes(f.stage) || f.release) return no('This film already has a date.');
  if (!Number.isInteger(week)) return no('Pick a week.');
  const first = earliestOpening(s, f);
  if (week < first) return no(`It cannot be ready before ${fridayLabel(first)}.`);
  if (week > s.week + 156) return no('Pick a date within three years.');
  f.pencil = week;
  return fine;
}
const AIMS: readonly Film['stage'][] = ['concept', 'writing', 'packaging', 'preproduction', 'shooting', 'post', 'finished'];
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
  const wanted = f.release?.bookings.map((b) => ({ ...b })) ?? [];
  // Exactly what the preview showed: contracts move in full wherever the new week has room for them.
  const plan = rebooking(s, f, week);
  announce(s, f, week);
  f.release!.bookings = [];
  f.release!.promised.fill(0);
  for (const b of wanted) {
    const open = plan.find((x) => x.region === b.region)!.open;
    if (open > 0) bookRegion(s, f, b.region, open, b.share, b.guaranteeWeeks, Math.floor((b.floor / Math.max(1, b.base)) * open));
  }
  if (f.campaign) f.campaign.startWeek = Math.max(s.week, week - leadWeeks(f.campaign.budget));
  // Circuits quoted for the old week, so anything not yet booked is quoted again.
  s.exhibitionOffers = s.exhibitionOffers.filter((o) => o.filmId !== f.id || o.kind !== 'opening' || o.status === 'accepted');
  for (const o of s.exhibitionOffers) if (o.filmId === f.id && o.kind === 'opening') o.expires = week;
  if (f.campaign) {
    refreshInterest(s, f);
    noteForecast(s, f, f.release!.bookings.length ? 'booked' : 'plan');
  }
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
  // The number on the table is the number you get. If the theatres changed, the offer changes first.
  if (refreshOffer(s, o)) return no(o.note);
  if (o.kind === 'extension') {
    acceptExtension(s, o);
    return ok(o.screens);
  }
  if (!f.release) return no('Pick a release date first.');
  if (alreadyOpen(s, f, o.region)) return no(`${f.title} has already opened there.`);
  const cost = bookingFee(s, o.screens);
  if (!affordable(s, cost)) return broke(s, cost);
  const got = bookRegion(s, f, o.region, o.screens, o.share, o.weeks, o.floor);
  spend(s, f, 'marketing', cost);
  o.status = 'accepted';
  noteForecast(s, f, 'booked');
  return ok(got);
}
export function haggleExhibition(s: GameState, offerId: number, ask: { screens: number; share: number; weeks: number; floor?: number }): Result<string> {
  const o = openOffer(s.exhibitionOffers, offerId);
  if (!o || o.status !== 'open') return no('There is no counteroffer left to make.');
  const f = mine(s, o.filmId);
  if (![ask.screens, ask.share, ask.weeks, ask.floor ?? 0].every(Number.isFinite)) return no('Enter an amount.');
  const answer = counterExhibition(s, o, ask);
  if (answer === 'withdrawn' && o.kind === 'extension') {
    declineExtension(s, o);
    o.note = o.extra ? 'The circuits pulled the offer. Your current booking stands.' : 'The circuits pulled the offer. The run ends here.';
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
  if (p.budget < 0 || !Number.isFinite(p.budget)) return no('Enter a budget.');
  if (f.campaign && p.budget < f.campaign.spent - sum(f.deals.map((d) => d.marketingSpent)) - 1) return no('You have already spent more than that.');
  if (!affordable(s, p.budget)) return broke(s, p.budget);
  const channels = sum(CHANNEL_IDS.map((c) => Math.max(0, p.mix[c] ?? 0)));
  if (channels <= 0) return no('Choose at least one channel.');
  const base = jointCampaign(s, f, p.budget, own, f.release.week - s.week, p.regions);
  f.campaign = {
    ...base,
    angle: p.angle,
    // Shares of spend, whatever scale they were entered on.
    mix: Object.fromEntries(CHANNEL_IDS.filter((c) => (p.mix[c] ?? 0) > 0).map((c) => [c, (p.mix[c]! / channels) * 100])),
    holdback: clamp(p.holdback, 0, 0.5),
    mismatch: angleMismatch(s, f, p.angle),
    reach: f.campaign?.reach ?? vec(),
    buzz: f.campaign?.buzz ?? vec(),
    log: f.campaign?.log ?? [],
    funded: f.campaign?.funded ?? base.funded,
    startWeek: f.stage === 'scheduled' ? (f.campaign?.startWeek ?? base.startWeek) : Math.max(s.week, f.release.week - leadWeeks(base.budget)),
  };
  // The figure the player set is the figure approved, with whatever a trailer or a premiere has already cost.
  f.brief = { ...f.brief, budget: Math.ceil(f.adsPaid + planned(f)) };
  refreshInterest(s, f);
  noteForecast(s, f, f.release.bookings.length ? 'booked' : 'plan');
  return ok(f.campaign);
}
/**
 * Points what has not been spent yet at something else. The total stays what it was, and so does everything already paid for.
 * A team that runs the campaign does the same through this.
 */
export function redirectCampaign(s: GameState, filmId: number, shares: Split): Result {
  const f = mine(s, filmId);
  const c = f.campaign;
  if (!c || !f.release || (f.stage !== 'scheduled' && f.stage !== 'released')) return no('There is no campaign to change.');
  if (!f.release.selfReleased.length) return no('Your distributor is running this campaign.');
  if (f.stage === 'released' && s.week - f.release.week > 3 && !f.release.build) return no('Paid marketing stops helping after the first month.');
  const bad = splitProblem(shares);
  if (bad) return no(bad);
  if (planned(f) < 1) return no('Everything approved has been spent.');
  redirect(s, f, shares);
  return fine;
}
export const suggestedMix = (s: GameState, f: Film, budget: number) => autoMix(s, f, budget);
/** Extra spending while the film is in theatres. */
export function boostCampaign(s: GameState, filmId: number, amount: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'released' || !f.campaign || !f.release) return no('The film is not in theatres.');
  if (!f.release.selfReleased.length) return no('Your distributor is running this campaign.');
  if (s.week - f.release.week > 3) return no('Paid marketing stops helping after the first month.');
  if (!(amount > 0)) return no('Enter an amount.');
  if (!affordable(s, amount)) return broke(s, amount);
  const c = f.campaign;
  const left = c.budget - c.spent;
  addMoney(f, Math.round(amount));
  agreePlan(s, f);
  c.holdback = Math.max(c.holdback, Math.min(1, (left + amount) / c.budget));
  f.beats.extension ??= s.week;
  c.log.push({ week: s.week, kind: 'spend', text: `Added ${usd(amount)} after opening.`, good: true });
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
/** Where it should go has been answered some other way, so nobody asks any more. */
function settled(s: GameState, f: Film): void {
  s.decisions = s.decisions.filter((d) => !((d.kind === 'digital' || d.kind === 'impasse') && d.filmId === f.id));
  delete f.stuck;
}
export function confirmRelease(s: GameState, filmId: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'finished') return no('This film already has a release plan.');
  const p = releaseProblems(s, f);
  if (p.length) return no(p[0]!);
  const rel = f.release!;
  f.campaign ??= jointCampaign(s, f, 0, [], rel.week - s.week);
  f.stage = 'scheduled';
  noteForecast(s, f, rel.bookings.length ? 'booked' : 'plan');
  for (const o of s.distributionOffers) if (o.filmId === f.id && (o.status === 'open' || o.status === 'final')) o.status = 'declined';
  settled(s, f);
  news(s, { kind: 'release', text: `${player(s).name} dates ${f.title}.`, filmId: f.id, studioId: s.playerId, weight: 1 });
  return fine;
}
export function sellDigital(s: GameState, filmId: number, buyer?: number): Result<number> {
  const f = mine(s, filmId);
  if (f.stage !== 'finished' && f.stage !== 'shelved') return no('Only an unreleased film can go straight to digital.');
  if (f.screened === null) return no('Critics have not seen it yet.');
  if (f.deals.length) return no('You have already sold theatrical rights.');
  const offers = premiereOffers(s, f);
  const v = (buyer === undefined ? offers[0] : offers.find((o) => o.buyer === buyer))?.price ?? 0;
  if (!v) return no(offers.length ? 'That service is not interested.' : 'No digital service wants this film.');
  if (f.stage === 'shelved') s.active.push(f.id);
  goDigital(s, f, 'chosen', buyer);
  return ok(v);
}
/** Sends the team out again with a film that was put on hold. The player asked for it, so it happens whether or not anything has changed. */
/** Has everybody asked once more about a film on hold, whoever runs its release. The wait starts here whatever they say. */
export function lookAgain(s: GameState, filmId: number): Result<string> {
  const f = mine(s, filmId);
  if (!f.stuck || f.stage !== 'finished') return no('This film is not on hold.');
  if (s.decisions.some((d) => d.kind === 'impasse' && d.filmId === f.id)) return no('Answer the question about it first.');
  const from = askAgainFrom(s, f);
  if (from !== null) return no(`Everybody has just been asked. You can ask again from ${fridayLabel(from)}.`);
  return ok(askAround(s, f));
}
/** Sells the one exclusive window a film gets after a good run. */
export function takeWindow(s: GameState, offerId: number): Result<number> {
  const o = openOffer(s.digitalOffers, offerId);
  if (!o || o.status !== 'open') return no('That offer is no longer available.');
  const f = mine(s, o.filmId);
  if (f.window || !f.library || f.library.sold) return no('These rights have already been sold.');
  sellWindow(s, f, o);
  return ok(o.price);
}
export function refuseWindow(s: GameState, offerId: number): Result {
  const o = openOffer(s.digitalOffers, offerId);
  if (!o) return no('That offer is no longer available.');
  mine(s, o.filmId);
  s.digitalOffers = s.digitalOffers.filter((x) => x !== o);
  return fine;
}
/** Shows an early cut to strangers before it is finished. Once per film. */
export function bookTest(s: GameState, filmId: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'shooting' && f.stage !== 'post') return no(['released', 'library', 'finished', 'scheduled'].includes(f.stage) ? 'The film is finished.' : 'There is nothing to show yet.');
  if (f.test) return no('This film already has a test screening.');
  if (f.stage === 'post' && f.weeksLeft < 1) return no('It is too late to change the cut.');
  const cost = screeningCost(f);
  if (!affordable(s, cost)) return broke(s, cost);
  bookScreening(s, f);
  return fine;
}
/** What the studio asks of the film. Everyone hired is told, so it cannot change once they are shooting. */
export function setDirection(s: GameState, filmId: number, direction: Direction): Result {
  const f = mine(s, filmId);
  if (!['concept', 'writing', 'packaging', 'preproduction'].includes(f.stage)) return no('The film is already shooting.');
  f.direction = direction;
  briefChanged(s, f);
  return fine;
}
export const recutCost = (f: Film) => Math.max(40_000, Math.round((f.budget.post * 0.3) / 1000) * 1000);
/** One chance to go back to the edit. It may help; critics see it again and buyers bid again. */
export function recut(s: GameState, filmId: number): Result {
  const f = mine(s, filmId);
  if (f.stage !== 'finished' || f.screened === null) return no('There is no finished film to recut.');
  if (f.recut) return no('This film has already been recut once.');
  if (f.deals.length) return no('The version you sold is the version they get.');
  if (pending(f)) return no('A festival has this cut. Wait until it has answered and played.');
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
  settled(s, f);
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
  const away = pending(f);
  if (away) away.status = 'withdrawn';
  f.stage = 'shelved';
  settled(s, f);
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
  // Beating another studio's offer ends it. There is no second round.
  return purchase(s, o.propertyId, priceToWin(o), () => (o.status = 'accepted'));
}
function purchase(s: GameState, propertyId: number, price: number, done: () => void): Result<Film | Franchise> {
  const p = s.properties[propertyId]!;
  if (p.ownerId !== null || (p.optionedBy !== null && p.optionedBy !== s.playerId)) return no('Someone else holds the rights.');
  const cost = Math.max(0, price - (p.optionedBy === s.playerId ? p.optionPaid : 0));
  if (!affordable(s, cost)) return broke(s, cost);
  done();
  const f = developProperty(s, rngFor(s, 'names'), p, s.playerId, cost);
  if (p.broughtBy !== undefined) bumpRel(s, p.broughtBy, s.playerId, 5);
  // A figure to start from. Nobody has approved it, and the studio's people do not hire against it until it is one the studio could pay.
  applyBudget(f, allocate(usualBudget(s, f), f));
  f.unset = 'bought';
  recalcPlan(s, f);
  for (const t of honour(s, f, p)) news(s, { kind: 'career', text: `${t.name} had signed on to ${f.title}, but cannot make the dates.`, filmId: f.id, studioId: s.playerId, weight: 2 });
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
  if (o.rival) return no('Another studio wants to buy it outright. An option would not stop them.');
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
  if (!canFound(s, f)) return no('Only a released, scripted film can start a franchise.');
  return ok(foundFranchise(s, f));
}
export function draftFranchiseFilm(s: GameState, franchiseId: number, mode: FranchiseMode, crossId: number | null = null): Result<Concept> {
  const fr = s.franchises[franchiseId];
  if (!fr || fr.ownerId !== s.playerId) return no('You do not own this franchise.');
  if (!modesFor(s, fr).includes(mode)) return no('The story so far does not allow that.');
  if (crossId !== null && !crossWith(s, fr).some((x) => x.id === crossId)) return no('You need the rights to both franchises.');
  return ok(franchiseConcept(s, rngFor(s, 'names'), fr, mode, crossId));
}
export { franchisePrice };
export function buyFranchise(s: GameState, franchiseId: number): Result {
  const fr = s.franchises[franchiseId]!;
  const price = franchisePrice(s, fr);
  if (price === null) return no('The owner will not sell.');
  if (activeFilms(s).some((f) => partOf(f, fr.id))) return no('The owner has a new chapter in the works.');
  if (relValue(s, fr.ownerId, s.playerId) < -40) return no('The owner will not deal with you.');
  if (!affordable(s, price)) return broke(s, price);
  transfer(s, fr, player(s), price);
  return fine;
}
/** One counteroffer on a series, like every company-to-company negotiation. */
export function haggleFranchise(s: GameState, franchiseId: number, amount: number): Result<string> {
  const fr = s.franchises[franchiseId]!;
  if (franchisePrice(s, fr) === null) return no('The owner will not sell.');
  if (listingOf(s, fr.id)?.countered) return no('There is no counteroffer left to make.');
  if (!(amount > 0)) return no('Enter an amount.');
  return ok(haggleSeries(s, fr, amount).note);
}
export function listFranchise(s: GameState, franchiseId: number, ask: number): Result {
  const fr = s.franchises[franchiseId];
  if (!fr || fr.ownerId !== s.playerId) return no('You do not own this franchise.');
  if (listingOf(s, fr.id)) return no('This franchise is already on the market.');
  if (activeFilms(s).some((f) => partOf(f, fr.id))) return no('Finish the chapter you are making first.');
  if (!(ask > 0)) return no('Enter an asking price.');
  if (ask > seriesValue(fr) * 6) return no('Nobody will call at that price.');
  list(s, fr, ask, `${player(s).name} is open to offers.`);
  return fine;
}
export function unlistFranchise(s: GameState, franchiseId: number): Result {
  if (s.franchises[franchiseId]?.ownerId !== s.playerId) return no('You do not own this franchise.');
  s.listings = s.listings.filter((l) => l.franchiseId !== franchiseId);
  s.decisions = s.decisions.filter((d) => !(d.kind === 'rights' && d.data.franchiseId === franchiseId));
  return fine;
}

// ---------------------------------------------------------------- series roadmaps

function chapter(s: GameState, id: number): RoadmapItem {
  const i = s.roadmap.find((x) => x.id === id);
  if (!i || s.franchises[i.franchiseId]?.ownerId !== s.playerId) throw new Error('Not your roadmap');
  return i;
}
export function addChapter(s: GameState, franchiseId: number, mode: FranchiseMode, target: number, title?: string): Result<RoadmapItem> {
  const fr = s.franchises[franchiseId];
  if (!fr || fr.ownerId !== s.playerId) return no('You do not own this franchise.');
  if (!modesFor(s, fr).includes(mode)) return no('The story so far does not allow that.');
  if (target < s.week + 30) return no('A film needs at least 30 weeks. Pick a later date.');
  if (s.roadmap.filter((x) => x.franchiseId === fr.id && x.status === 'planned').length >= 8) return no('Eight planned chapters is the limit.');
  return ok(planChapter(s, rngFor(s, 'names'), fr, mode, target, title?.trim() || undefined));
}
export function editChapter(s: GameState, id: number, patch: Partial<Pick<RoadmapItem, 'title' | 'mode' | 'target' | 'note'>>): Result {
  const i = chapter(s, id);
  if (i.status !== 'planned') return no('This chapter is already under way. Change the film itself.');
  if (patch.title !== undefined && !patch.title.trim()) return no('Give the chapter a title.');
  if (patch.target !== undefined && patch.target < s.week + 30) return no('A film needs at least 30 weeks. Pick a later date.');
  if (patch.mode && !modesFor(s, s.franchises[i.franchiseId]!).includes(patch.mode)) return no('The story so far does not allow that.');
  // Fans notice when an announced film slips.
  if (i.announced && patch.target !== undefined && patch.target > i.target + 8) {
    const fr = s.franchises[i.franchiseId]!;
    fr.loyalty = Math.max(0, fr.loyalty - 1.5);
    news(s, { kind: 'franchise', text: `${player(s).name} has pushed back ${i.title}.`, franchiseId: fr.id, studioId: s.playerId, weight: 1 });
  }
  Object.assign(i, patch);
  return fine;
}
export function publishChapter(s: GameState, id: number): Result {
  const i = chapter(s, id);
  if (i.status === 'cancelled') return no('This chapter was cancelled.');
  if (i.announced) return no('It has already been announced.');
  announceChapter(s, i);
  return fine;
}
export function dropChapter(s: GameState, id: number): Result {
  const i = chapter(s, id);
  if (i.status !== 'planned') return no('This chapter is already under way. Abandon the film instead.');
  if (i.announced) cancelChapter(s, i);
  else s.roadmap = s.roadmap.filter((x) => x !== i);
  return fine;
}
/** Draws the concept for a planned chapter. createFromChapter turns it into a project. */
export function draftChapter(s: GameState, id: number): Result<Concept> {
  const i = chapter(s, id);
  if (i.status !== 'planned') return no('This chapter is already under way.');
  const fr = s.franchises[i.franchiseId]!;
  if (!modesFor(s, fr).includes(i.mode)) return no('The story so far no longer allows that. Change the type of film first.');
  return ok({ ...franchiseConcept(s, rngFor(s, 'names'), fr, i.mode), title: i.title });
}
export function createFromChapter(s: GameState, id: number, c: Concept, total?: number, preset?: BudgetPreset, approve = true): Result<Film> {
  const i = chapter(s, id);
  if (i.status !== 'planned') return no('This chapter is already under way.');
  const r = createProject(s, c, total, preset, approve);
  if (r.ok) linkChapter(i, r.value);
  return r;
}

// ---------------------------------------------------------------- talent agreements

export interface PactTalks {
  terms: PactTerms;
  willing: boolean;
  reasons: { good: boolean; text: string }[];
}
export function pactTalks(s: GameState, talentId: number, kind: PactKind, films = 2, sweeten = 1, extras: PactExtras = {}): Result<PactTalks> {
  const t = s.talent[talentId]!;
  if (t.retired !== null) return no(`${t.name} has retired.`);
  if (t.pact !== null) return no(pactOf(s, t)?.studioId === s.playerId ? 'You already have an agreement.' : `${t.name} has an agreement with another studio.`);
  if (Object.values(s.agreements).filter((a) => a.studioId === s.playerId).length >= 12) return no('Twelve agreements at once is the limit.');
  sweeten = clamp(sweeten, 1, 1.5);
  if (extras.franchiseId != null && s.franchises[extras.franchiseId]?.ownerId !== s.playerId) return no('You do not own this franchise.');
  if (extras.role != null && !s.franchises[extras.franchiseId ?? -1]?.characters.some((c) => c.id === extras.role)) return no('That part is not in this series.');
  const i = pactInterest(s, t, player(s), kind, sweeten, extras);
  return ok({ terms: pactTerms(t, kind, films, sweeten, extras), willing: i.willing, reasons: i.reasons });
}
export function signAgreement(s: GameState, talentId: number, kind: PactKind, films = 2, sweeten = 1, extras: PactExtras = {}): Result {
  const r = pactTalks(s, talentId, kind, films, sweeten, extras);
  if (!r.ok) return r;
  if (!r.value.willing) return no('They are not interested in that arrangement.');
  if (!affordable(s, r.value.terms.signing)) return broke(s, r.value.terms.signing);
  signPact(s, player(s), s.talent[talentId]!, r.value.terms);
  return fine;
}
const proposal = (s: GameState, id: number) => s.proposals.find((p) => p.id === id && (p.status === 'open' || p.status === 'final'));
/** Signs what somebody proposed. Pays the signing money today and, when they brought a story, starts it as a film in development. */
export function acceptProposal(s: GameState, id: number): Result<Film | null> {
  const p = proposal(s, id);
  if (!p) return no('That proposal is gone.');
  const t = s.talent[p.talentId]!;
  if (t.pact !== null) return no(`${t.name} already has an agreement.`);
  if (Object.values(s.agreements).filter((a) => a.studioId === s.playerId).length >= 12) return no('Twelve agreements at once is the limit.');
  if (!affordable(s, p.terms.signing)) return broke(s, p.terms.signing);
  signPact(s, player(s), t, p.terms);
  closeProposal(s, p, 'signed', '');
  const story = p.propertyId !== null ? s.properties[p.propertyId] : undefined;
  if (!story) return ok(null);
  story.optionUntil = null;
  const f = developProperty(s, rngFor(s, 'names'), story, s.playerId, 0);
  applyBudget(f, allocate(usualBudget(s, f), f));
  f.unset = 'bought';
  recalcPlan(s, f);
  honour(s, f, story);
  return ok(f);
}
/** The one chance to answer with another fee. The signing money and the cost of films never made follow it. */
export function counterProposal(s: GameState, id: number, fee: number): Result<string> {
  const p = proposal(s, id);
  if (!p || p.status !== 'open' || p.countered) return no('There is no counteroffer left to make.');
  if (!(fee > 0)) return no('Enter an amount.');
  if (fee >= p.terms.base) return no('That is no less than they ask.');
  answerCounter(s, p, Math.round(fee));
  return ok(p.note);
}
/** Turning somebody down politely costs nothing. They may not ask again for years. */
export function passProposal(s: GameState, id: number): Result {
  const p = proposal(s, id);
  if (!p) return no('That proposal is gone.');
  closeProposal(s, p, 'ended', 'You passed.');
  return fine;
}
export function cancelAgreement(s: GameState, agreementId: number): Result {
  const a = s.agreements[agreementId];
  if (!a || a.studioId !== s.playerId) return no('That agreement has ended.');
  endPact(s, a, true);
  s.decisions = s.decisions.filter((d) => d.data.agreementId !== a.id);
  return fine;
}

// ---------------------------------------------------------------- other producers' films, and the end of a film's life

export function bidForFilm(s: GameState, filmId: number, bid: { feePct: number; marketing: number; minimumGuarantee: number; regions: number[] }): Result {
  const m = s.filmMarket.find((x) => x.filmId === filmId);
  if (!m || s.films[filmId]?.stage !== 'finished') return no('The film has been sold.');
  if (!canAcquire(s)) return no('Producers want a distributor. Open a distribution arm first.');
  if (!bid.regions.length) return no('Choose at least one territory.');
  if (!(bid.marketing >= 60_000)) return no(`Commit at least ${usd(60_000)} to marketing.`);
  if (!(bid.minimumGuarantee >= 0)) return no('Enter a guarantee, or zero.');
  const cost = bid.marketing + bid.minimumGuarantee;
  if (!affordable(s, cost)) return broke(s, cost);
  m.bid = { feePct: Math.round(clamp(bid.feePct, 0.05, 0.4) * 200) / 200, marketing: Math.round(bid.marketing), minimumGuarantee: Math.round(bid.minimumGuarantee), regions: [...new Set(bid.regions)].sort((a, b) => a - b) };
  return fine;
}
export function withdrawBid(s: GameState, filmId: number): Result {
  const m = s.filmMarket.find((x) => x.filmId === filmId);
  if (m) m.bid = null;
  return fine;
}
export { valuation as filmValuation };
/** What a buyer would pay today for everything a film still has to earn at home. */
export function homeRightsValue(s: GameState, f: Film): number {
  if (!f.library || f.stage !== 'library') return 0;
  const left = f.library.total - f.library.paid;
  return left < 40_000 ? 0 : Math.round((left * (0.72 + noise01(s.seedNum, f.id, 17) * 0.12)) / 1000) * 1000;
}
export function sellHomeRights(s: GameState, filmId: number): Result<number> {
  const f = mine(s, filmId);
  const v = homeRightsValue(s, f);
  if (!v) return no('There is nothing left to sell.');
  f.library!.total = f.library!.paid;
  f.library!.sold = true;
  receive(s, f, v, 'ancillary', 'Home rights sold');
  return ok(v);
}
/** Asks circuits for more room while a film is selling well. */
export function askExpansion(s: GameState, filmId: number, region: number): Result {
  const f = mine(s, filmId);
  const b = f.release?.bookings.find((x) => x.region === region && !x.closed);
  const last = f.release?.weeks[f.release.weeks.length - 1];
  if (f.stage !== 'released' || !b || !last) return no('The film is not playing there.');
  if (!f.release!.selfReleased.includes(region)) return no('Your distributor handles these theatres.');
  if (s.exhibitionOffers.some((o) => o.filmId === f.id && o.region === region && o.kind === 'extension' && (o.status === 'open' || o.status === 'final'))) return no('There is already an offer on the table.');
  const screens = last.screens[region]!;
  const per = screens ? last.tickets[region]! / 7 / screens : 0;
  const target = BAL.exhibition.targetTickets;
  if (per < target * 0.8) return no(`Theatres are selling ${Math.round(per)} tickets a screen each day. They want about ${Math.round(target * 0.8)} before they add more.`);
  const o = extensionAsk(s, f, region, Math.round(screens * clamp(per / target + 0.25, 1.1, 2.2)), Math.max(2, b.until - s.week), true);
  if (o.screens <= screens * 1.03) {
    declineQuietly(s, o.id);
    return no('Every other screen is booked. Ask again when something closes.');
  }
  return fine;
}
function declineQuietly(s: GameState, offerId: number): void {
  s.exhibitionOffers = s.exhibitionOffers.filter((o) => o.id !== offerId);
  s.decisions = s.decisions.filter((d) => d.data.offerId !== offerId);
}

/** Films that would lose their releasing team if Distribution shrank below the level that runs one. */
const relying = (s: GameState): Film | undefined => activeFilms(s).find((f) => f.studioId === s.playerId && (f.stage === 'scheduled' || f.stage === 'released') && (f.release?.selfReleased.length ?? 0) > 0);

/** Pays to raise a department one level. The old level keeps working, at the old cost, until the new one opens. */
export function expandDepartment(s: GameState, d: DepartmentId): Result {
  const x = s.departments[d];
  if (x.plan) return no('This department is already growing.');
  const next = nextLevel(s, d);
  if (!next) return no('It is already at the highest level.');
  if (d === 'distribution' && next.to === ARM_LEVEL && player(s).commercial < 30) return no('Circuits need to see a few successful releases before they will work with you directly.');
  // Setting up is a choice, so it is paid from cash in hand and never from credit.
  if (player(s).cash < next.fee + next.yearly / 4) return no(`You need ${usd(next.fee + next.yearly / 4)} in cash: the setup and a first quarter of pay.`);
  payFee(s, d, next.fee, `setting up ${LEVEL_NAMES[next.to]}`);
  x.plan = { to: next.to, since: s.week, ready: s.week + next.weeks, paid: next.fee };
  return fine;
}
/** Stops an expansion. Half of what was paid comes back at first, less every week, and nothing once it is halfway there. */
export const cancelRefund = (s: GameState, d: DepartmentId): number => {
  const p = s.departments[d].plan;
  return p ? Math.round(p.paid * 0.5 * Math.max(0, 1 - (2 * (s.week - p.since)) / Math.max(1, p.ready - p.since))) : 0;
};
export function cancelExpansion(s: GameState, d: DepartmentId): Result {
  const x = s.departments[d];
  if (!x.plan) return no('Nothing is being set up.');
  const back = cancelRefund(s, d);
  if (back > 0) book(s, player(s), back, `${DEPARTMENTS[d].label} department, setup cancelled`, 'payroll');
  x.plan = null;
  return fine;
}
/** Takes a department down one level today. People who leave are owed notice. */
export function shrinkDepartment(s: GameState, d: DepartmentId): Result {
  if (s.departments[d].plan) return no('Cancel the expansion first.');
  const next = lowerLevel(s, d);
  if (!next) return no('There is no department to shrink.');
  if (d === 'distribution' && next.to < ARM_LEVEL && player(s).distributorId !== null) {
    const f = relying(s);
    if (f) return no(`${f.title} depends on this team for its release.`);
    if (s.filmMarket.some((m) => m.bid)) return no('You have an open bid on another film. Wait for the answer first.');
    if (Object.values(s.films).some((f2) => (f2.stage === 'scheduled' || f2.stage === 'released') && f2.deals.some((x) => x.distributorId === player(s).distributorId))) return no('This team is still releasing a film for another producer.');
  }
  payFee(s, d, next.fee, 'notice pay');
  setLevel(s, d, next.to);
  return fine;
}
export function borrow(s: GameState, amount: number): Result<Loan> {
  const t = loanTerms(s);
  if (!(amount >= 100_000)) return no('Banks do not write loans under $100K.');
  if (s.loans.length >= 4) return no('Four loans at once is the limit.');
  if (amount > t.most) return no(t.most >= 100_000 ? `The bank will lend up to ${usd(t.most)}.` : 'No bank will lend to you now.');
  return ok(takeLoan(s, 'bank', amount, t.rate));
}
export function payOff(s: GameState, loanId: number, amount: number): Result {
  const l = s.loans.find((x) => x.id === loanId);
  if (!l) return no('That loan is paid.');
  if (!(amount > 0)) return no('Enter an amount.');
  if (player(s).cash < Math.min(amount, l.balance)) return no('You do not have that much cash.');
  repay(s, l, amount);
  return fine;
}
/** Changes the studio's look. Nothing else about the studio changes. */
export function rebrand(s: GameState, look: { mark: number; color: string; accent: string; initials: string }): Result {
  if (!/^#[0-9a-f]{6}$/i.test(look.color) || !/^#[0-9a-f]{6}$/i.test(look.accent)) return no('Pick two colors.');
  const st = player(s);
  Object.assign(st, { mark: look.mark, color: look.color, accent: look.accent, initials: look.initials.trim().slice(0, 4).toUpperCase() || initialsOf(st.name) });
  return fine;
}

export function decide(s: GameState, decisionId: number, option: string): Result {
  const d = s.decisions.find((x) => x.id === decisionId);
  if (!d) return no('That decision has passed.');
  const o = d.kind === 'extension' && option === 'accept' ? s.exhibitionOffers.find((x) => x.id === d.data.offerId) : undefined;
  if (o && refreshOffer(s, o)) return no(o.note);
  // Parting with a director is the same act, at the same price, as on the cast page.
  if (d.kind === 'vision' && option === 'part') return s.films[d.filmId!]?.directorId === d.data.talentId ? dismiss(s, d.filmId!, null) : no('They are no longer on the film.');
  applyDecision(s, decisionId, option, 'answered', (f) => { const r = greenlight(s, f.id); return r.ok ? null : r.error; });
  return fine;
}
/** Offers a finished film to a festival. The entry fee is paid now and the travel only if it is chosen. */
export function sendToFestival(s: GameState, filmId: number, id: FestivalRun['id']): Result<FestivalRun> {
  const f = mine(s, filmId);
  const x = FESTIVAL[id];
  if (!x) return no('There is no such festival.');
  const block = festivalBlock(s, f, x);
  if (block) return no(block);
  if (!affordable(s, x.fee + x.travel)) return broke(s, x.fee + x.travel);
  return ok(sendTo(s, f, x));
}
/** Follows somebody or something in the trades, or stops. It changes what the player is shown and nothing about the business. */
export function toggleFollow(s: GameState, kind: Follow['kind'], id: number): Result {
  if (s.follows.some((x) => x.kind === kind && x.id === id)) {
    s.follows = s.follows.filter((x) => x.kind !== kind || x.id !== id);
    return fine;
  }
  if (kind === 'genre' ? !GENRES[id] : !{ talent: s.talent, studio: s.studios, franchise: s.franchises, film: s.films }[kind][id]) return no('There is nothing there to follow.');
  if (kind === 'film' && !isPublic(s.films[id]!)) return no('Nobody has announced that film.');
  if ((kind === 'studio' ? id : kind === 'film' ? s.films[id]!.studioId : 0) === s.playerId) return no('You will hear about your own studio anyway.');
  if (s.follows.length >= 120) return no('You can follow 120 at once. Stop following something first.');
  s.follows.push({ kind, id, since: s.week });
  return fine;
}
/** Writes down what the weeks just run brought. It changes nothing in the world. */
export function closeRun(s: GameState, was: Before, of: number | null): Result {
  if (s.week <= was.week) return no('No time has passed.');
  s.lastRun = noteRun(s, was, of);
  return fine;
}
/** Keeps a table of studios in view, or lets it go. Nobody is told, and nothing depends on it. */
export function togglePin(s: GameState, q: Pick<Pin, 'measure' | 'genre' | 'span' | 'small'>): Result {
  const pins = s.pins ?? [];
  if (pins.some((x) => samePin(x, q))) {
    s.pins = pins.filter((x) => !samePin(x, q));
    return fine;
  }
  if (!MEASURES[q.measure] || !SPANS.some((x) => x.id === q.span) || (q.genre !== null && !GENRES.includes(q.genre))) return no('There is no such table.');
  if (pins.length >= 6) return no('Six is the limit. Stop tracking something first.');
  s.pins = [...pins, { measure: q.measure, genre: q.genre, span: q.span, small: q.small, week: s.week, from: placeOf(s, q, s.playerId).at?.place ?? null }];
  return fine;
}
export function setSettings(s: GameState, patch: Partial<Settings>): Result {
  Object.assign(s.settings, patch);
  // A proposal nobody is meant to answer any more is taken back. Nothing in it was signed.
  if (patch.modes) dropStale(s);
  return fine;
}
export const debtRoom = (s: GameState) => ({ limit: creditLimit(s, player(s)), interest: BAL.difficulty[s.difficulty].interest });

export { bestAngle as adviseAngle } from './systems/marketing';
