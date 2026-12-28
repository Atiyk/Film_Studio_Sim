import { genreIndex, type Genre } from '../engine/config/genres';
import { ageOf, player, relValue } from '../engine/core';
import { spendable } from '../engine/core';
import { earliestFree, interest, isFree, isOriginalActor, marketRate, negotiationOf, openingAsk, roleFit, shootWindow } from '../engine/systems/casting';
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
  add([...near].filter((r) => r.fit! > (rows[0]?.fit ?? 0) - 8).sort((a, b) => a.ask - b.ask)[0], 'Cheapest good option');
  return out.slice(0, 3);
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
