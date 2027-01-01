import { hands } from '../systems/authority';
import { fridayLabel } from '../config/calendar';
import { earliestOpening } from './ready';
import { greenlightProblems } from '../commands';
import { activeFilms } from '../core';
import { shootPeople } from '../systems/casting';
import { capacity, inProduction } from '../systems/departments';
import { pactPenalty } from '../systems/agreements';
import { missingRoles } from '../systems/production';
import type { Film, GameState } from '../types';

/**
 * What could go wrong across several films at once. Every line is a fact about dates, people or signed terms, in the order it will bite.
 * Reading it changes nothing.
 */
export interface Watch {
  filmId: number;
  key: 'pencil' | 'role' | 'people' | 'clash' | 'offer' | 'stalled' | 'budget' | 'series';
  tone: 'bad' | 'warn';
  text: string;
  /** When it matters, for sorting and for the date beside it. */
  week: number;
  /** Part of the film page that handles it. */
  tab: string;
}
const live = (o: { status: string }) => o.status === 'open' || o.status === 'final';
const weeks = (n: number) => (n <= 0 ? 'this week' : n === 1 ? 'next week' : `in ${n} weeks`);
/** How long a project can sit with nothing happening before it is worth a line. */
const IDLE = 12;

export function watchesFor(s: GameState, f: Film, slate: Film[]): Watch[] {
  const out: Watch[] = [];
  const add = (key: Watch['key'], tone: Watch['tone'], text: string, week: number, tab: string) => out.push({ filmId: f.id, key, tone, text, week, tab });
  const making = f.stage === 'packaging' || f.stage === 'preproduction' || f.stage === 'shooting';
  if (f.stage === 'preproduction') {
    const open = missingRoles(f).length + (f.directorId === null ? 1 : 0);
    if (open) add('role', 'bad', `Shooting starts ${weeks(f.plan.start - s.week)} with ${open === 1 ? 'a job' : `${open} jobs`} open`, f.plan.start, 'cast');
  }
  if (making) {
    // Somebody promised elsewhere straight afterwards means this shoot cannot run late without losing them.
    const end = f.stage === 'shooting' ? s.week + f.weeksLeft : f.plan.start + f.plan.shootWeeks;
    const next = shootPeople(s, f).flatMap(({ t }) => t.bookings.filter((b) => b.filmId !== f.id && b.start >= end - 1 && b.start <= end + 2).map((b) => ({ t, week: b.start }))).sort((a, b) => a.week - b.week);
    if (next.length) add('people', 'warn', next.length === 1 ? `${next[0]!.t.name} has another film straight after this shoot` : `${next[0]!.t.name} and ${next.length - 1} more have other films straight after this shoot`, next[0]!.week, 'cast');
  }
  if (f.release && f.release.week >= s.week) {
    const near = slate.filter((o) => o !== f && o.release && o.release.week >= s.week && Math.abs(o.release.week - f.release!.week) <= 2);
    const like = (o: Film) => o.genre === f.genre || o.genre === f.genre2 || o.genre2 === f.genre;
    const worst = near.sort((a, b) => Number(like(b)) - Number(like(a)) || a.release!.week - b.release!.week)[0];
    if (worst) {
      const gap = Math.abs(worst.release!.week - f.release.week);
      const same = like(worst);
      if (gap === 0 || same) add('clash', same ? 'bad' : 'warn', `Opens ${gap === 0 ? 'the same week as' : gap === 1 ? 'a week from' : 'two weeks from'} your own ${worst.title}${same ? ', for much the same audience' : ''}`, f.release.week, 'release');
    }
  }
  if (!f.release && f.pencil !== undefined && !f.digitalOnly) {
    const first = earliestOpening(s, f);
    if (first > f.pencil) add('pencil', 'warn', `It can no longer be ready for ${fridayLabel(f.pencil)}. Plan a later week`, f.pencil, 'release');
  }
  if (f.stage === 'finished' && f.screened !== null) {
    const offers = s.distributionOffers.filter((o) => o.filmId === f.id && live(o));
    const end = Math.min(...offers.map((o) => o.expires));
    if (offers.length && end - s.week <= 2) add('offer', 'warn', `${offers.filter((o) => o.expires === end).length === 1 ? 'An offer ends' : 'Offers end'} ${weeks(end - s.week)}`, end, 'release');
  }
  if (making && f.stage !== 'packaging' && f.authorized !== null) {
    const over = f.costs.physical + f.costs.post + f.costs.talent + f.costs.overrun - f.authorized;
    if (over > 0) add('budget', 'warn', 'Past the budget you approved', s.week, 'budget');
  }
  // A series is judged by the public every month, and a film takes two years. What was true on the day it was approved may not be true now.
  const fr = f.franchiseId !== null ? s.franchises[f.franchiseId] : undefined;
  if (fr && f.approved && f.approved.popularity !== null && f.stage !== 'released') {
    const fell = f.approved.popularity - fr.popularity;
    if (fell >= 10) add('series', fell >= 20 ? 'bad' : 'warn', `People care less about ${fr.name} than when you approved this`, f.release?.week ?? s.week + 20, 'release');
  }
  if (f.stage === 'concept' && !hands(s, f, 'writing') && s.week - f.created >= IDLE) add('stalled', 'warn', 'No writer has been hired in three months', s.week + 6, 'script');
  if (f.stage === 'packaging' && !hands(s, f, 'casting') && f.plan.start - f.plan.preWeeks < s.week && greenlightProblems(s, f).length) add('stalled', 'warn', 'The planned shoot is too close to prepare for. Set a later date', s.week + 4, 'budget');
  return out.sort((a, b) => Number(b.tone === 'bad') - Number(a.tone === 'bad') || a.week - b.week);
}
export function slateWatch(s: GameState): Map<number, Watch[]> {
  const slate = activeFilms(s).filter((f) => f.studioId === s.playerId);
  return new Map(slate.map((f) => [f.id, watchesFor(s, f, slate)]));
}
/** How stretched the studio is as a whole. Null when it is not. */
export const stretched = (s: GameState): number | null => { const over = inProduction(s) - capacity(s); return over > 0 ? over : null; };

/** Something the studio has signed that will cost money, time or rights later. */
export interface Commitment {
  key: string;
  kind: 'pact' | 'option' | 'rights';
  who: string;
  /** What is owed or held, in one line. */
  text: string;
  /** What it still costs to do nothing more with it: retainers to the end, and the fee for films never made. For an option, the price of the story. */
  amount: number;
  /** When it ends, and whether that is close enough to act on. */
  until: number;
  soon: boolean;
  to: ['person' | 'series' | 'film' | 'projects', number | string];
}
export function commitments(s: GameState): Commitment[] {
  const out: Commitment[] = [];
  for (const a of Object.values(s.agreements)) {
    if (a.studioId !== s.playerId || a.status !== 'active' || a.end <= s.week) continue;
    const t = s.talent[a.talentId]!;
    const left = a.kind === 'multi' ? Math.max(0, a.films - a.used.length) : 0;
    const fr = a.franchiseId !== null ? s.franchises[a.franchiseId] : undefined;
    const part = a.role !== null ? fr?.characters.find((c) => c.id === a.role)?.name : undefined;
    out.push({
      key: `pact:${a.id}`, kind: 'pact', who: t.name,
      text: a.kind === 'multi' ? `${left ? `${left} promised film${left === 1 ? '' : 's'} left to make` : 'Every promised film is made or under way'}${fr ? `, for ${fr.name}${part ? ` as ${part}` : ''}` : ''}` : a.kind === 'exclusive' ? 'Works only for you' : 'You see their next project first',
      amount: pactPenalty(a) + Math.round(a.retainer * Math.max(0, Math.ceil((a.end - s.week) / 4))),
      until: a.end, soon: (left > 0 && a.end - s.week < 78) || a.end - s.week < 13, to: ['person', t.id],
    });
  }
  for (const p of Object.values(s.properties)) {
    if (p.optionedBy !== s.playerId || p.ownerId !== null || p.optionUntil === null || p.optionUntil <= s.week) continue;
    out.push({ key: `option:${p.id}`, kind: 'option', who: p.title, text: 'Yours to buy at an agreed price', amount: Math.max(0, p.ask - p.optionPaid), until: p.optionUntil, soon: p.optionUntil - s.week < 13, to: ['projects', 'incoming'] });
  }
  return out.sort((a, b) => Number(b.soon) - Number(a.soon) || a.until - b.until);
}
