import { GENRE_DEFS, genreIndex, type Genre } from '../engine/config/genres';
import { ageOf, player, relValue } from '../engine/core';
import { spendable } from '../engine/core';
import { ARCHETYPES, RELATION_TYPES } from '../engine/config/story';
import { careerPhase } from '../engine/insight/careers';
import { career } from '../engine/insight/people';
import { isPartnership } from '../engine/systems/partners';
import { auditioned, chemistry, compatibility, earliestFree, interest, isFree, isOriginalActor, knownChemistry, marketRate, negotiationOf, openingAsk, roleFit, shootWindow, talentCommitments } from '../engine/systems/casting';
import { genreProf } from '../engine/systems/filmmath';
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
  /** Expected ability in this job, 0-100. Null without a job. */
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
export const directorFit = (t: Talent, f: Film) => t.skills[0] * 0.55 + genreProf(t, f) * 0.25 + t.skills[1] * 0.1 + t.skills[2] * 0.1;
export function describeRow(s: GameState, t: Talent, job: Job | null): Row {
  const age = ageOf(s, t);
  const rel = relValue(s, t.id, s.playerId);
  if (!job) {
    const freeFrom = earliestFree(t, s.week, 6);
    return { t, age, rel, fit: null, ask: marketRate(t), free: freeFrom <= s.week, freeFrom, willing: null, dead: false, returning: false, suggested: 0 };
  }
  const { film: f, role } = job;
  const fit = t.kind === 'actor' ? roleFit(s, t, role!, f) : t.kind === 'director' ? directorFit(t, f) : writerAbility(t, f);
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

/** Able, by the same skill figures anyone can read, and not yet a name. It says what is so today and nothing about what comes next. */
export const unsung = (t: Talent) => t.kind !== 'writer' && t.skills[0] >= 76 && t.fame < 18;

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
/** One person per reason, so the shortlist offers a real choice and not three versions of the same one. */
export function shortlist(s: GameState, job: Job): { row: Row; why: string }[] {
  const rows = rowsFor(s, job.kind, job).filter((r) => r.suggested > -500).sort((a, b) => b.suggested - a.suggested);
  const out: { row: Row; why: string }[] = [];
  const add = (r: Row | undefined, why: string) => r && !out.some((o) => o.row === r) && out.push({ row: r, why });
  add(rows.find((r) => r.returning), 'Played this part before');
  add(rows[0], 'Best all round for this film');
  const near = rows.slice(0, 60);
  add([...near].sort((a, b) => b.fit! - a.fit!)[0], 'Strongest in the job');
  if (job.kind !== 'writer') add([...near].filter((r) => r.fit! > (rows[0]?.fit ?? 0) - 14).sort((a, b) => b.t.fame - a.t.fame)[0], 'Biggest name who would do it');
  // Skill and fame are separate things. Somebody very good whom nobody has heard of costs a fraction of somebody everybody has.
  if (job.kind !== 'writer') add(near.filter((r) => unsung(r.t) && r.fit! > (rows[0]?.fit ?? 0) - 10).sort((a, b) => b.fit! - a.fit!)[0], 'Very good, and hardly known');
  add([...near].filter((r) => r.fit! > (rows[0]?.fit ?? 0) - 8).sort((a, b) => a.ask - b.ask)[0], 'Cheapest good option');
  // A casting department looks further: people on the rise, people who already work well with this team, then the next best.
  const max = 4 + s.departments.casting.level;
  if (s.departments.casting.level > 0) {
    const rising = near.find((r) => ['emerging', 'breakout'].includes(careerPhase(s, r.t).phase));
    const team = [job.film.directorId, ...job.film.characters.map((c) => c.actorId)].filter((id): id is number => id !== null).map((id) => s.talent[id]!);
    add(rising, 'On the way up');
    add(near.find((r) => team.some((o) => (knownChemistry(s, r.t, o) ?? 0) > 0.25)), 'Works well with people you have signed');
    for (const r of near) if (out.length < max) add(r, 'Also well suited');
  }
  return out.slice(0, max);
}

/** Ways of looking for someone. Each answers a different question about the same people. */
export type Lens = 'all' | 'affordable' | 'stars' | 'critics' | 'emerging' | 'free' | 'director';
export const LENSES: { id: Lens; label: string }[] = [{ id: 'all', label: 'Best fit' }, { id: 'affordable', label: 'Affordable' }, { id: 'stars', label: 'Star power' }, { id: 'critics', label: 'Critical appeal' }, { id: 'emerging', label: 'New faces' }, { id: 'free', label: 'Available' }, { id: 'director', label: "Director's picks" }];
export const lensesFor = (job: Job) => LENSES.filter((l) => (l.id !== 'director' || (job.kind === 'actor' && job.film.directorId !== null)) && (l.id !== 'stars' || job.kind !== 'writer'));
const acclaim = (s: GameState, t: Talent) => {
  const c = career(s, t);
  return { c, score: t.reputation * 0.6 + (c.critics ?? 50) * 0.4 + c.wins * 6 + c.nominations * 2 };
};
/** What a director looks for: people they trust, people who suit how they work, then ability. They ignore the price. */
export const directorView = (s: GameState, f: Film, r: Row): number => {
  const d = s.talent[f.directorId!]!;
  return r.fit! + compatibility(s, d, r.t) * 16 + (isPartnership(s, d.id, r.t.id) ? 10 : 0);
};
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
    return top(good.filter((r) => r.ask <= plan), (r) => r.fit! - Math.log1p(r.ask / Math.max(1, plan)) * 14).map((row) => ({ row, why: 'Inside the plan for this job' }));
  }
  if (lens === 'stars') return top(good, (r) => r.t.fame).map((row) => ({ row, why: `Fame ${Math.round(row.t.fame)}, ${careerPhase(s, row.t).label.toLowerCase()}` }));
  if (lens === 'critics') return top(good.filter((r) => { const { c } = acclaim(s, r.t); return c.wins > 0 || c.nominations > 0 || r.t.reputation >= 60 || (c.films.length > 1 && c.critics! >= 64); }), (r) => acclaim(s, r.t).score + r.fit! * 0.3).map((row) => {
    const { c } = acclaim(s, row.t);
    return { row, why: c.wins ? `${c.wins} award${c.wins === 1 ? '' : 's'} won` : c.nominations ? `${c.nominations} award nomination${c.nominations === 1 ? '' : 's'}` : c.critics !== null && c.critics >= 64 ? `Films average ${Math.round(c.critics)}% with critics` : `Reputation ${Math.round(row.t.reputation)}` };
  });
  if (lens === 'emerging') return top(good.map((row) => ({ row, p: careerPhase(s, row.t) })).filter((x) => x.p.phase === 'emerging' || x.p.phase === 'breakout'), (x) => x.row.fit!).map(({ row, p }) => ({ row, why: p.phase === 'breakout' ? p.why : `${p.label}, ${row.age}` }));
  if (lens === 'free') return top(rows.filter((r) => r.free), (r) => r.fit!).map((row) => ({ row, why: row.willing ? 'Free for the shoot and will talk' : 'Free for the shoot, not keen yet' }));
  if (job.film.directorId === null) return [];
  const d = s.talent[job.film.directorId]!;
  return top(good, (r) => directorView(s, job.film, r)).map((row) => ({ row, why: isPartnership(s, d.id, row.t.id) ? `A regular team with ${d.name}` : compatibility(s, d, row.t) > 0.25 ? `Suits how ${d.name} works` : `${d.name} rates them for this part` }));
}

/** What a reading showed. Plain words, about this part and today's cast only. */
export function reading(s: GameState, f: Film, t: Talent, role: Character): { good: boolean | null; text: string }[] {
  if (!auditioned(s, f, t.id, role.id)) return [];
  const fit = roleFit(s, t, role, f);
  const out: { good: boolean | null; text: string }[] = [{ good: fit >= 66 ? true : fit < 50 ? false : null, text: fit >= 78 ? `Made ${role.name} their own` : fit >= 66 ? `Convincing as ${role.name}` : fit >= 50 ? `A fair ${role.name}, nothing more` : `Never quite found ${role.name}` }];
  for (const c of f.characters) {
    if (c.actorId === null || c.actorId === t.id || c.importance === 'minor') continue;
    const o = s.talent[c.actorId]!;
    const x = chemistry(s, t, o);
    out.push({ good: x > 0.25 ? true : x < -0.2 ? false : null, text: x > 0.25 ? `Lit up with ${o.name}` : x < -0.2 ? `Flat with ${o.name}` : `Fine with ${o.name}` });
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
    const x = knownChemistry(s, s.talent[a.actorId]!, s.talent[b.actorId]!, f);
    return { a, b, label, word: x === null ? 'Never worked together' : x > 0.25 ? 'Real chemistry' : x < -0.2 ? 'Little spark' : 'Professional', tone: x === null ? 'dim' : x > 0.25 ? 'good' : x < -0.2 ? 'bad' : 'dim' };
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
  fit: number;
  rel: number;
  free: boolean;
  willing: boolean;
  listed: boolean;
}
export const NO_FILTERS: Filters = { q: '', gender: '', ageMin: 16, ageMax: 90, skill: 0, second: 0, genre: '', prof: 0, fameMin: 0, fameMax: 100, rep: 0, followers: 0, ask: 0, fit: 0, rel: -100, free: false, willing: false, listed: false };
export function applyFilters(rows: Row[], f: Filters, shortlisted: readonly number[]): Row[] {
  const q = f.q.trim().toLowerCase();
  const g = f.genre ? genreIndex[f.genre] : -1;
  return rows.filter((r) => {
    const t = r.t;
    return (!f.listed || shortlisted.includes(t.id)) && (!q || t.name.toLowerCase().includes(q)) && (!f.gender || t.gender === f.gender) && r.age >= f.ageMin && r.age <= f.ageMax && t.skills[0] >= f.skill && t.skills[1] >= f.second && (g < 0 || t.prof[g]! >= f.prof) && t.fame >= f.fameMin && t.fame <= f.fameMax && t.reputation >= f.rep && t.followers >= f.followers && (!f.ask || r.ask <= f.ask) && (r.fit === null || r.fit >= f.fit) && r.rel >= f.rel && (!f.free || r.free) && (!f.willing || r.willing !== false);
  });
}
export type SortId = 'suggested' | 'fit' | 'skill' | 'second' | 'prof' | 'fame' | 'rep' | 'followers' | 'ask' | 'age' | 'rel' | 'free' | 'willing' | 'name';
export function sortRows(rows: Row[], by: SortId, genre: Genre | ''): Row[] {
  const g = genre ? genreIndex[genre] : -1;
  const key: Record<SortId, (r: Row) => number | string> = {
    suggested: (r) => -r.suggested, fit: (r) => -(r.fit ?? 0), skill: (r) => -r.t.skills[0], second: (r) => -r.t.skills[1], prof: (r) => -(g < 0 ? Math.max(...r.t.prof) : r.t.prof[g]!), fame: (r) => -r.t.fame, rep: (r) => -r.t.reputation, followers: (r) => -r.t.followers, ask: (r) => r.ask, age: (r) => r.age, rel: (r) => -r.rel, free: (r) => r.freeFrom, willing: (r) => (r.willing ? 0 : 1) * 1000 - (r.fit ?? 0), name: (r) => r.t.name,
  };
  const k = key[by];
  return rows.map((r) => [k(r), r] as const).sort(([a], [b]) => (typeof a === 'string' ? a.localeCompare(b as string) : a - (b as number))).map((x) => x[1]);
}
