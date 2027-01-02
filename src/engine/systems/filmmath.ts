import { AIM } from '../config/revisions';
import { BAL } from '../config/balance';
import { WINDOWS, weekOfYear } from '../config/calendar';
import { GENRE_DEFS, NS } from '../config/genres';
import { NR, type RegionVec } from '../config/regions';
import { IMPORTANCE, RATING_SEG, RELATION_TYPES, SCOPE_DEFS, STRUCTURES, TONE_DEFS } from '../config/story';
import { THEME_DEFS } from '../config/themes';
import { filmsMemo, vec } from '../core';
import { clamp } from '../rng';
import type { Budget, Character, Film, ProductionPlan, Property, Talent } from '../types';

export type FilmShape = Pick<Film, 'genre' | 'genre2' | 'theme' | 'theme2' | 'tone' | 'rating' | 'format' | 'scope' | 'runtime' | 'structure' | 'characters' | 'relations'>;

/** How much story there is to carry. */
export function complexity(f: Pick<FilmShape, 'characters' | 'relations' | 'scope' | 'structure' | 'theme' | 'theme2' | 'genre2'>): number {
  let c = SCOPE_DEFS[f.scope].complexity + (STRUCTURES[f.structure]?.complexity ?? 0) + (f.genre2 ? 0.3 : 0);
  for (const ch of f.characters) c += IMPORTANCE[ch.importance].complexity;
  c += f.relations.length * 0.18;
  c += THEME_DEFS[f.theme]!.complexity ?? 0;
  if (f.theme2) c += 0.3 + (THEME_DEFS[f.theme2]!.complexity ?? 0) * 0.5;
  return c;
}
/** Positive when there are more meaningful characters than the runtime can develop. */
export function crowding(f: Pick<FilmShape, 'characters' | 'relations' | 'runtime'>): number {
  let load = f.relations.length * 0.1;
  for (const ch of f.characters) load += IMPORTANCE[ch.importance].complexity;
  return Math.max(0, load - f.runtime / 21);
}
/** The complexity a person of the given ability can hold together. */
export const teamCapacity = (ability: number) => 2.6 + ability * 0.078;
/** Story depth when handled, muddle when not. */
export function complexityEffect(cx: number, ability: number): number {
  const over = cx - teamCapacity(ability);
  const depth = Math.min(4.5, Math.max(0, cx - 4) * 1.1);
  return over > 0 ? depth * 0.4 - over * 4.2 : depth;
}

/**
 * What a maker is better at than their own average decides which stories come easily: somebody good with people is at home with many parts, somebody with an eye is at
 * home on a big canvas, and somebody quick is at home in a few rooms. It says nothing about how good they are, and across all films it comes to nothing.
 */
export function craftLean(t: Talent, f: Shaped): number {
  if (t.kind === 'actor') return 0;
  const mean = (t.skills[0] + t.skills[1] + t.skills[2] + t.skills[3]) / 4;
  const { near, bold, big } = asks(f);
  return clamp(((t.skills[2] - mean) * near + (t.skills[1] - mean) * bold - (t.skills[3] - mean) * big * 0.5) * 0.09, -3, 3);
}
type Shaped = Pick<FilmShape, 'scope' | 'characters'> & Partial<Pick<FilmShape, 'tone' | 'relations' | 'structure'>>;
/** How a tone is told: with people, and with images. */
const TOLD: Record<FilmShape['tone'], [near: number, bold: number]> = { feelgood: [0.3, -0.4], serious: [0.3, -0.1], dark: [-0.3, 0.45], satirical: [0.1, 0.35], suspenseful: [-0.35, 0.2], inspirational: [0.35, -0.3] };
/** What a story asks of the people making it. `near`: working with people, for many parts or for closeness between a few. `bold`: an eye and a new idea. `big`: size. */
function asks(f: Shaped): { near: number; bold: number; big: number } {
  const parts = f.characters.filter((c) => c.importance !== 'minor').length;
  const big = f.scope === 'epic' ? 1 : f.scope === 'contained' ? -1 : 0;
  const [near, bold] = f.tone ? TOLD[f.tone] : [0, 0];
  let close = 0;
  if (f.relations?.length) {
    for (const r of f.relations) close += RELATION_TYPES[r.type].spark;
    close = clamp((close / f.relations.length - 0.48) * 1.2, -0.3, 0.4);
  }
  return { near: clamp(clamp((parts - 3.5) / 3, -1, 1) + near + close, -1, 1), bold: clamp(big * 0.7 + bold, -1, 1), big };
}
/** What wanting to make a kind of film, and being at home with a story of this shape, add to the work. Used for the work itself and by everybody who hires. */
export const atHome = (t: Talent, f: Pick<FilmShape, 'genre'> & Shaped): number => t.pref[genreIdx(f.genre)]! * 2.5 + craftLean(t, f);
export const genreProf = (t: Talent, f: Pick<FilmShape, 'genre' | 'genre2'>) => {
  const i = GENRE_DEFS[f.genre] && genreIdx(f.genre);
  const a = t.prof[i]!;
  return f.genre2 ? a * 0.7 + t.prof[genreIdx(f.genre2)]! * 0.3 : a;
};
const ORDER = Object.keys(GENRE_DEFS);
export const genreIdx = (g: string) => ORDER.indexOf(g);

/**
 * Results that cannot change while a week is being processed are remembered for that week only.
 * The memo is off outside advanceWeek, so player commands and a reloaded save see identical numbers.
 */
export const weekMemo = { on: false, seg: new Map<number, number[]>(), channel: new Map<string, number>(), room: new Map<string, number>(), served: null as unknown, recent: null as Film[] | null, echoes: null as unknown, working: new Map<string, Talent[]>(), demand: new Map<Character, { tone: string | undefined; d: { acting: number; charisma: number; versatility: number; genre: number } }>(), ahead: null as number[] | null, houses: null as unknown, proven: new Map<string, unknown>(), trust: new Map<number, number>(), hits: null as unknown };
export function memoWeek<T>(run: () => T): T {
  weekMemo.on = filmsMemo.on = true;
  filmsMemo.by = null;
  weekMemo.seg.clear();
  weekMemo.channel.clear();
  weekMemo.room.clear();
  weekMemo.proven.clear();
  weekMemo.trust.clear();
  weekMemo.demand.clear();
  weekMemo.served = null;
  weekMemo.recent = null;
  weekMemo.echoes = null;
  weekMemo.working.clear();
  weekMemo.ahead = null;
  weekMemo.houses = null;
  weekMemo.hits = null;
  try {
    return run();
  } finally {
    weekMemo.on = filmsMemo.on = false;
    filmsMemo.by = null;
  }
}

/** Appeal of the film's subject to each audience segment, 0..~1.3, before quality or marketing. */
export function segmentAppeal(f: Parameters<typeof rawAppeal>[0] & { id?: number; stage?: string }): number[] {
  if (!weekMemo.on || f.id === undefined || f.stage === 'concept' || f.stage === 'packaging' || f.stage === 'writing') return rawAppeal(f);
  let v = weekMemo.seg.get(f.id);
  if (!v) weekMemo.seg.set(f.id, (v = rawAppeal(f)));
  return v;
}
function rawAppeal(f: Pick<FilmShape, 'genre' | 'genre2' | 'theme' | 'theme2' | 'tone' | 'rating' | 'format' | 'scope'> & { aim?: Film['aim'] }): number[] {
  const g1 = GENRE_DEFS[f.genre].seg;
  const g2 = f.genre2 ? GENRE_DEFS[f.genre2].seg : null;
  const th = THEME_DEFS[f.theme]!.seg;
  const th2 = f.theme2 ? THEME_DEFS[f.theme2]!.seg : null;
  const tone = TONE_DEFS[f.tone].seg;
  const rate = RATING_SEG[f.rating];
  const out: number[] = [];
  for (let s = 0; s < NS; s++) {
    let x = g2 ? g1[s]! * 0.7 + g2[s]! * 0.3 : g1[s]!;
    x += (th[s] ?? 0) + (th2?.[s] ?? 0) * 0.5 + (tone[s] ?? 0);
    if (f.format === 'animation') x += s === 0 ? 0.42 : s === 1 ? 0.05 : s === 5 ? -0.12 : s === 4 ? -0.15 : -0.02;
    if (s === 7) x *= SCOPE_DEFS[f.scope].event;
    out.push(clamp(x, 0.01, 1.3) * rate[s]!);
  }
  if (f.aim) {
    // Aiming wide pulls every group toward the middle, aiming at the core pushes them apart. Neither adds people for nothing.
    const mid = out.reduce((a, b) => a + b, 0) / NS;
    for (let s = 0; s < NS; s++) out[s] = clamp(out[s]! + (mid - out[s]!) * (f.aim === 'broad' ? AIM : -AIM), 0.01, 1.3);
  }
  return out;
}

/** Seasonal appeal of a genre and theme mix, capped so boosts cannot be stacked. */
export function seasonBoost(f: Pick<FilmShape, 'genre' | 'genre2' | 'theme' | 'theme2'>, week: number): number {
  const w = weekOfYear(week);
  let best = 0;
  let rest = 0;
  const add = (x: number) => {
    if (x > best) {
      rest += best * 0.3;
      best = x;
    } else rest += x * 0.3;
  };
  for (const win of WINDOWS) {
    if (w < win.from || w > win.to) continue;
    add(win.boosts[f.genre] ?? 0);
    add(win.boosts[f.theme] ?? 0);
    if (f.genre2) add((win.boosts[f.genre2] ?? 0) * 0.5);
    if (f.theme2) add((win.boosts[f.theme2] ?? 0) * 0.5);
  }
  // Christmas films out of season are a hard sell; it is the one theme with a real off-season.
  if ((f.theme === 'christmas' || f.theme2 === 'christmas') && (w < 45 || w > 52)) return 0.72;
  return Math.min(BAL.season.cap, 1 + best + rest);
}

/** Overlap between two films, 0..1, from how similarly the segments want them plus shared labels. */
export function overlap(a: { seg: number[]; genre: string; genre2: string | null; theme: string; theme2: string | null }, b: typeof a): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < NS; i++) {
    dot += a.seg[i]! * b.seg[i]!;
    na += a.seg[i]! ** 2;
    nb += b.seg[i]! ** 2;
  }
  const cos = dot / Math.sqrt(na * nb);
  let tag = 0;
  if (a.genre === b.genre) tag += 0.5;
  else if (a.genre === b.genre2 || a.genre2 === b.genre) tag += 0.22;
  if (a.theme === b.theme) tag += 0.38;
  else if ((b.theme2 && a.theme === b.theme2) || (a.theme2 && a.theme2 === b.theme)) tag += 0.18;
  if (a.genre2 && a.genre2 === b.genre2) tag += 0.08;
  return clamp(Math.max(0, cos - 0.55) * 0.9 + tag * 0.75, 0, 1);
}

type Likeness = Pick<Film, 'genre' | 'genre2' | 'theme' | 'theme2' | 'tone' | 'structure' | 'scope'>;
/**
 * How far two films are the same evening out, 0 to 1. The story and the people it is for decide it: main genre and theme first, then tone,
 * shape and scale. A new title changes nothing, and moving a genre or theme into second place changes very little.
 */
export function sameness(a: Likeness, b: Likeness, segA: number[], segB: number[]): number {
  const same = (x: string, x2: string | null, y: string, y2: string | null) => (x === y ? 1 : x === y2 || x2 === y ? 0.75 : x2 !== null && x2 === y2 ? 0.25 : 0);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < NS; i++) {
    dot += segA[i]! * segB[i]!;
    na += segA[i]! ** 2;
    nb += segB[i]! ** 2;
  }
  const crowd = clamp((dot / Math.sqrt(na * nb) - 0.7) / 0.3, 0, 1);
  return same(a.genre, a.genre2, b.genre, b.genre2) * 0.26 + same(a.theme, a.theme2, b.theme, b.theme2) * 0.26 + (a.tone === b.tone ? 0.12 : 0) + (a.structure === b.structure ? 0.14 : 0) + (a.scope === b.scope ? 0.08 : 0) + crowd * 0.14;
}

export interface Needs {
  physical: number;
  post: number;
}
/** Budget at which the production looks right for what it is trying to be. */
export function productionNeeds(f: Pick<FilmShape, 'genre' | 'genre2' | 'theme' | 'theme2' | 'format' | 'scope' | 'characters' | 'runtime'> & { lift?: number; staged?: number }): Needs {
  const g = f.genre2 ? GENRE_DEFS[f.genre].cost * 0.7 + GENRE_DEFS[f.genre2].cost * 0.3 : GENRE_DEFS[f.genre].cost;
  const t1 = THEME_DEFS[f.theme]!.cost ?? 1;
  const t2 = f.theme2 ? (THEME_DEFS[f.theme2]!.cost ?? 1) : 1;
  let roles = 0;
  for (const c of f.characters) roles += IMPORTANCE[c.importance].complexity;
  const size = 0.75 + 0.05 * roles;
  const base = SCOPE_DEFS[f.scope].need * g * t1 * (1 + (t2 - 1) * 0.5) * size * (0.6 + f.runtime / 275) * (f.format === 'animation' ? 1.25 : 1) * (f.lift ?? 1) * (f.staged ?? 1);
  const postShare = (f.scope === 'epic' ? 0.42 : f.scope === 'moderate' ? 0.28 : 0.2) * (f.genre === 'scifi' || f.genre === 'documentary' ? 1.3 : 1) * (f.format === 'animation' ? 1.4 : 1);
  return { physical: Math.round(base), post: Math.round(base * postShare) };
}
/**
 * How much a story can do with money beyond doing it properly, 0 to 1. Sets, places, crowds of characters, songs and effects can all use more.
 * Two people in a kitchen cannot, whatever is spent on the kitchen.
 */
export function ambitionOf(f: Parameters<typeof productionNeeds>[0]): number {
  let roles = 0;
  for (const c of f.characters) roles += IMPORTANCE[c.importance].complexity;
  const theme = Math.max(THEME_DEFS[f.theme]!.cost ?? 1, f.theme2 ? (THEME_DEFS[f.theme2]!.cost ?? 1) : 1);
  const genre = f.genre2 ? Math.max(GENRE_DEFS[f.genre].cost, GENRE_DEFS[f.genre2].cost) : GENRE_DEFS[f.genre].cost;
  const x = 0.12 + clamp((genre - 0.7) / 0.65, 0, 1) * 0.38 + clamp((theme - 0.95) / 0.55, 0, 1) * 0.3 + clamp((roles - 3) / 4, 0, 1) * 0.25 + clamp((f.runtime - 105) / 60, 0, 1) * 0.1 + (f.format === 'animation' ? 0.2 : 0);
  return clamp(x, 0, 1) * (f.scope === 'contained' ? 0.25 : 1) * (f.staged ?? 1);
}
/** The most a sensible producer puts into a film. Past it, each further dollar shows for little, and for a small story for almost nothing. */
export const usable = (f: Parameters<typeof productionNeeds>[0]): number => {
  const n = productionNeeds(f);
  return (n.physical + n.post) * (1.1 + ambitionOf(f) * 1.1);
};
/**
 * The money audiences can see. Up to what the story needs, all of it. After that each further dollar shows for a little less than the one before, with no
 * line where it stops, and how soon it fades depends on how much the story can do with it. Everything that depends on how big a film looks reads this.
 */
export function onScreen(f: Parameters<typeof productionNeeds>[0] & Pick<Film, 'budget'>): number {
  const n = productionNeeds(f);
  const need = n.physical + n.post;
  const spent = f.budget.physical + f.budget.post;
  if (spent <= need) return spent;
  const room = need * (0.12 + ambitionOf(f) * 1.35);
  return need + room * (1 - Math.exp(-(spent - need) / room));
}
/**
 * How far money well used carries a film past its own size, 0 to 1. It grows with every dollar a story can use, the first ones most, and is
 * nothing for a film made to its basic needs.
 */
export function scaleOf(f: Parameters<typeof productionNeeds>[0] & Pick<Film, 'budget'>): number {
  const n = productionNeeds(f);
  const need = n.physical + n.post;
  const extra = Math.max(0, onScreen(f) / need - 1);
  return 1 - Math.exp(-extra * 1.5);
}
/** The same as audiences will meet it: only as good as the work on the screen, and worth less to a film that is already as big as films get. */
export const reachOf = (f: Parameters<typeof scaleOf>[0] & Pick<Film, 'craft'>): number => scaleOf(f) * BAL.marketing.scale.size[f.scope] * (f.craft ? clamp((f.craft.production - 52) / 22, 0, 1.15) : 0.8);
/** Diminishing returns: half the need is rough, the full need is solid, double barely helps. */
export const adequacy = (spent: number, need: number) => 92 * (1 - Math.exp((-1.5 * spent) / Math.max(1, need)));

/** How much a film like this is sold on what it looks like, 0..1. A space adventure is; a marriage drama is not. */
export function spectacleOf(f: Pick<FilmShape, 'genre' | 'genre2' | 'theme' | 'theme2' | 'scope' | 'format'>): number {
  const g = f.genre2 ? SPECTACLE[f.genre] * 0.7 + SPECTACLE[f.genre2] * 0.3 : SPECTACLE[f.genre];
  const event = Math.max(0, THEME_DEFS[f.theme]!.seg[7] ?? 0) + Math.max(0, f.theme2 ? (THEME_DEFS[f.theme2]!.seg[7] ?? 0) : 0) * 0.5;
  const x = Math.max(g + event * 1.6, f.format === 'animation' ? 0.7 : 0);
  return clamp(x, 0, 1) * (f.scope === 'epic' ? 1 : f.scope === 'moderate' ? 0.75 : 0.3);
}
const SPECTACLE: Record<Film['genre'], number> = { drama: 0.1, comedy: 0.2, action: 0.85, scifi: 0.85, thriller: 0.3, horror: 0.2, musical: 0.55, documentary: 0 };

export function recommendedBudget(f: Parameters<typeof productionNeeds>[0], level = 1): Budget {
  const n = productionNeeds(f);
  const physical = roundMoney(n.physical * level);
  const post = roundMoney(n.post * level);
  return { physical, post, contingency: roundMoney((physical + post) * 0.1) };
}
export function roundMoney(x: number): number {
  if (x <= 0) return 0;
  const step = x >= 20e6 ? 500_000 : x >= 2e6 ? 100_000 : x >= 200_000 ? 10_000 : 1_000;
  return Math.max(step, Math.round(x / step) * step);
}

export function planDurations(f: FilmShape, budget: Budget, director: Talent | null): Omit<ProductionPlan, 'start'> {
  const sc = SCOPE_DEFS[f.scope];
  const cx = complexity(f);
  const eff = director ? (55 - director.skills[3]) / 100 : 0;
  const need = productionNeeds(f);
  const rich = Math.log2(clamp(budget.physical / Math.max(1, need.physical), 0.4, 2.5));
  const fx = f.genre === 'scifi' ? 2 : f.genre === 'action' ? 1 : 0;
  const P = BAL.production;
  const slow = director?.traits.includes('perfectionist') ? 1 : 0;
  const anim = f.format === 'animation';
  return {
    preWeeks: Math.round(clamp(3 + sc.shoot * 0.7 + cx * 0.25, ...P.preWeeks)),
    shootWeeks: Math.round(clamp(3 + sc.shoot + cx * 0.45 + eff * 6 + rich * 1.2 + slow, ...P.shootWeeks)),
    postWeeks: Math.round(clamp(4 + sc.post + fx * (f.scope === 'contained' ? 0.5 : 1.5) + (anim ? 10 : 0) + rich, ...P.postWeeks)),
  };
}

export function castFame(f: Pick<Film, 'characters'>, talent: Record<number, Talent>, region?: number): number {
  let s = 0;
  let w = 0;
  const fames: number[] = [];
  for (const c of f.characters) {
    if (c.actorId === null) continue;
    const t = talent[c.actorId]!;
    fames.push((region === undefined ? t.fame : Math.min(100, (t.fame * t.regional[region]!) / 100)) * (c.importance === 'lead' ? 1 : c.importance === 'supporting' ? 0.7 : 0.35));
  }
  fames.sort((a, b) => b - a);
  // The biggest name sells the film; the rest add progressively less.
  for (let i = 0; i < Math.min(5, fames.length); i++) {
    const k = [1, 0.45, 0.25, 0.15, 0.1][i]!;
    s += fames[i]! * k;
    w += k;
  }
  return w ? s / 1.55 : 0;
}

export const leads = (f: { characters: Character[] }) => f.characters.filter((c) => c.importance === 'lead');
export const regionShare = (v: RegionVec): RegionVec => {
  let t = 0;
  for (const x of v) t += x;
  return t > 0 ? (v.map((x) => x / t) as RegionVec) : vec(1 / NR);
};
export type PropertyShape = Pick<Property, 'genre' | 'genre2' | 'theme' | 'theme2' | 'tone' | 'structure' | 'scope'>;
/** How far a film is something people would go out for on one particular night, 0 to 1. */
export function occasion(f: Pick<Film, 'genre' | 'theme' | 'theme2'>): number {
  const t = ['music', 'dance', 'sports'].includes(f.theme) ? 1 : f.theme2 && ['music', 'dance', 'sports'].includes(f.theme2) ? 0.5 : 0;
  return f.genre === 'documentary' ? 0.35 + t * 0.65 : f.genre === 'musical' ? 0.3 + t * 0.4 : t * 0.4;
}
