import { DIGITAL_BUYERS } from '../config/digital';
import { fridayLabel } from '../config/calendar';
import { REGIONS } from '../config/regions';
import { dealFor, leadWeeks } from './marketing';
import { news, rngFor } from '../core';
import type { Decision, DecisionOption, Film, GameState, Release, ReleaseType, Stuck } from '../types';
import { usd } from '../usd';
import { autoRelease, goDigital } from './ai';
import { leftToSpend } from './approval';
import { hands } from './authority';
import { premiereOffers } from './digital';
import { announce, autoBook, bookRegion, opening, planRelease, scoreWeek } from './distribution';
import { tell } from './inbox';
import { ask } from './production';

/**
 * A finished film that nobody will show on the terms it was offered. Time stops, the player gets one question, and the question holds only what could
 * really be done that day. Nothing here chooses for them, whoever runs the release.
 */
export type Why = 'paid' | 'unwanted' | 'unbooked';
const ALL = REGIONS.map((_, r) => r);
/** As far ahead as circuits are asked about another date, and how many dates they are asked about. */
const AHEAD = { from: 3, span: 26, tries: 6 };

/** An opening that the circuits would book today if somebody asked them. */
interface Way { week: number; format: ReleaseType; regions: number[] }
const blank = (s: GameState, week: number, regions: number[]): Release => ({ week, announced: s.week, moves: 0, bookings: [], chainScreens: new Array<number>(17).fill(0), promised: new Array<number>(17).fill(0), weeks: [], daily: [], wait: {}, openingDay: 0, openingWeekend: 0, pool: [], unserved: 0, selfReleased: regions, late: 0, joined: {}, swell: REGIONS.map(() => 0) as Release['swell'], opening: null, build: null });
/** Runs a question about another release of this film, and leaves the film as it was. */
function suppose<T>(s: GameState, f: Film, w: Way, read: () => T): T {
  const was = [f.release, f.releaseType] as const;
  f.release = blank(s, w.week, w.regions);
  f.releaseType = w.format;
  try { return read(); } finally { [f.release, f.releaseType] = was; }
}
/** What the circuits would offer, place by place, with the advertising already approved and not a dollar more. */
const offersFor = (s: GameState, f: Film, w: Way) => suppose(s, f, w, () => {
  const seen = planRelease(s, f, w.regions, leftToSpend(f), 0.9, w.week).opening;
  return w.regions.flatMap((r) => { const o = opening(s, f, r, seen[r]!); return o ? [{ r, o }] : []; });
});
/** Home first: an opening nobody at home would book is no opening. */
const works = (s: GameState, f: Film, w: Way) => offersFor(s, f, w).some((x) => x.r === 0 || !w.regions.includes(0));
/** The first thing smaller than what was tried that theatres would take now. */
function smaller(s: GameState, f: Film): Way | null {
  if (f.deals.length) return null;
  const week = s.week + Math.max(AHEAD.from, Math.min(6, leadWeeks(leftToSpend(f))));
  for (const format of ['limited', 'platform'] as const) {
    const w = { week, format, regions: [0] };
    if (works(s, f, w)) return w;
  }
  return null;
}
/** The best date of the next half year that circuits would book for the release as it was planned. */
function later(s: GameState, f: Film, regions: number[]): Way | null {
  const weeks = Array.from({ length: AHEAD.span }, (_, i) => s.week + AHEAD.from + i).map((w) => [scoreWeek(s, f, w).score, w] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, week] of weeks.slice(0, AHEAD.tries)) {
    const w = { week, format: f.releaseType, regions };
    if (f.deals.length ? suppose(s, f, w, () => screens(s, f, week)) : works(s, f, w)) return w;
  }
  return null;
}
/** Whether a distributor would find theatres for a film on a date, in any place it holds. */
const screens = (s: GameState, f: Film, week: number): boolean => ALL.some((r) => dealFor(f, r) && opening(s, f, r, planRelease(s, f, ALL.filter((x) => dealFor(f, x)), 5e6, 0.9, week).opening[r]!) !== null);

/** Everybody who would have the film today, as plain keys. Somebody new among them is the only thing that reopens the question. */
export function prospects(s: GameState, f: Film): string[] {
  const out = [...f.festivals.filter((x) => x.status === 'shown').map((x) => `f${x.id}`), ...s.distributionOffers.filter((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final')).map((o) => `o${o.distributorId}`)];
  if (!f.deals.length) out.push(...premiereOffers(s, f).map((o) => `d${o.buyer}`));
  if (smaller(s, f)) out.push('t');
  return out;
}
/** A film the player put on hold, while nobody has turned up who was not there then. */
export const standsStill = (s: GameState, f: Film): boolean => !!f.stuck && prospects(s, f).every((x) => f.stuck!.seen.includes(x));
const note = (s: GameState, f: Film): Stuck => ({ week: s.week, seen: [...new Set([...(f.stuck?.seen ?? []), ...prospects(s, f)])].sort() });

const places = (x: number[]) => (x.length === ALL.length ? 'everywhere' : x.length === 1 ? `in ${REGIONS[x[0]!]!.name}` : `in ${x.length} places`);
const REASON: Record<Why, (f: Film) => string> = {
  unbooked: (f) => `No theatre circuit has booked ${f.title}, so it cannot open.`,
  unwanted: () => `No theatrical release your team can find would pay for itself, and no distributor is waiting.`,
  paid: () => 'Every theatrical release your team can find looks worth less than a sale to a streaming service, or less than it would cost.',
};
/** Puts the question, once. The film leaves the calendar first, so that it never holds a date it cannot keep or goes on paying for a campaign. */
export function raise(s: GameState, f: Film, why: Why): Decision | null {
  if (s.decisions.some((d) => d.kind === 'impasse' && d.filmId === f.id)) return null;
  const was = f.release?.selfReleased.slice() ?? [];
  if (f.stage === 'scheduled') f.stage = 'finished';
  f.release = null;
  s.exhibitionOffers = s.exhibitionOffers.filter((o) => o.filmId !== f.id);
  // A plan or a sale put forward before this is out of date.
  s.decisions = s.decisions.filter((d) => !((d.kind === 'plan' || d.kind === 'digital') && d.filmId === f.id));
  const options: DecisionOption[] = [];
  const data: Record<string, number> = { why: ['paid', 'unwanted', 'unbooked'].indexOf(why), ...Object.fromEntries(was.map((r) => [`r${r}`, 1])) };
  const open = s.distributionOffers.some((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final') && o.expires > s.week);
  if (why === 'unbooked') {
    const w = later(s, f, was.length ? was : [0]);
    if (w) {
      data.later = w.week;
      options.push({ id: 'later', label: `Move it to ${fridayLabel(w.week)}`, detail: f.deals.length ? 'Theatres have room for it then. Your contracts stay as they are.' : `Circuits would book it then. Same release, same advertising budget.` });
    }
  }
  const small = smaller(s, f);
  if (small) {
    data.small = small.week;
    data.format = small.format === 'limited' ? 0 : 1;
    const got = offersFor(s, f, small)[0]!.o;
    options.push({ id: 'small', label: `Open it small on ${fridayLabel(small.week)}`, detail: `About ${got.screens.toLocaleString('en-US')} screens in ${REGIONS[0]!.name}, ${Math.round(got.share * 100)}% of the gross to you. ${leftToSpend(f) ? 'Uses the advertising money already approved.' : 'No paid advertising.'}` });
  } else if (why === 'paid' && open) options.push({ id: 'theatres', label: 'Open it in theatres anyway', detail: 'Your team takes the best offer it has. It may earn less than a sale, or lose money.' });
  const sale = f.deals.length ? undefined : premiereOffers(s, f)[0];
  if (sale) {
    Object.assign(data, { buyer: sale.buyer, price: sale.price });
    options.push({ id: 'sell', label: `Sell to ${DIGITAL_BUYERS[sale.buyer]!.name} for ${usd(sale.price)}`, detail: `Paid today, for ${sale.years} years at home. It will not open in theatres.` });
  }
  options.push(f.deals.length ? { id: 'hold', label: 'Wait two months', detail: 'The distributor looks for theatres again from then. Your contracts stay as they are.' } : { id: 'hold', label: 'Hold the film', detail: 'Costs nothing. Your team leaves it alone until somebody new is interested, or you ask it to look again.' });
  const d = ask(s, {
    kind: 'impasse', film: f, title: `${f.title} has nowhere to open`, fallback: 'hold', weeks: 5200, options, data,
    body: `${REASON[why](f)} ${options.length > 1 ? 'These are open today.' : 'Nobody else has made an offer either, so for now it can only wait.'}${f.adsPaid ? ` ${usd(f.adsPaid)} has been spent on advertising.` : ''}`,
  });
  d.title = why === 'paid' ? `${f.title} may not belong in theatres` : d.title;
  return d;
}

/** Does what was chosen, and only if it can still be done on the terms shown. Otherwise nothing is signed and the question is put again with today's answers. */
export function answerImpasse(s: GameState, f: Film, d: Decision, choice: string): void {
  // Something the player did elsewhere has settled it.
  if (f.stage !== 'finished' || f.release?.bookings.length) return;
  const why = (['paid', 'unwanted', 'unbooked'] as const)[d.data.why ?? 1]!;
  const again = (text: string) => {
    news(s, { kind: 'release', text, filmId: f.id, studioId: f.studioId, weight: 2 });
    raise(s, f, why);
  };
  if (choice === 'sell') {
    const now = premiereOffers(s, f).find((o) => o.buyer === d.data.buyer);
    if (!now || now.price < d.data.price! || !goDigital(s, f, why === 'paid' ? 'paid' : 'unwanted', d.data.buyer)) again(`${DIGITAL_BUYERS[d.data.buyer!]!.name} no longer offers that for ${f.title}. Nothing has been sold.`);
  } else if (choice === 'theatres') {
    delete f.stuck;
    autoRelease(s, s.studios[f.studioId]!, f, rngFor(s, 'ai'), true);
  } else if (choice === 'small' || choice === 'later') {
    const own = ALL.filter((r) => d.data[`r${r}`]);
    const w: Way = choice === 'small' ? { week: Math.max(d.data.small!, s.week + 1), format: d.data.format ? 'platform' : 'limited', regions: [0] } : { week: Math.max(d.data.later!, s.week + 1), format: f.releaseType, regions: own.length ? own : [0] };
    if (!schedule(s, f, w)) again(`The theatres that had room for ${f.title} have given it away. Nothing was booked.`);
  } else if (f.deals.length) {
    place(s, f, s.week + 8, []);
  } else {
    f.stuck = note(s, f);
    f.campaign = null;
  }
}
/** Takes the booking that was offered, so the film cannot come back with the same problem. */
function schedule(s: GameState, f: Film, w: Way): boolean {
  if (f.deals.length) {
    place(s, f, w.week, w.regions);
    autoBook(s, f, rngFor(s, 'ai'));
    return f.release!.bookings.length > 0;
  }
  const got = offersFor(s, f, w);
  if (!got.some((x) => x.r === 0 || !w.regions.includes(0))) return false;
  f.releaseType = w.format;
  place(s, f, w.week, got.map((x) => x.r));
  for (const { r, o } of got) bookRegion(s, f, r, o.screens, o.share, o.weeks, o.floor);
  delete f.stuck;
  f.digitalWhy = null;
  tell(s, f, `${f.title} opens on ${fridayLabel(w.week)}, ${places(got.map((x) => x.r))}.`);
  return true;
}
function place(s: GameState, f: Film, week: number, own: number[]): void {
  announce(s, f, week);
  f.release!.selfReleased = own.filter((r) => !dealFor(f, r));
  // What is left of the campaign moves with the date. What has been spent is gone.
  if (f.campaign) f.campaign.startWeek = Math.max(s.week, week - leadWeeks(Math.max(0, f.campaign.budget - f.campaign.spent)));
  f.stage = 'scheduled';
}

/** What a film on hold learns from the week. A team that runs the release takes it from there. Otherwise the player is told who has turned up. */
export function stepStuck(s: GameState, f: Film): string | null {
  if (!f.stuck || f.stage !== 'finished' || standsStill(s, f)) return null;
  const fresh = prospects(s, f).filter((x) => !f.stuck!.seen.includes(x));
  f.stuck = { week: f.stuck.week, seen: [...f.stuck.seen, ...fresh].sort() };
  if (hands(s, f, 'release')) return null;
  const buyer = fresh.find((x) => x[0] === 'd');
  return buyer ? `${DIGITAL_BUYERS[Number(buyer.slice(1))]!.name} would now buy ${f.title}.` : fresh.includes('t') ? `Theatres would now take a small release of ${f.title}.` : null;
}
