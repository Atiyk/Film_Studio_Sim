import { hands } from '../systems/authority';
import type { DecisionKind, Decision, Film, GameState, NewsItem, Note } from '../types';
import { followedIn } from './frontpage';
import { deadlines, type Deadline } from './deadlines';
import type { Stuck } from '../systems/inbox';
import { waits } from './readiness';
import { missingRoles } from '../systems/production';

/**
 * One list of everything the studio has been told, newest first. What still matters is never stored with a message. It is read from the question, offer or
 * talks the message is about, so an answered question cannot go on asking and a lapsed offer cannot be taken. Reading it changes nothing.
 */

/** Offers that can be left alone. Time may pass over them, and each says what happens without an answer. */
const OPTIONAL: readonly DecisionKind[] = ['extension', 'awardpush', 'agreement', 'campaign', 'platform', 'rights', 'vision'];
/** A question that time waits for. Work the team does is never one, because the team has answered it. */
export const blocks = (d: Decision): boolean => !OPTIONAL.includes(d.kind) && !d.data.soft;
export const blockers = (s: GameState): Decision[] => s.decisions.filter(blocks);

/** `action`: nothing moves until it is answered. `important`: it runs out, or it changes what the studio can do. `info`: everything else. */
export type Level = 'action' | 'important' | 'info';
export interface Message {
  key: string;
  week: number;
  level: Level;
  text: string;
  filmId: number | null;
  talentId: number | null;
  /** Where it is dealt with. A question opens by itself. */
  to: Deadline['to'];
  decisionId: number | null;
  /** The last week it can be answered. */
  by: number | null;
  /** How it ended, for something that could be answered once. */
  end: string | null;
  news: NewsItem | null;
}
const OPENING: readonly NewsItem['kind'][] = ['release', 'hit', 'flop', 'breakout', 'record', 'franchise'];
const END = { answered: 'Answered', team: 'Settled by your team', lapsed: 'Settled itself' } as const;
const mine = (s: GameState, id: number | undefined): Film | null => { const f = id === undefined ? undefined : s.films[id]; return f && f.studioId === s.playerId ? f : null; };
/** News about the player's own studio, films and series, and about whoever is being watched or followed. */
export const ownNews = (s: GameState): NewsItem[] => s.news.filter((n) => n.week >= s.playerStart && (n.studioId === s.playerId || !!mine(s, n.filmId) || !!mine(s, n.concernsId) || (n.franchiseId !== undefined && s.franchises[n.franchiseId]?.ownerId === s.playerId) || (n.talentId !== undefined && s.shortlist.includes(n.talentId)) || followedIn(s, n).length > 0));
/** Where a message leads when there is nothing left to answer. */
function place(s: GameState, n: Note): Deadline['to'] {
  const f = mine(s, n.filmId);
  if (!f) return n.talentId !== undefined ? ['person', n.talentId] : n.kind === 'offer' || n.kind === 'deadline' ? ['projects', 'incoming'] : null;
  const tab = n.kind === 'script' ? 'script' : n.kind === 'run' ? 'money' : n.kind === 'release' ? 'results' : n.kind === 'offer' ? (f.stage === 'finished' || f.stage === 'scheduled' ? 'release' : f.stage === 'released' ? 'results' : 'money') : undefined;
  return tab ? ['film', f.id, tab] : ['film', f.id];
}
/** A job the team could not finish stays open until it is done, or until it is the player's again and shows as the film's next step. */
function held(s: GameState, n: Note): boolean {
  const f = mine(s, n.filmId);
  const job = n.ref!.split('/')[1] as Stuck;
  if (!f) return false;
  if (job === 'plan') return waits(s, f);
  if (job === 'writer') return f.stage === 'concept' && hands(s, f, 'writing');
  const open = f.directorId === null || missingRoles(f).length > 0;
  return f.stage === 'packaging' && (job === 'people' ? open && hands(s, f, 'casting') : !open && hands(s, f, 'greenlight'));
}

export function inbox(s: GameState): Message[] {
  const open = new Map(deadlines(s).map((d) => [d.key, d]));
  const asked = new Map(s.decisions.map((d) => [`d${d.id}`, d]));
  const out: (Message & { at: number })[] = [];
  const seen = new Set<string>();
  const spoken = new Set<string>();
  const print = ownNews(s);
  // An opening that made the papers is told by them, with the figure. The plain message is for one that did not.
  const reported = new Set(print.filter((n) => n.filmId !== undefined && OPENING.includes(n.kind) && s.films[n.filmId]?.release?.week === n.week).map((n) => `${n.week}/${n.filmId}`));
  // The latest message about a thing speaks for it. Earlier ones are only a record.
  for (let i = s.inbox.length - 1; i >= 0; i--) {
    const n = s.inbox[i]!;
    const first = n.ref !== undefined && !seen.has(n.ref);
    if (n.ref) seen.add(n.ref);
    const live = first ? open.get(n.ref!) : undefined;
    const q = live ? asked.get(n.ref!) : undefined;
    const waiting = first && n.ref!.startsWith('h') && held(s, n);
    if (n.kind === 'release' && reported.has(`${n.week}/${n.filmId}`)) continue;
    spoken.add(`${n.week}/${n.text}`);
    out.push({
      key: n.id, week: n.week, at: i, text: n.text, filmId: n.filmId ?? null, talentId: n.talentId ?? null, news: null,
      level: q && blocks(q) ? 'action' : live || waiting || (n.kind === 'money' && s.studios[s.playerId]!.cash < 0 && i === s.inbox.findLastIndex((x) => x.kind === 'money')) ? 'important' : 'info',
      to: live ? live.to : place(s, n), decisionId: q?.id ?? null, by: live?.week ?? null,
      end: n.end ? END[n.end] : n.ref && !n.ref.startsWith('h') && first && !live && !open.has(n.ref) && !(n.ref.startsWith('p') && propertyOpen(s, n.ref)) ? 'No longer open' : null,
    });
  }
  // Something open that arrived without a message: a theatre's answer, a deal near its end, or a game from before messages were kept.
  for (const d of open.values()) {
    if (seen.has(d.key)) continue;
    const q = asked.get(d.key);
    out.push({ key: d.key, week: q?.week ?? s.week, at: Infinity, level: q && blocks(q) ? 'action' : 'important', text: d.text, filmId: q?.filmId ?? (d.to?.[0] === 'film' ? Number(d.to[1]) : null), talentId: d.to?.[0] === 'person' ? Number(d.to[1]) : null, to: d.to, decisionId: q?.id ?? null, by: d.week, end: null, news: null });
  }
  for (const n of print) {
    // The same words in the same week are one piece of news.
    if (spoken.has(`${n.week}/${n.text}`)) continue;
    out.push({ key: `n${n.id}`, week: n.week, at: -1, level: 'info', text: n.text, filmId: n.filmId ?? null, talentId: n.talentId ?? null, to: null, decisionId: null, by: null, end: null, news: n });
  }
  return out.sort((a, b) => b.week - a.week || b.at - a.at || (b.news?.id ?? 0) - (a.news?.id ?? 0)).map(({ at, ...m }) => (void at, m));
}
/** An offer of a story with weeks to go is open and not urgent. */
const propertyOpen = (s: GameState, ref: string) => s.propertyOffers.some((o) => `p${o.id}` === ref && (o.status === 'open' || o.status === 'final'));

/** What needs the player today, questions first, then whatever runs out soonest. */
export function attention(s: GameState): Message[] {
  const rank = (m: Message) => (m.level === 'action' ? 0 : 1);
  return inbox(s).filter((m) => m.level !== 'info').sort((a, b) => rank(a) - rank(b) || (a.by ?? Infinity) - (b.by ?? Infinity));
}
