import { BAL } from '../config/balance';
import { DAY_SHAPE_HOLD, DAY_SHAPE_OPENING, SEASON_DEMAND, weekOfYear } from '../config/calendar';
import { GENRE_DEFS, NS } from '../config/genres';
import { GOES_REGION } from '../config/calibration';
import { COUNTRIES_BY_REGION } from '../config/countries';
import { comboDemand, GENRE_DEMAND, THEME_DEMAND, themeRegion } from '../config/demand';
import { CHAINS, CHAINS_BY_REGION, NC, NR, REGIONS } from '../config/regions';
import { SCOPE_DEFS } from '../config/story';
import { THEME_DEFS, themeIndex } from '../config/themes';
import { activeFilms, chainId, news, receive, relValue, rngFor, sum, vec } from '../core';
import { clamp } from '../rng';
import type { Deal, Film, GameState, Release, WeekResult } from '../types';
import { castFame, genreIdx, overlap, reachOf, seasonBoost, segmentAppeal, occasion } from './filmmath';
import { baseAwareness, dealFor, interestFor, metBy, plannedAwareness, eventPower, pitchTilt } from './marketing';
import { driftRatings } from './reception';
import { admit, coreShare } from './audience';
import { holdOf, pleasedBy, satisfaction, turnout } from './response';
import { roomFor } from './room';
import { eventful } from './series';
import { screensIn, screensOf } from './screens';

/** Share of each region's moviegoers in each audience segment. */
export const SEG_SHARE = [0.18, 0.13, 0.16, 0.13, 0.1, 0.16, 0.07, 0.07];

/** Attendance that week: the shared calendar, softened abroad, plus each region's own holidays. */
export const seasonDemand = (week: number, r: number) => 1 + (SEASON_DEMAND[weekOfYear(week) - 1]! - 1) * REGIONS[r]!.seasonality + LOCAL[r]![weekOfYear(week) - 1]!;
const LOCAL = COUNTRIES_BY_REGION.map((list) => Array.from({ length: 52 }, (_, i) => sum(list.map((c) => c.share * sum(c.holidays.map((h) => (i + 1 >= h.from && i + 1 <= h.to ? h.boost : 0)))))));

const themeLevel = (s: GameState, t: string) => s.market.theme[themeIndex[t]!]! * (THEME_DEMAND[t] ?? 1);
type Kind = Pick<Film, 'genre' | 'genre2' | 'theme' | 'theme2'>;
/** How far recent films of the same kind are thinning the audience for the next one. 1 when there have been none. */
export function supplyDrag(s: GameState, f: Kind): number {
  const m = s.market;
  const sat = 1 / (1 + (m.comboLoad[`${f.genre}|${f.theme}`] ?? 0) * BAL.market.comboSaturation + m.genreLoad[genreIdx(f.genre)]! * BAL.market.saturation * 0.35 + m.themeLoad[themeIndex[f.theme]!]! * BAL.market.saturation * 0.6);
  return clamp(sat, 0.55, 1);
}
/** What the market currently thinks of this kind of film: genre, theme and the specific combination. */
export function marketHeat(s: GameState, f: Kind, drag = supplyDrag(s, f)): number {
  const m = s.market;
  const g = genreIdx(f.genre);
  const gd = f.genre2 ? m.genre[g]! * 0.75 + m.genre[genreIdx(f.genre2)]! * 0.25 : m.genre[g]!;
  const td = themeLevel(s, f.theme) * (f.theme2 ? 0.8 + themeLevel(s, f.theme2) * 0.2 : 1);
  const heat = 1 + (m.comboHeat[`${f.genre}|${f.theme}`] ?? 0);
  const base = f.genre2 ? GENRE_DEMAND[f.genre] * 0.75 + GENRE_DEMAND[f.genre2] * 0.25 : GENRE_DEMAND[f.genre];
  return base * comboDemand(f.genre, f.theme) * gd * (0.4 + td * 0.6) * drag * heat;
}

/**
 * How much people in a region would like a film of this kind, whatever they have lately been given. About 1 for an ordinary idea. This is what makes a gap
 * in the market worth filling: nobody waits for a film they do not want.
 */
export const latent = (s: GameState, f: Kind, r: number): number => (marketHeat(s, f, 1) * themeRegion(f.theme, r) * s.market.taste[r]![genreIdx(f.genre)]!) / 1.22;

/** Everyone in a region who would enjoy this film, by segment, if they all knew and cared. */
export function audienceCeiling(s: GameState, f: Film, r: number, seg = segmentAppeal(f)): number[] {
  const reg = REGIONS[r]!;
  const g = genreIdx(f.genre);
  const th = THEME_DEFS[f.theme]!;
  // Money the story could use makes a mid-size film play to more people, and further from home.
  const more = reachOf(f);
  const travel = reg.domestic ? 1 : GENRE_DEFS[f.genre].travel * (th.travel ?? 1) * (f.format === 'animation' ? 1.12 : 1) * (SCOPE_DEFS[f.scope].event * 0.45 + 0.52 + more * BAL.marketing.scale.travel);
  const home = f.origin ? (f.origin === r ? 1.45 : r === 0 ? 0.72 : 0.9) : 1;
  const k = reg.population * SCOPE_DEFS[f.scope].breadth * (1 + more * BAL.marketing.scale.breadth) * home * themeRegion(f.theme, r) * s.market.taste[r]![g]! * GOES_REGION[r]! * marketHeat(s, f) * travel * (1 + eventful(s, f) * BAL.franchise.event.crowd);
  const out = seg.map((x, i) => k * SEG_SHARE[i]! * Math.min(1, x));
  const room = roomFor(s, f, r, seg, sum(out));
  return room === 1 ? out : out.map((x) => x * room);
}

/** Rough lifetime tickets per region for a planned release. The same estimate is used by distributors, circuits, AI studios and the player's advisor. */
export function forecast(s: GameState, f: Film, week: number, opts: { awareness?: number[]; interest?: number[]; screens?: number[] } = {}): { opening: number[]; total: number[] } {
  const seg = segmentAppeal(f);
  const opening: number[] = [];
  const total: number[] = [];
  const crowd = f.craft ? (f.craft.crowd * 0.5 + (f.reception ? 40 + f.reception.critics * 0.35 : 60) * 0.5 - 60) / 10 : 0;
  for (let r = 0; r < NR; r++) {
    const aware = opts.awareness?.[r] ?? (f.campaign ? Math.max(f.awareness[r]!, plannedAwareness(s, f, f.campaign, r)) : f.awareness[r]!);
    const rush = GENRE_DEFS[f.genre].rush * known(aware) * nights(f);
    const want = opts.interest?.[r] ?? f.interest[r]!;
    const pool = sum(audienceCeiling(s, f, r, seg)) * aware * want;
    const season = seasonDemand(week, r) * seasonBoost(f, week);
    // What the pool would sell with every seat in reach, trimmed for the competition a film usually meets.
    const wants = pool * Math.min(0.8, BAL.boxOffice.hazard * rush * season) * BAL.boxOffice.forecastTrim;
    // A film big enough to fill the week also runs into its own limits: people only go to the movies so often.
    const crowded = (x: number) => { const all = REGIONS[r]!.weeklyOccasions * season; return x / (1 + (x * BAL.boxOffice.forecastSelf * alone(occasionOf(x / all, 0.8))) / all); };
    const full = crowded(wants * s.market.hindsight);
    // Without a booking, assume about as many screens as a good week would fill. Circuits plan for the week they hope for, because an
    // empty seat costs them less than a queue sent home.
    const ideal = Math.min(REGIONS[r]!.screens * BAL.exhibition.maxShare, crowded(wants) / 7 / BAL.exhibition.openingTickets);
    const start = Math.min(opts.screens ? opts.screens[r]! : ideal, formatCap(f, r));
    const seats = start * 7 * BAL.exhibition.maxTicketsPerDay * 0.8;
    const o = Math.min(full * screenAccess(start, r), f.releaseType === 'wide' ? Infinity : seats);
    opening.push(o);
    const legs = clamp(2.6 + crowd * 0.8, 1.4, 5.6) / rush;
    // A platform release earns its screens later, if the reviews hold up. A limited one is given more only as its theatres fill, so just a part of what it might grow to is counted.
    const wider = full * screenAccess(ideal, r) * legs * clamp(0.85 + (Math.max(f.reception?.critics ?? 55, (f.craft?.crowd ?? 50) + 6) - 75) / 45, 0.35, 1.3);
    if (f.releaseType === 'platform') total.push(Math.max(o * legs, wider * BAL.planning.build));
    else if (f.releaseType === 'event') total.push(o * Math.min(1.45, legs));
    else total.push(f.releaseType === 'limited' ? o * legs * 1.25 + Math.max(0, wider - o * legs * 1.25) * 0.25 : o * legs);
  }
  return { opening, total };
}
/**
 * The trade compares every opening with what was expected of it and leans its next guesses that way. One film barely moves it. A few
 * years of crowded calendars teach everybody, the player's advisors included, to expect less.
 */
export function learnFrom(s: GameState, f: Film): void {
  const L = BAL.boxOffice.learn;
  const got = sum(f.release!.weeks[0]!.gross);
  if (f.releaseType === 'platform' || f.expected < 1e5) return;
  s.market.hindsight = Math.round(clamp(s.market.hindsight * clamp(got / f.expected, 0.4, 2.2) ** L.rate, L.min, L.max) * 10_000) / 10_000;
}
/** The week a film reaches a region: with everybody else, or later if the studio holds it back or somebody buys it there after it opened. */
export const opensAt = (rel: Release, r: number): number => rel.joined[r] ?? rel.week + (rel.wait[r] ?? 0);
/** A few nights only gets people out the same week who would otherwise have put it off. It works for an occasion and does little for a film that is not one. */
const nights = (f: Film) => (f.releaseType === 'event' ? 1 + BAL.formats.eventRush * occasion(f) : 1);
/** Most screens a release plan opens on in a region. */
export const formatCap = (f: Pick<Film, 'releaseType' | 'scope'>, r: number): number => (f.releaseType === 'wide' ? Infinity : Math.max(BAL.exhibition.minScreens, Math.round(REGIONS[r]!.screens * BAL.formats[f.releaseType][f.scope])));
/** A film everybody has heard of is seen at once by the people who want it. One they have not is found slowly. */
const known = (aware: number) => 1 + BAL.boxOffice.event * clamp((aware - 0.35) / 0.5, 0, 1);
/**
 * How far a film is the event of its week in a region, 0 to 1. It takes a crowd that is large against everybody who goes to the movies that week, and most
 * of the week's attention: `lead` is its part of what people want to see, with bigger films counting for more. Two big films in one week share it, and a
 * large budget with an ordinary crowd has none.
 */
const occasionOf = (size: number, lead: number): number => clamp((size - BAL.boxOffice.occasion.from) / BAL.boxOffice.occasion.over, 0, 1) * lead;
/** How much a film crowds itself. There are only so many evenings in a week, so a film that is merely large runs into its own size. An event gets people out who would have stayed at home, up to a limit. */
const alone = (event: number) => BAL.boxOffice.occasion.self * (1 - BAL.boxOffice.occasion.out * event);
/** Fraction of willing viewers with a convenient showing. */
export const screenAccess = (screens: number, r: number) => 1 - Math.exp(-Math.sqrt(screens / (REGIONS[r]!.screens * BAL.boxOffice.accessK)));

// ---------------------------------------------------------------- circuits: who gets which screens

/** The minimum a film is contractually owed by a circuit in a week. */
export function commitment(f: Film, chain: number, week: number): number {
  const rel = f.release!;
  const b = rel.bookings.find((x) => x.region === CHAINS[chain]!.region);
  if (!b || b.closed || week < opensAt(rel, CHAINS[chain]!.region) || week >= b.until) return 0;
  const p = rel.promised[chain] ?? 0;
  if (week === b.fullWeek) return p;
  // Rounded up in every circuit, so the region never falls below the minimum it agreed to.
  return Math.ceil(Math.min(p, (p * b.floor) / Math.max(1, b.base)) - 1e-9);
}
export function circuitRoom(s: GameState, chain: number, week: number, weeks: number, ignore?: number, booked = bookedFilms(s, CHAINS[chain]!.region)): number {
  let worst = 0;
  for (let w = week; w < week + weeks; w++) {
    let t = 0;
    for (const f of booked) if (f.id !== ignore) t += commitment(f, chain, w);
    if (t > worst) worst = t;
  }
  return Math.max(0, screensOf(s, chain) - worst);
}
const bookedFilms = (s: GameState, r: number): Film[] => activeFilms(s).filter((f) => f.release?.bookings.some((b) => b.region === r && !b.closed));
/** How a circuit feels about a film beyond the numbers. */
export function circuitTaste(s: GameState, f: Film, chain: number): number {
  const c = CHAINS[chain]!;
  const art = clamp(((f.reception?.critics ?? 50) - 55) / 40, -0.5, 1) * 0.6 + (['drama', 'documentary'].includes(f.genre) ? 0.35 : 0) + (f.scope === 'contained' ? 0.25 : f.scope === 'epic' ? -0.35 : 0);
  return clamp(1 + (c.specialty - 0.2) * art + relValue(s, f.studioId, chainId(chain)) / 400, 0.4, 1.9);
}
/** Splits a region's screen order among its circuits, honouring inventory and the per-film cap. */
export function splitAcrossCircuits(s: GameState, f: Film, r: number, screens: number, week: number, weeks: number): number[] {
  const chains = CHAINS_BY_REGION[r]!;
  const out: number[] = [];
  const booked = bookedFilms(s, r);
  const kept = f.stage === 'released' ? 0 : BAL.exhibition.holdover;
  const cap = chains.map((c) => Math.min(Math.max(0, circuitRoom(s, c, week, weeks, f.id, booked) - Math.ceil(screensOf(s, c) * kept)), Math.floor(screensOf(s, c) * BAL.exhibition.maxShare)));
  const w = chains.map((c) => screensOf(s, c) * circuitTaste(s, f, c) ** 2);
  let left = Math.min(Math.round(screens), sum(cap));
  const got = chains.map(() => 0);
  for (let pass = 0; pass < 4 && left > 0.5; pass++) {
    const open = chains.map((_, i) => (got[i]! < cap[i]! ? w[i]! : 0));
    const t = sum(open);
    if (!t) break;
    const round = left;
    chains.forEach((_, i) => {
      const add = Math.min(cap[i]! - got[i]!, (round * open[i]!) / t);
      got[i]! += add;
      left -= add;
    });
  }
  // Whole screens that add up to exactly what was ordered, or to everything there is.
  chains.forEach((_, i) => out.push(Math.floor(got[i]! + 1e-9)));
  let short = Math.round(Math.min(screens, sum(cap))) - sum(out);
  for (const i of chains.map((_, k) => k).sort((x, y) => got[y]! - out[y]! - (got[x]! - out[x]!) || x - y)) {
    const add = Math.min(short, cap[i]! - out[i]!);
    if (add <= 0) continue;
    const take = Math.min(add, 1);
    out[i]! += take;
    short -= take;
  }
  for (let i = 0; i < out.length && short > 0; i++) {
    const add = Math.min(short, cap[i]! - out[i]!);
    out[i]! += add;
    short -= add;
  }
  return out;
}

/** Sets every circuit's screens for the week. Contracts first, then whoever is earning. */
export function allocateScreens(s: GameState, running: Film[]): void {
  const E = BAL.exhibition;
  for (let c = 0; c < NC; c++) {
    const { region } = CHAINS[c]!;
    const inventory = screensOf(s, c);
    const all = screensIn(s, region);
    const cap = Math.floor(inventory * E.maxShare);
    const want: number[] = [];
    const owed: number[] = [];
    let owedTotal = 0;
    let wantTotal = 0;
    for (const f of running) {
      const rel = f.release!;
      const b = rel.bookings.find((x) => x.region === region);
      if (!b || b.closed || s.week < opensAt(rel, region)) {
        want.push(0);
        owed.push(0);
        continue;
      }
      const base = commitment(f, c, s.week);
      let extra = 0;
      if (s.week > b.fullWeek) {
        const last = rel.weeks[rel.weeks.length - 1];
        const lastScreens = last?.screens[region] ?? 0;
        // Circuits schedule next week from this week's tickets and a cautious view of the hold.
        const talk = rel.swell[region]!;
        const trend = holdOf(f, region);
        const daily = ((last?.tickets[region] ?? 0) / 7) * trend + (rel.unserved / 7) * (region === 0 ? 0.5 : 0);
        const share = lastScreens > 0 ? (rel.chainScreens[c]! + 0.15 * (inventory / all) * lastScreens) / (lastScreens * 1.15) : inventory / all;
        const perScreen = lastScreens > 0 ? (last!.tickets[region]! / 7 / lastScreens) * trend : 0;
        // Growth is limited by how fast prints and bookings can move.
        const hot = perScreen > E.targetTickets * 1.15;
        // A slow release that has gone wider is booked like any other. Until then circuits only add a theatre here and there.
        const plan = f.releaseType === 'platform' && rel.build ? (rel.build.stage === 'wider' ? 'wide' : 'limited') : f.releaseType;
        const growth = (hot ? E.growth.full[plan] + (E.growth.loved[plan] - E.growth.full[plan]) * clamp((perScreen / E.targetTickets - 1.15) / 0.9, 0, 1) : E.growth.base[plan]) * (1 + Math.max(0, talk) * BAL.response.screens);
        const ideal = Math.min((daily / E.targetTickets) * share * circuitTaste(s, f, c), Math.max(12, rel.chainScreens[c]! * growth));
        extra = Math.max(0, Math.min(cap, ideal) - base);
      }
      want.push(extra);
      owed.push(base);
      owedTotal += base;
      wantTotal += extra;
    }
    const room = Math.max(0, inventory - owedTotal);
    // In a crowded week everyone gets less than they asked for. In a quiet one an empty screen earns nothing, so what is playing spreads out.
    const k = wantTotal > 0 ? Math.min(E.spread, room / wantTotal) : 1;
    running.forEach((f, i) => {
      f.release!.chainScreens[c] = Math.floor(owed[i]! + (k > 1 ? Math.min(want[i]! * k, Math.max(want[i]!, cap - owed[i]!)) : want[i]! * k));
    });
  }
}

// ---------------------------------------------------------------- the week at the movies

export function openPools(s: GameState, f: Film): void {
  f.release!.pool = REGIONS.map((_, r) => openPool(s, f, r));
}
/** The people in one region who know the film and mean to go, by segment. How it was sold decides which of them. */
export function openPool(s: GameState, f: Film, r: number, sold = true): number[] {
  const seg = segmentAppeal(f);
  const c = sold ? f.campaign : null;
  const tilt = c && c.budget > 0 ? pitchTilt(seg, c.angle) : null;
  const met = c && c.spent > 0 ? metBy(f, c) : null;
  // Only the part of what people know that was paid for depends on where the advertising ran.
  const paid = met ? clamp(1 - baseAwareness(s, f, r) / Math.max(1e-6, f.awareness[r]!), 0, 1) * BAL.marketing.meets : 0;
  const came = turnout(s, f, r);
  return audienceCeiling(s, f, r, seg).map((x, i) => Math.round(x * Math.min(0.97, f.awareness[r]! * (met ? 1 + paid * (met[i]! - 1) : 1)) * came * Math.min(0.85, f.interest[r]! * (tilt ? tilt[i]! : 1))));
}

interface Entry {
  f: Film;
  seg: number[];
  tag: { seg: number[]; genre: string; genre2: string | null; theme: string; theme2: string | null };
  age: number;
}

/** Talk around a film against what is usual by opening. */
const heat = (f: Film, r: number) => (f.campaign ? f.campaign.momentum[r]! - BAL.marketing.momentum.usual : 0);

/**
 * A territory the studio held back gets the film. What people there already knew has faded a little, and what they have heard since counts: a success
 * arrives as one, and so does a film everybody has been warned about.
 */
function arrive(s: GameState, f: Film, r: number): void {
  const rel = f.release!;
  const talk = Math.max(...rel.swell);
  const sour = Math.min(...rel.swell.filter((_, i) => rel.weeks.some((w) => w.tickets[i]! > 0)), 0);
  const news = talk > 0.1 ? Math.max(...f.awareness) * clamp(0.1 + talk * 0.25, 0, 0.4) : 0;
  f.awareness[r] = clamp(1 - (1 - f.awareness[r]! * 0.985 ** (s.week - rel.week)) * (1 - news), 0, 0.97);
  f.interest[r] = clamp(interestFor(s, f, r) * (1 + clamp(talk, 0, 1.5) * 0.16 + sour * 0.35), 0.02, 0.72);
  rel.pool[r] = openPool(s, f, r);
}
export function runBoxOffice(s: GameState): Film[] {
  const B = BAL.boxOffice;
  const P = BAL.response;
  const rng = rngFor(s, 'market');
  const running = activeFilms(s).filter((f) => f.stage === 'released');
  if (!running.length) return running;
  for (const f of running) for (const r in f.release!.wait) if (f.release!.joined[r] === s.week && s.week > f.release!.week) arrive(s, f, Number(r));
  allocateScreens(s, running);
  const list: Entry[] = running.map((f) => {
    const seg = segmentAppeal(f);
    return { f, seg, tag: { seg, genre: f.genre, genre2: f.genre2, theme: f.theme, theme2: f.theme2 }, age: s.week - f.release!.week };
  });
  const n = list.length;
  const near: number[][] = list.map((a, i) => list.map((b, j) => (i === j ? 1 : B.crossBase + B.crossOverlap * overlap(a.tag, b.tag))));
  const results: WeekResult[] = list.map(() => ({ week: s.week, gross: vec(), screens: vec(), tickets: vec(), rank: 0 }));
  const dailyDom: number[][] = list.map(() => [0, 0, 0, 0, 0, 0, 0]);
  const unserved = list.map(() => 0);

  for (let r = 0; r < NR; r++) {
    const reg = REGIONS[r]!;
    const season = seasonDemand(s.week, r);
    const chains = CHAINS_BY_REGION[r]!;
    const screens = list.map((e) => sum(chains.map((c) => e.f.release!.chainScreens[c]!)));
    // Demand each film would draw with the market to itself.
    const raw: number[][] = list.map((e, i) => {
      if (!screens[i]) return new Array<number>(NS).fill(0);
      const g = GENRE_DEFS[e.f.genre];
      const h = Math.min(0.88, B.hazard * (s.week === opensAt(e.f.release!, r) ? g.rush * nights(e.f) * (e.f.franchiseId ? 1.1 : 1) * (1 + (castFame(e.f, s.talent, r) / 100) * BAL.marketing.star.rush) * known(e.f.awareness[r]!) * (1 + heat(e.f, r) * BAL.marketing.momentum.rush) : 1) * season * seasonBoost(e.f, s.week));
      const luck = Math.exp(rng.normal(0, B.noise * (e.age === 0 ? 1.35 : 0.6)));
      const access = screenAccess(screens[i]!, r);
      return e.f.release!.pool[r]!.map((p) => p * h * luck * access);
    });
    // Finite moviegoing occasions per segment, shared by everything playing. This is the only competition penalty for attention: films that want the
    // same people count heavily against each other, and films that do not hardly at all. What they take from each other in theatres is settled where
    // screens are given out. Whoever cannot be served stays in the pool and may come another week.
    const demand = list.map(() => 0);
    const draws = raw.map(sum);
    const attention = sum(draws.map((x) => x * x)) || 1;
    const event = draws.map((x) => occasionOf(x / (reg.weeklyOccasions * season), (x * x) / attention));
    // Part of an event's crowd would not have gone to anything else, so it is not missing from the other films either.
    const taken = event.map((x) => 1 - B.occasion.extra * x);
    const bySeg: number[][] = list.map(() => new Array<number>(NS).fill(0));
    for (let g = 0; g < NS; g++) {
      const N = reg.weeklyOccasions * SEG_SHARE[g]! * season;
      for (let i = 0; i < n; i++) {
        const d = raw[i]![g]!;
        if (d <= 0) continue;
        let crowd = 0;
        for (let j = 0; j < n; j++) crowd += (i === j ? alone(event[i]!) : near[i]![j]! * taken[j]!) * raw[j]![g]!;
        const served = d / (1 + crowd / N);
        bySeg[i]![g] = served;
        demand[i]! += served;
      }
    }
    const tickets = list.map(() => 0);
    const verdict = list.map((e) => satisfaction(e.f) * 0.055);
    for (let day = 0; day < 7; day++) {
      const want = list.map((e, i) => {
        if (!demand[i]) return 0;
        const shape = e.age === 0 ? DAY_SHAPE_OPENING[day]! : DAY_SHAPE_HOLD[day]!;
        // Word reaches weekend audiences by Saturday morning.
        const word = e.age === 0 && day > 0 ? 1 + verdict[i]! * Math.min(3, day) : 1;
        return demand[i]! * shape * word * Math.max(0.6, rng.normal(1, B.dayNoise));
      });
      const cap = screens.map((x) => x * BAL.exhibition.maxTicketsPerDay);
      const sold = want.map((x, i) => Math.min(x, cap[i]!));
      for (let i = 0; i < n; i++) {
        const over = want[i]! - sold[i]!;
        if (over <= 1) continue;
        unserved[i]! += over;
        // Some people turned away see something else instead.
        const slack = sold.map((x, j) => (j === i ? 0 : Math.min(cap[j]! - x, x) * (0.28 + near[i]![j]!)));
        const t = sum(slack);
        if (t <= 0) continue;
        const spill = Math.min(over * B.spill, t * 0.6);
        for (let j = 0; j < n; j++) if (slack[j]) sold[j]! = Math.min(cap[j]!, sold[j]! + (spill * slack[j]!) / t);
      }
      for (let i = 0; i < n; i++) {
        const whole = Math.floor(sold[i]!);
        tickets[i]! += whole;
        if (r === 0) dailyDom[i]![day] = whole * reg.ticketPrice;
      }
    }
    for (let i = 0; i < n; i++) {
      const e = list[i]!;
      const res = results[i]!;
      res.tickets[r] = tickets[i]!;
      res.gross[r] = tickets[i]! * reg.ticketPrice;
      res.screens[r] = screens[i]!;
      if (s.week < opensAt(e.f.release!, r)) continue;
      const pool = e.f.release!.pool[r]!;
      const crowd = e.f.reception!.crowd;
      const ceiling = audienceCeiling(s, e.f, r, e.seg);
      const power = eventPower(e.f);
      const been = e.f.release!.weeks.reduce((a, w) => a + w.tickets[r]!, 0) + tickets[i]!;
      // Talk finds new people only while there are any. A small story runs out of them sooner than a spectacle does.
      const swell = Math.min(e.f.release!.swell[r]!, e.f.release!.swell[r]! * clamp(1 - been / (reg.population * P.everyone[e.f.scope]), 0, 1));
      const mood = swell > 0 ? 1 + swell * P.talk : 1 + swell * P.cold;
      const talk = mood * (1 + heat(e.f, r) * BAL.marketing.momentum.talk) * (1 + power * BAL.marketing.event.talk) * B.wom * (1 + clamp(e.f.reception!.critics - 80, 0, 20) / 90) * (1 + B.discovery * (1 - e.f.awareness[r]!) ** 2);
      // People wait for a film that has not reached their town yet, as long as they keep hearing it is good.
      const patient = Math.max(e.f.releaseType === 'platform' && e.age < 10 ? clamp((e.f.reception!.critics - 45) / 40, 0, 1) : 0, e.age < 18 ? clamp(swell * 1.4, 0, 1) * B.loved.wait : 0);
      const waiting = (1 - screenAccess(screens[i]!, r)) * patient;
      const cool = (pleased: number) => clamp(B.loved.stay + pleased * B.loved.keep + power * BAL.marketing.event.hold + (swell > 0 ? swell * P.keep : swell * P.drop), 0.3, 0.94) * (1 - waiting) + 0.95 * waiting;
      const by = bySeg[i]!;
      const tot = sum(by) || 1;
      if (crowd) admit(crowd, tickets[i]!, by);
      // Whoever went tells people like themselves, and some who are not. Only those the film has something for, and who have not been, can be won over.
      const kept = crowd ? crowd.saw : ceiling;
      const all = sum(kept) || 1;
      const said = by.map((x, g) => ((tickets[i]! * x) / tot) * talk * Math.exp(pleasedBy(e.f, g) * B.loved.talk));
      const abroad = sum(said) * BAL.audience.cross;
      const open = sum(ceiling) || 1;
      for (let g = 0; g < NS; g++) {
        const saw = (tickets[i]! * by[g]!) / tot;
        const left = Math.max(0, pool[g]! - saw) * cool(pleasedBy(e.f, g));
        const untouched = Math.max(0, 1 - (been * 1.15 * kept[g]!) / all / Math.max(1, ceiling[g]! * (0.55 + B.loved.reach + Math.max(0, swell) * P.reach)));
        pool[g] = Math.round(left + (said[g]! * (1 - BAL.audience.cross) + (abroad * ceiling[g]!) / open) * untouched);
      }
      // Every viewer tells people. That is how a film nobody advertised becomes one everybody has heard of.
      const told = clamp((sum(said) * B.spreads * (1 + Math.max(0, swell) * P.told)) / (reg.population * 0.5), 0, 0.2);
      e.f.awareness[r] = Math.round(Math.min(0.97, e.f.awareness[r]! + (1 - e.f.awareness[r]!) * told) * 1e5) / 1e5;
    }
  }

  const order = list.map((_, i) => i).sort((a, b) => sum(results[b]!.gross) - sum(results[a]!.gross));
  order.forEach((i, k) => (results[i]!.rank = k + 1));
  list.forEach((e, i) => {
    const rel = e.f.release!;
    const res = results[i]!;
    rel.weeks.push(res);
    rel.unserved = Math.round(unserved[i]!);
    rel.daily.push(...dailyDom[i]!);
    if (e.age === 0) {
      rel.openingDay = dailyDom[i]![0]!;
      rel.openingWeekend = dailyDom[i]![0]! + dailyDom[i]![1]! + dailyDom[i]![2]!;
    }
    for (let r = 0; r < NR; r++) e.f.gross[r]! += res.gross[r]!;
    e.f.tickets += sum(res.tickets);
    const rec = e.f.reception!;
    const seen = sum(res.tickets);
    rec.votes += Math.round(seen * 0.004 + Math.sqrt(seen) * 0.4);
    rec.fanVotes += Math.round(seen * 0.0012 + Math.sqrt(seen) * 0.3);
    if (e.age === 0 && rec.crowd) rec.crowd.core = Math.round(coreShare(e.f, rec.crowd.saw) * 1000) / 1000;
    driftRatings(s, e.f, e.age, rng);
    settle(s, e.f, res);
  });
  return running;
}

/** Splits the week's gross along the contracts. The only place theatrical money moves. */
export function settle(s: GameState, f: Film, res: WeekResult): void {
  const rel = f.release!;
  const deals = new Set<Deal>();
  let own = 0;
  for (let r = 0; r < NR; r++) {
    const b = rel.bookings.find((x) => x.region === r);
    if (!b || !res.gross[r]) continue;
    const receipts = res.gross[r]! * b.share;
    const deal = dealFor(f, r);
    if (deal) {
      deal.receipts += receipts;
      s.distributors[deal.distributorId]!.cash += receipts;
      deals.add(deal);
    } else own += receipts;
  }
  for (const d of deals) payProducer(s, f, d);
  if (own > 0) receive(s, f, own, 'theatrical', 'Theatrical receipts');
}
/**
 * Producer's entitlement under a distribution contract, cumulative: receipts, less fee, less recoupable marketing.
 * During the run the distributor holds back its whole committed campaign; at the end only what it really spent.
 */
export const entitlement = (d: Deal, final = false) => Math.max(d.minimumGuarantee, d.receipts * (1 - d.feePct) - (final ? d.marketingSpent : Math.max(d.marketing, d.marketingSpent)) * d.recoupPct, 0);
export function payProducer(s: GameState, f: Film, d: Deal, final = false): void {
  // The larger guarantee is the same advance grown, so it is still paid only against what the film would have earned its producer anyway.
  if (d.raise && d.minimumGuarantee < d.raise.to && sum(d.regions.map((r) => f.gross[r]!)) >= d.raise.gross) {
    d.minimumGuarantee = d.raise.to;
    if (f.studioId === s.playerId) news(s, { kind: 'deal', text: `${f.title} has taken $${Math.round(d.raise.gross / 1e5) / 10}M for ${s.distributors[d.distributorId]!.name}, which raises its guarantee.`, filmId: f.id, studioId: f.studioId, weight: 2 });
  }
  const due = Math.floor(entitlement(d, final) - d.paidToProducer);
  if (due <= 0) return;
  d.paidToProducer += due;
  s.distributors[d.distributorId]!.cash -= due;
  receive(s, f, due, 'theatrical', 'Producer receipts');
}
