import { GENRE_DEFS, GENRES } from '../config/genres';
import { alongside } from './stories';
import type { Film, Follow, GameState, NewsItem } from '../types';

/**
 * How a week of news is laid out. It only chooses and orders what was already printed: the words and the date of every story are the ones it was written with.
 */
/** The names behind a story that the player asked to hear about. Empty when none of them are in it. */
export function followedIn(s: GameState, n: NewsItem): string[] {
  if (!s.follows.length) return [];
  const f = n.filmId !== undefined ? s.films[n.filmId] : undefined;
  const on = (x: Follow): boolean => {
    if (n.week < x.since) return false;
    if (x.kind === 'talent') return n.talentId === x.id || (!!f && (f.directorId === x.id || f.script.writerId === x.id || f.characters.some((c) => c.actorId === x.id && c.importance !== 'minor')));
    if (x.kind === 'studio') return n.studioId === x.id || f?.studioId === x.id;
    if (x.kind === 'film') return n.filmId === x.id || (!!f && f.franchiseId !== null && f.franchiseId === s.films[x.id]?.franchiseId);
    // A whole genre is a lot of films. Only what made news beyond its own studio is marked.
    if (x.kind === 'genre') return n.weight >= 2 && !!f && f.genre === GENRES[x.id];
    return n.franchiseId === x.id || f?.franchiseId === x.id;
  };
  return s.follows.filter(on).map((x) => followName(s, x)).filter((x) => x !== '');
}
export const followName = (s: GameState, x: Follow): string => (x.kind === 'talent' ? s.talent[x.id]?.name : x.kind === 'film' ? s.films[x.id]?.title : x.kind === 'genre' ? GENRE_DEFS[GENRES[x.id]!]?.label : x.kind === 'studio' ? s.studios[x.id]?.name : s.franchises[x.id]?.name) ?? '';
/** Everything printed about what the player follows since the day they began to, newest first. */
export function followingNews(s: GameState): { item: NewsItem; names: string[] }[] {
  if (!s.follows.length) return [];
  const from = Math.min(...s.follows.map((x) => x.since));
  return s.news.filter((n) => n.week >= from).flatMap((item) => { const names = followedIn(s, item); return names.length ? [{ item, names }] : []; }).reverse();
}

export interface FrontPage {
  lead: NewsItem | null;
  /** What else was filed about the lead that week. */
  also: NewsItem[];
  /** Up to three more stories with a headline of their own. */
  seconds: NewsItem[];
  /** The week the lead is from. A quiet stretch leads with something older and says when it was. */
  week: number | null;
}
const LOOK = 8;
/** What a story is about, so that one film or one person is on the page once. */
export const subject = (n: NewsItem): string => (n.filmId !== undefined ? `f${n.filmId}` : n.talentId !== undefined ? `t${n.talentId}` : n.franchiseId !== undefined ? `s${n.franchiseId}` : n.studioId !== undefined ? `c${n.studioId}` : `n${n.id}`);
/** How much each kind of news is worth a headline, before how loud it was. Money trouble and moved dates are rarely the story of the week. */
const PULL: Partial<Record<NewsItem['kind'], number>> = { record: 1.2, award: 1, hit: 0.8, breakout: 0.7, career: 0.5, franchise: 0.4, flop: 0.4, studio: 0.4, trend: 0.2, trouble: 0.1, dates: -0.4, delay: -0.3, deal: -0.1 };
const opener = (n: NewsItem) => n.text.split(' ').slice(0, 4).join(' ');
export function frontPage(s: GameState): FrontPage {
  const recent = s.news.filter((n) => n.week >= s.week - LOOK && n.week <= s.week);
  const score = (n: NewsItem) => n.weight + (PULL[n.kind] ?? 0) - (s.week - n.week) * 0.42 + (s.follows.length && followedIn(s, n).length ? 0.6 : 0);
  const ranked = recent.map((n) => ({ n, x: score(n) })).sort((a, b) => b.x - a.x || b.n.id - a.n.id);
  const seen = new Set<string>();
  const picks: NewsItem[] = [];
  const kinds = new Map<NewsItem['kind'], number>();
  for (const { n, x } of ranked) {
    if (picks.length >= 4 || x < -1) break;
    if (seen.has(subject(n))) continue;
    // A routine announcement never makes the front page.
    if (n.weight < 2) continue;
    seen.add(subject(n));
    // Under the lead, no kind of news fills the row, and a film passed over does not come back for something smaller.
    if (picks.length && (kinds.get(n.kind) ?? 0) >= 2) continue;
    // Two headlines that begin with the same words read as one printed twice.
    if (picks.some((o) => opener(o) === opener(n))) continue;
    if (picks.length) kinds.set(n.kind, (kinds.get(n.kind) ?? 0) + 1);
    picks.push(n);
  }
  return { lead: picks[0] ?? null, also: picks[0] ? alongside(s, picks[0]).slice(0, 2) : [], seconds: picks.slice(1), week: picks[0]?.week ?? null };
}

export interface ChartLine { film: Film; gross: number; before: number | null; weeks: number }
/** The North American chart for the last week played, highest first. */
export function topOfWeek(s: GameState, n = 5): ChartLine[] {
  return s.active
    .map((id) => s.films[id])
    .filter((f): f is Film => !!f && f.stage === 'released' && f.release?.weeks.at(-1)?.week === s.week - 1 && f.release.weeks.at(-1)!.gross[0] > 0)
    .map((film) => ({ film, gross: film.release!.weeks.at(-1)!.gross[0], before: film.release!.weeks.at(-2)?.gross[0] ?? null, weeks: film.release!.weeks.length }))
    .sort((a, b) => b.gross - a.gross || a.film.id - b.film.id)
    .slice(0, n);
}
