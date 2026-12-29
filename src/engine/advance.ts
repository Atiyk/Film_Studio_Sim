import { advanceWeek, type Stop, type TickReport } from './tick';
import type { Film, GameState } from './types';

/** Where a fast-forward should end if nothing needs the player first. */
export type Goal =
  | { kind: 'weeks'; n: number }
  /** Anything worth a look: a decision, an offer, a finished draft, an opening. */
  | { kind: 'news' }
  /** Only things that wait for an answer. */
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
  const limit = goal.kind === 'weeks' ? goal.n : goal.kind === 'date' ? Math.min(LONGEST, goal.week - s.week) : goal.kind === 'news' ? 52 : LONGEST;
  for (let i = 0; i < limit; i++) {
    const r = advanceWeek(s);
    out.push(r);
    if (s.gameOver || r.stops.some((x) => WAITING.includes(x.kind))) break;
    if (goal.kind === 'news' && r.stops.length) break;
    if (goal.kind === 'milestone' && stageKey(film!) !== mark) break;
    if (goal.kind === 'opening' && (film!.release?.weeks.length || ['library', 'abandoned', 'shelved'].includes(film!.stage))) break;
  }
  return out;
}
const stageKey = (f: Film) => `${f.stage}/${f.screened !== null}`;
