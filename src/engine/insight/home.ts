import { isFree } from '../systems/casting';
import { missingRoles } from '../systems/production';
import { liveProposals } from '../systems/proposals';
import { sum } from '../core';
import type { Film, GameState, NewsItem, Talent } from '../types';
import { usd } from '../usd';
import { frontPage, subject } from './frontpage';
import { bottomLine } from './money';
import { commitments } from './slate';

/**
 * The studio's own front page. It chooses among what was already printed and what is already on the books, and puts beside each story the one thing the
 * player could do about it. Nothing here says why anything happened, and reading it changes nothing.
 */
export type Call =
  /** A buyer has a price on the table for the home income. */
  | { kind: 'rights'; filmId: number; price: number; net: number }
  /** Somebody free, for a job that is open on a film being put together. */
  | { kind: 'job'; talentId: number; filmId: number }
  | { kind: 'agreement'; talentId: number }
  | { kind: 'film'; filmId: number }
  | { kind: 'market' }
  | { kind: 'awards' }
  | { kind: 'series'; id: number }
  | { kind: 'talent'; id: number }
  | { kind: 'studio'; id: number };
export interface Story {
  key: string;
  headline: string;
  week: number;
  own: boolean;
  filmId: number | null;
  talentId: number | null;
  item: NewsItem | null;
  call: Call | null;
}
/** How long the studio's own news stays on its front page. */
const FRESH = 2;
/** The studio's own news, by how much it matters to the studio. Paperwork is news only when there is nothing else. */
const OWN: Partial<Record<NewsItem['kind'], number>> = { award: 2, record: 1.5, hit: 1.2, breakout: 1, flop: 1, career: 0.6, franchise: 0.5, studio: 0.4, deal: -0.5, dates: -0.5 };

const mine = (s: GameState, id: number | undefined | null): Film | null => { const f = id === undefined || id === null ? undefined : s.films[id]; return f && f.studioId === s.playerId ? f : null; };
/** A film being put together that has a job for them and dates they could keep. */
function jobFor(s: GameState, t: Talent): Film | null {
  for (const id of s.active) {
    const f = mine(s, id);
    if (!f || f.stage !== 'packaging' || !isFree(t, f.plan.start, f.plan.start + f.plan.shootWeeks)) continue;
    if (t.kind === 'director' ? f.directorId === null : t.kind === 'actor' && missingRoles(f).length > 0) return f;
  }
  return null;
}
function callFor(s: GameState, n: { filmId?: number; talentId?: number; franchiseId?: number; studioId?: number; kind?: NewsItem['kind'] }): Call | null {
  const f = mine(s, n.filmId);
  const t = n.talentId !== undefined ? s.talent[n.talentId] : undefined;
  // Somebody the studio has worked with is the studio's news. Good notices are worth following up while they last.
  if (t && t.retired === null && n.kind !== 'trouble' && (t.kind === 'director' || t.kind === 'actor')) {
    const job = jobFor(s, t);
    if (job) return { kind: 'job', talentId: t.id, filmId: job.id };
    if (f && !Object.values(s.agreements).some((a) => a.talentId === t.id && a.status === 'active' && a.end > s.week)) return { kind: 'agreement', talentId: t.id };
  }
  if (f) {
    const deal = bottomLine(s, f).rights;
    return deal ? { kind: 'rights', filmId: f.id, ...deal } : { kind: 'film', filmId: f.id };
  }
  if (n.kind === 'award') return { kind: 'awards' };
  if (n.kind === 'trend' || n.kind === 'hit' || n.kind === 'flop') return { kind: 'market' };
  if (n.franchiseId !== undefined && s.franchises[n.franchiseId]) return { kind: 'series', id: n.franchiseId };
  if (t) return { kind: 'talent', id: t.id };
  if (n.filmId !== undefined && s.films[n.filmId]) return { kind: 'film', filmId: n.filmId };
  return n.studioId !== undefined && n.studioId !== s.playerId ? { kind: 'studio', id: n.studioId } : null;
}
const told = (s: GameState, item: NewsItem, own: boolean): Story => ({ key: `n${item.id}`, headline: item.text, week: item.week, own, filmId: item.filmId !== undefined && s.films[item.filmId] ? item.filmId : null, talentId: item.talentId ?? null, item, call: callFor(s, item) });

/** What has happened to the player's films in the last weeks that no reporter wrote up, from the films themselves. */
function booked(s: GameState): { story: Story; pull: number }[] {
  const out: { story: Story; pull: number }[] = [];
  for (const f of Object.values(s.films)) {
    if (f.studioId !== s.playerId) continue;
    const add = (key: string, headline: string, week: number, pull: number) => { if (week <= s.week && week >= s.week - FRESH) out.push({ story: { key: `${key}${f.id}`, headline, week, own: true, filmId: f.id, talentId: null, item: null, call: callFor(s, { filmId: f.id }) }, pull: pull - (s.week - week) * 0.42 }); };
    const run = f.release?.weeks.at(-1);
    if (f.stage === 'library' && run) {
      const net = bottomLine(s, f).net;
      add('end', `${f.title} ends its run with ${usd(sum(f.gross))}, ${net >= 0 ? `${usd(net)} ahead` : `${usd(-net)} short of its cost`}`, run.week + 1, 4);
    }
    if (f.paidOff !== undefined) add('paid', `${f.title} has paid for itself`, f.paidOff, 3.6);
  }
  return out;
}

export interface Home { lead: Story | null; seconds: Story[] }
/** The player's own news leads whenever there is any. Otherwise the biggest story in the business does. */
export function homePage(s: GameState): Home {
  const own = [
    ...booked(s),
    ...s.news.filter((n) => n.week >= s.week - FRESH && n.week <= s.week && (n.studioId === s.playerId || mine(s, n.filmId) || mine(s, n.concernsId)))
      .map((n) => ({ story: told(s, n, true), pull: n.weight + (OWN[n.kind] ?? 0) - (s.week - n.week) * 0.42 })),
  ].sort((a, b) => b.pull - a.pull || b.story.week - a.story.week || (a.story.key < b.story.key ? 1 : -1));
  const seen = new Set<string>();
  const about = (x: Story): string => (x.item ? subject(x.item) : `f${x.filmId}`);
  const take = (list: Story[], most: number): Story[] => {
    const got: Story[] = [];
    for (const x of list) {
      if (got.length >= most) break;
      if (seen.has(about(x))) continue;
      seen.add(about(x));
      got.push(x);
    }
    return got;
  };
  const page = frontPage(s);
  // Two of the studio's own at most, so that there is always something from outside.
  const inside = take(own.map((x) => x.story), 2);
  const outside = take([page.lead, ...page.seconds].filter((n): n is NewsItem => n !== null).map((n) => told(s, n, false)), 4 - inside.length);
  const all = [...inside, ...outside];
  // One way into the market reading is enough for a page. The other stories lead to their own films.
  let market = false;
  for (const x of all) {
    if (x.call?.kind !== 'market') continue;
    if (market && x.filmId !== null) x.call = { kind: 'film', filmId: x.filmId };
    market = true;
  }
  return { lead: all[0] ?? null, seconds: all.slice(1) };
}

export interface Deadline {
  key: string;
  /** The last week it can be answered. */
  week: number;
  text: string;
  /** Null for a question, which opens where it stands. */
  to: ['film' | 'projects' | 'person' | 'series', string | number, string?] | null;
}
const live = (o: { status: string }) => o.status === 'open' || o.status === 'final';
const few = (n: number, one: string) => (n === 1 ? `An ${one}` : `${n} ${one}s`);
/** Everything that goes away or decides itself if it is left, soonest first. Stories come and go, so this never depends on them. */
export function deadlines(s: GameState): Deadline[] {
  const out: Deadline[] = [];
  for (const d of s.decisions) out.push({ key: `d${d.id}`, week: d.expires, text: d.title, to: null });
  for (const id of s.active) {
    const f = mine(s, id);
    if (!f) continue;
    const add = (key: string, list: { expires: number }[], what: string) => { if (list.length) out.push({ key: `${key}${f.id}`, week: Math.min(...list.map((o) => o.expires)), text: `${few(list.length, what)} for ${f.title}`, to: ['film', f.id, 'release'] }); };
    if (f.stage === 'finished' || f.stage === 'scheduled') add('o', s.distributionOffers.filter((o) => o.filmId === f.id && live(o)), 'offer');
    add('x', s.exhibitionOffers.filter((o) => o.filmId === f.id && live(o)), 'answer from theatres');
  }
  for (const f of new Set(s.digitalOffers.filter(live).map((o) => mine(s, o.filmId)))) {
    if (!f) continue;
    const list = s.digitalOffers.filter((o) => o.filmId === f.id && live(o));
    out.push({ key: `g${f.id}`, week: Math.min(...list.map((o) => o.expires)), text: `${few(list.length, 'offer')} from streaming services for ${f.title}`, to: ['film', f.id, 'release'] });
  }
  for (const n of Object.values(s.negotiations)) {
    const f = mine(s, n.filmId);
    const t = s.talent[n.talentId];
    if (f && t && n.rival && n.status === 'open' && n.rival.until >= s.week) out.push({ key: `t${n.key}`, week: n.rival.until, text: `${t.name} chooses between ${f.title} and another film`, to: ['film', f.id, 'cast'] });
  }
  for (const o of s.propertyOffers) {
    const p = s.properties[o.propertyId];
    if (!p || !live(o)) continue;
    if (o.rival) out.push({ key: `p${o.id}`, week: o.rival.by, text: `${s.studios[o.rival.studioId]!.name} will buy ${p.title} unless you bid`, to: ['projects', 'incoming'] });
    else if (o.expires - s.week <= 2) out.push({ key: `p${o.id}`, week: o.expires, text: `The offer of ${p.title} ends`, to: ['projects', 'incoming'] });
  }
  for (const p of liveProposals(s)) out.push({ key: `w${p.id}`, week: p.expires, text: `${s.talent[p.talentId]!.name} wants an answer`, to: ['projects', 'incoming'] });
  for (const c of commitments(s)) if (c.soon) out.push({ key: c.key, week: c.until, text: `${c.who}: ${c.kind === 'option' ? 'option ends' : 'agreement ends'}`, to: [c.to[0], c.to[1]] });
  return out.filter((x) => x.week >= s.week || x.to === null).sort((a, b) => a.week - b.week || (a.key < b.key ? -1 : 1));
}
