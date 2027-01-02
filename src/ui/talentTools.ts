import { GENRE_DEFS, genreIndex, type Genre } from '../engine/config/genres';
import { ageOf, player, relOf, relValue } from '../engine/core';
import { BAL } from '../engine/config/balance';
import { ARCHETYPES, RELATION_TYPES } from '../engine/config/story';
import { careerPhase } from '../engine/insight/careers';
import { type FitBand, fitRank, FIT_BANDS } from '../engine/insight/fit';
import { career } from '../engine/insight/people';
import { lastTogether } from '../engine/insight/performances';
import { noiseN } from '../engine/rng';
import { isPartnership } from '../engine/systems/partners';
import { auditioned, chemistry, earliestFree, interest, isFree, isOriginalActor, marketRate, negotiationOf, openingAsk, roleFit, shootWindow, talentCommitments } from '../engine/systems/casting';
import { atHome, genreProf } from '../engine/systems/filmmath';
import { writerAbility, writingWeeks } from '../engine/systems/production';
import type { Character, Film, GameState, Talent, TalentKind } from '../engine/types';

export const SKILLS: Record<TalentKind, [string, string, string, string]> = {
  actor: ['Acting', 'Charisma', 'Versatility', 'Professionalism'],
  director: ['Directing', 'Creativity', 'Leadership', 'Efficiency'],
  writer: ['Writing', 'Creativity', 'Versatility', 'Professionalism'],
};
export const KIND_NAME: Record<TalentKind, [string, string]> = { actor: ['Actor', 'Actors'], director: ['Director', 'Directors'], writer: ['Writer', 'Writers'] };

/** A job being filled. Without one, the database shows people on their own terms. */
export interface Job {
  film: Film;
  kind: TalentKind;
  role: Character | null;
}
export interface Row {
  t: Talent;
  age: number;
  rel: number;
  /** The exact figure the game uses, 0-100, or 0 for somebody who cannot play the part. Null without a job. Never shown: screens go through `insight/fit.ts`. */
  fit: number | null;
  ask: number;
  free: boolean;
  freeFrom: number;
  willing: boolean | null;
  /** How far from a yes they are, above zero when they would talk. Never shown. */
  near: number;
  dead: boolean;
  returning: boolean;
}
/** What the approved budget still has for this job. */
export const planFor = ({ film: f, kind }: Pick<Job, 'film' | 'kind'>): number => Math.max(0, kind === 'writer' ? f.people.development - f.costs.development : kind === 'director' ? f.people.director : f.people.cast - (talentCommitments(f) - f.directorFee));
export const directorFit = (t: Talent, f: Film) => t.skills[0] * 0.55 + genreProf(t, f) * 0.25 + t.skills[1] * 0.1 + t.skills[2] * 0.1 + atHome(t, f);
export function describeRow(s: GameState, t: Talent, job: Job | null): Row {
  const age = ageOf(s, t);
  const rel = relValue(s, t.id, s.playerId);
  if (!job) {
    const freeFrom = earliestFree(t, s.week, 6);
    return { t, age, rel, fit: null, ask: marketRate(t), free: freeFrom <= s.week, freeFrom, willing: null, near: 0, dead: false, returning: false };
  }
  const { film: f, role } = job;
  const fit = t.kind === 'actor' ? roleFit(s, t, role!, f) : t.kind === 'director' ? directorFit(t, f) : writerAbility(t, f) + atHome(t, f);
  const len = t.kind === 'writer' ? writingWeeks(f, t) : f.plan.shootWeeks;
  const [a, b] = t.kind === 'writer' ? [s.week, s.week + len] : shootWindow(f);
  const free = isFree(t, a, b, f.id);
  const n = negotiationOf(s, f.id, t.id);
  const dead = n?.status === 'dead';
  const view = interest(s, t, f, player(s), role);
  const willing = !dead && (view.willing || (n?.attempts ?? 0) > 0);
  const ask = n && n.status === 'open' && n.characterId === (role?.id ?? null) ? n.ask : openingAsk(s, t, f, player(s), role).ask;
  return { t, age, rel, fit, ask, free, freeFrom: free ? a : earliestFree(t, a, len, f.id), willing, near: willing ? Math.max(1, view.score - BAL.willingness.threshold) : view.score - BAL.willingness.threshold, dead, returning: !!role && isOriginalActor(s, t, role, f) };
}
export const rowsFor = (s: GameState, kind: TalentKind, job: Job | null): Row[] =>
  Object.values(s.talent).filter((t) => t.kind === kind && t.retired === null && !(job && kind === 'actor' && job.film.characters.some((c) => c.actorId === t.id))).map((t) => describeRow(s, t, job));

/** The two or three parts of the fit figure that moved it most, up or down, against somebody who would do the job adequately. */
export function fitParts(s: GameState, t: Talent, { film: f, role }: Job): { good: boolean; text: string }[] {
  const genre = GENRE_DEFS[f.genre];
  const known = genreProf(t, f);
  const [a, b, c] = SKILLS[t.kind];
  const w = role ? ARCHETYPES[role.archetype].w : null;
  const parts: [weight: number, value: number, name: string][] = w
    ? [[0.52 * w.acting, t.skills[0], a], [(0.1 + genre.charisma * 0.34) * w.charisma, t.skills[1], b], [0.13 * w.versatility, t.skills[2], c], [0.27, known, `${genre.label} ability`]]
    : t.kind === 'director' ? [[0.55, t.skills[0], a], [0.1, t.skills[1], b], [0.1, t.skills[2], c], [0.25, known, `${genre.label} ability`]] : [[0.55, t.skills[0], a], [0.17, t.skills[1], b], [0.08, t.skills[2], c], [0.2, known, `${genre.label} ability`]];
  const all = parts.reduce((x, p) => x + p[0], 0);
  const out = parts.map(([k, v, name]) => ({ by: (k / all) * (v - 60), text: `${name} ${Math.round(v)}` }));
  if (role) {
    const age = ageOf(s, t);
    const off = age < role.ageMin ? role.ageMin - age : age > role.ageMax ? age - role.ageMax : 0;
    if (off && f.format !== 'animation') out.push({ by: -off * 3, text: `${off} ${off === 1 ? 'year' : 'years'} too ${age < role.ageMin ? 'young' : 'old'} for ${role.name}` });
    const taste = t.pref[genreIndex[f.genre]]!;
    out.push({ by: taste * 2.5, text: taste > 0 ? `Likes making ${genre.label.toLowerCase()}` : `Does not care for ${genre.label.toLowerCase()}` });
    if (isOriginalActor(s, t, role, f)) out.push({ by: 4, text: 'Played this part before' });
  }
  return out.filter((x) => Math.abs(x.by) >= 1.2).sort((x, y) => Math.abs(y.by) - Math.abs(x.by)).slice(0, 3).sort((x, y) => y.by - x.by).map((x) => ({ good: x.by > 0, text: x.text }));
}
/** Ways of looking through everybody. Each one answers a different question about the same people, and all of them are exact. */
export type Look = 'reach' | 'all' | 'stars' | 'critics' | 'emerging' | 'director';
export const LOOKS: { id: Look; label: string }[] = [{ id: 'reach', label: 'Within reach' }, { id: 'all', label: 'All' }, { id: 'stars', label: 'Star power' }, { id: 'critics', label: 'Critical appeal' }, { id: 'emerging', label: 'New faces' }, { id: 'director', label: 'Director knows' }];
export const looksFor = (job: Job) => LOOKS.filter((l) => (l.id !== 'director' || (job.kind === 'actor' && job.film.directorId !== null)) && (l.id !== 'stars' || job.kind !== 'writer'));
/** Free for the job, would talk, and asks no more than is left for it. */
export const withinReach = (r: Row, job: Job): boolean => r.free && r.willing === true && r.fit !== 0 && r.ask <= planFor(job);
const acclaim = (s: GameState, t: Talent) => {
  const c = career(s, t);
  return { c, score: t.reputation * 0.6 + (c.critics ?? 50) * 0.4 + c.wins * 6 + c.nominations * 2 };
};
/** The people one way of looking leaves, with a word on why where there is one, in the order that question is asked. Nobody is hidden for being busy or unwilling, except within reach. */
export function lookFor(s: GameState, job: Job, look: Look, rows: Row[] = rowsFor(s, job.kind, job)): { row: Row; why: string | null }[] {
  const byFit = (list: Row[]) => sortRows(list, 'fit', '');
  const plain = (list: Row[]) => list.map((row) => ({ row, why: null }));
  if (look === 'all') return plain(byFit(rows));
  const fits = rows.filter((r) => r.fit! > 0 && !r.dead);
  if (look === 'reach') return plain(byFit(fits.filter((r) => withinReach(r, job))));
  if (look === 'stars') return sortRows(fits.filter((r) => r.t.fame >= 45), 'fame', '').map((row) => ({ row, why: careerPhase(s, row.t).label }));
  if (look === 'critics') return fits.map((row) => ({ row, ...acclaim(s, row.t) })).filter(({ row, c }) => c.wins > 0 || c.nominations > 0 || row.t.reputation >= 60 || (c.films.length > 1 && c.critics! >= 64)).sort((a, b) => b.score - a.score || a.row.t.id - b.row.t.id)
    .map(({ row, c }) => ({ row, why: c.wins ? `${c.wins} award${c.wins === 1 ? '' : 's'} won` : c.nominations ? `${c.nominations} award nomination${c.nominations === 1 ? '' : 's'}` : c.critics !== null && c.critics >= 64 ? `Films average ${Math.round(c.critics)}% with critics` : `Reputation ${Math.round(row.t.reputation)}` }));
  if (look === 'emerging') return byFit(fits).map((row) => ({ row, p: careerPhase(s, row.t) })).filter((x) => x.p.phase === 'emerging' || x.p.phase === 'breakout').map(({ row, p }) => ({ row, why: p.phase === 'breakout' ? p.why : p.label }));
  if (job.film.directorId === null) return [];
  const d = s.talent[job.film.directorId]!;
  return byFit(fits.filter((r) => isPartnership(s, d.id, r.t.id) || (relOf(s, d.id, r.t.id)?.n ?? 0) > 0)).map((row) => ({ row, why: isPartnership(s, d.id, row.t.id) ? `A regular team with ${d.name}` : `Has worked with ${d.name}` }));
}

/** What a reading showed: one afternoon in a room, which is an impression and not the film. Somebody can read well and play it badly, or the other way round. */
export function reading(s: GameState, f: Film, t: Talent, role: Character): { good: boolean | null; text: string }[] {
  if (!auditioned(s, f, t.id, role.id)) return [];
  const off = (n: number) => noiseN(s.seedNum, f.id * 64 + role.id, t.id, n);
  const fit = roleFit(s, t, role, f) + off(31) * 13;
  const out: { good: boolean | null; text: string }[] = [{ good: fit >= 66 ? true : fit < 50 ? false : null, text: fit >= 66 ? `Read ${role.name} well` : fit >= 50 ? `A fair reading of ${role.name}` : `Did not find ${role.name} on the day` }];
  for (const c of f.characters) {
    if (c.actorId === null || c.actorId === t.id || c.importance === 'minor') continue;
    const o = s.talent[c.actorId]!;
    const x = chemistry(s, t, o) + off(100 + c.id) * 0.4;
    out.push({ good: x > 0.25 ? true : x < -0.2 ? false : null, text: x > 0.25 ? `Easy in the room with ${o.name}` : x < -0.2 ? `Stiff with ${o.name} on the day` : `Nothing either way with ${o.name}` });
  }
  return out;
}

export interface Pairing {
  a: Character;
  b: Character;
  label: string;
  /** Null when either part is open, or nobody has seen the two together. */
  word: string;
  tone: 'good' | 'bad' | 'dim';
}
/** The cast as a group: who carries it, which pairings matter, and what is known about them. */
export function ensemble(s: GameState, f: Film): { names: Talent[]; pairs: Pairing[]; notes: string[] } {
  const cast = f.characters.filter((c) => c.actorId !== null).map((c) => ({ c, t: s.talent[c.actorId!]! }));
  const pairs = [...f.relations].filter((r) => { const x = [r.a, r.b].map((id) => f.characters.find((c) => c.id === id)); return x[0] && x[1] && x[0].importance !== 'minor' && x[1].importance !== 'minor'; }).map((r): Pairing => {
    const a = f.characters.find((c) => c.id === r.a)!;
    const b = f.characters.find((c) => c.id === r.b)!;
    const label = RELATION_TYPES[r.type].label;
    if (a.actorId === null || b.actorId === null) return { a, b, label, word: 'Not cast yet', tone: 'dim' };
    const last = lastTogether(s, a.actorId, b.actorId);
    return { a, b, label, word: !last ? 'Not seen together yet' : last.word ? `${last.word} in ${last.film.title}` : `Together in ${last.film.title}`, tone: 'dim' };
  });
  const notes: string[] = [];
  const main = cast.filter((x) => x.c.importance !== 'minor');
  const names = main.filter((x) => x.t.fame >= 45).sort((x, y) => y.t.fame - x.t.fame).map((x) => x.t);
  const leads = main.filter((x) => x.c.importance === 'lead');
  if (leads.length && !names.length) notes.push('No familiar names yet. The story and the reviews will have to sell it.');
  if (names.length === 1) notes.push(`${names[0]!.name} is the name on the poster.`);
  if (names.length > 1) notes.push(`${names.slice(0, 3).map((t) => t.name).join(names.length === 2 ? ' and ' : ', ')} carry the poster.`);
  const weak = main.filter((x) => roleFit(s, x.t, x.c, f) < 48);
  if (weak.length) notes.push(`${weak.map((x) => x.t.name).join(' and ')} ${weak.length === 1 ? 'is' : 'are'} playing against type.`);
  const team = main.flatMap((x, i) => main.slice(i + 1).filter((y) => isPartnership(s, x.t.id, y.t.id)).map((y) => `${x.t.name} and ${y.t.name}`));
  if (team.length) notes.push(`${team.slice(0, 2).join(', and ')} ${team.length === 1 ? 'are a regular team' : 'are regular teams'}.`);
  return { names, pairs, notes };
}

export interface Filters {
  q: string;
  gender: '' | 'f' | 'm';
  ageMin: number;
  ageMax: number;
  skill: number;
  second: number;
  genre: Genre | '';
  prof: number;
  fameMin: number;
  fameMax: number;
  rep: number;
  followers: number;
  ask: number;
  /** The weakest band to show. */
  fit: FitBand | '';
  rel: number;
  free: boolean;
  willing: boolean;
  listed: boolean;
}
export const NO_FILTERS: Filters = { q: '', gender: '', ageMin: 16, ageMax: 90, skill: 0, second: 0, genre: '', prof: 0, fameMin: 0, fameMax: 100, rep: 0, followers: 0, ask: 0, fit: '', rel: -100, free: false, willing: false, listed: false };
export function applyFilters(rows: Row[], f: Filters, following: readonly number[]): Row[] {
  const q = f.q.trim().toLowerCase();
  const g = f.genre ? genreIndex[f.genre] : -1;
  return rows.filter((r) => {
    const t = r.t;
    return (!f.listed || following.includes(t.id)) && (!q || t.name.toLowerCase().includes(q)) && (!f.gender || t.gender === f.gender) && r.age >= f.ageMin && r.age <= f.ageMax && t.skills[0] >= f.skill && t.skills[1] >= f.second && (g < 0 || t.prof[g]! >= f.prof) && t.fame >= f.fameMin && t.fame <= f.fameMax && t.reputation >= f.rep && t.followers >= f.followers && (!f.ask || r.ask <= f.ask) && (r.fit === null || !f.fit || fitRank(r.fit) <= FIT_BANDS.findIndex((b) => b.id === f.fit)) && r.rel >= f.rel && (!f.free || r.free) && (!f.willing || r.willing !== false);
  });
}
export type SortId = 'fit' | 'skill' | 'second' | 'prof' | 'fame' | 'rep' | 'followers' | 'ask' | 'age' | 'rel' | 'free' | 'willing' | 'name';
export function sortRows(rows: Row[], by: SortId, genre: Genre | ''): Row[] {
  const g = genre ? genreIndex[genre] : -1;
  const key: Record<SortId, (r: Row) => number | string> = {
    fit: (r) => fitRank(r.fit), skill: (r) => -r.t.skills[0], second: (r) => -r.t.skills[1], prof: (r) => -(g < 0 ? Math.max(...r.t.prof) : r.t.prof[g]!), fame: (r) => -r.t.fame, rep: (r) => -r.t.reputation, followers: (r) => -r.t.followers, ask: (r) => r.ask, age: (r) => r.age, rel: (r) => -r.rel, free: (r) => r.freeFrom, willing: (r) => (r.willing ? 0 : 1) * 10 + fitRank(r.fit), name: (r) => r.t.name,
  };
  const k = key[by];
  return rows.map((r) => [k(r), r] as const).sort(([a, x], [b, y]) => (typeof a === 'string' ? a.localeCompare(b as string) : a - (b as number)) || ((by === 'fit' || by === 'willing') && x.ask - y.ask) || x.t.name.localeCompare(y.t.name) || x.t.id - y.t.id).map((x) => x[1]);
}
