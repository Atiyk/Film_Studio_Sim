import { advanceWeek, type Stop, type TickReport } from './tick';
import { activeFilms } from './core';
import { missingRoles } from './systems/production';
import type { Film, GameState } from './types';

/** Where a fast-forward should end if nothing needs the player first. */
export type Goal =
  | { kind: 'weeks'; n: number }
  /** Anything worth a look: a decision, an offer, a finished draft, an opening. */
  | { kind: 'news' }
  /** Things that wait for an answer, and films that have come to a job only the player can do. */
  | { kind: 'decision' }
  /** The film's next change of stage. */
  | { kind: 'milestone'; filmId: number }
  | { kind: 'opening'; filmId: number }
  | { kind: 'date'; week: number };

const WAITING: Stop['kind'][] = ['decision', 'offers', 'talent', 'expiring', 'over', 'money'];
const LONGEST = 104;

/**
 * Runs week after week until the goal is met. Decisions, money trouble and distribution offers always
 * stop it, because they expire. Routine reports are collected and never stop a dated or counted jump.
 */
export function advanceTo(s: GameState, goal: Goal): TickReport[] {
  const out: TickReport[] = [];
  const film = 'filmId' in goal ? s.films[goal.filmId] : undefined;
  const mark = film ? stageKey(film) : '';
  const stuck = new Set(stalled(s));
  const limit = goal.kind === 'weeks' ? goal.n : goal.kind === 'date' ? Math.min(LONGEST, goal.week - s.week) : goal.kind === 'news' || goal.kind === 'decision' ? 52 : LONGEST;
  for (let i = 0; i < limit; i++) {
    const r = advanceWeek(s);
    out.push(r);
    if (s.gameOver || r.stops.some((x) => WAITING.includes(x.kind))) break;
    if (goal.kind === 'news' && r.stops.length) break;
    // A film that was already waiting is not news. One that has just started to is.
    if (goal.kind === 'decision' && stalled(s).some((k) => !stuck.has(k))) break;
    if (goal.kind === 'milestone' && stageKey(film!) !== mark) break;
    if (goal.kind === 'opening' && (film!.release?.weeks.length || ['library', 'abandoned', 'shelved'].includes(film!.stage))) break;
  }
  return out;
}
/** The player's films that cannot go on by themselves, and the job each is waiting for. */
export function waitingFor(f: Film): string | null {
  const open = f.directorId === null || missingRoles(f).length > 0;
  switch (f.stage) {
    case 'concept': return f.delegate.writing ? null : 'writer';
    case 'packaging': return open ? (f.delegate.casting ? null : 'people') : 'greenlight';
    case 'preproduction': return open && !f.delegate.casting ? 'people' : null;
    case 'finished': return f.screened === null || f.delegate.release ? null : 'release';
    default: return null;
  }
}
const stalled = (s: GameState): string[] => activeFilms(s).filter((f) => f.studioId === s.playerId).flatMap((f) => { const x = waitingFor(f); return x ? [`${f.id}/${x}`] : []; });
const stageKey = (f: Film) => `${f.stage}/${f.screened !== null}`;
