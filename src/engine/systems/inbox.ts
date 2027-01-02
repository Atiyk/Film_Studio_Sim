import type { Stop } from '../tick';
import type { Decision, Film, GameState, Note } from '../types';

/** How many messages are kept. The oldest ordinary ones go first; what they were about is still on the films themselves. */
const KEEP = 400;

/** Files one message. Ids count within a week, so reaching a week in one jump or eight files exactly the same ones. */
export function file(s: GameState, n: Omit<Note, 'id'>): void {
  const same = s.inbox.filter((x) => x.week === n.week);
  const last = same.length ? Number(same.at(-1)!.id.split('.')[1]) + 1 : 0;
  s.inbox.push({ id: `${n.week}.${last}`, ...n });
  if (s.inbox.length > KEEP) s.inbox.splice(0, s.inbox.length - KEEP);
}
const KIND: Partial<Record<Stop['kind'], Note['kind']>> = { milestone: 'milestone', reviews: 'reviews', talent: 'talent', offers: 'offer', release: 'release', run: 'run', awards: 'award', money: 'money', decision: 'decision', offer: 'offer', expiring: 'deadline' };
/** What a week brought, as messages. A shoot starting or wrapping shows on the film and is not one; a finished draft is. */
export function fileWeek(s: GameState, week: number, stops: Stop[]): void {
  for (const x of stops) {
    const kind = x.draft ? 'script' : KIND[x.kind];
    if (!kind) continue;
    file(s, { week, kind, text: x.text, ...(x.filmId !== undefined ? { filmId: x.filmId } : {}), ...(x.ref ? { ref: x.ref } : {}) });
  }
}
/** Something the player's own people did with the authority they were given. */
export const tell = (s: GameState, f: Film, text: string, ref?: string) => file(s, { week: s.week, kind: 'team', text, filmId: f.id, ...(ref ? { ref } : {}) });
/** What a team can be stuck on. */
export type Stuck = 'writer' | 'people' | 'start' | 'plan';
/** The team has come to a job it has no way or no right to finish. Said once, until the reason changes. A figure that moves with the week is not a new reason. */
export function hold(s: GameState, f: Film, job: Stuck, text: string): void {
  const ref = `h${f.id}/${job}`;
  const plain = (x: string) => x.replace(/[\d.,]+[KMB]?/g, '#');
  const last = s.inbox.findLast((n) => n.ref === ref);
  if (!last || plain(last.text) !== plain(text)) tell(s, f, text, ref);
}
/** Writes down how a question ended. One that was asked outside the weekly round gets its message now. */
export function closeQuestion(s: GameState, d: Decision, end: NonNullable<Note['end']>): void {
  const ref = `d${d.id}`;
  if (!s.inbox.some((n) => n.ref === ref)) file(s, { week: s.week, kind: 'decision', text: d.title, ...(d.filmId !== null ? { filmId: d.filmId } : {}), ref });
  for (const n of s.inbox) if (n.ref === ref) n.end = end;
}
