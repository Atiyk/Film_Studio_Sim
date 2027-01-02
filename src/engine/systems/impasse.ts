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

/**
 * Everybody who would have the film today and what their offer is worth, in its own measure: dollars for a service or a distributor, screens for theatres.
 * Somebody new among them, or the same one with a far better offer, is the only thing that reopens the question.
 */
export function prospects(s: GameState, f: Film): Record<string, number> {
  const out: Record<string, number> = {};
  for (const x of f.festivals) if (x.status === 'shown') out[`f${x.id}`] = 1;
  for (const o of s.distributionOffers) if (o.filmId === f.id && (o.status === 'open' || o.status === 'final')) out[`o${o.distributorId}`] = Math.max(out[`o${o.distributorId}`] ?? 0, Math.round(o.terms.minimumGuarantee + o.terms.marketing * 0.25));
  if (!f.deals.length) for (const o of premiereOffers(s, f)) out[`d${o.buyer}`] = o.price;
  const w = smaller(s, f);
  if (w) out.t = offersFor(s, f, w).reduce((a, x) => a + x.o.screens, 0);
  return out;
}
/** How much better an offer has to be before it is worth anybody's time. A price that wobbles from week to week is not news. */
const BETTER = { times: 1.3, money: 50_000, screens: 100 };
const fresher = (s: GameState, f: Film, now = prospects(s, f)): string[] => {
  const k = f.stuck!;
  return Object.keys(now).filter((x) => !k.seen.includes(x) || (k.best?.[x] !== undefined && now[x]! >= k.best[x]! * BETTER.times && now[x]! - k.best[x]! >= (x === 't' ? BETTER.screens : BETTER.money)));
};
/** A film the player put on hold, while nobody has turned up with anything that was not there then. */
export const standsStill = (s: GameState, f: Film): boolean => !!f.stuck && !f.stuck.fresh && fresher(s, f).length === 0;
/** Everybody seen so far, each with the best they ever offered. */
function seenBy(k: Stuck | undefined, week: number, now: Record<string, number>): Stuck {
  const best = { ...(k?.best ?? {}) };
  for (const x of Object.keys(now)) best[x] = Math.max(best[x] ?? 0, now[x]!);
  return { week, seen: [...new Set([...(k?.seen ?? []), ...Object.keys(now)])].sort(), best };
}
const note = (s: GameState, f: Film): Stuck => seenBy(f.stuck, s.week, prospects(s, f));

/**
 * Weeks before the player can have everybody asked again about the same film. Offers stand for five to nine weeks and a circuit's calendar fills about as far
 * ahead, so after six most of what was true last time has had a chance to change. A new offer that arrives by itself does not wait for it.
 */
export const RECHECK = 6;
/** The first week the player can ask again. Null when it can be done now. */
export const askAgainFrom = (s: GameState, f: Film): number | null => (f.askedAgain !== undefined && s.week < f.askedAgain + RECHECK ? f.askedAgain + RECHECK : null);
/** Asks everybody once more. With a way out the player gets the question, and with none the film stays as it is and that is said. Nothing is signed or spent. */
export function askAround(s: GameState, f: Film): string {
  f.askedAgain = s.week;
  const now = prospects(s, f);
  const bids = Object.keys(now).some((x) => x[0] === 'o');
  if (Object.keys(now).some((x) => x[0] !== 'f')) {
    raise(s, f, bids ? 'paid' : 'unwanted', true);
    return `There are answers for ${f.title}.`;
  }
  f.stuck = note(s, f);
  const text = `Nobody would take ${f.title} today. It stays as it is.`;
  tell(s, f, text);
  return text;
}

const places = (x: number[]) => (x.length === ALL.length ? 'everywhere' : x.length === 1 ? `in ${REGIONS[x[0]!]!.name}` : `in ${x.length} places`);
const REASON: Record<Why, (f: Film) => string> = {
  unbooked: (f) => `No theatre circuit has booked ${f.title}, so it cannot open.`,
  unwanted: () => `No theatrical release your team can find would pay for itself, and no distributor is waiting.`,
  paid: () => 'Every theatrical release your team can find looks worth less than a sale to a streaming service, or less than it would cost.',
};
/** Puts the question, once. The film leaves the calendar first, so that it never holds a date it cannot keep or goes on paying for a campaign. */
export function raise(s: GameState, f: Film, why: Why, asked = false): Decision | null {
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
  } else if (why === 'paid' && open && !asked) options.push({ id: 'theatres', label: 'Open it in theatres anyway', detail: 'Your team takes the best offer it has. It may earn less than a sale, or lose money.' });
  if (asked && open) options.push({ id: 'offers', label: 'Compare the distributors’ offers', detail: 'They are under Release, each with its terms. Nothing is signed until you accept one.' });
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
  if (asked) {
    d.title = `Who would take ${f.title} today`;
    d.body = 'You had everybody asked again. These are open today, and nothing is signed until you choose.';
  } else d.title = why === 'paid' ? `${f.title} may not belong in theatres` : d.title;
  return d;
}

/** Does what was chosen, and only if it can still be done on the terms shown. Otherwise nothing is signed and the question is put again with today's answers. */
export function answerImpasse(s: GameState, f: Film, d: Decision, choice: string): void {
  // Something the player did elsewhere has settled it. A film back in the edit has no cut to book.
  if (f.stage !== 'finished' || f.screened === null || f.release?.bookings.length) return;
  const why = (['paid', 'unwanted', 'unbooked'] as const)[d.data.why ?? 1]!;
  const again = (text: string) => {
    news(s, { kind: 'release', text, filmId: f.id, studioId: f.studioId, weight: 2 });
    raise(s, f, why);
  };
  if (choice === 'sell') {
    const now = premiereOffers(s, f).find((o) => o.buyer === d.data.buyer);
    if (!now || now.price < d.data.price! || !goDigital(s, f, why === 'paid' ? 'paid' : 'unwanted', d.data.buyer)) again(`${DIGITAL_BUYERS[d.data.buyer!]!.name} no longer offers that for ${f.title}. Nothing has been sold.`);
  } else if (choice === 'offers') {
    delete f.stuck;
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

/** What a film on hold learns from the week. A team that runs the release takes it from there. Otherwise the player is told who has turned up, or come back with more. */
export function stepStuck(s: GameState, f: Film): string | null {
  // While a question about it is open there is nothing to add to it.
  if (!f.stuck || f.stage !== 'finished' || s.decisions.some((d) => d.kind === 'impasse' && d.filmId === f.id)) return null;
  const now = prospects(s, f);
  const was = f.stuck;
  const fresh = fresher(s, f, now);
  f.stuck = { ...seenBy(was, was.week, now), ...(was.fresh || fresh.length ? { fresh: true } : {}) };
  if (!fresh.length || hands(s, f, 'release')) return null;
  const buyer = fresh.find((x) => x[0] === 'd');
  if (buyer) {
    const name = DIGITAL_BUYERS[Number(buyer.slice(1))]!.name;
    return was.seen.includes(buyer) ? `${name} now offers ${usd(now[buyer]!)} for ${f.title}, up from ${usd(was.best![buyer]!)}.` : `${name} would now buy ${f.title}.`;
  }
  if (!fresh.includes('t')) return null;
  return was.seen.includes('t') ? `Theatres would now give ${f.title} a larger release than before.` : `Theatres would now take a small release of ${f.title}.`;
}
