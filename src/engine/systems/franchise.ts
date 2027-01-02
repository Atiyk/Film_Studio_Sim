import { line } from '../config/lines';
import { BAL } from '../config/balance';
import { STRUCTURES } from '../config/story';
import { themeIndex } from '../config/themes';
import { activeFilms, isPublic, news, newId, rngFor, sum } from '../core';
import { type Concept, generateConcept, makeCharacter } from '../gen/concept';
import { franchiseTitle } from '../gen/titles';
import { castOf, inStory, rollSeed, seedOfWho, synopsis } from '../gen/synopsis';
import { clamp, noiseN, type Rng } from '../rng';
import { genreIdx } from './filmmath';
import { bond, eraCast, favourite, inTheWorks, novelty, originOf, partOf, seriesOf } from './series';
import type { Character, Film, Franchise, FranchiseMode, GameState } from '../types';

/** Turns a released film into the first chapter of something. Its characters become permanent. */
export function foundFranchise(s: GameState, f: Film): Franchise {
  if (f.franchiseId) return s.franchises[f.franchiseId]!;
  const gross = sum(f.gross);
  const pop = clamp(16 + Math.log10(Math.max(1, gross / 2e6)) * 21 + ((f.reception?.audience ?? 6) - 6.3) * 5, 8, 88);
  const fr: Franchise = {
    id: newId(s),
    name: f.title.replace(/[!?]$/, ''),
    ownerId: f.studioId,
    created: s.week,
    films: [f.id],
    characters: [],
    relations: [],
    genre: f.genre,
    genre2: f.genre2,
    theme: f.theme,
    theme2: f.theme2,
    popularity: Math.round(pop),
    awareness: Math.round(reachOf(gross)),
    run: 0,
    hype: 0,
    regional: f.gross.map((g, r) => (gross > 0 ? Math.round(clamp(100 + (g / gross / [0.42, 0.2, 0.2, 0.06, 0.08, 0.04][r]! - 1) * 25, 60, 150)) : 100)) as Franchise['regional'],
    loyalty: Math.round(clamp(30 + ((f.reception?.audience ?? 6) - 6) * 14, 5, 80)),
    fatigue: 0,
    hunger: BAL.franchise.hunger.start,
    generation: 0,
    lastRelease: f.release?.week ?? s.week,
    rest: null,
    history: [],
    concluded: false,
  };
  s.franchises[fr.id] = fr;
  f.franchiseId = fr.id;
  f.baseTitle = fr.name;
  absorbCast(s, fr, f);
  return fr;
}

/** How widely a film with this gross made a name known, 0-100. */
const reachOf = (gross: number) => clamp(12 + Math.log10(Math.max(1, gross / 2e6)) * 28, 4, 98);

/**
 * Records who appeared, who played them and what people made of them. Affection for a character comes from films people have seen: how big the part
 * was, how well it was played, whether the film was liked and how many saw it. Now and then a small part is the one everybody remembers.
 */
function absorbCast(s: GameState, fr: Franchise, f: Film): void {
  const map = new Map<number, number>();
  const main = f.franchiseId === fr.id;
  const seen = clamp(Math.log10(Math.max(1, sum(f.gross) / 2e6)) * 8, 0, 22);
  const aud = f.reception?.audience ?? 6;
  for (const c of f.characters) {
    const known = c.originId !== null ? fr.characters.find((x) => x.id === c.originId) : undefined;
    // In a crossover each series keeps its own people. Newcomers join the series the film was made for.
    if (!known && (!main || (c.originId !== null && f.crossId !== null && originOf(s, f, c.originId)))) continue;
    // A new start tells its own version of a character. The old one keeps its actor and its history.
    let e = known && (known.generation === f.generation || !main) ? known : undefined;
    if (!e) {
      if (c.importance === 'minor') continue;
      e = { id: newId(s), name: c.name, archetype: c.archetype, ...(c.who ? { who: c.who } : {}), generation: f.generation, gender: c.gender === 'any' && c.actorId !== null ? s.talent[c.actorId]!.gender : c.gender, actorId: c.actorId, status: 'alive', firstFilm: f.id, popularity: 0, appearances: 0, faces: [] };
      fr.characters.push(e);
      c.originId = e.id;
    }
    map.set(c.id, e.id);
    e.appearances++;
    const caught = noiseN(s.seedNum, f.id, c.id, 33) * (c.importance === 'supporting' ? 7 : 4);
    const shine = clamp((c.importance === 'lead' ? 24 : c.importance === 'supporting' ? 15 : 3) + (c.perf ?? 55) * 0.45 + (aud - 6.5) * 7 + seen + caught, 1, 99);
    // Somebody new in the part starts over with the audience, and keeps as much of its love as the performance earns.
    if (c.actorId !== null && e.actorId !== null && e.actorId !== c.actorId) e.popularity *= clamp(0.55 + ((c.perf ?? 55) - 55) / 55, 0.55, 1);
    if (c.actorId !== null) e.actorId = c.actorId;
    if (f.mode !== 'prequel') e.status = c.fate === 'dies' ? 'dead' : c.fate === 'open' ? 'unresolved' : 'alive';
    e.popularity = Math.round(clamp(e.popularity ? e.popularity * 0.6 + shine * 0.4 : shine * 0.86, 1, 99));
    if (c.actorId === null) continue;
    let face = e.faces.find((x) => x.actorId === c.actorId);
    if (!face) e.faces.push((face = { actorId: c.actorId, films: [], love: null, last: 0 }));
    face.films.push(f.id);
    face.last = f.release?.week ?? s.week;
    // What people feel for the character is what they feel for whoever is playing it now.
    face.love = e.popularity;
  }
  for (const rel of f.relations) {
    const a = map.get(rel.a);
    const b = map.get(rel.b);
    if (a && b && !fr.relations.some((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a))) fr.relations.push({ a, b, type: rel.type });
  }
}

/** Called when a franchise film's run is over. */
export function franchiseResult(s: GameState, f: Film): void {
  for (const fr of seriesOf(s, f)) settleChapter(s, f, fr, fr.id === f.franchiseId ? 1 : 0.6);
}
/** What a chapter leaves behind. A crossover counts for less in the series that only lent it some people. */
function settleChapter(s: GameState, f: Film, fr: Franchise, part: number): void {
  if (fr.films.includes(f.id)) return;
  const gross = sum(f.gross);
  const aud = f.reception!.audience;
  const gap = (f.release!.week - fr.lastRelease) / 52;
  const before = s.films[fr.films[fr.films.length - 1]!]?.reception?.audience ?? aud;
  const fresh = novelty(s, f, fr);
  // A new face who wins people over is not a loss, and neither is one in a part nobody had grown fond of.
  const recast = f.mode === 'reboot' || fr.concluded ? 0 : Math.max(0, ...f.characters.map((c) => {
    const o = c.originId !== null ? fr.characters.find((x) => x.id === c.originId) : undefined;
    const best = o && favourite(o);
    if (c.importance !== 'lead' || !o || !best || best.actorId === c.actorId || c.actorId === null) return 0;
    return bond(best) * clamp((76 - (c.perf ?? 50)) / 16, 0, 1) * (s.talent[best.actorId]?.retired !== null ? 0.35 : 1) * (f.mode === 'generation' ? 0.5 : 1);
  }));
  const long = f.mode === 'reboot' ? 0 : Math.max(0, fr.films.filter((id) => { const x = s.films[id]; return !!x?.release && x.generation === f.generation && f.release!.week - x.release.week < 520; }).length - 2);
  fr.films.push(f.id);
  if (part === 1 && f.generation > fr.generation) fr.generation = f.generation;
  absorbCast(s, fr, f);
  const reach = clamp(16 + Math.log10(Math.max(1, gross / 2e6)) * 25 + (aud - 6.4) * 6, 5, 97);
  if (f.mode === 'reboot') fr.concluded = false;
  // A loved chapter never costs a series its standing, however small it was. A bad one always does.
  const pull = reach - fr.popularity;
  fr.popularity = Math.round(clamp(fr.popularity + ((pull < 0 && aud >= 7 ? pull * 0.1 : pull * 0.45) + (aud - 6.6) * 2.5) * part, 4, 98));
  fr.awareness = Math.round(clamp(Math.max(fr.awareness, fr.awareness * 0.75 + reachOf(gross) * 0.4 * part), 4, 99));
  fr.loyalty = Math.round(clamp(fr.loyalty + (aud - 6.3) * 10 * (aud > 6.3 ? 1 - fr.loyalty / 160 : 1) * part + (f.mode === 'finale' && aud > 6.8 ? 4 : 0) - recast * 4, 0, 100));
  fr.fatigue = Math.round(clamp(fr.fatigue + fatigueFrom(gap, aud, before, f.mode, recast, fr.fatigue, fresh, f.mode === 'spinoff' ? long * 0.5 : long) * part, 0, 100) * 10) / 10;
  // Trust compounds. Each loved chapter many people saw adds to it, less each time, and a poor one spends most of what was built.
  const seen = clamp(Math.log10(Math.max(1, gross / 40e6)) / 1.2, 0, 1);
  fr.run = Math.round(clamp(aud >= 6.9 ? fr.run + (1 - fr.run) * clamp((aud - 6.5) * 0.3, 0, 0.5) * seen * part : fr.run * (1 - clamp((7 - aud) * 0.45, 0.05, 0.85) * part), 0, 1) * 1000) / 1000;
  fr.hype = Math.round(fr.hype * 0.3);
  for (let r = 0; r < 6; r++) {
    const share = gross > 0 ? f.gross[r]! / gross / [0.42, 0.2, 0.2, 0.06, 0.08, 0.04][r]! : 1;
    fr.regional[r] = Math.round(clamp(fr.regional[r]! + clamp(share - 1, -0.7, 1.5) * 10, 45, 175));
  }
  fr.lastRelease = f.release!.week;
  fr.rest = null;
  if (f.mode === 'finale') fr.concluded = true;
  if (fr.fatigue > 62) news(s, { kind: 'franchise', text: line(s, 'worn', fr.id, { name: fr.name }), franchiseId: fr.id, filmId: f.id, weight: 2 });
}

/**
 * What one more chapter does to an audience's patience. Making films is not what tires people. Making them too
 * close together, worse than the last one, or with strangers in familiar parts is. A loved chapter after a rest wins some back.
 * `fresh`: how different a film it was from the last one. `long`: chapters with the same people at the center that came out in the ten years before,
 * past the second. The same evening for the fifth time tires even those who liked the fourth.
 */
export function fatigueFrom(gap: number, aud: number, before: number, mode: FranchiseMode | null, recast: number, worn = 0, fresh = 0, long = 0): number {
  const F = BAL.franchise;
  const rush = F.rush * clamp((F.restYears - gap) / F.restYears, 0, 1) * (1 - fresh * F.fresh);
  const decline = Math.max(0, before - aud - 0.3) * F.decline;
  const poor = Math.max(0, 6.1 - aud) * F.poor * (mode === 'spinoff' || mode === 'crossover' ? 1.4 : 1);
  const joy = aud >= 7 && gap >= 1 ? 4 + (aud - 7) * 5 : 0;
  // A series people had given up on, done right again, is forgiven faster than it was condemned.
  const mended = aud >= 7 && aud > before + 0.8 ? Math.min(worn * 0.35, (aud - before) * 8) : 0;
  const again = F.again * Math.min(long, 6) * (1 - fresh * 0.7);
  return rush + decline + poor + recast * 5 + again - joy - mended;
}
/** Anticipation a coming chapter supports today, 0-100: how known and trusted the series is, who is back, and how near it is. */
export function hypeTarget(s: GameState, fr: Franchise): number {
  let best = 0;
  for (const f of activeFilms(s)) {
    if (!partOf(f, fr.id) || !isPublic(f) || f.stage === 'released') continue;
    const cast = f.characters.filter((c) => c.importance !== 'minor' && fr.characters.some((x) => x.id === c.originId));
    const back = cast.length ? cast.filter((c) => c.actorId !== null && favourite(fr.characters.find((x) => x.id === c.originId)!)?.actorId === c.actorId).length / cast.length : 0.3;
    const away = f.release ? f.release.week - s.week : 80;
    const near = away < 4 ? 1 : away < 14 ? 0.85 : away < 30 ? 0.6 : 0.4;
    const word = f.reception ? clamp((f.reception.critics - 50) / 200, -0.15, 0.2) : 0;
    const shown = (f.beats.announcement !== undefined ? 0.06 : 0) + (f.beats.trailer !== undefined ? 0.12 : 0) + (f.beats.final !== undefined ? 0.08 : 0);
    best = Math.max(best, (fr.popularity * 0.55 + fr.loyalty * 0.25 + 20) * (0.55 + back * 0.3 + word + shown) * near * (1 - fr.fatigue / 130));
  }
  best *= clamp(0.55 + fr.hunger / 130, 0.5, 1.2);
  if (!best && s.roadmap.some((x) => x.franchiseId === fr.id && x.status === 'planned' && x.announced)) best = fr.popularity * 0.2;
  return clamp(best, 0, 100);
}
export function stepFranchises(s: GameState): void {
  const F = BAL.franchise;
  for (const fr of Object.values(s.franchises)) {
    fr.fatigue *= F.fatigueDecay;
    fr.hunger = Math.round((fr.hunger + (F.hunger.full - fr.hunger) * F.hunger.back * (1 + (fr.loyalty / 100) * F.hunger.keen)) * 1000) / 1000;
    // Fatigue eats at interest. Being widely known, and loved, holds it up between chapters.
    fr.popularity = clamp(fr.popularity * (fr.fatigue > 55 ? 0.997 : 1 - (1 - F.popularityDecay) * (1.3 - fr.loyalty / 130)), 3, 98);
    fr.awareness = clamp(fr.awareness * F.awarenessDecay, 3, 99);
    if (s.week % 13 === 0) {
      fr.loyalty = clamp(fr.loyalty * 0.996, 0, 100);
      // Interest does not stand still while a film is being made. It follows what people think of that kind of story now, the other series they are being offered, and
      // moods nobody can plan for. A studio commits its money on one day and meets the audience on another.
      const others = Object.values(s.franchises).filter((x) => x.id !== fr.id && x.genre === fr.genre && x.ownerId !== fr.ownerId && s.week - x.lastRelease < 13 && x.popularity > 55).length;
      const kind = (s.market.genre[genreIdx(fr.genre)]! - 1) * 9 + (s.market.theme[themeIndex[fr.theme]!]! - 1) * 5;
      const known = clamp(fr.popularity / 50, 0.3, 1);
      fr.popularity = clamp(fr.popularity + (clamp(noiseN(s.seedNum, fr.id, Math.floor(s.week / 13), 88), -2.5, 2.5) * F.drift + kind - Math.min(3, others) * 0.5) * known, 3, 98);
      // Characters nobody has seen for a while slip a little from people's minds. The ones they loved go last.
      if (s.week - fr.lastRelease > 104) for (const c of fr.characters) if (c.popularity > 25) c.popularity = Math.round((c.popularity - (1 - c.popularity / 130) * 0.5) * 10) / 10;
    }
    const goal = hypeTarget(s, fr);
    fr.hype = goal > fr.hype ? Math.min(goal, fr.hype + Math.max(0.6, (goal - fr.hype) * 0.08)) : Math.max(goal, fr.hype * F.hypeDecay - 0.05);
    if (s.week % 13 === 0) fr.history.push({ week: s.week, popularity: Math.round(fr.popularity), fatigue: Math.round(fr.fatigue), loyalty: Math.round(fr.loyalty), hype: Math.round(fr.hype) });
    if (fr.history.length > 80) fr.history.shift();
  }
}

export const MODE_LABEL: Record<FranchiseMode, string> = { sequel: 'Sequel', prequel: 'Prequel', spinoff: 'Spin-off', crossover: 'Crossover', generation: 'New generation', reboot: 'Reboot', finale: 'Finale', standalone: 'Standalone story' };

/** Why a series cannot start over yet, or null when it can. Only a series that has gone quiet may, and not while another film of it is on the way. */
export function rebootBlock(s: GameState, fr: Franchise): string | null {
  const years = BAL.franchise.rebootYears;
  if (inTheWorks(s, fr).length || activeFilms(s).some((f) => partOf(f, fr.id))) return 'Another film in the series is under way.';
  if (s.roadmap.some((x) => x.franchiseId === fr.id && x.status === 'planned' && x.mode !== 'reboot' && x.announced)) return 'Another chapter has been announced.';
  const left = fr.lastRelease + years * 52 - s.week;
  if (left > 0) return `A new start needs ${years} years without a release. ${left > 52 ? `About ${Math.round(left / 52)} years to go.` : 'Less than a year to go.'}`;
  return null;
}
/** Spends some of the audience's appetite. Called when a film of the series opens, so the next one is judged from then on. */
export function spendHunger(s: GameState, f: Film): void {
  const H = BAL.franchise.hunger;
  for (const fr of seriesOf(s, f)) {
    const side = f.mode === 'spinoff' || f.mode === 'standalone' || fr.id !== f.franchiseId;
    // A film with other people at its center uses up less of the wish to see the old ones again.
    fr.hunger = Math.round(fr.hunger * (1 - (side ? H.side : H.spend * (1 - novelty(s, f, fr) * BAL.franchise.fresh))) * 10) / 10;
  }
}
/** Which kinds of film the established story allows. */
export function modesFor(s: GameState, fr: Franchise): FranchiseMode[] {
  const alive = fr.characters.filter((c) => c.generation === fr.generation && c.status !== 'dead');
  const out: FranchiseMode[] = [];
  if (alive.length) out.push('sequel');
  out.push('prequel');
  if (alive.length > 1) out.push('spinoff');
  if (Object.values(s.franchises).some((x) => x.id !== fr.id && x.ownerId === fr.ownerId && x.characters.some((c) => c.status !== 'dead'))) out.push('crossover');
  // Somebody new can only take over from somebody.
  if (fr.characters.length && (fr.films.length > 1 || s.week - fr.lastRelease >= 52 * 3)) out.push('generation');
  if (rebootBlock(s, fr) === null) out.push('reboot');
  if (fr.films.length > 1 && !fr.concluded && alive.length) out.push('finale');
  out.push('standalone');
  return out;
}

export function franchiseConcept(s: GameState, rng: Rng, fr: Franchise, mode: FranchiseMode, crossId: number | null = null): Concept {
  const last = s.films[fr.films[fr.films.length - 1]!];
  const usable = fr.characters.filter((c) => c.generation === fr.generation).filter((c) => (mode === 'prequel' || mode === 'reboot' ? true : c.status !== 'dead')).sort((a, b) => b.popularity - a.popularity);
  const other = mode === 'crossover' ? (crossWith(s, fr).find((x) => x.id === crossId) ?? crossWith(s, fr)[0] ?? null) : null;
  const base = generateConcept(s, rng, {
    title: 'x',
    synopsis: 'x',
    genre: fr.genre,
    genre2: fr.genre2,
    theme: fr.theme,
    theme2: mode === 'spinoff' || mode === 'standalone' ? null : fr.theme2,
    scope: last?.scope,
    format: last?.format,
    rating: last?.rating,
    source: 'franchise',
    franchiseId: fr.id,
    crossId: other?.id ?? null,
    mode,
    baseTitle: fr.name,
  });
  const characters: Character[] = [];
  const link = new Map<number, number>();
  const bring = (o: Franchise['characters'][number], importance: Character['importance']) => {
    const actor = o.actorId !== null ? s.talent[o.actorId] : undefined;
    const age = actor ? Math.floor((s.week - actor.born) / 52) : 35;
    const mid = mode === 'prequel' ? Math.max(20, age - 6) : mode === 'reboot' ? rng.int(24, 36) : age;
    const c = makeCharacter(s, rng, o.archetype, importance, { name: o.name, gender: o.gender, ageMin: Math.max(16, mid - 9), ageMax: mid + 11, ...(o.who ? { who: o.who } : {}) });
    c.originId = o.id;
    if (mode === 'finale' && rng.chance(0.3)) c.fate = 'dies';
    characters.push(c);
    link.set(o.id, c.id);
  };
  if (mode === 'spinoff') {
    const star = usable.find((c) => c.archetype !== 'protagonist') ?? usable[0];
    if (star) bring(star, 'lead');
  } else if (mode === 'crossover') {
    usable.slice(0, 2).forEach((o, i) => bring(o, i ? 'supporting' : 'lead'));
    other?.characters.filter((c) => c.status !== 'dead' && c.generation === other.generation).sort((a, b) => b.popularity - a.popularity).slice(0, 2).forEach((o, i) => bring(o, i ? 'supporting' : 'lead'));
  } else if (mode === 'generation') {
    // One person everybody remembers hands the story on. The rest of the film belongs to people nobody has met.
    if (usable[0]) bring(usable[0], 'supporting');
  } else if (mode !== 'standalone') {
    // The story follows whoever it was about last time.
    const era = eraCast(s, fr);
    const now = mode === 'sequel' || mode === 'finale' ? usable.filter((c) => era.has(c.id)) : usable;
    const led = new Set(last?.characters.filter((c) => c.importance === 'lead').map((c) => c.originId));
    const hero = (c: Franchise['characters'][number]) => c.archetype === 'protagonist' || c.archetype === 'antihero';
    const first = now.find((c) => hero(c) && led.has(c.id)) ?? now.find(hero) ?? now[0] ?? usable[0];
    if (first) bring(first, 'lead');
    usable.filter((c) => c !== first).slice(0, 3).forEach((o, i) => bring(o, i === 0 && o.popularity > 45 ? 'lead' : 'supporting'));
  }
  // Fill the remaining shape of the story with new faces.
  const want = STRUCTURES[base.structure]!.roles.length;
  for (const c of base.characters) {
    if (characters.length >= Math.max(want, 4)) break;
    if (characters.some((x) => x.archetype === c.archetype && x.importance === c.importance)) continue;
    if (characters.some((x) => x.name.split(' ')[0] === c.name.split(' ')[0])) continue;
    characters.push(c);
  }
  if (!characters.some((c) => c.importance === 'lead')) characters[0]!.importance = 'lead';
  const ids = new Set(characters.map((c) => c.id));
  const relations = [
    ...fr.relations.filter((r) => link.has(r.a) && link.has(r.b)).map((r) => ({ a: link.get(r.a)!, b: link.get(r.b)!, type: r.type })),
    ...base.relations.filter((r) => ids.has(r.a) && ids.has(r.b)),
  ];
  const lead = characters.find((c) => c.importance === 'lead' && c.originId === null && mode === 'generation') ?? characters.find((c) => c.importance === 'lead')!;
  // A new start tells the first story again when it is known, and nobody in it has been given another past.
  const again = mode === 'reboot' && lead.who ? seedOfWho(base.theme, base.genre, lead.who) : null;
  const seed = again ?? rollSeed(rng, base);
  if (mode === 'reboot' && !again) delete lead.who;
  for (const c of characters) if (c !== lead && !relations.some((r) => r.a === c.id || r.b === c.id)) relations.push({ a: lead.id, b: c.id, type: c.archetype === 'antagonist' ? 'enmity' : c.archetype === 'rival' ? 'rivalry' : 'alliance' });
  const title = franchiseTitle(rng, fr.name, mode, fr.films.length, lead.name, s.usedTitles, base.genre, other?.name);
  return {
    ...base,
    characters: inStory(characters, castOf(characters, { ...base, seed }).who),
    relations,
    ...(other ? { crossId: other.id } : {}),
    title,
    synopsis: synopsis(rng, { ...base, characters, relations, seed, mode, title }),
    idea: seed,
  };
}
/** Whether a long-running series is due new people: several chapters in, and either worn or without the faces that made it. */
export const tiring = (s: GameState, fr: Franchise): boolean => fr.films.length >= 3 && (fr.fatigue > 35 || fr.characters.filter((c) => c.popularity >= 50).every((c) => c.actorId === null || s.talent[c.actorId]?.retired !== null));
/** The other series a studio could put in the same film, likeliest first. */
export function crossWith(s: GameState, fr: Franchise): Franchise[] {
  const suits = (x: Franchise) => x.popularity * (x.genre === fr.genre ? 1.15 : 1) - x.fatigue * 0.5;
  return Object.values(s.franchises).filter((x) => x.id !== fr.id && x.ownerId === fr.ownerId && x.characters.some((c) => c.status !== 'dead')).sort((a, b) => suits(b) - suits(a) || a.id - b.id);
}
/** A sequel-worthy release that has no franchise yet. */
export const canFound = (s: GameState, f: Film) => !f.franchiseId && (f.stage === 'released' || f.stage === 'library') && f.reception !== null && f.genre !== 'documentary' && s.studios[f.studioId]!.closed === null;
export const franchiseRng = (s: GameState) => rngFor(s, 'names');
