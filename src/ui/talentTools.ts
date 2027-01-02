import { GENRE_DEFS, genreIndex, type Genre } from '../engine/config/genres';
import { ageOf, follows, player, relOf, relValue } from '../engine/core';
import { spendable } from '../engine/core';
import { ARCHETYPES, RELATION_TYPES } from '../engine/config/story';
import { careerPhase } from '../engine/insight/careers';
import { type FitBand, fitRank, FIT_BANDS } from '../engine/insight/fit';
import { career } from '../engine/insight/people';
import { lastTogether } from '../engine/insight/performances';
import { teamSkill } from '../engine/systems/departments';
import { noiseN } from '../engine/rng';
import { introLine, introOf } from '../engine/systems/introductions';
import { isPartnership } from '../engine/systems/partners';
import { auditioned, chemistry, earliestFree, heardOf, interest, isFree, isOriginalActor, lookout, marketRate, negotiationOf, openingAsk, roleFit, shootWindow, talentCommitments } from '../engine/systems/casting';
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
  dead: boolean;
  returning: boolean;
  suggested: number;
}
/** What the approved budget still has for this job. */
export const planFor = ({ film: f, kind }: Pick<Job, 'film' | 'kind'>): number => Math.max(0, kind === 'writer' ? f.people.development - f.costs.development : kind === 'director' ? f.people.director : f.people.cast - (talentCommitments(f) - f.directorFee));
export const directorFit = (t: Talent, f: Film) => t.skills[0] * 0.55 + genreProf(t, f) * 0.25 + t.skills[1] * 0.1 + t.skills[2] * 0.1 + atHome(t, f);
export function describeRow(s: GameState, t: Talent, job: Job | null): Row {
  const age = ageOf(s, t);
  const rel = relValue(s, t.id, s.playerId);
  if (!job) {
    const freeFrom = earliestFree(t, s.week, 6);
    return { t, age, rel, fit: null, ask: marketRate(t), free: freeFrom <= s.week, freeFrom, willing: null, dead: false, returning: false, suggested: 0 };
  }
  const { film: f, role } = job;
  const fit = t.kind === 'actor' ? roleFit(s, t, role!, f) : t.kind === 'director' ? directorFit(t, f) : writerAbility(t, f) + atHome(t, f);
  const len = t.kind === 'writer' ? writingWeeks(f, t) : f.plan.shootWeeks;
  const [a, b] = t.kind === 'writer' ? [s.week, s.week + len] : shootWindow(f);
  const free = isFree(t, a, b, f.id);
  const n = negotiationOf(s, f.id, t.id);
  const dead = n?.status === 'dead';
  const willing = !dead && (interest(s, t, f, player(s), role).willing || (n?.attempts ?? 0) > 0);
  const ask = n && n.status === 'open' && n.characterId === (role?.id ?? null) ? n.ask : openingAsk(s, t, f, player(s), role).ask;
  // Price is judged against what the film costs, so a contained film is not pointed at stars.
  const budget = Math.max(4e5, f.budget.physical) * (role ? (role.importance === 'lead' ? 0.14 : role.importance === 'supporting' ? 0.05 : 0.015) : 0.1);
  const inJob = f.characters.some((c) => c.actorId === t.id);
  const ok = free && willing && fit > 0 && !inJob && ask <= Math.max(0, spendable(s, player(s)));
  const suggested = ok ? fit + (t.kind === 'writer' ? 0 : t.fame * 0.12) - Math.log1p(ask / budget) * 11 + rel * 0.05 : -1000 + fit;
  return { t, age, rel, fit, ask, free, freeFrom: free ? a : earliestFree(t, a, len, f.id), willing, dead, returning: !!role && isOriginalActor(s, t, role, f), suggested };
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
/**
 * A few people the studio's own staff would bring up, each for a plain reason. They have looked at part of the field and not at everybody, so somebody
 * better or cheaper may well be in the full list. A stronger casting department looks at more people and brings more of them.
 */
export function shortlist(s: GameState, job: Job): { row: Row; why: string }[] {
  const reach = lookout(teamSkill(s, job.kind === 'writer' ? 'development' : 'casting'));
  const rows = rowsFor(s, job.kind, job).filter((r) => r.suggested > -500 && (r.returning || follows(s, r.t.id) || introOf(s, job.film, r.t.id, job.role?.id ?? null) || heardOf(s, job.film, r.t, reach))).sort((a, b) => b.suggested - a.suggested);
  const out: { row: Row; why: string }[] = [];
  const add = (r: Row | undefined, why: string) => r && !out.some((o) => o.row === r) && out.push({ row: r, why });
  const near = rows.slice(0, 40);
  const fits = (by: number) => near.filter((r) => r.fit! > (rows[0]?.fit ?? 0) - by);
  add(rows.find((r) => r.returning), 'Played this part before');
  for (const r of rows) { const word = introLine(s, job.film, r.t.id, job.role?.id ?? null); if (word) add(r, word); }
  add(rows[0], 'Suits the film and its budget');
  add([...near].sort((a, b) => b.fit! - a.fit!)[0], 'As well suited as anybody they know');
  if (job.kind !== 'writer') add(fits(14).sort((a, b) => b.t.fame - a.t.fame)[0], 'The biggest name of these');
  add(fits(10).sort((a, b) => a.ask - b.ask)[0], 'Asks the least of these');
  const max = 4 + s.departments.casting.level;
  const team = [job.film.directorId, ...job.film.characters.map((c) => c.actorId)].filter((id): id is number => id !== null).map((id) => s.talent[id]!);
  for (const o of team) { const r = near.find((x) => relOf(s, x.t.id, o.id)?.n); if (r && out.length < max) add(r, `Has worked with ${o.name}`); }
  for (const r of near) if (out.length < max) add(r, 'Free, and would talk');
  return shown(out.slice(0, max));
}

/** Ways of looking for someone. Each answers a different question about the same people. */
export type Lens = 'all' | 'affordable' | 'stars' | 'critics' | 'emerging' | 'free' | 'director';
export const LENSES: { id: Lens; label: string }[] = [{ id: 'all', label: 'First ideas' }, { id: 'affordable', label: 'Affordable' }, { id: 'stars', label: 'Star power' }, { id: 'critics', label: 'Critical appeal' }, { id: 'emerging', label: 'New faces' }, { id: 'free', label: 'Available' }, { id: 'director', label: 'Director knows' }];
export const lensesFor = (job: Job) => LENSES.filter((l) => (l.id !== 'director' || (job.kind === 'actor' && job.film.directorId !== null)) && (l.id !== 'stars' || job.kind !== 'writer'));
const acclaim = (s: GameState, t: Talent) => {
  const c = career(s, t);
  return { c, score: t.reputation * 0.6 + (c.critics ?? 50) * 0.4 + c.wins * 6 + c.nominations * 2 };
};
/** Best band first, and inside a band the lowest asking price. The exact figure chooses who is brought up and never the order they stand in. */
const shown = <T extends { row: Row }>(list: T[]): T[] => list.sort((a, b) => fitRank(a.row.fit) - fitRank(b.row.fit) || a.row.ask - b.row.ask || a.row.t.name.localeCompare(b.row.t.name));
export function through(s: GameState, job: Job, lens: Lens, max = 6 + s.departments.casting.level): { row: Row; why: string }[] {
  if (lens === 'all') return shortlist(s, job);
  const rows = rowsFor(s, job.kind, job).filter((r) => r.fit! > 0 && !r.dead);
  const can = rows.filter((r) => r.free && r.willing);
  const bar = Math.max(0, ...can.map((r) => r.fit!));
  const good = can.filter((r) => r.fit! >= bar - 18);
  const top = <T,>(list: T[], score: (x: T) => number) => [...list].sort((a, b) => score(b) - score(a)).slice(0, max);
  if (lens === 'affordable') {
    const f = job.film;
    const plan = job.kind === 'writer' ? f.people.development : job.kind === 'director' ? f.people.director : f.people.cast * (job.role!.importance === 'lead' ? 0.5 : 0.2);
    return shown(top(good.filter((r) => r.ask <= plan), (r) => r.fit!).map((row) => ({ row, why: 'Inside the plan for this job' })));
  }
  if (lens === 'stars') return top(good, (r) => r.t.fame).map((row) => ({ row, why: `Fame ${Math.round(row.t.fame)}, ${careerPhase(s, row.t).label.toLowerCase()}` }));
  if (lens === 'critics') return top(good.filter((r) => { const { c } = acclaim(s, r.t); return c.wins > 0 || c.nominations > 0 || r.t.reputation >= 60 || (c.films.length > 1 && c.critics! >= 64); }), (r) => acclaim(s, r.t).score - fitRank(r.fit) * 4).map((row) => {
    const { c } = acclaim(s, row.t);
    return { row, why: c.wins ? `${c.wins} award${c.wins === 1 ? '' : 's'} won` : c.nominations ? `${c.nominations} award nomination${c.nominations === 1 ? '' : 's'}` : c.critics !== null && c.critics >= 64 ? `Films average ${Math.round(c.critics)}% with critics` : `Reputation ${Math.round(row.t.reputation)}` };
  });
  if (lens === 'emerging') return shown(top(good.map((row) => ({ row, p: careerPhase(s, row.t) })).filter((x) => x.p.phase === 'emerging' || x.p.phase === 'breakout'), (x) => x.row.fit!).map(({ row, p }) => ({ row, why: p.phase === 'breakout' ? p.why : `${p.label}, ${row.age}` })));
  if (lens === 'free') return shown(top(rows.filter((r) => r.free), (r) => r.fit!).map((row) => ({ row, why: row.willing ? 'Free for the shoot and will talk' : 'Free for the shoot, not keen yet' })));
  if (job.film.directorId === null) return [];
  const d = s.talent[job.film.directorId]!;
  const met = (r: Row) => isPartnership(s, d.id, r.t.id) || (relOf(s, d.id, r.t.id)?.n ?? 0) > 0;
  return shown(top(can.filter(met), (r) => r.fit!).map((row) => ({ row, why: isPartnership(s, d.id, row.t.id) ? `A regular team with ${d.name}` : `Has worked with ${d.name}` })));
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
