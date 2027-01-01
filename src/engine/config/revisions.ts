import type { Focus } from '../types';

/**
 * What a new draft can be asked to do. Each one costs money and weeks, gives something and takes something. `cost`: against an ordinary polish. `weeks`: extra.
 * `gain`: how much of an ordinary polish's improvement it also brings. `fresh`: what it does to how original the script reads.
 */
export const REVISIONS: Record<Focus, { label: string; note: string; gives: string; takes: string; cost: number; weeks: number; gain: number; fresh: number }> = {
  polish: { label: 'Polish it', note: 'Go through every scene again.', gives: 'A better script, most of the time', takes: 'Each round finds less, and rubs off a little of what was new', cost: 1, weeks: 0, gain: 1, fresh: -1.2 },
  tighten: { label: 'Tighten the story', note: 'Fewer threads, a shorter film.', gives: 'Holds together better, most of all when there are many parts. Runs about ten minutes shorter', takes: 'The smallest uncast part goes', cost: 0.9, weeks: 0, gain: 0.8, fresh: -0.6 },
  tone: { label: 'Change the tone', note: 'The same story told another way.', gives: 'The tone you pick', takes: 'Some scenes stop working and are not all mended', cost: 1.2, weeks: 1, gain: 0, fresh: 0.5 },
  smaller: { label: 'Make it smaller', note: 'Fewer places, fewer crowds.', gives: 'Costs much less to shoot well', takes: 'Fewer people see it as a night out. Some set pieces are lost', cost: 1.3, weeks: 2, gain: 0.2, fresh: 0 },
  bigger: { label: 'Make it bigger', note: 'Open the story up.', gives: 'More of an event', takes: 'Costs much more to shoot well, and a small story can get lost', cost: 1.6, weeks: 3, gain: 0, fresh: 0 },
  places: { label: 'Use fewer places', note: 'The same story, told in a handful of settings.', gives: 'Costs about a fifth less to shoot well, and holds together better on a tight shoot', takes: 'Less to look at, which an adventure misses more than a drama does', cost: 1.1, weeks: 1, gain: 0.3, fresh: 0.5 },
  people: { label: 'Make it about the people', note: 'Set pieces make way for scenes between characters.', gives: 'Costs about a quarter less. More for actors and critics in the hands of a good writer', takes: 'Written for its own crowd, so fewer kinds of moviegoers have a reason to go. A story built on spectacle loses some of its point', cost: 1.4, weeks: 2, gain: 0.3, fresh: 3 },
  broaden: { label: 'Write for more people', note: 'Soften what puts some of them off.', gives: 'More kinds of moviegoers can enjoy it', takes: 'The people it suits best like it a little less, and it reads as less original', cost: 1, weeks: 1, gain: 0.35, fresh: -5 },
  sharpen: { label: 'Write for its own crowd', note: 'Give the core audience exactly what they came for.', gives: 'The people it suits best like it more, and it reads as more original', takes: 'Fewer kinds of moviegoers have a reason to go', cost: 1, weeks: 1, gain: 0.35, fresh: 3 },
};
export const FOCUS_IDS = Object.keys(REVISIONS) as Focus[];
/** How far aiming at more people, or at the core, moves each group's interest toward or away from the average. */
export const AIM = 0.16;
/** The ones that change how much film there is to make. They are shown apart from ordinary work on the writing. */
export const ADAPT: Focus[] = ['smaller', 'places', 'people', 'bigger'];
/** What each does to the cost of staging the story. */
export const STAGED: Partial<Record<Focus, number>> = { places: 0.8, people: 0.74 };
