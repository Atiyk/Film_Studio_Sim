import { usd } from '../usd';
import { hearReading } from './vision';
import { partWeights } from './weights';
import { trustIn } from './trust';
import { recordPull } from './access';
import { introOf, introPull } from './introductions';
import { attachedPull } from './attached';
import { line } from '../config/lines';
import { BAL } from '../config/balance';
import { GENRE_DEFS } from '../config/genres';
import { IMPORTANCE, RELATION_TYPES, TRAITS } from '../config/story';
import { ageOf, backendShare, bumpRel, filmProfit, libraryLeft, news, relValue, rngFor, sum } from '../core';
import { clamp, noise01, noiseN } from '../rng';
import type { Character, Film, GameState, Negotiation, PairResult, Studio, Talent, TalentKind } from '../types';
import { dropPactUse, heldElsewhere, pactFee, pactOf, pactPull, pactRate, usePact } from './agreements';
import { demandOf, type Story, suited } from './demands';
import { atHome, genreIdx, genreProf, productionNeeds, weekMemo } from './filmmath';
import { directionPull } from './direction';
import { isPartnership } from './partners';
import { favourite, originOf } from './series';

// ---------------------------------------------------------------- calendars

export const isFree = (t: Talent, start: number, end: number, ignoreFilm?: number) => t.retired === null && t.awayUntil <= start && !t.bookings.some((b) => b.filmId !== ignoreFilm && b.start < end && b.end > start);
export function earliestFree(t: Talent, from: number, weeks: number, ignoreFilm?: number): number {
  let at = Math.max(from, t.awayUntil);
  const list = t.bookings.filter((b) => b.filmId !== ignoreFilm && b.end > at).sort((a, b) => a.start - b.start);
  for (const b of list) if (b.start < at + weeks && b.end > at) at = b.end;
  return at;
}
export function addBooking(t: Talent, filmId: number, start: number, end: number): void {
  if (!isFree(t, start, end, filmId)) throw new Error(`Double booking refused for talent ${t.id} on film ${filmId}`);
  removeBooking(t, filmId);
  t.bookings.push({ filmId, start, end });
}
export function removeBooking(t: Talent, filmId: number): void {
  t.bookings = t.bookings.filter((b) => b.filmId !== filmId);
}
export const shootWindow = (f: Film): [number, number] => [f.plan.start, f.plan.start + f.plan.shootWeeks];
/** Everyone whose time the shoot holds. */
export const shootPeople = (s: GameState, f: Film): { t: Talent; characterId: number | null; from: number }[] => {
  const out: { t: Talent; characterId: number | null; from: number }[] = [];
  if (f.directorId !== null) out.push({ t: s.talent[f.directorId]!, characterId: null, from: f.plan.start });
  for (const c of f.characters) if (c.actorId !== null) out.push({ t: s.talent[c.actorId]!, characterId: c.id, from: Math.max(f.plan.start, c.lateFrom ?? 0) });
  return out;
};

// ---------------------------------------------------------------- fit

/** Ability in this role, 0-100, before the randomness of the day. Fame is deliberately absent. */
export function roleFit(s: GameState, t: Talent, c: Character, f: Story & Pick<Film, 'format'> & { franchiseId?: number | null; crossId?: number | null }): number {
  if (c.gender !== 'any' && c.gender !== t.gender) return 0;
  let agePenalty = 0;
  if (f.format !== 'animation') {
    const age = ageOf(s, t);
    const off = age < c.ageMin ? c.ageMin - age : age > c.ageMax ? age - c.ageMax : 0;
    if (off > 6) return 0;
    agePenalty = off * 3;
  }
  const base = suited(demandOf(c, f), t.skills, genreProf(t, f));
  const taste = t.pref[genreIdx(f.genre)]! * 2.5;
  const original = isOriginalActor(s, t, c, f) ? 4 : 0;
  return clamp(base + taste + original - agePenalty, 1, 99);
}
export function isOriginalActor(s: GameState, t: Talent, c: Character, f: { franchiseId?: number | null; crossId?: number | null }): boolean {
  if (c.originId === null || !f.franchiseId) return false;
  const o = originOf(s, { franchiseId: f.franchiseId, crossId: f.crossId ?? null }, c.originId)?.o;
  return o !== undefined && (o.actorId === t.id || favourite(o)?.actorId === t.id);
}

/** Spark between two performers, -1..1: part fixed, part history. */
export function chemistry(s: GameState, a: Talent, b: Talent): number {
  const lo = Math.min(a.id, b.id);
  const hi = Math.max(a.id, b.id);
  const base = noiseN(s.seedNum, lo, hi, 5) * 0.42 + ((a.skills[1] + b.skills[1]) / 2 - 52) / 95;
  let trait = 0;
  for (const t of [a, b]) {
    if (t.traits.includes('adaptable')) trait += 0.06;
    if (t.traits.includes('reserved')) trait -= 0.05;
  }
  return clamp(base + trait + relValue(s, a.id, b.id) / 170, -1, 1);
}
export const auditioned = (s: GameState, f: Film, talentId: number, characterId: number | null = null): boolean => f.auditions.some((x) => x.talentId === talentId && (characterId === null || x.characterId === characterId) && x.ready <= s.week);
/** A reading with the director and whoever is already cast: a room, a camera, and their day rate. */
export const auditionCost = (t: Talent): number => nice(clamp(marketRate(t) * 0.012, 5_000, 90_000));
/** Past this level of fame people meet, they do not read. */
export const AUDITION_FAME = 82;

export function compatibility(s: GameState, director: Talent, actor: Talent): number {
  return clamp(noiseN(s.seedNum, director.id, actor.id, 9) * 0.35 + relValue(s, director.id, actor.id) / 90 + (director.skills[2] - 50) / 160, -1, 1);
}

/** Film-wide chemistry, weighted by how much each relationship matters on screen. */
export function castChemistry(s: GameState, f: Film): { value: number; best: [number, number] | null; worst: [number, number] | null; pairs: PairResult[] } {
  let total = 0;
  let weight = 0;
  let hi = -2;
  let lo = 2;
  let best: [number, number] | null = null;
  let worst: [number, number] | null = null;
  const pairs: PairResult[] = [];
  const parts = partWeights(f);
  for (const r of f.relations) {
    const a = f.characters.find((c) => c.id === r.a);
    const b = f.characters.find((c) => c.id === r.b);
    if (!a || !b || a.actorId === null || b.actorId === null) continue;
    const def = RELATION_TYPES[r.type];
    const w = (def.spark + def.tension * 0.6) * Math.min(parts.get(a.id)!, parts.get(b.id)!);
    const ta = s.talent[a.actorId]!;
    const tb = s.talent[b.actorId]!;
    // Rivalries run on skill and presence more than on affection.
    const c = def.tension > 0.7 ? chemistry(s, ta, tb) * 0.35 + ((ta.skills[0] + tb.skills[0]) / 2 - 55) / 45 : chemistry(s, ta, tb);
    total += c * w;
    weight += w;
    if (w > 0.15) pairs.push({ a: a.id, b: b.id, v: Math.round(c * 100) / 100 + 0 });
    if (w > 0.15 && c > hi) [hi, best] = [c, [ta.id, tb.id]];
    if (w > 0.15 && c < lo) [lo, worst] = [c, [ta.id, tb.id]];
  }
  return { value: weight ? clamp(total / weight, -1, 1) : 0, best, worst, pairs };
}

// ---------------------------------------------------------------- would they even talk to us

export interface Interest {
  score: number;
  willing: boolean;
  reasons: { good: boolean; text: string }[];
}
export function interest(s: GameState, t: Talent, f: Film, studio: Studio, c: Character | null): Interest {
  const reasons: Interest['reasons'] = [];
  const add = (x: number, up: string, down: string, min = 3) => {
    if (Math.abs(x) >= min) reasons.push({ good: x > 0, text: x > 0 ? up : down });
    return x;
  };
  const ambitious = t.traits.includes('ambitious');
  const creative = t.traits.includes('creative');
  const stature = (t.kind === 'writer' ? t.reputation * 0.85 : t.fame * 0.58 + t.reputation * 0.35) * (ambitious ? 1.08 : 1);
  const pull = studio.prestige * 0.36 + studio.commercial * 0.3 + (studio.talentStanding - 50) * 0.2;
  let score = 54;
  score -= stature * 0.78;
  score += add(pull - stature * 0.25, 'Your studio can carry a name like theirs', 'Your studio is still small for someone at this level', 6) + stature * 0.25;
  if (f.script.drafts > 0) score += add((f.script.quality - 54) * 0.62 * (creative ? 1.2 : 1), 'Admires the script', 'Unconvinced by the script');
  if (f.script.originality > 0 && creative) score += add((f.script.originality - 52) * 0.2, 'Drawn to an original idea', 'Finds the idea familiar');
  score += add(t.pref[genreIdx(f.genre)]! * 9, `Enjoys working in ${GENRE_DEFS[f.genre].label.toLowerCase()}`, `Not looking for ${GENRE_DEFS[f.genre].label.toLowerCase()}`);
  score += add(directionPull(f, t.kind, t.skills[0]), t.kind === 'director' ? 'Likes the freedom you are offering' : 'Drawn to what you want this film to be', '');
  if (c) {
    const role = c.importance === 'lead' ? 7 : c.importance === 'supporting' ? -t.fame * 0.12 : -t.fame * 0.42;
    score += add(role, 'It is a leading role', 'The part is too small');
    if (isOriginalActor(s, t, c, f)) score += add(14, 'Returning to a role they made famous', '');
  }
  if (f.directorId !== null && t.kind === 'actor') {
    const d = s.talent[f.directorId]!;
    score += add((d.reputation - 50) * 0.2 + d.fame * 0.05, `Wants to work with ${d.name}`, `Doubts about ${d.name}`);
    score += add(relValue(s, t.id, d.id) * 0.18, `Trusts ${d.name}`, `History with ${d.name}`);
  }
  if (t.kind !== 'writer') {
    const names = f.characters.filter((x) => x.actorId !== null && x.importance === 'lead').map((x) => s.talent[x.actorId!]!);
    if (names.length) score += add((Math.max(...names.map((n) => n.reputation)) - 50) * 0.1, 'Impressed by the cast', 'Cool on the cast');
  }
  const mate = [f.directorId, f.script.writerId, ...f.characters.map((x) => x.actorId)].find((id) => id !== null && id !== t.id && isPartnership(s, id, t.id));
  if (mate != null) score += add(5, `Works well with ${s.talent[mate]!.name}`, '');
  const word = introPull(s, f, t, c);
  if (word) score += add(word.x, `${word.by} put in a word for you`, '');
  const came = attachedPull(s, f, t);
  if (came.x) score += add(came.x, 'Came with the script', `Wants to see ${usd(Math.max(1e5, came.short))} more behind the film`);
  const rel = relValue(s, t.id, studio.id);
  score += add(rel * (t.traits.includes('loyal') ? 0.5 : 0.36), 'Good history with your studio', 'Bad blood with your studio');
  if (f.franchiseId) score += add(((s.franchises[f.franchiseId]?.popularity ?? 0) - 40) * 0.12, 'The franchise is a draw', 'Wary of the franchise');
  const last = Math.max(t.debut, ...t.bookings.map((b) => b.end));
  score += add(clamp((s.week - last - 26) / 9, 0, 9), 'Eager to work again', '', 3);
  score += add(pactPull(s, t, studio.id), 'Under agreement with you', 'Has an understanding with another studio');
  // A signed multi-picture deal is a promise to turn up.
  const promised = pactFee(s, t, f, 1, c) !== null;
  if (promised) score += add(24, 'Promised you this film', '');
  score += add(trustIn(studio, f) * 4, 'You are known for films like this', '');
  const record = recordPull(s, studio, t, f);
  score += add(record.x, record.why, '');
  score += noiseN(s.seedNum, t.id, f.id, 3) * 5.5;
  // Someone who sold an option on this very series has already said yes to the next one.
  const bound = promised && pactOf(s, t)!.franchiseId !== null;
  return { score, willing: bound || score >= BAL.willingness.threshold, reasons: reasons.slice(0, 5) };
}

// ---------------------------------------------------------------- money

export const PRIMARY: Record<TalentKind, string> = { actor: 'acting', director: 'directing', writer: 'writing' };

export function marketRate(t: Talent): number {
  const S = BAL.salary;
  const star = t.kind === 'writer' ? t.reputation * 0.72 : t.fame;
  const model = S.base[t.kind] * Math.exp(star * S.fameSlope[t.kind] + (t.reputation - 45) * S.reputationSlope + (t.skills[0] - S.skillPivot[t.kind]) * S.skillSlope[t.kind]);
  return t.lastSalary > 0 ? model * 0.72 + clamp(t.lastSalary, model * 0.35, model * 2.4) * 0.28 : model;
}
export const lastInSeries = (s: GameState, franchiseId: number | null, not = -1): Film | null => (franchiseId === null ? null : (s.franchises[franchiseId]?.films.map((id) => s.films[id]).findLast((x) => x && x.id !== not && x.release && sum(x.gross) > 0) ?? null));
/** What the last film really left its studio, once home income is counted. The part of a hit people feel entitled to. */
const seriesProfit = (f: Film) => Math.max(0, filmProfit(f) + libraryLeft(f));
/** What the returning company of the last film will probably ask for between them, on top of ordinary fees. */
export function seriesBill(s: GameState, franchiseId: number | null): number {
  const last = lastInSeries(s, franchiseId);
  if (!last) return 0;
  let bill = 0;
  const add = (t: Talent | undefined, pay: number, k: number) => {
    if (t && t.retired === null) bill += returnExtra(s, t, last, pay, k, k);
  };
  for (const c of last.characters) if (c.actorId !== null && c.importance !== 'minor') add(s.talent[c.actorId], IMPORTANCE[c.importance].pay, BAL.salary.series.profit[c.importance]);
  if (last.directorId !== null) add(s.talent[last.directorId], 1, BAL.salary.series.profit.director);
  return Math.round(bill);
}
/** Market price plus what being missed is worth. `k` is the share of the last film's profit for the job. */
function returnExtra(s: GameState, t: Talent, last: Film, pay: number, k: number, weight: number): number {
  const S = BAL.salary.series;
  const rate = marketRate(t) * pay;
  const fr = s.franchises[last.franchiseId ?? -1];
  const known = fr?.characters.find((x) => x.actorId === t.id)?.popularity ?? 40;
  const importance = clamp(((fr?.popularity ?? 30) / 100) * (known / 65), 0, 1.4) * clamp(weight / S.profit.lead, 0.4, 1);
  // Someone who likes working here asks for less of it, and someone with other offers for more.
  const ties = clamp(1.05 - relValue(s, t.id, last.studioId) / 220 + t.bookings.filter((b) => b.end > s.week).length * 0.06, 0.6, 1.3);
  return (rate * S.premium * importance + Math.min(rate * S.most, seriesProfit(last) * k * importance)) * ties;
}
/** What someone adds to their price because the series needs them. Nothing for a newcomer. */
export function seriesWorth(s: GameState, t: Talent, f: Film, c: Character | null): number {
  const last = lastInSeries(s, f.franchiseId, f.id);
  if (!last || f.mode === 'reboot') return 0;
  const back = c ? isOriginalActor(s, t, c, f) : t.kind === 'director' ? last.directorId === t.id : last.script.writerId === t.id;
  if (!back) return 0;
  const k = BAL.salary.series.profit[t.kind === 'actor' ? (c?.importance ?? 'minor') : t.kind];
  return returnExtra(s, t, last, c ? IMPORTANCE[c.importance].pay : 1, k, k);
}
/** Talent scales its price to the size of the production and to how much they want the part. */
export function openingAsk(s: GameState, t: Talent, f: Film, studio: Studio, c: Character | null): { ask: number; floor: number } {
  const need = productionNeeds(f).physical;
  const size = clamp(Math.log10(Math.max(1, Math.max(need, f.budget.physical)) / 1e6) / 1.7, 0, 1);
  const scale = 1 - BAL.salary.indieDiscount * (1 - size);
  const want = interest(s, t, f, studio, c).score;
  const passion = clamp(1.12 - (want - 45) * 0.007, 0.62, 1.25);
  const busy = 1 + Math.min(0.3, t.bookings.filter((b) => b.end > s.week).length * 0.09);
  const greed = t.traits.includes('mercenary') ? 1.18 : 1;
  const role = c ? IMPORTANCE[c.importance].pay : 1;
  // A price agreed in advance is the price. Nobody reopens it because the last film was a hit.
  const agreed = pactFee(s, t, f, role, c);
  if (agreed !== null) return { ask: nice(agreed), floor: Math.round(nice(agreed) * 0.97) };
  const ask = (marketRate(t) * scale * passion * busy * role + seriesWorth(s, t, f, c)) * greed * pactRate(s, t, studio.id) * (1 - backendDiscount(s, f, t));
  const gap = lerp01(BAL.salary.floorMin, BAL.salary.floorMax, noise01(s.seedNum, t.id, f.id, 21)) - (t.traits.includes('confident') ? -0.03 : 0) - clamp(relValue(s, t.id, studio.id), 0, 60) / 900;
  return { ask: nice(ask), floor: Math.round(ask * Math.min(0.97, gap)) };
}
/** Share of the studio's profit on this film offered to someone. */
export const backendPct = (f: Film, talentId: number) => f.backend.find((b) => b.talentId === talentId)?.pct ?? 0;
/** The share someone takes if they sign now: what was offered, or what a multi-picture deal already promises if that is more. */
export const shareDue = (s: GameState, f: Film, t: Talent, c?: Character | null) => Math.max(backendPct(f, t.id), pactFee(s, t, f, 1, c) === null ? 0 : pactOf(s, t)!.backend);
/** All profit shares on one film together. */
export const MAX_BACKEND = 0.3;
export const shareFits = (s: GameState, f: Film, t: Talent, c?: Character | null) => backendShare(f) + shareDue(s, f, t, c) <= MAX_BACKEND + 1e-9;
/** How far a profit share brings the fee down. People trust the promise more from a studio that has made money before. */
export const backendDiscount = (s: GameState, f: Film, t: Talent) => Math.min(0.35, backendPct(f, t.id) * (1.1 + s.studios[f.studioId]!.commercial / 60));
const lerp01 = (a: number, b: number, t: number) => a + (b - a) * t;
export function nice(x: number): number {
  const step = x >= 5e6 ? 250_000 : x >= 1e6 ? 50_000 : x >= 100_000 ? 5_000 : 1_000;
  return Math.max(2_000, Math.round(x / step) * step);
}

// ---------------------------------------------------------------- three-attempt negotiation

export const negKey = (filmId: number, talentId: number) => `${filmId}:${talentId}`;
export const negotiationOf = (s: GameState, filmId: number, talentId: number): Negotiation | undefined => s.negotiations[negKey(filmId, talentId)];

/** Opens the talks, or returns the talks already in progress. There is one negotiation per person per film, ever. */
export function openNegotiation(s: GameState, f: Film, t: Talent, c: Character | null): Negotiation {
  const key = negKey(f.id, t.id);
  const existing = s.negotiations[key];
  if (existing) {
    if (existing.status === 'open' && existing.attempts === 0 && c && existing.characterId !== c.id) {
      const { ask, floor } = openingAsk(s, t, f, s.studios[f.studioId]!, c);
      Object.assign(existing, { ask, floor, characterId: c.id });
    } else if (existing.status === 'open' && c && existing.characterId !== c.id) {
      // Moving the talks to another part reprices them; it never resets the attempts already used.
      const old = f.characters.find((x) => x.id === existing.characterId);
      const ratio = IMPORTANCE[c.importance].pay / IMPORTANCE[old?.importance ?? c.importance].pay;
      existing.ask = nice(existing.ask * ratio);
      existing.floor = Math.round(existing.floor * ratio);
      existing.characterId = c.id;
    }
    return existing;
  }
  const { ask, floor } = openingAsk(s, t, f, s.studios[f.studioId]!, c);
  return (s.negotiations[key] = { key, filmId: f.id, talentId: t.id, characterId: c?.id ?? null, ask, floor, attempts: 0, status: 'open', log: [], week: s.week, rival: null });
}

export function makeOffer(s: GameState, n: Negotiation, offer: number, stream: 'negotiation' | 'ai' = 'negotiation'): boolean {
  if (n.status !== 'open') throw new Error('These talks are over.');
  const rng = rngFor(s, stream);
  const t = s.talent[n.talentId]!;
  const f = s.films[n.filmId]!;
  const short = (n.floor - offer) / n.floor;
  const accepted = offer >= n.ask || short <= 0 || rng.chance(Math.exp(-short * 22) * 0.45);
  n.attempts++;
  n.log.push({ offer, ask: n.ask, accepted });
  if (accepted) {
    n.status = 'signed';
    return true;
  }
  const S = BAL.salary;
  const pride = t.traits.includes('temperamental') || t.traits.includes('confident') ? 1.3 : t.traits.includes('easygoing') ? 0.75 : 1;
  const step = 1 + rng.range(S.raiseMin, S.raiseMax) * pride;
  n.ask = Math.max(nice(n.ask * step), n.ask + (n.ask >= 100_000 ? 5_000 : 1_000));
  n.floor = Math.round(n.floor * (1 + (step - 1) * 0.55));
  if (short > 0.4) bumpRel(s, t.id, f.studioId, -4);
  if (n.attempts >= S.maxAttempts) {
    n.status = 'dead';
    f.backend = f.backend.filter((b) => b.talentId !== t.id);
    bumpRel(s, t.id, f.studioId, -3);
  }
  return false;
}

/** Puts an agreed deal into effect: assignment, calendar, history. */
export function sign(s: GameState, f: Film, t: Talent, c: Character | null, fee: number): void {
  const [a, b] = shootWindow(f);
  if (t.kind === 'actor') {
    addBooking(t, f.id, a, b);
    c!.actorId = t.id;
    c!.salary = fee;
    delete c!.lateFrom;
  } else if (t.kind === 'director') {
    addBooking(t, f.id, a, b);
    f.directorId = t.id;
    f.directorFee = fee;
  }
  if (f.stage === 'preproduction') f.castPromise = Math.max(f.costs.talent, f.castPromise) + fee;
  const share = shareDue(s, f, t, c);
  usePact(s, t, f.studioId, f.id);
  f.backend = f.backend.filter((x) => x.talentId !== t.id);
  if (share > 0) f.backend.push({ talentId: t.id, pct: share });
  t.lastSalary = Math.round(fee / (c ? IMPORTANCE[c.importance].pay : 1));
  bumpRel(s, t.id, f.studioId, 1.5);
  if (t.kind === 'director') hearReading(s, f, t);
  if (t.fame > 62 && fee > 6e6 && (!c || c.importance === 'lead')) {
    news(s, { kind: 'deal', text: line(s, 'signs', t.id, { name: t.name, job: t.kind === 'director' ? 'direct' : 'star in', film: f.title, studio: s.studios[f.studioId]!.name }), filmId: f.id, talentId: t.id, studioId: f.studioId, weight: 1 });
  }
}
/** Removes someone from a film and frees their calendar. */
export function release(s: GameState, f: Film, characterId: number | null): Talent | null {
  let t: Talent | null = null;
  const fee = characterId === null ? f.directorFee : (f.characters.find((x) => x.id === characterId)?.salary ?? 0);
  // What was already paid stays paid, and counts toward the replacement.
  if (f.stage === 'preproduction') f.castPromise = Math.max(f.costs.talent, f.castPromise - fee);
  if (characterId === null) {
    if (f.directorId !== null) t = s.talent[f.directorId]!;
    s.decisions = s.decisions.filter((d) => !(d.kind === 'vision' && d.filmId === f.id && d.data.talentId === f.directorId));
    f.directorId = null;
    f.directorFee = 0;
  } else {
    const c = f.characters.find((x) => x.id === characterId);
    if (c?.actorId != null) t = s.talent[c.actorId]!;
    if (c) {
      c.actorId = null;
      c.salary = 0;
      delete c.lateFrom;
    }
  }
  if (t) {
    removeBooking(t, f.id);
    f.backend = f.backend.filter((b) => b.talentId !== t!.id);
    dropPactUse(s, t, f.id);
  }
  return t;
}

export const talentCommitments = (f: Film) => sum(f.characters.map((c) => c.salary)) + f.directorFee;
export const traitNote = (t: Talent) => t.traits.map((x) => TRAITS[x].label).join(', ');

/**
 * The delegated and AI caster. Same people, same calendars, same three attempts, same prices.
 * Returns the person signed, or null if nobody suitable could be agreed.
 */
/**
 * The player's team knows the names everybody knows, the people the studio has worked with, and as many of the rest as it has the hands to look at.
 * Who that is differs by film, and a strong casting department misses few of them. A film still looking for its people after four months or so has been passed around, and they hear of more.
 */
export const lookout = (skill: number): number => clamp(0.34 + (skill - 0.8) * 2.4, 0.34, 0.92);
export const heardOf = (s: GameState, f: Film, t: Talent, reach: number): boolean => t.fame >= 45 || relValue(s, t.id, f.studioId) > 0 || noise01(s.seedNum, f.id, t.id, 1311) < reach + (f.stage === 'packaging' ? clamp((s.week - f.created - 16) * 0.04, 0, 0.5) : 0);
/** Everyone still in the business. A long game has thousands who are not, so a week's hiring looks them over once. */
function working(s: GameState, kind: TalentKind): Talent[] {
  const kept = weekMemo.on ? weekMemo.working.get(kind) : undefined;
  if (kept) return kept;
  const out = Object.values(s.talent).filter((t) => t.kind === kind && t.retired === null);
  if (weekMemo.on) weekMemo.working.set(kind, out);
  return out;
}
export function autoHire(
  s: GameState,
  f: Film,
  kind: TalentKind,
  c: Character | null,
  opts: { cap: number; strategy: Film['castStrategy']; skill: number; window: [number, number]; pool?: Talent[]; avoid?: Set<number> },
): { t: Talent; fee: number } | null {
  const rng = rngFor(s, 'ai');
  const studio = s.studios[f.studioId]!;
  const g = genreIdx(f.genre);
  const [a, b] = opts.window;
  const blind = (1.05 - opts.skill) * 26 + 3;
  const strat = opts.strategy;
  // Everybody reads the same reviews. Whoever has just been wonderful in something is on every list for a while.
  const talked = (t: Talent) => {
    for (let i = t.log.length - 1; i >= 0 && s.week - t.log[i]!.week < 78; i--) if (t.log[i]!.kind === 'breakout' || t.log[i]!.kind === 'acclaim') return 9;
    return 0;
  };
  const pay = c ? IMPORTANCE[c.importance].pay : 1;
  const scored: { t: Talent; v: number }[] = [];
  // Rivals have their own judgement in `skill` and always look at everyone.
  const reach = studio.isPlayer && !opts.pool ? lookout(opts.skill) : 1;
  const known = (t: Talent) => heardOf(s, f, t, reach) || !!introOf(s, f, t.id, c?.id ?? null);
  for (const t of opts.pool ?? working(s, kind)) {
    if (t.kind !== kind || t.retired !== null || opts.avoid?.has(t.id)) continue;
    // What anyone can see at a glance comes first: who is out of reach on price is never looked at twice.
    const rate = marketRate(t) * pay;
    if (rate * 0.4 > opts.cap) continue;
    if (reach < 1 && !known(t)) continue;
    if (!isFree(t, a, b) || heldElsewhere(s, t, studio.id)) continue;
    if (s.negotiations[negKey(f.id, t.id)]?.status === 'dead') continue;
    const fit = kind === 'actor' ? roleFit(s, t, c!, f) : t.skills[0] * 0.55 + t.skills[1] * 0.15 + (kind === 'director' ? t.skills[2] * 0.1 : 0) + t.prof[g]! * 0.2 + atHome(t, f);
    if (fit <= 0) continue;
    const star = kind === 'writer' ? 0 : t.fame * (strat === 'stars' ? 0.62 : strat === 'craft' ? 0.12 : strat === 'discovery' ? -0.3 : strat === 'thrift' ? 0.16 : 0.32) * (c ? IMPORTANCE[c.importance].weight ** 0.5 : 1);
    const price = (rate / opts.cap) * (strat === 'thrift' ? 34 : strat === 'discovery' ? 24 : 18);
    const v = fit * (strat === 'craft' ? 1.25 : 1) + star - price + relValue(s, t.id, studio.id) * 0.12 + (f.directorId !== null && kind === 'actor' ? relValue(s, t.id, f.directorId) * 0.06 : 0) + rng.normal(0, blind) + talked(t) + (c && isOriginalActor(s, t, c, f) ? 45 : 0);
    scored.push({ t, v });
  }
  scored.sort((x, y) => y.v - x.v);
  let talks = 0;
  for (const [i, { t }] of scored.entries()) {
    // Nobody at the top of the list will even talk about a small film by a studio they have not heard of. Then it asks further down until somebody will.
    if (talks >= 6 || (i >= 26 && talks > 0)) break;
    if ((kind !== 'writer' && !shareFits(s, f, t, c)) || !interest(s, t, f, studio, c).willing) continue;
    talks++;
    const n = openNegotiation(s, f, t, c);
    while (n.status === 'open') {
      const offer = n.attempts === 0 ? n.ask * rng.range(0.84, 0.96) : n.attempts === 1 ? n.ask * rng.range(0.92, 1) : n.ask;
      if (offer > opts.cap) break;
      if (makeOffer(s, n, Math.min(nice(offer), opts.cap), 'ai')) return { t, fee: n.log[n.log.length - 1]!.offer };
    }
  }
  return null;
}
