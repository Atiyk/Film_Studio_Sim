import { complexity, type FilmShape, planDurations } from '../systems/filmmath';
import { leadWeeks } from '../systems/marketing';
import { clamp } from '../rng';
import type { Budget, Film, GameState } from '../types';

/** Weeks a first draft usually takes, before anyone knows who is writing it. */
const draft = (f: FilmShape) => Math.round(clamp(5 + complexity(f) * 0.9, 6, 16));
/** Weeks it usually takes to agree terms with a director and a cast whose calendars allow it. */
const HIRING = 4;
/** Between the last cut and a date: the first reviews, the offers, and theatres making room. */
const SELLING = 4;

/** The first week a film could be finished, from where it really stands: what is written, who is signed, what is shot and every delay so far. */
export function readyWeek(s: GameState, f: Film): number {
  const { preWeeks, shootWeeks, postWeeks } = f.plan;
  const left = Math.max(0, f.weeksLeft);
  // Dates promised to the people already signed are kept, even when the work before them could be done sooner.
  const booked = f.directorId !== null || f.characters.some((c) => c.actorId !== null) ? f.plan.start + shootWeeks + postWeeks : 0;
  switch (f.stage) {
    case 'concept': return s.week + draft(f) + HIRING + preWeeks + shootWeeks + postWeeks;
    case 'writing': return s.week + left + HIRING + preWeeks + shootWeeks + postWeeks;
    case 'packaging': return Math.max(booked, s.week + (booked ? 0 : HIRING) + preWeeks + shootWeeks + postWeeks);
    case 'preproduction': return Math.max(s.week, f.plan.start) + shootWeeks + postWeeks;
    case 'shooting': return s.week + left + postWeeks;
    case 'post': return s.week + left;
    default: return s.week;
  }
}
/** The first week it could sensibly open, with time to sell it. An estimate from ordinary schedules, not a promise. */
export function earliestOpening(s: GameState, f: Film): number {
  if (f.stage === 'scheduled' || f.stage === 'finished') return s.week + 3;
  const lead = Math.min(8, leadWeeks(f.campaign?.budget ?? Math.max(200_000, (f.budget.physical + f.budget.post) * 0.45)));
  return readyWeek(s, f) + Math.max(SELLING, lead);
}
/** The same for a film nobody has started, from its shape alone. */
export function earliestNew(s: GameState, shape: FilmShape, budget: Budget): number {
  const p = planDurations(shape, budget, null);
  return s.week + draft(shape) + HIRING + p.preWeeks + p.shootWeeks + p.postWeeks + SELLING;
}
/** For a kind of film rather than a film: the quickest small one, from idea to opening. */
export const SMALL_FILM_WEEKS = 38;
/** The same film, from idea to the first day of shooting. */
export const SMALL_SHOOT_WEEKS = 16;
