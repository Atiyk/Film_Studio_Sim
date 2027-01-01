import { GENRES, GENRE_LIST, type Genre } from '../config/genres';


import { newId, player, rngFor, spend, sum } from '../core';
import { type Concept, generateConcept } from '../gen/concept';
import { personName } from '../gen/names';
import { clamp, type Rng } from '../rng';
import type { Film, GameState, Property, PropertyOffer, Studio } from '../types';
import { nice } from './casting';
import { createFilm } from './film';
import { effect } from './departments';
import { attach } from './attached';
import { stepBidding } from './bidding';

const KINDS: Property['kind'][] = ['screenplay', 'pitch', 'book', 'graphic', 'remake', 'turnaround'];
export const KIND_LABEL: Record<Property['kind'], string> = { screenplay: 'Finished screenplay', pitch: 'Original pitch', book: 'Book adaptation', graphic: 'Graphic novel', remake: 'Remake rights', turnaround: 'Abandoned project', franchise: 'Franchise rights' };

export function makeProperty(s: GameState, rng: Rng, want: { genre?: Genre; quality?: number } = {}): Property {
  let kind = rng.weighted(KINDS, (k) => ({ screenplay: 5, pitch: 3, book: 3, graphic: 1.6, remake: 1.2, turnaround: 1.6, franchise: 0 })[k]);
  let source: Film | null = null;
  if (kind === 'remake') {
    const taken = new Set(Object.values(s.properties).map((p) => p.sourceFilmId));
    const old = Object.values(s.films).filter((f) => f.release && f.stage === 'library' && !f.franchiseId && s.week - f.release.week > 52 * 5 && (f.reception?.audience ?? 0) > 6.4 && !taken.has(f.id));
    if (old.length) source = rng.pick(old);
    else kind = 'screenplay';
  }
  const genre = source?.genre ?? want.genre ?? rng.pick(kind === 'graphic' ? (['action', 'scifi', 'horror', 'thriller', 'comedy'] as const) : GENRES);
  const c = generateConcept(s, rng, source ? { genre, genre2: source.genre2, theme: source.theme, theme2: source.theme2, title: source.title } : { genre, blend: true });
  const title = c.title;
  const ready = kind === 'screenplay' || kind === 'turnaround';
  const quality = clamp(rng.normal(want.quality ?? 57, 10), 22, 94);
  const following = kind === 'book' ? clamp(rng.normal(34, 20), 3, 95) : kind === 'graphic' ? clamp(rng.normal(38, 18), 5, 95) : source ? clamp(25 + Math.log10(Math.max(1, sum(source.gross) / 1e6)) * 16, 10, 85) : 0;
  const value = 16_000 * Math.exp((quality - 50) * (ready ? 0.052 : 0.02) + following * 0.047) * (ready ? 1.9 : 1) * (c.scope === 'epic' ? 1.8 : c.scope === 'moderate' ? 1.25 : 0.8) * rng.range(0.75, 1.4);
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
  // An offer nobody answered goes at the end of its last week, once any other studio after the same script has had its turn.
  s.propertyOffers = s.propertyOffers.filter((o) => (o.status !== 'open' && o.status !== 'final') || o.expires > s.week);
  const inbox = s.propertyOffers.filter((o) => o.status === 'open').length;
  // Two steady sources: what reaches the studio because of its name, and what its own Development people go out and find.
  if (inbox < 6 && rng.chance(clamp(0.1 + me.prestige / 360 + me.commercial / 460, 0, 0.5))) incoming(s, rng, me, 0);
  const scouted = effect(s, me.id, 'development', 'scripts') * (0.8 + (me.prestige + me.commercial) / 400);
  if (scouted > 0 && inbox < 10 && rng.chance(Math.min(0.75, scouted / 52))) incoming(s, rng, me, effect(s, me.id, 'development', 'taste'));
}
/** One submission. Standing attracts better material, and a studio's identity attracts the matching kind. */
function incoming(s: GameState, rng: Rng, me: Studio, taste: number): void {
  const weight = me.identity.genre;
  const pool = availableProperties(s).filter((p) => p.ask < Math.max(250_000, me.cash * 0.6));
  if (rng.chance(0.55) || !pool.length) {
    const g = rng.weighted(GENRE_LIST, (_, i) => 0.25 + weight[i]! * 2).id;
    pool.length = 0;
    pool.push(makeProperty(s, rng, { genre: g, quality: 52 + me.prestige * 0.2 + taste }));
  }
  offerProperty(s, rng, rng.weighted(pool, (p) => 0.3 + weight[GENRES.indexOf(p.genre)]!));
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
  const c: Concept = generateConcept(s, rng, { own: p.characters?.length ? ['title', 'synopsis'] : ['title'], title: p.title, ...(p.characters?.length ? { synopsis: p.synopsis, cast: { characters: p.characters.map((x) => ({ ...x })), relations: (p.relations ?? []).map((x) => ({ ...x })) } } : {}), genre: p.genre, genre2: p.genre2, theme: p.theme, theme2: p.theme2, tone: p.tone, structure: p.structure, scope: p.scope, source: p.kind === 'franchise' ? 'franchise' : p.kind });
  const f = createFilm(s, studioId, c);
  f.art = p.id;
  spend(s, f, 'rights', price);
  p.ownerId = studioId;
  f.script.originality = p.originality;
  if (p.kind === 'screenplay' || p.kind === 'turnaround') {
    f.script.quality = p.quality;
    f.script.drafts = 1;
    f.script.writerFee = Math.max(60_000, Math.round(price * 0.5));
    f.stage = 'packaging';
    f.plan.start = s.week + f.plan.preWeeks + 4;
    // Somebody wrote it: credit a working screenwriter whose strengths match.
    const w = Object.values(s.talent).filter((t) => t.kind === 'writer' && t.retired === null);
    f.script.writerId = rng.weighted(w, (t) => Math.exp(-(((t.skills[0] * 0.8 + t.prof[GENRES.indexOf(p.genre)]! * 0.2 - p.quality) / 9) ** 2))).id;
  }
  return f;
}
