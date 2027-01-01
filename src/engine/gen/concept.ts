import { GENRES, type Genre } from '../config/genres';
import { ARCHETYPES, type Archetype, type ContentRating, type Format, type Importance, type Scope, STRUCTURES, STRUCTURE_IDS, type Tone, TONES, isDocStructure } from '../config/story';
import { GENRE_THEMES } from '../config/themes';
import { newId } from '../core';
import { clamp, type Rng } from '../rng';
import type { CharRelation, Character, Direction, FranchiseMode, GameState, Gender, Source } from '../types';
import { characterName, surnameOf } from './names';
import { leadOf, relink, rollSeed, type Seed, synopsis } from './synopsis';
import { movieTitle, retitle } from './titles';

export interface Concept {
  title: string;
  synopsis: string;
  genre: Genre;
  genre2: Genre | null;
  theme: string;
  theme2: string | null;
  tone: Tone;
  structure: string;
  runtime: number;
  rating: ContentRating;
  format: Format;
  scope: Scope;
  characters: Character[];
  relations: CharRelation[];
  source: Source;
  franchiseId?: number | null;
  /** The other series, in a crossover. */
  crossId?: number | null;
  mode?: FranchiseMode | null;
  baseTitle?: string | null;
  /** Region whose industry and language the film comes from. */
  origin?: number;
  /** The idea and place that the title and premise share. Null when a person wrote them. */
  idea: Seed | null;
  /** What the player chose or wrote. Generating again never touches these. */
  own: string[];
  direction?: Direction;
}
export type ConceptPrefs = Partial<Omit<Concept, 'characters' | 'relations'>> & {
  /** People already in the story. They keep their parts, and the premise is written about them. */
  cast?: Pick<Concept, 'characters' | 'relations'>;
  /** Lets the generator mix in a second genre or theme. Off unless nobody asked for anything in particular. */
  blend?: boolean;
};

const TONE_BY_GENRE: Record<Genre, number[]> = {
  // feelgood, serious, dark, satirical, suspenseful, inspirational
  drama: [1, 5, 2, 0.6, 0.6, 2.5],
  comedy: [6, 0.3, 0.7, 2.5, 0, 1],
  action: [1.2, 1.5, 1.6, 0.5, 4, 1],
  scifi: [0.8, 2, 2, 0.6, 4, 1],
  thriller: [0, 2, 3, 0.4, 6, 0],
  horror: [0, 0.6, 5, 0.6, 5, 0],
  musical: [5, 1, 0.5, 0.6, 0, 3],
  documentary: [0.8, 5, 1.2, 1, 0.8, 2.5],
};
const SECOND: Record<Genre, Genre[]> = {
  drama: ['comedy', 'thriller', 'musical'],
  comedy: ['drama', 'action', 'horror', 'musical'],
  action: ['scifi', 'comedy', 'thriller'],
  scifi: ['action', 'drama', 'horror', 'thriller'],
  thriller: ['drama', 'horror', 'action'],
  horror: ['thriller', 'comedy', 'scifi'],
  musical: ['comedy', 'drama'],
  documentary: [],
};

export function rollRating(rng: Rng, genre: Genre, theme: string, tone: Tone, format: Format): ContentRating {
  if (format === 'animation') return rng.weighted(['G', 'PG', 'PG-13', 'R'] as const, (r) => ({ G: 2, PG: 6, 'PG-13': 1, R: 0.2 })[r]);
  const base: Record<Genre, number[]> = {
    drama: [0.1, 1, 4, 4],
    comedy: [0.2, 2, 4, 2.5],
    action: [0, 0.6, 6, 3],
    scifi: [0, 0.8, 6, 2],
    thriller: [0, 0.1, 3, 5],
    horror: [0, 0, 2.5, 6],
    musical: [0.8, 4, 4, 0.8],
    documentary: [1, 3, 3, 1.5],
  };
  const w = base[genre].slice();
  if (['family', 'animals', 'christmas', 'adventure', 'fantasy', 'holiday'].includes(theme)) w[1]! *= 2.4;
  if (tone === 'dark') w[3]! *= 1.7;
  if (tone === 'feelgood') w[3]! *= 0.4;
  return rng.weighted(['G', 'PG', 'PG-13', 'R'] as const, (_, i) => w[i]!);
}

export function makeCharacter(state: GameState, rng: Rng, archetype: Archetype, importance: Importance, opts: Partial<Character> & { teen?: boolean } = {}): Character {
  const gender: Gender | 'any' = opts.gender ?? (importance === 'minor' ? 'any' : rng.chance(0.18) ? 'any' : rng.chance(0.5) ? 'f' : 'm');
  let mid = rng.int(24, 46);
  if (archetype === 'mentor' || archetype === 'authority' || archetype === 'expert') mid = rng.int(46, 66);
  if (archetype === 'family') mid = rng.int(22, 64);
  if (opts.teen && ['protagonist', 'love', 'bestfriend', 'coprotagonist', 'rival'].includes(archetype)) mid = rng.int(19, 24);
  const span = rng.int(7, 12);
  return {
    id: newId(state),
    name: opts.name ?? characterName(rng, gender),
    archetype,
    importance,
    gender,
    ageMin: opts.ageMin ?? clamp(mid - span, 16, 70),
    ageMax: opts.ageMax ?? clamp(mid + span, 24, 90),
    actorId: null,
    salary: 0,
    originId: null,
    fate: opts.fate ?? 'lives',
  };
}

/** `keep`: characters already in the story. Anyone who still has a part stays, with the same id and name. */
export function castFromStructure(state: GameState, rng: Rng, structure: string, theme: string, keep: readonly Character[] = []): { characters: Character[]; relations: CharRelation[] } {
  const def = STRUCTURES[structure]!;
  const teen = theme === 'school' || theme === 'comingofage';
  const left = keep.slice();
  const kept = new Set<number>();
  const take = (fits: (c: Character) => boolean): Character | null => {
    const i = left.findIndex(fits);
    return i < 0 ? null : left.splice(i, 1)[0]!;
  };
  const found = def.roles.map(([a]) => take((c) => c.archetype === a));
  const characters = def.roles.map(([a, i], k) => {
    const old = found[k] ?? take((c) => c.importance === i);
    if (!old) return makeCharacter(state, rng, a, i, { teen });
    kept.add(old.id);
    return { ...old, archetype: a, importance: i };
  });
  // Romantic pairs default to different names and compatible ages; family members share a surname.
  const relations: CharRelation[] = def.rel.map(([x, y, type]) => ({ a: characters[x]!.id, b: characters[y]!.id, type }));
  for (const [x, y, type] of def.rel) {
    const a = characters[x]!;
    const b = characters[y]!;
    if (kept.has(b.id)) continue;
    if (type === 'family') b.name = `${b.name.split(' ')[0]} ${surnameOf(a.name)}`;
    if (type === 'romanticInterest' || type === 'romanticPartner') {
      b.ageMin = a.ageMin;
      b.ageMax = a.ageMax;
      if (a.gender !== 'any' && b.gender === a.gender && !rng.chance(0.15)) b.gender = a.gender === 'f' ? 'm' : 'f';
      if (b.gender !== 'any') b.name = `${characterName(rng, b.gender).split(' ')[0]} ${surnameOf(b.name)}`;
    }
  }
  const names = new Set<string>();
  for (const c of characters) {
    while (!kept.has(c.id) && names.has(c.name.split(' ')[0]!)) c.name = characterName(rng, c.gender, surnameOf(c.name));
    names.add(c.name.split(' ')[0]!);
  }
  return { characters, relations };
}

export function pickStructure(rng: Rng, genre: Genre, theme: string): string {
  if (genre === 'documentary') return rng.pick(['portrait', 'investigation']);
  return rng.weighted(
    STRUCTURE_IDS.filter((x) => !isDocStructure(x)),
    (id) => 0.35 + (STRUCTURES[id]!.bias?.[genre] ?? 0) + (id === 'romance' && theme === 'romance' ? 6 : 0) + (id === 'coming' && (theme === 'comingofage' || theme === 'school') ? 5 : 0) + (id === 'mystery' && (theme === 'mystery' || theme === 'detective') ? 5 : 0) + (id === 'underdog' && theme === 'sports' ? 5 : 0),
  );
}

type Told = Pick<Concept, 'title' | 'synopsis' | 'genre' | 'theme' | 'structure' | 'characters' | 'idea' | 'own'> & Partial<Pick<Concept, 'genre2' | 'relations' | 'scope'>> & { mode?: FranchiseMode | null; tone?: Tone };
type Story = Pick<Concept, 'title' | 'synopsis' | 'idea'>;
const mine = (c: Pick<Concept, 'own'>, key: string) => c.own.includes(key);
/** A different idea for the same people. Whatever the player wrote stays; a generated title changes with its premise, unless the title is to be left alone. */
export function restory(rng: Rng, c: Told, used: Record<string, 1>, force = false, leave = false): Story {
  const idea = rollSeed(rng, c, c.idea);
  const keep = leave || mine(c, 'title') || !!c.mode;
  const title = keep ? c.title : movieTitle(rng, { genre: c.genre, theme: c.theme, seed: idea, lead: leadOf(c.characters)?.name, partner: partnerOf(c.characters) }, used);
  const told = !force && mine(c, 'synopsis');
  return { idea: told && keep ? null : idea, title, synopsis: told ? c.synopsis : synopsis(rng, { ...c, seed: idea }) };
}
/** Another title for the film as it stands. It is drawn from the idea the premise was built on, and nothing else about the film moves. */
export const newTitle = (rng: Rng, c: Told, used: Record<string, 1>): string => movieTitle(rng, { genre: c.genre, theme: c.theme, seed: c.idea ?? rollSeed(rng, c), lead: leadOf(c.characters)?.name, partner: partnerOf(c.characters), big: c.scope === 'epic' }, used);
/** Other names for the same people. Parts, ages and ties stay. Anybody already cast, or known from an earlier film, keeps theirs, and families still share a surname. */
export function newNames(rng: Rng, characters: readonly Character[], relations: readonly CharRelation[]): Character[] {
  const fixed = (c: Character) => c.originId !== null || c.actorId !== null;
  const out = characters.map((c) => ({ ...c }));
  const first = new Set(out.filter(fixed).map((c) => c.name.split(' ')[0]!));
  for (const c of out) {
    if (fixed(c)) continue;
    do c.name = characterName(rng, c.gender); while (first.has(c.name.split(' ')[0]!));
    first.add(c.name.split(' ')[0]!);
  }
  for (const r of relations) {
    if (r.type !== 'family') continue;
    const [a, b] = [out.find((c) => c.id === r.a), out.find((c) => c.id === r.b)];
    if (!a || !b || (fixed(a) && fixed(b))) continue;
    const [from, to] = fixed(b) ? [b, a] : [a, b];
    to.name = `${to.name.split(' ')[0]} ${surnameOf(from.name)}`;
  }
  return out;
}
/** Keeps generated words in step after the genre, theme or structure changes. Written ones are left alone. */
export function followShape(rng: Rng, before: Told, c: Told, used: Record<string, 1>): Story {
  if (!c.idea || (mine(c, 'title') && mine(c, 'synopsis'))) return { title: c.title, synopsis: c.synopsis, idea: c.idea };
  if (before.genre !== c.genre || before.theme !== c.theme) return restory(rng, before.theme === c.theme ? c : { ...c, idea: null }, used);
  if (before.structure === c.structure || mine(c, 'synopsis')) return { title: c.title, synopsis: c.synopsis, idea: c.idea };
  return { title: c.title, synopsis: synopsis(rng, { ...c, seed: c.idea }), idea: c.idea };
}
/** A generated title that carries the lead's name follows the lead. */
export const followLead = (c: Pick<Concept, 'title' | 'own' | 'idea'>, before: readonly Character[], after: readonly Character[]): string => (!c.idea || mine(c, 'title') ? c.title : retitle(c.title, leadOf(before)?.name, leadOf(after)?.name));

/** Swaps the story shape while keeping everyone who still fits, and keeps the premise pointing at real people. */
export function reshape<T extends Pick<Concept, 'theme' | 'synopsis' | 'characters' | 'relations' | 'structure'>>(state: GameState, rng: Rng, c: T, structure: string): Pick<T, 'structure' | 'characters' | 'relations' | 'synopsis'> {
  const next = castFromStructure(state, rng, structure, c.theme, c.characters);
  return { structure, ...next, synopsis: relink(c.synopsis, c.characters, next.characters) };
}
/** Fresh faces in the same story: same roles, new people. Franchise characters stay who they are. */
export function newFaces<T extends Pick<Concept, 'theme' | 'synopsis' | 'characters' | 'relations' | 'structure'>>(state: GameState, rng: Rng, c: T): Pick<T, 'structure' | 'characters' | 'relations' | 'synopsis'> {
  const next = castFromStructure(state, rng, c.structure, c.theme, c.characters.filter((x) => x.originId !== null || x.actorId !== null));
  return { structure: c.structure, ...next, synopsis: relink(c.synopsis, c.characters, next.characters) };
}
/** The other half of a story about two people. */
const partnerOf = (people: readonly Character[]) => people.find((c) => ['love', 'coprotagonist', 'bestfriend'].includes(c.archetype) && c.id !== leadOf(people)?.id)?.name;
export function generateConcept(state: GameState, rng: Rng, prefs: ConceptPrefs = {}): Concept {
  const genre = prefs.genre ?? rng.pick(GENRES);
  const genre2 = prefs.genre2 !== undefined ? prefs.genre2 : prefs.blend && SECOND[genre].length && rng.chance(0.4) ? rng.pick(SECOND[genre]) : null;
  const pool = GENRE_THEMES[genre]!;
  const theme = prefs.theme ?? rng.pick(pool);
  let theme2 = prefs.theme2 !== undefined ? prefs.theme2 : prefs.blend && rng.chance(0.55) ? rng.pick(pool) : null;
  if (theme2 === theme) theme2 = null;
  const tone = prefs.tone ?? rng.weighted(TONES, (_, i) => TONE_BY_GENRE[genre][i]!);
  const scope = prefs.scope ?? rng.weighted(['contained', 'moderate', 'epic'] as const, (_, i) => [4, 4, genre === 'action' || genre === 'scifi' ? 3 : 0.8][i]!);
  const animP = genre === 'documentary' || genre === 'thriller' || genre === 'horror' ? 0.01 : ['animals', 'fantasy', 'family', 'adventure', 'christmas'].includes(theme) ? 0.42 : 0.06;
  const format = prefs.format ?? (scope !== 'contained' && rng.chance(animP) ? 'animation' : 'live');
  const structure = prefs.structure ?? pickStructure(rng, genre, theme);
  const runtime = prefs.runtime ?? Math.round(clamp(rng.normal(format === 'animation' ? 95 : genre === 'horror' || genre === 'comedy' ? 98 : genre === 'documentary' ? 92 : 112, 9) + (scope === 'epic' ? 18 : 0), 75, 190));
  const rating = prefs.rating ?? rollRating(rng, genre, theme, tone, format);
  const { characters, relations } = prefs.cast ?? castFromStructure(state, rng, structure, theme);
  const idea = prefs.title !== undefined && prefs.synopsis !== undefined ? null : (prefs.idea ?? rollSeed(rng, { genre, theme, tone }));
  if (!prefs.cast && (tone === 'dark' || genre === 'horror' || theme === 'war')) {
    const doomed = characters.slice(1).filter((c) => c.importance !== 'lead' || ARCHETYPES[c.archetype].tension === 1);
    if (doomed.length && rng.chance(0.6)) rng.pick(doomed).fate = 'dies';
  }
  return {
    title: prefs.title ?? movieTitle(rng, { genre, theme, seed: idea!, lead: leadOf(characters)?.name, partner: partnerOf(characters), big: scope === 'epic' }, state.usedTitles),
    synopsis: prefs.synopsis ?? synopsis(rng, { genre, genre2, theme, structure, characters, relations, seed: idea!, mode: prefs.mode ?? null }),
    genre,
    genre2,
    theme,
    theme2,
    tone,
    structure,
    runtime,
    rating,
    format,
    scope,
    characters,
    relations,
    source: prefs.source ?? 'generated',
    franchiseId: prefs.franchiseId ?? null,
    mode: prefs.mode ?? null,
    baseTitle: prefs.baseTitle ?? null,
    idea,
    own: prefs.own ?? [],
    ...(prefs.origin !== undefined ? { origin: prefs.origin } : {}),
  };
}
