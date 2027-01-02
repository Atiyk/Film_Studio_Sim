import { IMPORTANCE } from '../engine/config/story';
import { follows, relOf } from '../engine/core';
import { LEVEL_NAMES } from '../engine/config/departments';
import { fitRank } from '../engine/insight/fit';
import { noiseN } from '../engine/rng';
import { heardOf, lookout } from '../engine/systems/casting';
import { teamSkill } from '../engine/systems/departments';
import { introLine, introOf } from '../engine/systems/introductions';
import type { GameState } from '../engine/types';
import { type Job, planFor, type Row, rowsFor } from './talentTools';

/** Somebody the studio's own people put forward, with the plain reason. `stretch` is what stands in the way, and nobody has promised anything. */
export interface Called { row: Row; why: string | null; stretch: string | null }

/** What a sensible plan sets aside for this one job: the cast money left, divided by how much each open part usually takes. */
export function lineFor(job: Job): number {
  const all = planFor(job);
  if (!job.role) return all;
  const open = job.film.characters.filter((c) => c.actorId === null);
  const pay = open.reduce((a, c) => a + IMPORTANCE[c.importance].pay, 0);
  return pay > 0 ? (all * IMPORTANCE[job.role.importance].pay) / pay : all;
}
/** Who does the looking. Writers are found by the people who develop scripts. */
const office = (job: Job): 'development' | 'casting' => (job.kind === 'writer' ? 'development' : 'casting');
/** One line on who made the list, so that a short or odd one is understood. */
export function callers(s: GameState, job: Job): string {
  const level = s.departments[office(job)].level;
  const name = job.kind === 'writer' ? 'Development' : 'Casting';
  if (!level) return `From people your studio has heard of. You have no ${name} department, so the list is short and can miss somebody good.`;
  return `From your ${LEVEL_NAMES[level]} ${name} department. They look at ${level >= 4 ? 'most of the business' : level >= 2 ? 'a good part of the business' : 'part of the business'}, and they can still miss somebody.`;
}
/**
 * A casting call: real people from the one pool everybody hires from, as the studio's own staff would put them forward for this job.
 * They know part of the field (`heardOf`) and judge it with an error that shrinks as the department improves. Nothing about the finished film is read.
 * The error is fixed for a film, a job and a department, so asking again gives the same answer until something about the job has changed.
 */
export function castingCall(s: GameState, job: Job): Called[] {
  const { film: f, role } = job;
  const level = s.departments[office(job)].level;
  const skill = teamSkill(s, office(job));
  const reach = lookout(skill);
  const line = Math.max(1, lineFor(job));
  const all = planFor(job);
  const blind = Math.max(2.5, (1.05 - skill) * 34);
  const word = (r: Row) => introLine(s, f, r.t.id, role?.id ?? null);
  const known = rowsFor(s, job.kind, job).filter((r) => r.fit! > 0 && !r.dead && !f.characters.some((c) => c.actorId === r.t.id) && f.directorId !== r.t.id
    && (r.returning || follows(s, r.t.id) || !!introOf(s, f, r.t.id, role?.id ?? null) || heardOf(s, f, r.t, reach)));
  /** How well suited they seem to whoever is looking. */
  const seen = new Map(known.map((r) => [r, r.fit! + noiseN(s.seedNum, f.id * 64 + (role?.id ?? 63), r.t.id, 1700 + level) * blind]));
  const seems = (r: Row) => seen.get(r)!;
  const top = (list: Row[], by: (r: Row) => number): Row | undefined => list.reduce<Row | undefined>((a, r) => (a && by(a) >= by(r) ? a : r), undefined);
  const can = known.filter((r) => r.free && r.willing && r.ask <= all);
  const best = Math.max(0, ...can.map(seems));
  const sound = can.filter((r) => seems(r) >= best - 20);
  const worth = (r: Row) => seems(r) + (job.kind === 'writer' ? 0 : r.t.fame * 0.12) - Math.log1p((r.ask / line) * 1.6) * 11 + r.rel * 0.06;
  const out: Called[] = [];
  const add = (row: Row | undefined, why: string | null, stretch: string | null = null) => { if (row && !out.some((o) => o.row === row)) out.push({ row, why, stretch }); };
  const left = (list: Row[]) => list.filter((r) => !out.some((o) => o.row === r));
  const room = 4 + Math.ceil(level / 2);

  const first = known.filter((r) => r.returning || word(r)).sort((a, b) => seems(b) - seems(a));
  for (const r of first.slice(0, 3)) if (r.free && r.willing && r.ask <= all) add(r, r.returning ? 'Played this part before' : word(r)!);
  add(top(sound, worth), 'Their first choice');
  add(top(can, seems), 'Best suited, in their view');
  const team = [f.directorId, f.script.writerId, ...f.characters.map((c) => c.actorId)].filter((id): id is number => id !== null).map((id) => s.talent[id]!);
  const mate = top(left(sound).filter((r) => r.rel >= 15 || team.some((o) => relOf(s, r.t.id, o.id)?.n)), worth);
  if (mate) { const o = team.find((x) => relOf(s, mate.t.id, x.id)?.n); add(mate, o ? `Has worked with ${o.name}` : 'Knows your studio'); }
  if (job.kind !== 'writer') add(top(left(sound).filter((r) => r.t.fame < 32 && seems(r) >= best - 12), seems), 'Little known, and they think highly of them');
  if (job.kind !== 'writer') add(top(left(sound).filter((r) => r.t.fame >= 35), (r) => r.t.fame), 'The biggest name within the budget');
  add(top(left(sound), (r) => -r.ask), 'Asks the least');
  for (const r of left(sound).sort((a, b) => worth(b) - worth(a))) { if (out.length >= room) break; add(r, null); }
  out.length = Math.min(out.length, room);

  // The names worth some trouble. Each one says what the trouble is, and there are never more of these than of the others, unless there is nobody else.
  const reaches: [Row | undefined, string, string][] = [];
  const edge = Math.max(0, ...out.map((o) => seems(o.row)));
  const better = left(known).filter((r) => seems(r) >= Math.max(50, edge - 4));
  const grand = (r: Row) => seems(r) + (job.kind === 'writer' ? 0 : r.t.fame * 0.22);
  reaches.push([top(better.filter((r) => r.free && r.willing && r.ask > all && r.ask <= Math.max(all, line) * 1.8), grand), 'Better suited, for more money', 'Over the plan']);
  reaches.push([top(better.filter((r) => r.free && !r.willing && r.near > -9 && r.ask <= Math.max(all, line) * 1.5), grand), 'Would suit it, and is not far from saying yes', 'Needs persuading']);
  reaches.push([top(better.filter((r) => !r.free && r.near > 0 && r.freeFrom - s.week <= 78 && r.ask <= all * 1.2), grand), 'Would suit it, on other dates', 'Busy']);
  let more = 1 + Math.ceil(level / 2);
  for (const [r, why, stretch] of reaches) if (r && more-- > 0) add(r, why, stretch);
  return out.sort((a, b) => Number(!!a.stretch) - Number(!!b.stretch) || fitRank(a.row.fit) - fitRank(b.row.fit) || a.row.ask - b.row.ask || a.row.t.id - b.row.t.id);
}
