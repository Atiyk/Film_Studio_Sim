import { familiarName, familiarPull } from './adaptation';
import { festivalWord } from './festivals';
import { trustIn } from './trust';
import { BAL } from '../config/balance';
import { GENRE_DEFS, NS } from '../config/genres';
import { ANGLE_IDS, ANGLE_SEG, CHANNELS, CHANNEL_IDS, PRIORITY_IDS, split } from '../config/marketing';
import { NR, REGIONS, type RegionVec } from '../config/regions';
import { SCOPE_DEFS, TONE_DEFS } from '../config/story';
import { relValue, sum, vec } from '../core';
import { leftToSpend, payAds } from './approval';
import { clamp, logistic, noiseN } from '../rng';
import type { Angle, Campaign, Channel, Deal, Film, GameState, Split } from '../types';
import { audienceCeiling, SEG_SHARE } from './boxoffice';
import { effect } from './departments';
import { crossPull, inherits, seriesPull } from './series';
import { breadthOf } from './audience';
import { resonance, satisfaction } from './response';
import { partnerEdge } from './specialty';
import { sated } from './room';
import { castFame, genreIdx, productionNeeds, onScreen, reachOf, segmentAppeal, spectacleOf, weekMemo, occasion } from './filmmath';

// ---------------------------------------------------------------- positioning

/** How well a pitch matches the film, 0..1. High matches persuade; low ones persuade falsely. */
export function angleFit(s: GameState, f: Film, a: Angle): number {
  const g = GENRE_DEFS[f.genre].angles;
  const g2 = f.genre2 ? GENRE_DEFS[f.genre2].angles : [];
  let fit = g[0] === a ? 0.8 : g.includes(a) ? 0.62 : g2.includes(a) ? 0.5 : 0.18;
  if (TONE_DEFS[f.tone].angle === a) fit += 0.15;
  const themes = [f.theme, f.theme2];
  if (a === 'romance') fit = Math.max(fit, themes.includes('romance') ? 0.95 : themes.includes('marriage') ? 0.7 : 0.15);
  if (a === 'spectacle') fit = f.scope === 'epic' ? Math.max(fit, 0.85) : f.scope === 'contained' ? 0.15 : fit;
  if (a === 'star') fit = clamp(castFame(f, s.talent) / 72, 0.1, 1);
  if (a === 'acclaim') fit = f.reception ? clamp((f.reception.critics - 45) / 45, 0, 1) : 0.3;
  if (a === 'franchise') fit = f.franchiseId ? clamp(0.4 + (s.franchises[f.franchiseId]?.popularity ?? 0) / 120, 0, 1) : 0;
  if (a === 'action') fit = Math.max(fit, themes.some((t) => ['superhero', 'war', 'revenge', 'heist', 'espionage'].includes(t ?? '')) ? 0.65 : 0);
  if (a === 'humor' && f.genre !== 'comedy' && f.genre2 !== 'comedy') fit = Math.min(fit, 0.35);
  return clamp(fit, 0, 1);
}
/** Pitches audiences respond to regardless of whether they are true. */
const LURE: Record<Angle, number> = { humor: 0.3, action: 0.34, romance: 0.2, emotion: 0.16, suspense: 0.24, star: 0.3, spectacle: 0.36, acclaim: 0.14, franchise: 0.3 };
export const anglePull = (s: GameState, f: Film, a: Angle) => LURE[a] * 0.9 + angleFit(s, f, a) * 0.42 - 0.3;
export const angleMismatch = (s: GameState, f: Film, a: Angle): number => {
  const fit = angleFit(s, f, a);
  if (a === 'franchise') return f.franchiseId ? 0 : 1;
  // Nobody is fooled for long by a name they do not know, or by reviews they can read. They were told something that is not there, and it counts for less than the wrong kind of film.
  if (a === 'star') return (clamp(0.35 - fit, 0, 0.35) / 0.35) * 0.45;
  if (a === 'acclaim') return f.reception ? (clamp(0.35 - fit, 0, 0.35) / 0.35) * 0.6 : 0;
  return clamp(0.62 - fit, 0, 0.62) / 0.62;
};
/**
 * Whether the finished film keeps the promise its campaign made, about -1 to 0.7. Judged on the thing that was promised: laughs on the
 * playing, spectacle on what is on the screen, a star on the star. Audiences answer it on opening night, and nobody is told before.
 */
export function promiseKept(f: Film, a: Angle): number {
  const c = f.craft;
  if (!c) return 0;
  const leads = f.characters.filter((x) => x.importance === 'lead' && x.perf !== undefined);
  const lead = leads.length ? Math.max(...leads.map((x) => x.perf!)) : c.cast;
  const value = { humor: c.crowd * 0.6 + c.cast * 0.4, action: c.production * 0.5 + c.direction * 0.3 + c.crowd * 0.2, romance: c.cast * 0.7 + c.script * 0.3, emotion: c.script * 0.5 + c.cast * 0.5, suspense: c.direction * 0.6 + c.script * 0.4, star: lead, spectacle: c.production * 0.7 + c.post * 0.3, acclaim: c.total, franchise: c.crowd }[a];
  return clamp((value - 62) / 22, -1, 0.7);
}
/** Who a pitch speaks to. The same film sold two ways fills the same number of seats with different people. */
export function pitchTilt(seg: number[], a: Angle): number[] {
  const t = ANGLE_SEG[a];
  const w = seg.map((x, i) => SEG_SHARE[i]! * Math.min(1, x));
  const mean = sum(w.map((x, i) => x * t[i]!)) / (sum(w) || 1);
  return t.map((x) => x / mean);
}
export function bestAngle(s: GameState, f: Film): Angle {
  let best: Angle = 'emotion';
  let v = -9;
  for (const a of ANGLE_IDS) {
    if (a === 'franchise' && !f.franchiseId) continue;
    const x = anglePull(s, f, a) - angleMismatch(s, f, a) * 0.5;
    if (x > v) [v, best] = [x, a];
  }
  return best;
}

// ---------------------------------------------------------------- channels

/** Willingness and ability of the cast to sell the film, 0..~1.6. */
export function promoPower(s: GameState, f: Film): number {
  let p = 0;
  for (const c of f.characters) {
    if (c.actorId === null || c.importance === 'minor') continue;
    const t = s.talent[c.actorId]!;
    const k = c.importance === 'lead' ? 1 : 0.4;
    const temper = t.traits.includes('outgoing') ? 1.3 : t.traits.includes('private') ? 0.55 : 1;
    const mood = 1 + clamp(relValue(s, t.id, f.studioId) / 160 + f.environment * 0.2, -0.4, 0.4);
    p += k * temper * mood * (t.fame / 100) * (0.5 + t.skills[1] / 130) * (0.6 + t.reputation / 200);
  }
  return Math.min(1.6, p);
}
export function channelEffect(s: GameState, f: Film, ch: Channel): number {
  if (!weekMemo.on || f.screened === null) return rawChannelEffect(s, f, ch);
  const key = `${f.id}${ch}`;
  let v = weekMemo.channel.get(key);
  if (v === undefined) weekMemo.channel.set(key, (v = rawChannelEffect(s, f, ch)));
  return v;
}
function rawChannelEffect(s: GameState, f: Film, ch: Channel): number {
  const seg = segmentAppeal(f);
  const reach = CHANNELS[ch].seg;
  let e = 0;
  let w = 0;
  for (let i = 0; i < NS; i++) {
    e += seg[i]! * reach[i]!;
    w += seg[i]!;
  }
  e /= w;
  if (ch === 'press') e *= 0.55 + (f.reception ? f.reception.critics / 100 : 0.5) * 0.8;
  if (ch === 'talent') e *= 0.35 + promoPower(s, f) * 0.9;
  if (ch === 'previews') e *= clamp(0.4 + ((f.craft?.crowd ?? 55) - 48) / 22, 0.3, 1.5);
  return e;
}
/** North American dollars of effective reach bought by a weekly spend across the mix. Each channel saturates. */
export function effectiveSpend(s: GameState, f: Film, mix: Partial<Record<Channel, number>>, dollars: number): number {
  let total = 0;
  const w = sum(CHANNEL_IDS.map((c) => mix[c] ?? 0)) || 1;
  for (const ch of CHANNEL_IDS) {
    const d = (dollars * (mix[ch] ?? 0)) / w;
    if (d <= 0) continue;
    const depth = CHANNELS[ch].depth;
    total += depth * Math.log1p(d / depth) * channelEffect(s, f, ch);
  }
  return total * aim(s, f, mix);
}
/**
 * What precise targeting is worth. Buying the attention of the few people a film is for costs less than buying everyone's,
 * but only through channels those people use. It lowers the price of being known, and never makes a film better liked.
 */
export function aim(s: GameState, f: Film, mix: Partial<Record<Channel, number>>): number {
  const all = CHANNEL_IDS.map((c) => channelEffect(s, f, c));
  const top = Math.max(...all);
  const w = sum(CHANNEL_IDS.map((c) => mix[c] ?? 0)) || 1;
  const hit = sum(CHANNEL_IDS.map((c, i) => ((mix[c] ?? 0) / w) * all[i]!)) / top;
  return 1 + BAL.marketing.aim.gain * clamp((0.85 - breadthOf(f)) / 0.45, 0, 1) * clamp((hit - 0.55) / 0.35, 0, 1);
}
export function autoMix(s: GameState, f: Film, budget: number): Partial<Record<Channel, number>> {
  const out: Partial<Record<Channel, number>> = {};
  for (const ch of CHANNEL_IDS) {
    const e = channelEffect(s, f, ch);
    const room = Math.sqrt(CHANNELS[ch].depth / (CHANNELS[ch].depth + budget * 0.35));
    const entry = ch === 'tv' && budget < 4e6 ? 0.05 : ch === 'outdoor' && budget < 1.5e6 ? 0.1 : 1;
    out[ch] = Math.round(Math.max(0, e - 0.45) ** 2 * room * entry * Math.sqrt(CHANNELS[ch].depth / 6e6) * 100);
  }
  const t = sum(Object.values(out)) || 1;
  for (const ch of CHANNEL_IDS) out[ch] = Math.round((out[ch]! / t) * 100);
  return out;
}

/**
 * Which kinds of moviegoer a campaign has met, around 1 for the film's own public as a whole. Television finds families whatever is being sold, and the press finds
 * people who read reviews. It changes who is in the seats and never how many, and what they make of the film follows from who they are.
 */
export function metBy(f: Film, c: Pick<Campaign, 'mix' | 'budget'>): number[] | null {
  const all = sum(CHANNEL_IDS.map((k) => c.mix[k] ?? 0));
  if (all <= 0 || c.budget <= 0) return null;
  const met = new Array<number>(NS).fill(0);
  for (const k of CHANNEL_IDS) {
    const d = (c.budget * (c.mix[k] ?? 0)) / all;
    if (d > 0) CHANNELS[k].seg.forEach((x, g) => (met[g]! += CHANNELS[k].depth * Math.log1p(d / CHANNELS[k].depth) * x));
  }
  // The people a channel finds are found again every week, and the ones it misses are missed every week.
  const often = met.map((x) => x ** BAL.marketing.again);
  const w = segmentAppeal(f).map((x, g) => SEG_SHARE[g]! * Math.min(1, x));
  const mean = sum(often.map((x, g) => x * w[g]!)) / (sum(w) || 1);
  return often.map((x) => x / mean);
}

// ---------------------------------------------------------------- awareness and interest

/** Kinds of film people choose by their reviews. */
export const SERIOUS: Film['genre'][] = ['drama', 'documentary', 'thriller', 'musical'];
export function baseAwareness(s: GameState, f: Film, r: number): number {
  const star = castFame(f, s.talent, r) / 100;
  const d = f.directorId !== null ? s.talent[f.directorId]! : null;
  const fr = f.franchiseId ? s.franchises[f.franchiseId]! : null;
  const studio = s.studios[f.studioId]!;
  let followers = 0;
  for (const c of f.characters) if (c.actorId !== null) followers += s.talent[c.actorId]!.followers * (c.importance === 'lead' ? 1 : 0.4);
  // Reviews are news in themselves for the kind of film people choose by its reviews.
  const press = f.reception ? 0.026 * clamp((f.reception.critics - 60) / 32, 0, 1) * (SERIOUS.includes(f.genre) ? 1 : 0.4) : 0;
  const shown = festivalWord(f, r);
  const social = 0.035 * (1 - Math.exp(-followers / 22e6));
  return clamp(0.006 + star ** 2.2 * 0.13 + ((d?.fame ?? 0) / 100) ** 2 * 0.05 + (fr ? ((((fr.awareness / 100) ** 1.6 * 0.38 * inherits(f, fr) + (fr.hype / 100) * 0.08) * fr.regional[r]!) / 100) : 0) + (studio.recognition / 100) * (0.025 + trustIn(studio, f) * 0.02) + press + shown + social + familiarName(f), 0, 0.7);
}
/** Small releases speak only to the people most likely to come, so the same money goes further and stops sooner. */
export function awarenessFrom(reach: number, r: number, f: Pick<Film, 'releaseType' | 'scope'>): number {
  const M = BAL.marketing;
  const narrow = f.releaseType !== 'wide';
  return (narrow ? M.targeted.cap[f.scope] : M.awarenessCap) * (1 - Math.exp(-Math.pow(reach / (M.awarenessK * (narrow ? M.targeted.cost[f.scope] : M.everywhere[f.scope]) * REGIONS[r]!.mediaCost), M.awarenessPower)));
}
export const combineAwareness = (base: number, bought: number) => 1 - (1 - base) * (1 - bought);

/**
 * Audiences can see the money in a trailer, in two ways. A film made for less than its story needs looks cheap,
 * which horror is half forgiven and documentaries entirely. And films sold on spectacle draw more with every
 * tenfold on screen, up to what the story can use. An intimate drama gains nothing from more.
 */
export function productionPull(f: Film): number {
  const P = BAL.marketing.production;
  const need = productionNeeds(f);
  const full = need.physical + need.post;
  const spent = f.budget.physical + f.budget.post;
  const gap = Math.max(0, 0.95 - spent / full);
  const cheap = gap ** 1.3 * P.short * (f.genre === 'documentary' ? 0 : f.genre === 'horror' ? 0.5 : 1);
  const seen = Math.max(1e5, onScreen(f));
  return clamp(Math.log10(seen / P.even), -1, P.top) * P.spectacle * spectacleOf(f) - cheap;
}
/**
 * How far a film feels like an occasion, from about -0.6 to 1. Money on the screen buys the scale, with less for each further
 * million, and only quality makes it count: a big film that disappoints loses as surely as one that delivers is rewarded.
 */
export function eventPower(f: Film): number {
  if (!f.craft) return 0;
  const E = BAL.marketing.event;
  const n = productionNeeds(f);
  const need = n.physical + n.post;
  const spent = f.budget.physical + f.budget.post;
  const seen = Math.max(1, onScreen(f));
  const big = (1 - Math.exp(-((seen / E.half) ** E.curve))) * clamp(spent / need, 0, 1) ** E.fit;
  return big * clamp((f.craft.total - E.craft) / E.per, -0.6, 1);
}
/** What it costs a film that people have just had one like it, in log-odds of interest. One more is easily forgiven, a third and a fourth are not, and it levels off: some people always want another. */
export const repeatDrag = (s: GameState, f: Film): number => BAL.marketing.echo.most * (1 - Math.exp(-((sated(s, f) * BAL.marketing.echo.per) ** BAL.marketing.echo.bend)));
/** Share of aware people who want to see it. Deterministic for a given film and market state. */
export function interestFor(s: GameState, f: Film, r: number, campaign: Campaign | null = f.campaign): number {
  return clamp(logistic(knownPull(s, f, r, campaign) + resonance(s, f) + noiseN(s.seedNum, f.id, 43, r) * (REGIONS[r]!.domestic ? BAL.marketing.local.home : BAL.marketing.local.abroad)), 0.02, 0.72);
}
/** Two people equally famous do not sell a film equally. The watchable one does it better. */
function charm(s: GameState, f: Film): number {
  const lead = f.characters.filter((c) => c.importance === 'lead' && c.actorId !== null).map((c) => s.talent[c.actorId!]!).sort((a, b) => b.fame - a.fame)[0];
  return lead ? 1 + (clamp(lead.skills[1] - 55, -30, 35) / 100) * BAL.marketing.star.charm * 2 : 1;
}
/** How much a film is being talked about in a region. Before a campaign has run, everyone plans on an ordinary one. */
const heatOf = (s: GameState, f: Film, c: Campaign, r: number) => (c === f.campaign && f.stage !== 'finished' && s.week >= c.startWeek ? c.momentum[r]! : BAL.marketing.momentum.usual);
/**
 * Moves the talk around a film toward what this week gave people to talk about. `fresh`: share of the region that heard of it this week.
 * An honest pitch travels further than a false one, the same pitch wears out after a couple of months, and silence loses most of it in weeks.
 */
function stepMomentum(s: GameState, f: Film, r: number, fresh: number): void {
  const c = f.campaign!;
  const M = BAL.marketing.momentum;
  const worn = 0.9 ** Math.max(0, s.week - c.startWeek - M.fresh);
  const goal = (1 - Math.exp(-fresh / M.news)) * (0.35 + angleFit(s, f, c.angle) * 0.65) * (1 - c.mismatch * 0.4) * worn;
  c.momentum[r] = Math.round(clamp(c.momentum[r]! + (goal - c.momentum[r]!) * (goal > c.momentum[r]! ? M.rise : M.fall), 0, 1) * 1000) / 1000;
}

/** How far each kind of moviegoer goes by what critics and early audiences say. */
const READS = [0.2, 0.2, 0.5, 0.35, 0.4, 1.1, 1.6, 0.2];
/**
 * What a channel is good at saying, for this film. Reviews settle it for people who read them, which is most of the public of a serious drama and few of an
 * adventure's. A poster or a television spot makes something feel big, if it is for a great many people. A trailer shows what there is to see.
 */
function says(f: Film, k: Channel): number {
  if (k === 'press' || k === 'previews') {
    const w = segmentAppeal(f).map((x, g) => SEG_SHARE[g]! * x);
    const read = sum(w.map((x, g) => x * READS[g]!)) / (sum(w) || 1);
    return k === 'press' ? clamp(read * 2.8 - 1.1, 0.05, 1.3) : clamp(read * 2 - 0.55, 0.2, 1.1);
  }
  if (k === 'tv' || k === 'outdoor') return clamp(0.1 + Math.max(breadthOf(f) * 1.15, spectacleOf(f) * 2.5), 0.3, 2.2);
  if (k === 'trailers') return 0.75 + spectacleOf(f) * 0.45;
  return 1;
}
/**
 * How convincing a campaign is, 0 to 1.3, by where people actually met it. A channel that has run out of new people goes on costing money and convinces nobody
 * else, so it counts for what it reached and not for what was spent on it.
 */
export function persuaded(s: GameState, f: Film, c: Campaign): number {
  const all = sum(CHANNEL_IDS.map((k) => c.mix[k] ?? 0)) || 1;
  let met = 0;
  let won = 0;
  for (const k of CHANNEL_IDS) {
    const d = (c.budget * (c.mix[k] ?? 0)) / all;
    if (d <= 0) continue;
    const seen = CHANNELS[k].depth * Math.log1p(d / CHANNELS[k].depth);
    met += seen;
    won += seen * CHANNELS[k].persuasion * says(f, k) * Math.min(1.3, channelEffect(s, f, k));
  }
  return met > 0 ? clamp(won / met, 0, 1.3) : 0;
}

/** Everything about a film's pull that could be known in advance, before luck. */
export function knownPull(s: GameState, f: Film, r: number, campaign: Campaign | null = f.campaign): number {
  const g = genreIdx(f.genre);
  const star = (castFame(f, s.talent, r) / 100) * charm(s, f);
  const fr = f.franchiseId ? s.franchises[f.franchiseId]! : null;
  const studio = s.studios[f.studioId]!;
  const d = f.directorId !== null ? s.talent[f.directorId]! : null;
  let match = 0;
  const lead = f.characters.find((c) => c.importance === 'lead' && c.actorId !== null);
  if (lead) match = (s.talent[lead.actorId!]!.assoc[g]! / 100) * star;
  let x = BAL.boxOffice.interest;
  x += star * 1.15 + match * 0.35 + ((d?.fame ?? 0) / 100) * 0.3;
  x += Math.log(SCOPE_DEFS[f.scope].event) * 0.6 + reachOf(f) * BAL.marketing.scale.pull;
  x += ((studio.regional[r]! * studio.recognition) / 1e4) * 0.18 + (studio.identity.genre[g] ?? 0) * 0.14 + (studio.identity.theme[f.theme] ?? 0) * 0.06 + trustIn(studio, f) * 0.2;
  x += productionPull(f) + eventPower(f) * BAL.marketing.event.pull - repeatDrag(s, f);
  if (f.releaseType !== 'wide') x += BAL.marketing.targeted.pull;
  // A night that will not come again is a reason to go, if the film is that kind of night.
  if (f.releaseType === 'event') x += occasion(f) * BAL.formats.eventPull;
  if (fr) x += seriesPull(s, f, fr, r) + crossPull(s, f, r);
  if (f.reception) x += (f.reception.critics - 52) * 0.0062 * (['drama', 'documentary', 'thriller'].includes(f.genre) ? 1.5 : 0.9);
  x += familiarPull(f);
  // Nothing is sold, aimed or repeated with no money behind it. What people hear then is what they would have heard anyway.
  if (campaign && campaign.budget > 0) x += anglePull(s, f, campaign.angle) + 0.22 + (persuaded(s, f, campaign) - 0.6) * BAL.marketing.says + campaign.buzz[r]! + (heatOf(s, f, campaign, r) - BAL.marketing.momentum.usual) * BAL.marketing.momentum.pull;
  if (f.beats.trailer !== undefined) x += trailerPull(f) * 0.45;
  return x;
}

// ---------------------------------------------------------------- campaigns

export const noSplit = (): Split => split(0, 0, 0, 0, 0);
export function makeCampaign(s: GameState, f: Film, budget: number, regions: number[], weeksOut: number): Campaign {
  const angle = bestAngle(s, f);
  const g = genreIdx(f.genre);
  const w = REGIONS.map((x, r) => (regions.includes(r) ? x.population * x.ticketPrice * x.distributorShare * s.market.taste[r]![g]! * (x.domestic ? 1 : GENRE_DEFS[f.genre].travel) * 0.5 : 0));
  const t = sum(w) || 1;
  return { angle, budget, spent: 0, mix: autoMix(s, f, budget), regions: w.map((x) => x / t) as RegionVec, startWeek: s.week + Math.max(0, weeksOut - leadWeeks(budget)), holdback: f.releaseType === 'platform' ? BAL.formats.build.hold : 0.12, mismatch: angleMismatch(s, f, angle), reach: vec(), buzz: vec(), momentum: vec(), funded: noSplit(), log: [] };
}
/**
 * One campaign for a film whose territories belong to different companies. Each partner brings what it promised
 * and has not spent yet, and only to its own territories; the studio's money goes to the rest.
 */
export function jointCampaign(s: GameState, f: Film, own: number, ownRegions: number[], weeksOut: number, weights?: RegionVec): Campaign {
  const theirs = sum(f.deals.map((d) => d.marketingSpent));
  const spent = f.campaign?.spent ?? theirs;
  const dollars = vec();
  const put = (amount: number, regions: number[], w?: RegionVec) => {
    if (amount <= 0 || !regions.length) return;
    const share = w && sum(regions.map((r) => w[r]!)) > 0 ? w : makeCampaign(s, f, Math.max(1, amount), regions, 0).regions;
    const t = sum(regions.map((r) => share[r]!)) || 1;
    for (const r of regions) dollars[r]! += (share[r]! / t) * amount;
  };
  put(own - (spent - theirs), ownRegions, weights);
  for (const d of f.deals) put(d.marketing - d.marketingSpent, d.regions);
  const left = sum(dollars);
  const c = makeCampaign(s, f, Math.max(1, spent + left), [...ownRegions, ...f.deals.flatMap((d) => d.regions)], weeksOut);
  return { ...c, budget: spent + left, spent, regions: left > 0 ? (dollars.map((x) => x / left) as RegionVec) : c.regions };
}
export const leadWeeks = (budget: number) => Math.round(clamp(3 + Math.log10(Math.max(1, budget / 2e5)) * 3, 3, BAL.marketing.maxWeeks));

export const dealFor = (f: Film, r: number): Deal | null => f.deals.find((d) => d.regions.includes(r)) ?? null;

/** Extra reach from people the studio has hired to run its own campaigns. */
export const teamBonus = (s: GameState, studioId: number, r: number) => effect(s, studioId, 'marketing', 'reach') + (REGIONS[r]!.domestic ? 0 : effect(s, studioId, 'international', 'abroad'));
/** How good the first trailer can be: what the film looks like and how people react to it. */
export const trailerPull = (f: Film): number => clamp(((f.craft?.crowd ?? 58) - 48) / 100 + ((f.craft?.production ?? 60) - 55) / 220, -0.06, 0.32);
/** Adds newly aware people to the audience of a film that is already playing. */
export function reached(s: GameState, f: Film, r: number, more: number): void {
  if (more <= 0) return;
  const pool = f.release!.pool[r]!;
  audienceCeiling(s, f, r).forEach((x, i) => (pool[i] = Math.round(pool[i]! + x * more * f.interest[r]!)));
}

/**
 * What an advertisement is worth once the film is out and people can ask somebody who has seen it. Money kept back is well spent on a film its audience loved, and
 * mostly wasted on one it did not. Nobody can know which when the money is divided.
 */
const lateSell = (f: Film): number => clamp(BAL.marketing.late.base + satisfaction(f) * BAL.marketing.late.liked, 0.15, 1.1);
/** One week of campaign. Each region's money comes from whoever holds that territory. */
export function stepCampaign(s: GameState, f: Film): void {
  const c = f.campaign;
  const rel = f.release;
  if (!c || !rel) return;
  const pre = c.budget * (1 - c.holdback);
  let due = 0;
  if (s.week < rel.week) {
    const total = Math.max(1, rel.week - c.startWeek);
    const i = s.week - c.startWeek;
    if (i >= 0) {
      // Spending builds toward opening night.
      const left = total - i;
      due = ((pre - c.spent) * 2) / (left + 1);
      if (left <= 1) due = pre - c.spent;
    }
  } else {
    const age = s.week - rel.week;
    // A platform release keeps the rest of its money until somebody has decided to go wider, and then spends it over the weeks that follow.
    if (rel.build) due = rel.build.stage === 'wider' ? (c.budget - c.spent) / Math.max(1, 4 - (s.week - rel.build.week)) : 0;
    else if (age < 4) due = (c.budget * c.holdback) / 4;
  }
  due = Math.min(due, c.budget - c.spent);
  if (due <= 0) {
    for (let r = 0; r < NR; r++) stepMomentum(s, f, r, 0);
    return refreshInterest(s, f);
  }
  // Money the studio has not approved is never spent, whoever planned it.
  const mine = f.studioId === s.playerId ? leftToSpend(f) : Infinity;
  const own = sum(c.regions.map((x, r) => (dealFor(f, r) ? 0 : due * x)));
  const fit = own > mine ? mine / own : 1;
  if (fit < 1) c.budget -= own * (1 - fit);
  c.spent += due - own * (1 - fit);
  for (let r = 0; r < NR; r++) {
    const deal = dealFor(f, r);
    const d = due * c.regions[r]! * (deal ? 1 : fit);
    if (d <= 0) {
      stepMomentum(s, f, r, 0);
      continue;
    }
    if (deal) {
      deal.marketingSpent += d;
      s.distributors[deal.distributorId]!.cash -= d;
    } else {
      payAds(s, f, d);
      for (const k of PRIORITY_IDS) c.funded[k] += (d * f.brief.split[k]) / 100;
    }
    const before = awarenessFrom(c.reach[r]!, r, f);
    c.reach[r]! += effectiveSpend(s, f, c.mix, d / REGIONS[r]!.mediaCost) * REGIONS[r]!.mediaCost * (deal ? 1 + partnerEdge(s, s.distributors[deal.distributorId]!, f, r) : 1 + teamBonus(s, f.studioId, r));
    const after = awarenessFrom(c.reach[r]!, r, f);
    const was = Math.max(f.awareness[r]!, baseAwareness(s, f, r));
    f.awareness[r] = 1 - (1 - was) * ((1 - after) / (1 - before));
    stepMomentum(s, f, r, f.awareness[r]! - was);
    // Once the film is out, everyone the campaign still reaches is a new possible viewer. What they hear from people who went is louder than any advert.
    if (f.stage === 'released' && rel.pool[r]) reached(s, f, r, (f.awareness[r]! - was) * lateSell(f) * (rel.swell[r]! < 0 ? 1 + rel.swell[r]! * 0.6 : 1 + rel.swell[r]! * BAL.response.sell));
  }
  refreshInterest(s, f);
}
export function refreshInterest(s: GameState, f: Film): void {
  if (f.release && s.week > f.release.week) return;
  for (let r = 0; r < NR; r++) {
    f.interest[r] = interestFor(s, f, r);
    f.awareness[r] = Math.max(f.awareness[r]!, baseAwareness(s, f, r));
  }
}
/** Awareness expected at opening if a budget is spent as planned. Used by every party that has to guess. */
export function plannedAwareness(s: GameState, f: Film, c: Campaign, r: number): number {
  const d = c.budget * (1 - c.holdback) * c.regions[r]!;
  const per = d / REGIONS[r]!.mediaCost;
  const weeks = leadWeeks(c.budget);
  const reach = effectiveSpend(s, f, c.mix, per / weeks) * weeks * REGIONS[r]!.mediaCost;
  return combineAwareness(baseAwareness(s, f, r), awarenessFrom(reach, r, f));
}
