import { outWeek } from '../core';
import type { GameState, NewsItem } from '../types';

/**
 * How single reports become stories. What happened to one film in one week is one story however many lines were filed about it, and four small
 * announcements of the same kind are one round-up. Every line is still there in its own words, in the order it was printed, under the story it belongs to.
 */
export interface Story {
  /** The report that leads, or null for a round-up with a headline of its own. */
  head: NewsItem | null;
  /** What a round-up is called. */
  title: string | null;
  rest: NewsItem[];
  week: number;
  /** Stable for as long as the story is in the paper. */
  key: string;
}
type Beat = 'scripts' | 'parts' | 'labels';
/** Small announcements that say little one at a time. */
function beatOf(s: GameState, n: NewsItem): Beat | null {
  if (n.studioId === s.playerId || n.weight > 1) return null;
  if (n.kind === 'career' && n.talentId !== undefined && n.franchiseId !== undefined && n.filmId === undefined) return 'parts';
  if (n.kind === 'studio' && n.text.startsWith('The trade has a new label')) return 'labels';
  const f = n.filmId !== undefined ? s.films[n.filmId] : undefined;
  if (n.kind === 'franchise' && f && f.created >= n.week - 1 && (f.release === null || outWeek(f) > n.week)) return 'scripts';
  return null;
}
const NUMBER = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const count = (n: number) => NUMBER[n] ?? String(n);
function named(s: GameState, beat: Beat, list: NewsItem[]): string {
  if (beat === 'scripts') return `${count(list.length)} more chapters go into development.`;
  if (beat === 'labels') return `${count(list.length)} studios are known for something new.`;
  return `${count(list.length)} actors have become their characters in ${s.franchises[list[0]!.franchiseId!]?.name ?? 'the series'}. Recasting any of them would be a risk.`;
}
/** Kinds that say how a run is going. Two of them about one film in neighboring weeks are one story. Awards, records and contracts never join it: each is news by itself. */
const RUN = new Set<NewsItem['kind']>(['hit', 'flop', 'release']);

/** Groups reports into stories, newest first. `items` may be any selection in the order it was printed. */
export function stories(s: GameState, items: NewsItem[]): Story[] {
  const out: Story[] = [];
  const open = new Map<string, NewsItem[]>();
  const order: string[] = [];
  for (const n of items) {
    const beat = beatOf(s, n);
    let key = beat === 'scripts' ? `b${n.week}` : beat === 'labels' ? `l${n.week}` : beat === 'parts' ? `p${n.week}:${n.franchiseId}` : n.filmId !== undefined ? `f${n.filmId}:${n.week}` : `n${n.id}`;
    if (!beat && n.filmId !== undefined && RUN.has(n.kind)) {
      const before = `f${n.filmId}:${n.week - 1}`;
      if (!open.has(key) && open.get(before)?.every((x) => RUN.has(x.kind) && x.week === n.week - 1)) key = before;
    }
    const list = open.get(key);
    if (list) list.push(n);
    else { open.set(key, [n]); order.push(key); }
  }
  for (const key of order) {
    const list = open.get(key)!;
    const beat = beatOf(s, list[0]!);
    const week = list.at(-1)!.week;
    if (beat && list.length >= 3) { out.push({ head: null, title: named(s, beat, list), rest: list, week, key }); continue; }
    if (beat) { for (const n of list) out.push({ head: n, title: null, rest: [], week, key: `n${n.id}` }); continue; }
    const head = list.reduce((a, b) => (b.weight > a.weight ? b : a));
    out.push({ head, title: null, rest: list.filter((x) => x !== head), week, key });
  }
  return out.map((x, i) => ({ x, i })).sort((a, b) => b.x.week - a.x.week || b.i - a.i).map(({ x }) => x);
}
/** Everything else filed about the same thing at the same time. */
export function alongside(s: GameState, n: NewsItem): NewsItem[] {
  return stories(s, s.news.filter((x) => Math.abs(x.week - n.week) <= 1 && x.filmId === n.filmId && n.filmId !== undefined)).find((x) => x.head === n)?.rest ?? [];
}
