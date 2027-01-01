import { hands } from './systems/authority';
import { advanceWeek, type Stop, type TickReport } from './tick';
import { teamCannotStart } from './commands';
import { blockers } from './insight/inbox';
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
  /** The film's next moment worth seeing: ready to greenlight, first reviews, a release arranged, the end of its run. */
  | { kind: 'moment'; filmId: number }
  | { kind: 'opening'; filmId: number }
  | { kind: 'date'; week: number };

const WAITING: Stop['kind'][] = ['decision', 'offers', 'talent', 'expiring'];
const LONGEST = 104;
/** Jumps of a chosen length. The player asked to pass over whatever is routine on the way: offers, reviews and openings are kept for them to read. */
const DELIBERATE: Goal['kind'][] = ['weeks', 'date'];

/**
 * Runs week after week until the goal is met. Every week is an ordinary week, so eight in a row leave exactly what eight presses would.
 *
 * A jump of a chosen length stops only for a question that time waits for, and for money trouble. It never starts while such a question is open. The other
 * jumps are about finding the next thing to do, so they also stop for offers, for a film opening and for a film that has come to a job only the player can do.
 */
export const advanceTo = (s: GameState, goal: Goal): TickReport[] => [...weeksTo(s, goal)];
/** The same jump a week at a time, for a page that wants to draw in between. */
export function* weeksTo(s: GameState, goal: Goal): Generator<TickReport, void, void> {
  if (blockers(s).length) return;
  const film = 'filmId' in goal ? s.films[goal.filmId] : undefined;
  const mark = film ? stageKey(film) : '';
  const part = film ? partOf(film) : '';
  const stuck = new Set(stalled(s));
  const chosen = DELIBERATE.includes(goal.kind);
  const limit = goal.kind === 'weeks' ? goal.n : goal.kind === 'date' ? Math.min(LONGEST, goal.week - s.week) : goal.kind === 'news' || goal.kind === 'decision' ? 52 : LONGEST;
  for (let i = 0; i < limit; i++) {
    const r = advanceWeek(s);
    yield r;
    if (s.gameOver || blockers(s).length || r.stops.some((x) => x.kind === 'money')) break;
    if (chosen) continue;
    if (r.stops.some((x) => WAITING.includes(x.kind) || x.kind === 'release')) break;
    if (goal.kind === 'news' && r.stops.length) break;
    // A film that was already waiting is not news. One that has just started to is.
    if (stalled(s).some((k) => !stuck.has(k))) break;
    if (goal.kind === 'milestone' && stageKey(film!) !== mark) break;
    if (goal.kind === 'moment' && partOf(film!) !== part) break;
    if (goal.kind === 'opening' && (film!.release?.weeks.length || !film!.release || ['library', 'abandoned', 'shelved'].includes(film!.stage))) break;
  }
}
/** The player's films that cannot go on by themselves, and the job each is waiting for. */
export function waitingFor(s: GameState, f: Film): string | null {
  const open = f.directorId === null || missingRoles(f).length > 0;
  switch (f.stage) {
    case 'concept': return hands(s, f, 'writing') ? null : 'writer';
    case 'packaging': return open ? (hands(s, f, 'casting') ? null : 'people') : hands(s, f, 'greenlight') && teamCannotStart(s, f) === null ? null : 'greenlight';
    case 'preproduction': return open && !hands(s, f, 'casting') ? 'people' : null;
    case 'finished': return f.screened === null || hands(s, f, 'release') ? null : 'release';
    default: return null;
  }
}
const stalled = (s: GameState): string[] => activeFilms(s).filter((f) => f.studioId === s.playerId).flatMap((f) => { const x = waitingFor(s, f); return x ? [`${f.id}/${x}`] : []; });
const stageKey = (f: Film) => `${f.stage}/${f.screened !== null}`;
/** The parts of a film's life that end in something to see. A film that needs the player inside one of them stops the jump anyway. */
function partOf(f: Film): string {
  switch (f.stage) {
    case 'concept': case 'writing': case 'packaging': return 'package';
    case 'preproduction': case 'shooting': case 'post': return 'making';
    case 'finished': return f.screened === null ? 'making' : 'seen';
    default: return f.stage;
  }
}
