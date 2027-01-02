import { GENRES, GENRE_LIST, type Genre } from '../config/genres';
import { GENRE_THEMES } from '../config/themes';
import { newId, player, rngFor, spend, sum } from '../core';
import { type Concept, generateConcept } from '../gen/concept';
import { personName } from '../gen/names';
import { mention, TOKENS } from '../gen/synopsis';
import { clamp, type Rng } from '../rng';
import type { Character, Film, GameState, Property, PropertyOffer, Studio } from '../types';
import { nice } from './casting';
import { createFilm } from './film';
import { effect } from './departments';
import { attach } from './attached';
import { regardOf } from './access';
import { standingOf } from './standing';
import { stepBidding } from './bidding';
import { suggestedTotal } from './budget';
import { stepPitches } from './pitches';

const KINDS: Property['kind'][] = ['screenplay', 'pitch', 'book', 'graphic', 'remake', 'turnaround'];
export const KIND_LABEL: Record<Property['kind'], string> = { screenplay: 'Finished screenplay', pitch: 'Original pitch', book: 'Book adaptation', graphic: 'Graphic novel', remake: 'Remake rights', turnaround: 'Abandoned project', franchise: 'Franchise rights' };

/**
 * What the size of the film adds to the price of its rights. Readers are worth more to a large film, because each of them counts on more screens, and whoever
 * owns a loved book knows that. A script nobody has heard of is sold for the work in it.
 */
const sizePrice = (scope: Film['scope'], following: number): number => {
  const [work, name] = scope === 'epic' ? [1.8, 6] : scope === 'moderate' ? [1.25, 2.4] : [0.8, 0.8];
  return work + (name - work) * clamp(following / 70, 0, 1);
};
/** What a remake is made from: the old film's own premise and people, as new parts that nobody has been cast in. */
function sameStory(s: GameState, f: Film): Pick<Concept, 'synopsis'> & { cast: Pick<Concept, 'characters' | 'relations'> } {
  const ids = new Map(f.characters.map((c) => [c.id, newId(s)]));
  const characters: Character[] = f.characters.map((c) => ({ id: ids.get(c.id)!, name: c.name, archetype: c.archetype, importance: c.importance, gender: c.gender, ageMin: c.ageMin, ageMax: c.ageMax, actorId: null, salary: 0, originId: null, fate: c.fate, ...(c.who ? { who: c.who } : {}) }));
  return { synopsis: f.synopsis.replace(TOKENS, (all, id: string) => (ids.has(Number(id)) ? mention(ids.get(Number(id))!) : all)), cast: { characters, relations: f.relations.flatMap((r) => (ids.has(r.a) && ids.has(r.b) ? [{ a: ids.get(r.a)!, b: ids.get(r.b)!, type: r.type }] : [])) } };
}
export function makeProperty(s: GameState, rng: Rng, want: { genre?: Genre; quality?: number; kind?: Property['kind']; scope?: Film['scope'] } = {}): Property {
  let kind = want.kind ?? rng.weighted(KINDS, (k) => ({ screenplay: 5, pitch: 3, book: 3, graphic: 1.6, remake: 1.2, turnaround: 1.6, franchise: 0 })[k]);
  let source: Film | null = null;
  if (kind === 'remake') {
    const taken = new Set(Object.values(s.properties).map((p) => p.sourceFilmId));
    const old = Object.values(s.films).filter((f) => f.release && f.stage === 'library' && !f.franchiseId && s.week - f.release.week > 52 * 5 && (f.reception?.audience ?? 0) > 6.4 && !taken.has(f.id));
    if (old.length) source = rng.pick(old);
    else kind = 'screenplay';
  }
  const genre = source?.genre ?? want.genre ?? rng.pick(kind === 'graphic' ? (['action', 'scifi', 'horror', 'thriller', 'comedy'] as const) : GENRES);
  const c = generateConcept(s, rng, source ? { genre, genre2: source.genre2, theme: source.theme, theme2: source.theme2, title: source.title, format: source.format, tone: source.tone, structure: source.structure, scope: source.scope, ...(source.characters.length ? sameStory(s, source) : {}) } : { genre, blend: true, ...(want.scope ? { scope: want.scope } : {}) });
  const title = c.title;
  const ready = kind === 'screenplay' || kind === 'turnaround';
  const quality = clamp(rng.normal(want.quality ?? 57, 10), 22, 94);
  const following = kind === 'book' ? clamp(rng.normal(34, 20), 3, 95) : kind === 'graphic' ? clamp(rng.normal(38, 18), 5, 95) : source ? clamp(25 + Math.log10(Math.max(1, sum(source.gross) / 1e6)) * 16, 10, 85) : 0;
  const value = 16_000 * Math.exp((quality - 50) * (ready ? 0.052 : 0.02) + following * 0.047) * (ready ? 1.9 : 1) * sizePrice(c.scope, following) * rng.range(0.75, 1.4);
  const p: Property = {
    id: newId(s),
    kind,
    title,
    synopsis: c.synopsis,
    characters: c.characters,
    relations: c.relations,
    genre,
    genre2: c.genre2,
    theme: c.theme,
    theme2: c.theme2,
    tone: c.tone,
    structure: c.structure,
    scope: c.scope,
    format: c.format,
    runtime: c.runtime,
    rating: c.rating,
    following: Math.round(following),
    quality: Math.round(quality),
    reader: Math.round(clamp(quality + rng.normal(0, 6), 15, 97)),
    originality: Math.round(clamp(rng.normal(kind === 'pitch' ? 64 : kind === 'remake' ? 30 : 54, 13), 5, 97)),
    ask: nice(Math.max(8_000, value)),
    ownerId: null,
    optionUntil: null,
    optionedBy: null,
    optionPaid: 0,
    created: s.week,
    writerId: null,
    sourceFilmId: source?.id ?? null,
    franchiseId: null,
    attached: [],
  };
  s.properties[p.id] = p;
  return p;
}
export const availableProperties = (s: GameState) => Object.values(s.properties).filter((p) => p.ownerId === null && (p.optionUntil === null || p.optionUntil < s.week) && !s.propertyOffers.some((o) => o.propertyId === p.id && (o.status === 'open' || o.status === 'final')));

const SENDER: Record<Property['kind'], string[]> = {
  screenplay: ['{n}, literary agent', '{n}, manager', '{n}, a producer you met at a festival'],
  pitch: ['{n}, first-time writer', '{n}, independent producer'],
  book: ['{n}, publishing agent', 'The estate of {n}'],
  graphic: ['{n}, comics editor', '{n}, creator'],
  remake: ['{n}, rights holder'],
  turnaround: ['{n}, producer without a studio'],
  franchise: ['{n}, corporate development'],
};

/** Stocks the open market and brings a selection of it to the player's door. */
export function stepProperties(s: GameState, target: number): void {
  const rng = rngFor(s, 'offers');
  for (const p of Object.values(s.properties)) {
    if (p.optionUntil !== null && p.optionUntil < s.week && p.ownerId === null) {
      p.optionUntil = null;
      p.optionedBy = null;
    }
    if (p.ownerId === null && p.optionUntil === null && s.week - p.created > 70 && rng.chance(0.03)) delete s.properties[p.id];
  }
  s.propertyOffers = s.propertyOffers.filter((o) => s.properties[o.propertyId] && (o.expires >= s.week || o.status === 'accepted') && o.status !== 'accepted');
  if (availableProperties(s).length < target && rng.chance(0.5)) makeProperty(s, rng);
  const me = s.studios[s.playerId];
  if (!me) return;
  stepBidding(s);
  stepPitches(s);
  // An offer nobody answered goes at the end of its last week, once any other studio after the same script has had its turn.
  s.propertyOffers = s.propertyOffers.filter((o) => (o.status !== 'open' && o.status !== 'final') || o.expires > s.week);
  const inbox = s.propertyOffers.filter((o) => o.status === 'open').length;
  // Two steady sources: what reaches the studio because of its name, and what its own Development people go out and find.
  if (inbox < 6 && rng.chance(clamp(0.1 + me.prestige / 420 + me.commercial / 540 + Math.max(regardOf(s, me.id).proof, standingOf(s, me.id).proof) * 0.06, 0, 0.5))) incoming(s, rng, me, 0);
  const scouted = effect(s, me.id, 'development', 'scripts') * (0.8 + (me.prestige + me.commercial) / 400);
  if (scouted > 0 && inbox < 10 && rng.chance(Math.min(0.75, scouted / 52))) incoming(s, rng, me, effect(s, me.id, 'development', 'taste'));
}
/** A script as the film it would be if it were made the way it is written. Everything that says what it would cost reads this, before it is bought and after. */
export const asWritten = (p: Property) => ({ genre: p.genre, genre2: p.genre2, theme: p.theme, theme2: p.theme2, format: p.format, scope: p.scope, characters: p.characters ?? [], runtime: p.runtime, ...(p.staged !== undefined ? { staged: p.staged } : {}) });
/**
 * The size of film a studio is known to make: what its last few cost, and how big a name it has. Nobody outside can see its bank account, so that is not read. It
 * only ever says which scripts people think of sending.
 */
export function usualSize(s: GameState, me: Studio): number {
  const made = Object.values(s.films).filter((f) => f.studioId === me.id && f.authorized !== null && !['abandoned', 'held'].includes(f.stage)).sort((a, b) => b.id - a.id).slice(0, 5).map((f) => f.authorized!);
  const name = clamp(2e6 * Math.exp((me.prestige + me.commercial) * 0.022), 2e6, 90e6);
  return made.length ? Math.exp((made.reduce((a, x) => a + Math.log(Math.max(100_000, x)), 0) / made.length) * 0.75 + Math.log(name) * 0.25) : name;
}
/** How likely a film of some size is to be sent to a studio of another: most for its own size, and never nothing, because people do send the wrong thing. */
export const sized = (total: number, usual: number) => 0.12 + Math.exp(-((Math.log(total / usual) / 1.5) ** 2));
/** One submission. Standing attracts better material, a studio's films attract the matching kind and size, and now and then something else entirely turns up. */
function incoming(s: GameState, rng: Rng, me: Studio, taste: number): void {
  const usual = usualSize(s, me);
  const odd = rng.chance(0.18);
  const weight = odd ? me.identity.genre.map(() => 0.2) : me.identity.genre;
  const fits = (p: Property) => (odd ? 1 : sized(suggestedTotal(asWritten(p)), usual));
  // Agents price a submission for the films a studio is known to make. What it has in the bank is nobody's business but its own, and buying still needs the money.
  const pool = availableProperties(s).filter((p) => p.broughtBy === undefined && (odd || p.ask < Math.max(250_000, usual * 0.12)));
  if (rng.chance(0.55) || !pool.length) {
    const g = rng.weighted(GENRE_LIST, (_, i) => 0.25 + weight[i]! * 2).id;
    const scope = rng.weighted(['contained', 'moderate', 'epic'] as const, (x) => (odd ? 1 : sized(suggestedTotal({ genre: g, genre2: null, theme: GENRE_THEMES[g][0]!, theme2: null, format: 'live', scope: x, characters: [], runtime: 110 }), usual)));
    pool.length = 0;
    pool.push(makeProperty(s, rng, { genre: g, scope, quality: 52 + me.prestige * 0.14 + Math.max(regardOf(s, me.id, g).proof, standingOf(s, me.id, g).proof) * 6 + taste }));
  }
  offerProperty(s, rng, rng.weighted(pool, (p) => (0.3 + weight[GENRES.indexOf(p.genre)]!) * fits(p)));
}
export function offerProperty(s: GameState, rng: Rng, p: Property): PropertyOffer {
  const me = player(s);
  // A good reader on staff gets closer to the truth than the agent's cover letter does.
  const reads = effect(s, s.playerId, 'development', 'reading');
  if (reads > 0) p.reader = Math.round(p.reader + (p.quality - p.reader) * reads);
  if (!p.attached.length) attach(s, rng, p, me);
  const signed = p.attached.some((a) => a.status === 'signed');
  const ask = nice(p.ask * rng.range(0.95, 1.25) * (signed ? 1.25 : 1));
  const o: PropertyOffer = { id: newId(s), propertyId: p.id, from: rng.pick(SENDER[p.kind]).replace('{n}', personName(rng, rng.chance(0.5) ? 'f' : 'm', {})), ask, floor: ask * rng.range(0.68, 0.92) * (1 - clamp(me.prestige, 0, 60) / 900), countered: false, rival: null, status: 'open', expires: s.week + rng.int(5, 9), note: '' };
  s.propertyOffers.push(o);
  return o;
}

/** The most a finished script with no readers of its own is offered at. */
export const scriptWorth = (quality: number, scope: Film['scope']) => 16_000 * Math.exp((quality - 50) * 0.052) * 1.9 * (scope === 'epic' ? 1.8 : scope === 'moderate' ? 1.25 : 0.8) * 1.4;
export const optionPrice = (ask: number) => nice(ask * 0.12);
export const OPTION_WEEKS = 52;

/** Turns owned material into a project. Finished scripts skip straight to packaging. */
export function developProperty(s: GameState, rng: Rng, p: Property, studioId: number, price: number): Film {
  const c: Concept = generateConcept(s, rng, { own: p.characters?.length ? ['title', 'synopsis'] : ['title'], title: p.title, ...(p.characters?.length ? { synopsis: p.synopsis, cast: { characters: p.characters.map((x) => ({ ...x })), relations: (p.relations ?? []).map((x) => ({ ...x })) } } : {}), genre: p.genre, genre2: p.genre2, theme: p.theme, theme2: p.theme2, tone: p.tone, structure: p.structure, scope: p.scope, format: p.format, runtime: p.runtime, ...(p.rating ? { rating: p.rating } : {}), source: p.kind === 'franchise' ? 'franchise' : p.kind });
  const f = createFilm(s, studioId, c);
  f.art = p.id;
  spend(s, f, 'rights', price);
  p.ownerId = studioId;
  f.script.originality = p.originality;
  if (p.following > 0) f.following = p.following;
  if (p.staged !== undefined) f.staged = p.staged;
  if (p.kind === 'screenplay' || p.kind === 'turnaround') {
    f.script.quality = p.quality;
    f.script.drafts = 1;
    f.script.writerFee = Math.max(60_000, Math.round(price * 0.5));
    f.stage = 'packaging';
    f.plan.start = s.week + f.plan.preWeeks + 4;
    // Somebody wrote it: credit a working screenwriter whose strengths match.
    const w = Object.values(s.talent).filter((t) => t.kind === 'writer' && t.retired === null);
    f.script.writerId = p.writerId !== null && s.talent[p.writerId] ? p.writerId : rng.weighted(w, (t) => Math.exp(-(((t.skills[0] * 0.8 + t.prof[GENRES.indexOf(p.genre)]! * 0.2 - p.quality) / 9) ** 2))).id;
  }
  return f;
}
