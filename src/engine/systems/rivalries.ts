import { calendarYear, isDomestic, news, relKey, yearName } from '../core';
import type { AwardRecord, Film, GameState, Rivalry } from '../types';
import { overlap, segmentAppeal } from './filmmath';

/**
 * Which studios keep running into each other. A meeting is something that really happened: two films after the same people on the same weekend, a prize one won with the other in the room,
 * a person who chose one of them, two series on one date. Enough of them in a few years is a rivalry, and years without any end it. Nothing in the business reads this: it gives nobody anything
 * and costs nobody anything.
 */
/** How long a meeting is remembered, how many in how many weeks make a story, and how long without one before it is over. */
export const RIVALRY = { remembers: 260, within: 208, named: 5, over: 130, keeps: 14 } as const;
type Meeting = Rivalry['meetings'][number];

const between = (s: GameState, a: number, b: number): Rivalry | undefined => s.rivalries.find((x) => relKey(x.a, x.b) === relKey(a, b));
export function meet(s: GameState, a: number, b: number, kind: Meeting['kind'], films: [number, number] | null): void {
  if (a === b || !s.studios[a] || !s.studios[b]) return;
  let x = between(s, a, b);
  if (!x) s.rivalries.push((x = { a: Math.min(a, b), b: Math.max(a, b), meetings: [], named: null }));
  // One evening, one weekend or one lost actor is one meeting, however many names are on it.
  if (x.meetings.some((m) => m.week === s.week && m.kind === kind)) return;
  x.meetings.push({ week: s.week, kind, films: films ? (x.a === a ? films : [films[1], films[0]]) : null });
  if (x.meetings.length > RIVALRY.keeps) x.meetings.shift();
  const recent = x.meetings.filter((m) => s.week - m.week <= RIVALRY.within);
  // It takes more than one kind of meeting, or a great many of one, before two large companies are anything more than two large companies.
  const kinds = new Set(recent.map((m) => m.kind)).size;
  if (x.named === null && recent.length >= RIVALRY.named && (kinds >= 2 || recent.length >= RIVALRY.named + 3)) {
    x.named = s.week;
    const mine = a === s.playerId || b === s.playerId;
    news(s, { kind: 'studio', text: `${s.studios[a]!.name} and ${s.studios[b]!.name} keep meeting: ${tally(x, s.week)} since ${yearName(s, calendarYear(s, recent[0]!.week))}.`, studioId: mine ? (a === s.playerId ? b : a) : a, weight: mine ? 3 : 1 });
  }
}
const COUNT: Record<Meeting['kind'], [string, string]> = { date: ['shared opening weekend', 'shared opening weekends'], award: ['prize one took from the other', 'prizes one took from the other'], talent: ['person who chose between them', 'people who chose between them'], series: ['weekend with a series each', 'weekends with a series each'] };
/** What the meetings were, in numbers. */
export function tally(x: Rivalry, week: number): string {
  const n = new Map<Meeting['kind'], number>();
  for (const m of x.meetings) if (week - m.week <= RIVALRY.within) n.set(m.kind, (n.get(m.kind) ?? 0) + 1);
  const parts = [...n].sort((a, b) => b[1] - a[1]).map(([k, c]) => `${c} ${COUNT[k][c === 1 ? 0 : 1]}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : (parts[0] ?? 'nothing lately');
}
/** Films that opened this week after the same people. Only films big enough to be in each other's way. */
export function meetOnDate(s: GameState, opened: Film[]): void {
  const big = opened.filter((f) => f.release!.weeks[0]!.screens.some((n, r) => isDomestic(r) && n >= 1200));
  for (let i = 0; i < big.length; i++)
    for (let j = i + 1; j < big.length; j++) {
      const [a, b] = [big[i]!, big[j]!];
      if (a.studioId === b.studioId) continue;
      const like = overlap({ seg: segmentAppeal(a), genre: a.genre, genre2: a.genre2, theme: a.theme, theme2: a.theme2 }, { seg: segmentAppeal(b), genre: b.genre, genre2: b.genre2, theme: b.theme, theme2: b.theme2 });
      if (a.franchiseId !== null && b.franchiseId !== null) meet(s, a.studioId, b.studioId, 'series', [a.id, b.id]);
      else if (like >= 0.45) meet(s, a.studioId, b.studioId, 'date', [a.id, b.id]);
    }
}
/** The one prize of the night everybody remembers: its winner, and the companies that sat and watched. */
export function meetAtAwards(s: GameState, rec: AwardRecord): void {
  const c = rec.categories.find((x) => x.name === 'Best Picture' || x.name === 'Best Drama');
  const won = c && s.films[c.nominees[c.winner]?.filmId ?? -1];
  if (!c || !won) return;
  for (const n of c.nominees) {
    const f = s.films[n.filmId];
    if (f && f.studioId !== won.studioId) meet(s, won.studioId, f.studioId, 'award', [won.id, f.id]);
  }
}
/** Lets old meetings go, and says nothing about it: a rivalry that is over is only one nobody writes about. */
export function fadeRivalries(s: GameState): void {
  for (const x of s.rivalries) {
    x.meetings = x.meetings.filter((m) => s.week - m.week <= RIVALRY.remembers);
    if (x.named !== null && s.week - (x.meetings.at(-1)?.week ?? -999) > RIVALRY.over) x.named = null;
  }
  s.rivalries = s.rivalries.filter((x) => x.meetings.length > 0 && s.studios[x.a]?.closed === null && s.studios[x.b]?.closed === null);
}
/** Rivalries that are alive now, the most met first. With a studio, only its own. */
export const rivalriesOf = (s: GameState, studioId?: number): Rivalry[] => s.rivalries.filter((x) => x.named !== null && (studioId === undefined || x.a === studioId || x.b === studioId)).sort((x, y) => y.meetings.length - x.meetings.length || y.named! - x.named!);
