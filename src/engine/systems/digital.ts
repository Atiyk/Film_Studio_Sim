import { BAL } from '../config/balance';
import { DIGITAL_BUYERS } from '../config/digital';
import { weekOfYear } from '../config/calendar';
import { calendarYear, newId, news, receive, sum } from '../core';
import { clamp, noiseN } from '../rng';
import type { DigitalOffer, Film, GameState, Services } from '../types';
import { legs } from './response';
import { castFame, genreIdx, productionNeeds } from './filmmath';

export const newServices = (): Services => ({ year: -1, films: DIGITAL_BUYERS.map(() => 0), spent: DIGITAL_BUYERS.map(() => 0), windows: DIGITAL_BUYERS.map(() => 0), windowSpent: DIGITAL_BUYERS.map(() => 0), genres: DIGITAL_BUYERS.map(() => []) });
/** This year's purchases. A new year starts from nothing without anything being written until a service buys again. */
const bought = (s: GameState): Services => (s.services.year === calendarYear(s) ? s.services : newServices());
/** How much of its yearly money and places a service has used, 0 to 1. The same for whoever asks. */
export function used(s: GameState, i: number, kind: 'premiere' | 'window' = 'premiere'): number {
  const b = DIGITAL_BUYERS[i]!;
  const y = bought(s);
  return kind === 'window' ? clamp(y.windowSpent[i]! / b.windowBudget, 0, 1) : clamp(Math.max(y.spent[i]! / b.budget, y.films[i]! / b.slots), 0, 1);
}
/** A service ahead of the calendar buys carefully. One with money left late in the year pays a little more. */
const pace = (s: GameState, u: number) => clamp(1 - (u - weekOfYear(s.week) / 52) * 0.55, 0.6, 1.12);
export function noteBuy(s: GameState, i: number, price: number, kind: 'premiere' | 'window', genre: string): void {
  if (s.services.year !== calendarYear(s)) s.services = { ...newServices(), year: calendarYear(s) };
  const y = s.services;
  if (kind === 'window') {
    y.windows[i]!++;
    y.windowSpent[i]! += price;
    return;
  }
  y.films[i]!++;
  y.spent[i]! += price;
  const g = genreIdx(genre as Film['genre']);
  while (y.genres[i]!.length <= g) y.genres[i]!.push(0);
  y.genres[i]![g]!++;
}
/** Where a service stands this year, in words. */
export function serviceMood(s: GameState, i: number): string {
  const u = used(s, i);
  if (u >= 0.999) return 'Has bought all it can this year';
  const lead = u - weekOfYear(s.week) / 52;
  return u > 0.8 ? 'Nearly full for the year' : lead > 0.15 ? 'Buying carefully' : lead < -0.2 ? 'Still looking for films' : 'Buying as usual';
}
const D = BAL.digitalRivalry;
export interface PremiereOffer {
  buyer: number;
  price: number;
  years: number;
}
/** How much a service likes a film, around 1. It reads the same film the same way however often it is asked. */
function liking(s: GameState, f: Film, i: number): number {
  const b = DIGITAL_BUYERS[i]!;
  const crowd = f.reception!.audience > 0 ? 40 + (f.reception!.audience - 3) * 7 : f.craft!.crowd;
  return b.pays * bond(s, f.studioId, i) * (1 + honors(s, f) * 0.06 * b.critics) * Math.exp(b.genres[genreIdx(f.genre)]! * 0.5 + noiseN(s.seedNum, f.id, 1200, i) * 0.14)
    * (1 + (clamp((crowd - 62) / 40, -0.5, 0.5) * b.crowd + clamp((f.reception!.critics - 55) / 90, -0.5, 0.5) * b.critics + (castFame(f, s.talent) / 100 - 0.3) * 0.5 * b.names) * 0.5);
}
/**
 * How a service looks at a studio it has bought from, around 1. A few films its audience took to make it keener on the next, and ones they did not make it
 * warier. It only ever colors the price of a film it wants anyway.
 */
export const bond = (s: GameState, studioId: number, i: number): number => 1 + clamp((s.studios[studioId]?.ties?.[i] ?? 0) * BOND.each, -BOND.most, BOND.most) * DIGITAL_BUYERS[i]!.loyal;
const BOND = { par: 6.4, keep: 0.75, each: 0.035, most: 0.08 };
/**
 * Remembers how a film did with the people who watch a service: how many of them turned up against what the service had hoped for, and what they thought of it.
 * `turnout` is that first part as a ratio. Older films count for less each time.
 */
export function noteTie(s: GameState, f: Film, i: number, turnout = 1): void {
  const st = s.studios[f.studioId]!;
  st.ties ??= DIGITAL_BUYERS.map(() => 0);
  const came = clamp(Math.log(Math.max(0.05, turnout)) / 0.9, -1, 1);
  const liked = clamp((f.reception!.audience - BOND.par) / 1.5, -1, 1);
  st.ties[i] = Math.round((st.ties[i]! * BOND.keep + came * 0.55 + liked * 0.45) * 100) / 100 || 0;
}
/** The same, in words. Null while there is no history worth a word. */
export function bondWord(s: GameState, studioId: number, i: number): string | null {
  const x = bond(s, studioId, i) - 1;
  return x > 0.012 ? 'Your films have done well for them.' : x < -0.012 ? 'Your last films disappointed them.' : null;
}
/** Awards already won by the people who made it, which some services like to have on the front page. */
const honors = (s: GameState, f: Film) => clamp([f.directorId, ...f.characters.filter((c) => c.importance === 'lead').map((c) => c.actorId)].reduce<number>((a, id) => a + (id !== null ? (s.talent[id]?.log.filter((n) => n.kind === 'award').length ?? 0) : 0), f.awards.filter((a) => a.won).length * 2) / 6, 0, 1);
const wants = (f: Film, i: number) => f.craft!.crowd >= DIGITAL_BUYERS[i]!.floor.crowd || f.reception!.critics >= DIGITAL_BUYERS[i]!.floor.critics;
/**
 * What each service would pay to have the film instead of theatres. It looks at how the film plays, who is in it and whether it looks like
 * a real production, so a film made for next to nothing sells for next to nothing, and one nobody would watch sells to nobody.
 */
export function premiereOffers(s: GameState, f: Film): PremiereOffer[] {
  if (!f.craft || !f.reception) return [];
  const c = f.craft;
  const need = productionNeeds(f);
  const look = clamp((f.budget.physical + f.budget.post) / (need.physical + need.post), 0.02, 1) ** 0.8;
  const y = bought(s);
  const g = genreIdx(f.genre);
  // Each film of a kind a service has bought this year makes it need the next one less.
  const worth = BAL.digital[f.scope] * BAL.home[f.genre] ** 1.25 * look * clamp(0.45 + (c.crowd - 45) / 28, 0.2, 1.9) * (0.85 + s.market.genre[genreIdx(f.genre)]! * 0.15);
  const alone = DIGITAL_BUYERS.map((_, i) => {
    const u = used(s, i);
    return wants(f, i) && u < 1 ? worth * liking(s, f, i) * pace(s, u) * 0.9 ** (y.genres[i]![g] ?? 0) : 0;
  });
  return DIGITAL_BUYERS.map((b, i) => {
    // Services know who else is in the room. One that would lose the film to a near equal pays more to have it, and one that nobody can match has no reason to.
    const rivals = alone.filter((x, j) => j !== i && x > 0 && x > alone[i]! * D.near && y.spent[j]! + x <= DIGITAL_BUYERS[j]!.budget).length;
    const keen = clamp((Math.max(c.crowd, f.reception!.critics) - D.keen) / 14, 0, 1);
    const price = Math.round((alone[i]! * (1 + Math.min(2, rivals) * D.raise * keen)) / 1000) * 1000;
    return { buyer: i, price: y.spent[i]! + price > b.budget * 1.02 ? 0 : price, years: b.years };
  }).filter((o) => o.price >= 5_000).sort((a, b) => b.price - a.price);
}
/** The best price on offer today for skipping theatres. Zero when nobody wants it. */
export const digitalValue = (s: GameState, f: Film): number => premiereOffers(s, f)[0]?.price ?? 0;

// ---------------------------------------------------------------- after theatres

const W = BAL.ancillary.window;
/**
 * A film people paid to see in theatres can be sold once more: a service buys the exclusive right to show it for a couple of years. The
 * money comes now and replaces part of what the library would have paid slowly. It happens once in a film's life, right after its run.
 */
export function offerWindow(s: GameState, f: Film): void {
  if (f.window || !f.library || f.library.sold || sum(f.gross) < W.gross || f.reception!.audience < W.audience) return;
  const mine = f.studioId === s.playerId;
  // A film people were still going to in its sixth week is one they will look for at home.
  const held = 1 + clamp((legs(f) - 3) / 40, 0, 0.15);
  const offers: DigitalOffer[] = [];
  DIGITAL_BUYERS.forEach((_, i) => {
    const like = liking(s, f, i);
    const u = used(s, i, 'window');
    if (!wants(f, i) || like < 0.92 || u >= 1) return;
    const share = Math.round(clamp(W.share + noiseN(s.seedNum, f.id, 1210, i) * 0.05, 0.2, 0.5) * 100) / 100;
    const price = Math.round((f.library!.total * share * clamp(like * W.premium * pace(s, u), 0.7, 1.3) * held) / 10_000) * 10_000;
    if (price > 0) offers.push({ id: 0, filmId: f.id, buyer: i, kind: 'window', price, years: 2 + (i % 2), share, expires: s.week + W.weeks, status: 'open' });
  });
  if (!offers.length) return;
  if (mine) {
    for (const o of offers) s.digitalOffers.push({ ...o, id: newId(s) });
    return;
  }
  // Rivals take cash now when it is worth more than waiting for it, or when they need it.
  const best = offers.sort((a, b) => b.price / b.share - a.price / a.share)[0]!;
  if (best.price > f.library.total * best.share * 1.02 || s.studios[f.studioId]!.cash < 0) sellWindow(s, f, best);
}
export function sellWindow(s: GameState, f: Film, o: DigitalOffer): void {
  const L = f.library!;
  noteBuy(s, o.buyer, o.price, 'window', f.genre);
  L.total = Math.max(L.paid, Math.round(L.total - L.total * o.share));
  f.window = { buyer: o.buyer, price: o.price, from: s.week, until: s.week + o.years * 52 };
  receive(s, f, o.price, 'ancillary', 'Exclusive digital window');
  // Already at home: the service gets whoever has not seen it yet. Otherwise it is judged once it gets there.
  if (f.home) {
    const before = f.home.pool;
    f.home.pool = Math.round(before * suits(s, f, o.buyer));
    if (before > 0) expectOf(s, f, o.buyer, before);
  }
  s.digitalOffers = s.digitalOffers.filter((x) => x.filmId !== f.id);
  if (sum(f.gross) > 500e6 || f.studioId === s.playerId) news(s, { kind: 'deal', text: `${DIGITAL_BUYERS[o.buyer]!.name} buys ${f.title} for its first ${o.years} years at home.`, filmId: f.id, studioId: f.studioId, weight: f.studioId === s.playerId ? 2 : 1 });
}
export function stepDigital(s: GameState): void {
  s.digitalOffers = s.digitalOffers.filter((o) => o.status === 'open' && o.expires > s.week && s.films[o.filmId]?.library && !s.films[o.filmId]!.library!.sold);
}

// ---------------------------------------------------------------- who watches at home

/** Weeks a film counts as new at home, the share of the votes still to come that arrives each week, and how long a service waits before it judges one. */
export const HOME = { weeks: 16, rate: 0.2, shown: 4, judged: 8 };
/**
 * Who turns up when a film goes straight to a service, and votes. It is the people the service reaches, how many of them like this kind of film, whether they had
 * heard of it, who is in it, and above all whether those who watch it tell others to. What was paid says how prominently it was placed, and little more. The
 * rest is luck within reason, the same however often it is asked.
 */
const TURNOUT = { base: 2300, kind: 1, second: 0.35, word: 0.5, press: 0.5, placed: 0.16, usual: 1e6, luck: 0.6 };
/** How well a film suits the people who are on a service, around 1. */
export function audienceFit(s: GameState, f: Film, i: number): number {
  const b = DIGITAL_BUYERS[i]!;
  const press = clamp((f.reception!.critics - 58) / 42, -1, 1) * b.critics * TURNOUT.press;
  const faces = (castFame(f, s.talent) / 100 - 0.3) * b.names * 0.7;
  return Math.exp(b.genres[genreIdx(f.genre)]! * TURNOUT.kind + (f.genre2 ? b.genres[genreIdx(f.genre2)]! * TURNOUT.second : 0) + press + faces);
}
export function watchers(s: GameState, f: Film, i: number, price: number): number {
  const b = DIGITAL_BUYERS[i]!;
  const known = 0.8 + clamp(f.awareness[0], 0, 1) * 0.9;
  const word = Math.exp((f.reception!.audience - BOND.par) * TURNOUT.word);
  const luck = Math.exp(noiseN(s.seedNum, f.id, 1230, i) * TURNOUT.luck);
  return Math.round(clamp(TURNOUT.base * b.reach * BAL.home[f.genre] * audienceFit(s, f, i) * known * word * placing(price) * luck, 60, 90_000));
}
const placing = (price: number) => clamp((price / TURNOUT.usual) ** TURNOUT.placed, 0.55, 1.6);
/** What a service counts on when it signs: its own usual audience, and more of it the more it pays. */
export const hoped = (i: number, price: number): number => TURNOUT.base * DIGITAL_BUYERS[i]!.reach * clamp((price / TURNOUT.usual) ** 0.3, 0.4, 2.2);
/** Starts the clock on what a service will think of a film it has just bought. Nothing about the sale itself ever changes. */
export function expectOf(s: GameState, f: Film, buyer: number, hope: number): void {
  if (f.home) f.home.due = { buyer, week: s.week + HOME.judged, hope: Math.max(1, Math.round(hope)), from: f.reception!.votes };
}
/** The service has seen enough. It happens once for each sale, when the time is up or the film stops being new, whichever comes first. */
function settleTie(s: GameState, f: Film): void {
  const due = f.home?.due;
  if (!due) return;
  delete f.home!.due;
  // Only part of them have been by now, and a service knows how these things go.
  const usual = 1 - (1 - HOME.rate) ** HOME.judged;
  noteTie(s, f, due.buyer, (f.reception!.votes - due.from) / usual / due.hope);
}
/** The week the public could first see it at home. Null until then. */
export function cameHome(s: GameState, f: Film): number | null {
  const at = f.digitalOnly ? (f.homeWeek ?? null) : f.library && f.release?.weeks.length ? f.library.start : null;
  return at !== null && at <= s.week ? at : null;
}
/** A film reaches homes. People who see it there vote like anybody else, most of them in the first weeks. */
export function arriveHome(s: GameState, f: Film, votes: number): void {
  if (votes < 1) return;
  f.home = { from: s.week, pool: Math.round(votes), votes: [] };
  noteHome(f);
}
function noteHome(f: Film): void {
  const h = f.home!;
  const now = Math.round(h.pool * HOME.rate);
  h.pool -= now;
  h.votes = [...h.votes, now].slice(-HOME.shown);
  f.reception!.votes += now;
  f.reception!.fanVotes += Math.round(now * 0.4);
}
/** How many more votes a film that played in theatres gets from people who waited: more for one people like, or one that few places showed. */
const waiting = (f: Film) => f.reception!.votes * clamp((f.reception!.audience - 4) / 6, 0.05, 0.75) * 0.5;
/** What a service that bought the first years at home adds or takes away: its people suit some films better than others. */
const suits = (s: GameState, f: Film, i: number) => clamp(audienceFit(s, f, i) * Math.exp(noiseN(s.seedNum, f.id, 1230, i) * TURNOUT.luck * 0.6), 0.45, 2.1);
/** A film that played in theatres comes home, on a service of its own if one has bought it. */
function reachHomes(s: GameState, f: Film): void {
  const open = waiting(f);
  const w = f.window && f.window.until > s.week ? f.window.buyer : null;
  arriveHome(s, f, w === null ? open : open * suits(s, f, w));
  if (w !== null) expectOf(s, f, w, usually(f));
}
/** What a service expects of a film theatres have already shown: the share of its audience that usually waits. */
const usually = (f: Film) => f.reception!.votes * 0.2;
/** Once a week: films whose run is over arrive at home, and the ones already there collect votes until they are old news. */
export function stepHome(s: GameState): void {
  for (const f of Object.values(s.films)) {
    if (f.home) {
      if (f.home.from === s.week) continue;
      const old = s.week - f.home.from >= HOME.weeks;
      if (!old) noteHome(f);
      if (f.home.due && (old || s.week >= f.home.due.week)) settleTie(s, f);
      if (old) delete f.home;
    } else if (!f.digitalOnly && !f.archival && f.library?.start === s.week && f.reception?.votes) reachHomes(s, f);
  }
}
