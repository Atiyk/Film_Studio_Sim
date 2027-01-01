import type { Decision, DepartmentId, Film, GameState, Job, Mode, Modes } from '../types';

/**
 * Who decides what. Every path, by hand or automatic, asks here and nowhere else.
 *
 * `manual`: the player finds the options and decides. `recommend`: the studio's people prepare one concrete proposal and wait for a yes. `delegate`:
 * they decide and carry it out with the same commands, prices and limits as the player. A film follows the studio unless it has a setting of its own.
 */
export const JOBS: Job[] = ['writing', 'casting', 'greenlight', 'production', 'marketing', 'release'];
/** The department that does each job. */
export const DESK: Record<Job, DepartmentId> = { writing: 'development', casting: 'casting', greenlight: 'production', production: 'production', marketing: 'marketing', release: 'distribution' };
export const staffed = (s: GameState, job: Job): boolean => s.departments[DESK[job]].level > 0;
/** What nobody has chosen: advice where there is somebody to give it, and the player's own hands where there is not. */
export const usualMode = (s: GameState, job: Job): Mode => (staffed(s, job) ? 'recommend' : 'manual');
export const studioMode = (s: GameState, job: Job): Mode => s.settings.modes[job] ?? usualMode(s, job);
/** Rivals decide everything themselves. */
export const modeOf = (s: GameState, f: Film, job: Job): Mode => (f.studioId !== s.playerId ? 'delegate' : (f.modes[job] ?? studioMode(s, job)));
/** The team may act without asking. */
export const hands = (s: GameState, f: Film, job: Job): boolean => modeOf(s, f, job) === 'delegate';
/** The team prepares and the player decides. */
export const advises = (s: GameState, f: Film, job: Job): boolean => modeOf(s, f, job) === 'recommend';

const CODE: Record<Job, number> = { writing: 1, casting: 2, greenlight: 3, production: 4, marketing: 5, release: 6 };
export const jobCode = (job: Job): number => CODE[job];
/** The job a recommendation belongs to. */
export const jobOf = (d: Decision): Job | null => (d.kind !== 'plan' ? null : (JOBS.find((j) => CODE[j] === d.data.job) ?? (d.data.campaign ? 'marketing' : 'release')));
/** Takes back recommendations nobody is meant to answer any more. Nothing in them was signed, so nothing else changes. */
export function dropStale(s: GameState): void {
  s.decisions = s.decisions.filter((d) => {
    const job = jobOf(d);
    const f = d.filmId !== null ? s.films[d.filmId] : undefined;
    return !job || !f || modeOf(s, f, job) === 'recommend' || d.data.forced === 1;
  });
}
/** Gives a film settings of its own. `null` goes back to following the studio. */
export function setModes(s: GameState, f: Film, patch: Partial<Record<Job, Mode | null>>): void {
  for (const job of JOBS) {
    const m = patch[job];
    if (m === undefined) continue;
    if (m === null) delete f.modes[job];
    else f.modes[job] = m;
  }
  dropStale(s);
}
export const allModes = (m: Mode): Modes => Object.fromEntries(JOBS.map((j) => [j, m]));
