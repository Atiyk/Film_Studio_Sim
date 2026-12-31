/** What a film inherits from the series it belongs to. Leaf functions, so marketing, reception and the screens all read the same facts. */
import { BAL } from '../config/balance';
import { activeFilms, isPublic } from '../core';
import { clamp } from '../rng';
import type { Film, Franchise, FranchiseCharacter, GameState, Portrayal } from '../types';
import { roleFit } from './casting';
import { overlap, segmentAppeal } from './filmmath';

/** Someone the audience is attached to, 0..1. It comes from how the part was played and how often, never from how famous the actor is. */
export const attachment = (c: FranchiseCharacter) => clamp((c.popularity - 35) / 45, 0, 1);
const current = (fr: Franchise, f: Pick<Film, 'generation'>) => fr.characters.filter((c) => c.generation === f.generation);
const origin = (fr: Franchise, id: number | null) => (id === null ? undefined : fr.characters.find((c) => c.id === id));

/**
 * How much of the series' name carries over. A direct chapter gets all of it. A side story gets what its own lead has earned, so a loved
 * character can carry one and a stranger cannot. A new start keeps the memory, at a discount.
 */
export function inherits(f: Pick<Film, 'mode' | 'characters'>, fr: Franchise): number {
  if (f.mode === 'reboot') return 0.62;
  if (f.mode === 'standalone') return 0.55;
  if (f.mode === 'generation') return 0.8;
  if (f.mode !== 'spinoff') return 1;
  const lead = f.characters.filter((c) => c.importance === 'lead').map((c) => ({ c, o: origin(fr, c.originId) })).sort((a, b) => (b.o?.popularity ?? 0) - (a.o?.popularity ?? 0))[0];
  if (!lead?.o) return 0.3;
  return 0.34 + attachment(lead.o) * 0.36 + bond(faceOf(lead.o, lead.c.actorId)) * 0.1;
}
/**
 * How much of a change a film is from the last one of its series, 0 to 1: new people at the center of it, told in another way. It is read from the
 * film and not from what the film calls itself, so a new label on the same film changes nothing.
 */
export function novelty(s: GameState, f: Pick<Film, 'id' | 'characters' | 'tone' | 'structure' | 'genre2' | 'theme' | 'theme2'>, fr: Franchise): number {
  const last = fr.films.map((id) => s.films[id]).findLast((x) => x && x.id !== f.id);
  if (!last) return 0;
  const leads = f.characters.filter((c) => c.importance === 'lead');
  const known = new Set(last.characters.map((c) => c.originId).filter((x) => x !== null));
  const faces = leads.length ? leads.filter((c) => c.originId === null || !known.has(c.originId)).length / leads.length : 0;
  const manner = (f.tone !== last.tone ? 0.4 : 0) + (f.structure !== last.structure ? 0.25 : 0) + (f.genre2 !== last.genre2 ? 0.2 : 0) + (f.theme !== last.theme || f.theme2 !== last.theme2 ? 0.15 : 0);
  return clamp(faces * 0.55 + manner * 0.45, 0, 1);
}
/** How well two series sit in one film, 0 to 1: the kind of story each one tells, and whether the film has room for both. */
export function blend(s: GameState, f: Pick<Film, 'genre' | 'genre2' | 'theme' | 'theme2' | 'tone' | 'characters' | 'franchiseId' | 'crossId'>): number {
  const [a, b] = seriesOf(s, f);
  if (!a || !b) return 1;
  const kin = (x: Franchise, y: Franchise) => (x.genre === y.genre ? 0.4 : x.genre === y.genre2 || x.genre2 === y.genre ? 0.3 : NEAR.some((p) => p.includes(x.genre) && p.includes(y.genre)) ? 0.24 : 0.04);
  const tone = (x: Franchise) => s.films[x.films.at(-1) ?? -1]?.tone;
  const manner = tone(a) === tone(b) ? 0.2 : f.tone === tone(a) || f.tone === tone(b) ? 0.1 : 0;
  const topic = [a.theme, a.theme2].some((t) => t !== null && [b.theme, b.theme2].includes(t)) ? 0.12 : 0;
  // Both worlds have to matter to the story, and nobody can follow seven heroes.
  const parts = (fr: Franchise) => f.characters.filter((c) => origin(fr, c.originId)).reduce((n, c) => n + (c.importance === 'lead' ? 1 : c.importance === 'supporting' ? 0.5 : 0.1), 0);
  const [pa, pb] = [parts(a), parts(b)];
  const even = pa + pb > 0 ? Math.min(pa, pb) / Math.max(pa, pb) : 0;
  const leads = f.characters.filter((c) => c.importance === 'lead').length;
  return clamp(0.12 + kin(a, b) + manner + topic + even * 0.24 - Math.max(0, leads - 3) * 0.14 - Math.max(0, f.characters.length - 9) * 0.05, 0, 1);
}
const NEAR = [['action', 'scifi', 'thriller'], ['horror', 'thriller', 'scifi'], ['comedy', 'musical'], ['drama', 'thriller'], ['drama', 'musical'], ['comedy', 'action']];
/** What stops two series sharing a film, or null. Each has to bring somebody who matters. */
export function crossBlock(s: GameState, f: Pick<Film, 'mode' | 'characters' | 'franchiseId' | 'crossId'>, studioId: number): string | null {
  if (f.mode !== 'crossover') return null;
  const both = seriesOf(s, f);
  if (both.length < 2 || both[0] === both[1]) return 'A crossover needs two franchises.';
  if (both.some((x) => x.ownerId !== studioId)) return 'You need the rights to both franchises.';
  const empty = both.find((x) => !f.characters.some((c) => c.importance !== 'minor' && origin(x, c.originId)));
  return empty ? `Give somebody from ${empty.name} a real part.` : null;
}
/**
 * What the second series of a crossover brings, in log-odds. Only people the first one does not already reach are new, so two series with the same
 * following add little, and two that do not belong together put off the followings of both.
 */
export function crossPull(s: GameState, f: Film, r: number): number {
  const [a, b] = seriesOf(s, f);
  if (!a || !b) return 0;
  const seg = (x: Franchise) => segmentAppeal({ ...f, stage: 'concept', genre: x.genre, genre2: x.genre2, theme: x.theme, theme2: x.theme2 });
  const shared = overlap({ ...a, seg: seg(a) }, { ...b, seg: seg(b) });
  const fits = blend(s, f);
  const own = (((b.popularity / 100) * b.regional[r]!) / 100) * 1.35 + (b.loyalty / 100) * BAL.franchise.loyal + continuityPull(s, f, b) - (Math.max(0, b.fatigue - a.fatigue) / 100) * 1.05 + (Math.min(0, b.hunger - a.hunger) / 100) * BAL.franchise.hunger.pull;
  return own * BAL.franchise.cross.gain * (1 - shared * 0.7) * fits - (1 - fits) * BAL.franchise.cross.clash;
}
/** How attached people are to one actor's version of a character, 0..1. Nobody is owed anything for a part they were never seen in. */
export const bond = (x: Portrayal | undefined) => (x ? clamp(((x.love ?? 0) - 35) / 45, 0, 1) : 0);
const faceOf = (o: FranchiseCharacter, actorId: number | null) => o.faces.find((x) => x.actorId === actorId);
/** The version of a character people picture when they hear the name. It need not be the latest one. */
export const favourite = (o: FranchiseCharacter): Portrayal | undefined => o.faces.reduce<Portrayal | undefined>((a, x) => ((x.love ?? -1) > (a?.love ?? -1) ? x : a), undefined);

/** The series a film belongs to: one, or two for a crossover. */
export const seriesOf = (s: GameState, f: Pick<Film, 'franchiseId' | 'crossId'>): Franchise[] => [f.franchiseId, f.crossId].flatMap((id) => (id !== null && s.franchises[id] ? [s.franchises[id]!] : []));
/** The established character a part continues, wherever it comes from. */
export function originOf(s: GameState, f: Pick<Film, 'franchiseId' | 'crossId'>, id: number | null): { fr: Franchise; o: FranchiseCharacter } | null {
  if (id === null) return null;
  for (const fr of seriesOf(s, f)) {
    const o = origin(fr, id);
    if (o) return { fr, o };
  }
  return null;
}
/** Everyone seen since the last new generation took over. Later films answer for these people and not for the ones before them. */
export function eraCast(s: GameState, fr: Franchise): Set<number> {
  const films = fr.films.map((id) => s.films[id]).filter((f): f is Film => !!f);
  const from = Math.max(0, films.findLastIndex((f) => f.mode === 'generation' || f.mode === 'reboot'));
  return new Set(films.slice(from).flatMap((f) => f.characters.map((c) => c.originId).filter((x): x is number => x !== null)));
}
export interface Continuity {
  /** Loved parts played by the person who made them, and ones that are not. */
  back: { name: string; actorId: number; weight: number }[];
  lost: { name: string; actorId: number; weight: number; dropped: boolean }[];
}
/** Who is back and who is missing among the characters people care about. Minor parts and finished stories do not count. */
export function continuity(s: GameState, f: Film, fr: Franchise): Continuity {
  const out: Continuity = { back: [], lost: [] };
  if (f.mode === 'reboot') {
    // A familiar face in a new start is a pleasure and never an obligation.
    for (const c of f.characters) {
      const o = origin(fr, c.originId);
      const w = o && c.actorId !== null ? bond(faceOf(o, c.actorId)) : 0;
      if (o && w > 0) out.back.push({ name: o.name, actorId: c.actorId!, weight: w * 0.35 });
    }
    return out;
  }
  const seen = new Set<number>();
  // A story that has ended owes nobody its old cast, a new generation is about somebody else, people get used to someone they love having
  // stopped work, and after enough years they are ready for anybody.
  const ease = (x: Portrayal) => (fr.concluded || f.mode === 'generation' ? 0.5 : 1) * (s.talent[x.actorId]?.retired !== null ? 0.35 : 1) * clamp(1.15 - (s.week - x.last) / 52 / 14, 0.35, 1);
  for (const c of f.characters) {
    const o = origin(fr, c.originId);
    if (!o) continue;
    seen.add(o.id);
    const part = c.importance === 'lead' ? 1 : c.importance === 'supporting' ? 0.45 : 0.1;
    const best = favourite(o);
    if (c.actorId === null || !best) continue;
    const theirs = bond(faceOf(o, c.actorId));
    if (theirs > 0) out.back.push({ name: o.name, actorId: c.actorId, weight: theirs * part });
    const gap = best.actorId === c.actorId ? 0 : bond(best) - theirs;
    // Everybody can see whether the new face is right for the part, and minds less when it is.
    if (gap > 0) out.lost.push({ name: o.name, actorId: best.actorId, weight: gap * part * ease(best) * clamp(1.35 - roleFit(s, s.talent[c.actorId]!, c, f) / 130, 0.65, 1), dropped: false });
  }
  // Leaving out a character the story is about is noticed too, unless that story ended or the film never promised them.
  // A chapter that hands the lead to somebody new is telling a new story, so fewer people expect the old faces.
  const handed = !f.characters.some((c) => c.importance === 'lead' && c.originId !== null);
  if (f.mode === 'sequel' || f.mode === 'finale') {
    const era = eraCast(s, fr);
    for (const o of current(fr, f)) {
      const best = favourite(o);
      if (!seen.has(o.id) && era.has(o.id) && o.status !== 'dead' && best && o.popularity >= 58) out.lost.push({ name: o.name, actorId: best.actorId, weight: attachment(o) * (handed ? 0.25 : 0.5) * ease(best), dropped: true });
    }
  }
  return out;
}
export function continuityPull(s: GameState, f: Film, fr: Franchise): number {
  const k = continuity(s, f, fr);
  const F = BAL.franchise;
  // The first loved face that goes hurts most. By the third, people have already made up their minds.
  const add = (xs: { weight: number }[]) => 1.4 * (1 - Math.exp(-xs.reduce((a, x) => a + x.weight, 0) / 1.4));
  // Nobody misses the cast of a series nobody loved.
  return (add(k.back) * F.back - add(k.lost) * F.lost) * clamp(0.25 + fr.popularity / 90, 0, 1);
}
/**
 * How much bigger than an ordinary film of its kind the next chapter has to look. People who loved the last ones expect at least as much again. It grows with a run
 * of loved chapters, stops at a fifth, and is gone for a story that starts over. Nobody has to pay for it: a cheaper chapter simply looks cheaper than they hoped.
 */
export const expected = (fr: Franchise, mode: Film['mode']): number => (mode === 'reboot' || fr.films.length < 2 ? 1 : Math.round((1 + BAL.franchise.expect * clamp(fr.run, 0, 1) * (mode === 'spinoff' || mode === 'standalone' ? 0.4 : 1)) * 1000) / 1000);
/**
 * How far a chapter is an event for people who are not regular moviegoers, 0 to 1. It takes a run of loved chapters, an audience that is waiting, and a
 * story of that size. Tired audiences do not come to an event, however large it is.
 */
export function eventful(s: GameState, f: Film): number {
  const fr = f.franchiseId === null ? undefined : s.franchises[f.franchiseId];
  if (!fr || f.mode === 'reboot') return 0;
  const size = f.scope === 'epic' ? 1 : f.scope === 'moderate' ? 0.45 : 0.15;
  const more = f.mode === 'finale' || f.mode === 'crossover' ? 1.15 : f.mode === 'spinoff' || f.mode === 'standalone' ? 0.6 : 1;
  return clamp(fr.run * clamp((fr.hype - 25) / 55, 0, 1) * clamp((fr.hunger - 35) / 35, 0, 1) * clamp(1 - fr.fatigue / 60, 0, 1) * size * more, 0, 1);
}
/** What belonging to a series adds to how much people want to see a film, in log-odds. */
export function seriesPull(s: GameState, f: Film, fr: Franchise, r: number): number {
  const H = BAL.franchise.hunger;
  const side = f.mode === 'spinoff' || f.mode === 'standalone';
  const fresh = 1 - novelty(s, f, fr) * BAL.franchise.fresh;
  return (((fr.popularity / 100) * fr.regional[r]!) / 100) * 1.35 * inherits(f, fr) + (fr.loyalty / 100) * BAL.franchise.loyal * inherits(f, fr) + (fr.hype / 100) * 0.35 - (fr.fatigue / 100) * BAL.franchise.tired * (side ? 0.8 : 1) * fresh + eventful(s, f) * BAL.franchise.event.pull + ((fr.hunger - H.usual) / 100) * H.pull * (side ? 0.75 : 1) + continuityPull(s, f, fr);
}
/** Whether a film is a chapter of this series, on its own or shared. */
export const partOf = (f: Pick<Film, 'franchiseId' | 'crossId'>, id: number) => f.franchiseId === id || f.crossId === id;
/** Films of a series under way or waiting to open, from the moment they exist. */
export const inTheWorks = (s: GameState, fr: Franchise): Film[] => activeFilms(s).filter((f) => partOf(f, fr.id) && f.stage !== 'released');

/** The one thing worth saying about where a series stands with its audience. */
export function seriesStatus(s: GameState, fr: Franchise): { word: string; note: string; tone: 'good' | 'mid' | 'bad' } {
  const years = (s.week - fr.lastRelease) / 52;
  const coming = activeFilms(s).some((f) => partOf(f, fr.id) && f.stage !== 'released' && isPublic(f));
  if (fr.fatigue > 58) return { word: 'Worn out', note: 'Recent chapters came too fast or let people down.', tone: 'bad' };
  if (years >= BAL.franchise.rebootYears && !coming) return { word: 'Dormant', note: fr.popularity > 40 ? 'Quiet for years, and still remembered.' : 'Quiet for years, and mostly forgotten.', tone: 'mid' };
  if (fr.hunger < 45) return { word: 'Audience may be saturated', note: 'The last one is still fresh. Time will help.', tone: 'bad' };
  if (fr.hunger > 66 && fr.popularity > 50) return { word: 'Strong anticipation', note: 'People are ready for another one.', tone: 'good' };
  return { word: 'Steady interest', note: 'Neither starved nor tired of it.', tone: 'mid' };
}
