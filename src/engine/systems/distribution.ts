import { hands } from './authority';
import { trustIn } from './trust';
import { BAL } from '../config/balance';
import { fridayLabel } from '../config/calendar';
import { GENRE_DEFS } from '../config/genres';
import { CHAINS_BY_REGION, NR, REGIONS } from '../config/regions';
import { activeFilms, bumpRel, chainId, filmsOf, isPublic, newId, news, productionCost, relValue, rngFor, sum, vec } from '../core';
import { clamp, noise01, noiseN, type Rng } from '../rng';
import type { Deal, DealTerms, DistributionOffer, Distributor, ExhibitionOffer, Film, GameState, RegionBooking, Release, ReleaseType } from '../types';
import { forecast, formatCap, marketHeat, payProducer, seasonDemand, splitAcrossCircuits, opensAt } from './boxoffice';
import { genreIdx, occasion, overlap, roundMoney, seasonBoost, segmentAppeal } from './filmmath';
import { awarenessFrom, baseAwareness, combineAwareness, dealFor, effectiveSpend, autoMix, interestFor, leadWeeks, makeCampaign, SERIOUS } from './marketing';

import { effect } from './departments';
import { provenAt } from './houses';
import { regardOf } from './access';
import { seasonPull } from './playbook';
import { acclaimed, calling, clout, partnerEdge } from './specialty';
import { holdOf } from './response';
import { standingOf } from './standing';

const ALL = REGIONS.map((_, i) => i);

// ---------------------------------------------------------------- valuing a film

export interface Plan {
  marketing: number;
  receipts: number;
  opening: number[];
  total: number[];
}
/** Best marketing spend and expected receipts in a set of territories, by trying a ladder of budgets. Stops where another dollar no longer earns its keep. */
export function planRelease(s: GameState, f: Film, regions: number[], maxMarketing: number, optimism = 1, week = s.week + 12, edge?: (r: number) => number): Plan {
  let best: Plan = { marketing: 0, receipts: 0, opening: vec(), total: vec() };
  let bestNet = -Infinity;
  const mix = autoMix(s, f, maxMarketing);
  const draft = f.campaign ?? makeCampaign(s, f, 1e6, regions, 0);
  const interest = REGIONS.map((_, r) => interestFor(s, f, r, { ...draft, mix }));
  const base = REGIONS.map((_, r) => baseAwareness(s, f, r));
  const w = makeCampaign(s, f, 1e6, regions, 0).regions;
  // Below the smallest real campaign there is one plan to look at: whatever there is, which may be nothing.
  for (let m = Math.min(60_000, Math.max(0, maxMarketing)); m <= maxMarketing * 1.001; m = m < 60_000 ? Infinity : m * 1.55) {
    const weeks = leadWeeks(m);
    const aware = REGIONS.map((reg, r) => {
      if (!regions.includes(r)) return 0;
      const per = (m * 0.88 * w[r]!) / reg.mediaCost;
      return combineAwareness(base[r]!, awarenessFrom(effectiveSpend(s, f, mix, per / weeks) * weeks * reg.mediaCost * (1 + (edge?.(r) ?? 0)), r, f));
    });
    const fc = forecast(s, f, week, { awareness: aware, interest });
    let receipts = 0;
    for (const r of regions) receipts += fc.total[r]! * REGIONS[r]!.ticketPrice * REGIONS[r]!.distributorShare * optimism;
    const net = receipts * BAL.planning.keep - m;
    if (net > bestNet) {
      bestNet = net;
      best = { marketing: roundMoney(m), receipts, opening: fc.opening, total: fc.total };
    }
  }
  return best;
}
/** The release plan that should leave the most after marketing. Small films with strong reviews can earn their screens. */
export function bestFormat(s: GameState, f: Film, regions: number[], maxMarketing: number): ReleaseType {
  const was = f.releaseType;
  const cr = f.reception?.critics ?? 50;
  // Event films and series open everywhere. Only small films have the choice.
  if (f.scope === 'epic' || f.franchiseId !== null || f.budget.physical > 30e6) return 'wide';
  let best: ReleaseType = 'wide';
  let v = -Infinity;
  for (const t of ['wide', 'limited', 'platform', 'event'] as const) {
    // An occasion has to be one: a concert, a dance, a great game, or a true story people want to see together.
    if (t === 'event' && occasion(f) < 0.5) continue;
    // A few theatres first is for a film that people who see it will talk about. Word of mouth takes too long to fill the seats an expensive crowd-pleaser needs.
    if (t === 'platform' && (Math.max(cr, (f.craft?.crowd ?? 0) - 2) < 64 || (f.budget.physical > 20e6 && !SERIOUS.includes(f.genre)))) continue;
    f.releaseType = t;
    const p = planRelease(s, f, regions, maxMarketing);
    // A slow build is worth something to a serious film: awards voters and critics keep talking about it.
    // Money held back is only spent if the first theatres fill, so part of it is not at risk yet.
    const x = (p.receipts * BAL.planning.keep - p.marketing) * (t === 'platform' ? 0.9 + clamp((cr - 75) / 100, 0, 0.2) : 1) + (t === 'platform' ? p.marketing * BAL.formats.build.hold * 0.35 : 0);
    if (x > v) [v, best] = [x, t];
  }
  f.releaseType = was;
  return best;
}
/** Screens that would comfortably hold the expected opening. */
export function idealScreens(opening: number, r: number, leverage: number, f?: Pick<Film, 'releaseType' | 'scope'>): number {
  const need = opening / 7 / (BAL.exhibition.targetTickets * 1.05);
  return Math.round(clamp(need * (0.75 + leverage * 0.5), BAL.exhibition.minScreens, Math.min(REGIONS[r]!.screens * BAL.exhibition.maxShare * 0.95, f ? formatCap(f, r) : Infinity)));
}

// ---------------------------------------------------------------- offers from distributors

/** What a distributor has learned from releasing a studio's films. `known`: how much there is to go on, 0 to 1. `trust`: how it went, -1 to 1. */
export interface Dealings {
  films: number;
  hits: number;
  /** Films of the same kind as the one on the table. */
  alike: number;
  known: number;
  trust: number;
}
/**
 * Read from the contracts themselves, never from a stored score. A company that has made money on a studio's films of this kind knows how to
 * sell the next one. One film that did not work is a small mark against a long record, and old results fade.
 */
export function dealings(s: GameState, d: Pick<Distributor, 'id'>, studioId: number, f: Pick<Film, 'id' | 'genre' | 'theme'>): Dealings {
  const out: Dealings = { films: 0, hits: 0, alike: 0, known: 0, trust: 0 };
  let good = 0;
  let all = 0;
  for (const x of filmsOf(s, studioId)) {
    if (x.id === f.id || x.stage !== 'library') continue;
    for (const k of x.deals) {
      if (k.distributorId !== d.id) continue;
      const left = (k.receipts - k.marketingSpent - k.paidToProducer) / Math.max(5e5, k.marketingSpent);
      const w = Math.exp(-(s.week - k.signedWeek) / 260) * (x.genre === f.genre ? (x.theme === f.theme ? 1.15 : 1) : 0.45);
      out.films++;
      if (left > 0) out.hits++;
      if (x.genre === f.genre) out.alike++;
      good += clamp(left * 1.6, -0.6, 1) * w;
      all += w;
    }
  }
  out.known = 1 - Math.exp(-all * 0.6);
  out.trust = all > 0 ? (good / all) * out.known : 0;
  return out;
}
/**
 * The most a company can put behind somebody else's film. A distribution arm keeps no money of its own: what it takes goes to the studio it belongs to every week,
 * and so does what it needs. Until 0.16 that read as an empty account, and the largest companies in the industry offered every film a campaign of $2M.
 */
export function campaignPurse(s: GameState, d: Distributor): number {
  const own = d.studioId === null ? d.cash * 0.35 : Math.max(0, s.studios[d.studioId]!.cash) * 0.05;
  return Math.min(d.maxMarketing, Math.max(1e6, own + 2e6));
}
/** `late`: territories opening while the film already plays elsewhere, and how far it has beaten what was expected of it. */
export function bidsFor(s: GameState, f: Film, rng: Rng, late?: { regions: number[]; proof: number }, seen?: { skip: Set<number>; surer: number }): DistributionOffer[] {
  const out: DistributionOffer[] = [];
  const keen = new Map<number, number>();
  const D = BAL.distribution;
  const rec = f.reception!;
  const studio = s.studios[f.studioId]!;
  const deal = effect(s, studio.id, 'distribution', 'fee');
  const access = effect(s, studio.id, 'distribution', 'access');
  // What the studio's own films have done lately, in this kind of film above all. It opens doors. What is behind them is still this film.
  const paid = standingOf(s, studio.id, f.genre).proof;
  const admired = regardOf(s, studio.id, f.genre).proof;
  const open = late?.regions ?? ALL.filter((r) => !dealFor(f, r));
  // Buyers agree on how to release a film unless one company has already settled it.
  const own = f.releaseType;
  const plans = new Map<string, ReleaseType>();
  for (const d of Object.values(s.distributors)) {
    if (d.studioId === studio.id || seen?.skip.has(d.id)) continue;
    const owner = d.studioId !== null ? s.studios[d.studioId]! : null;
    if (owner && (owner.closed !== null || owner.isPlayer)) continue;
    // A company with a full slate of its own has only so many openings a year for other people's films.
    d.pickups = d.pickups.filter((w) => s.week - w < 52);
    if (d.pickups.length >= d.acquire) continue;
    const regions = d.regions.filter((r) => open.includes(r));
    if (!regions.length) continue;
    // Each buyer misjudges a film in its own way, consistently.
    const past = dealings(s, d, studio.id, f);
    // A company that lives on reviews gives them as much weight as another gives to receipts.
    const record = Math.max(paid, admired * clamp(d.prestigeTaste * 1.1, 0, 1));
    // Someone who has sold this studio's films before misreads the next one by less.
    const proven = provenAt(s, d, f.genre);
    const read = Math.exp(noiseN(s.seedNum, d.id, f.id, 7) * 0.3 * (1 - past.known * 0.45) * (1 - proven.proof * 0.25));
    const at = Math.max(calling(d, f), acclaimed(d, f));
    // A company with a few dozen people cannot open a film in two thousand theatres, and one that lives on a certain kind of film thinks twice about somebody else's event.
    if (d.kind === 'boutique' && f.scope === 'epic' && productionCost(f) > 25e6) continue;
    const beyond = d.kind === 'specialty' && f.scope === 'epic' ? D.beyond * (1 - at) : 0;
    const taste = 1 + d.genreBias[genreIdx(f.genre)]! * 0.25 + d.prestigeTaste * clamp((rec.critics - 60) / 40, -0.6, 1) * 0.5 - beyond;
    const rel = relValue(s, d.id, studio.id);
    const most = campaignPurse(s, d);
    let format = f.deals.length ? own : plans.get(d.kind);
    if (!format) plans.set(d.kind, (format = d.kind === 'major' ? 'wide' : bestFormat(s, f, regions, most)));
    f.releaseType = format;
    const plan = planRelease(s, f, regions, most, read * taste * 0.92 * (late?.proof ?? 1), late ? s.week + 3 : undefined, (r) => partnerEdge(s, d, f, r));
    f.releaseType = own;
    // A small film of its own kind is worth a specialist's time long before it is worth anybody else's.
    const need = (d.kind === 'major' ? 1 : 1 - at * D.small) * (d.kind === 'major' ? 22e6 / (1 + d.acquire * 0.4) : d.kind === 'specialty' ? 1.3e6 : d.kind === 'boutique' ? 0.12e6 : 0.05e6);
    if (plan.receipts < need * (1 - rel / 260) * (1 - access) * (1 - past.trust * 0.35) * (1 - record * D.proof.bar)) continue;
    if (d.kind === 'boutique' && plan.receipts > 40e6) continue;
    if (d.acquire < 1) continue;
    const margin = plan.receipts / Math.max(1, plan.marketing);
    if (margin < 1.05) continue;
    const appetite = clamp(0.25 + Math.log(plan.receipts / need) * 0.3 + rel / 200 + (taste - 1) * 0.6 + access * 0.35 + past.trust * 0.25 + (proven.proof - 0.3) * 0.12 + record * D.proof.appetite + (seen?.surer ?? 0), 0, 0.95);
    if (!rng.chance(appetite)) continue;
    const risk = clamp(1.7 - margin * 0.35, 0, 1) * 0.07;
    const limitFee = clamp(d.fee + risk - rel / 900 - studio.commercial / 2200 - record * D.proof.fee - past.trust * 0.02 - clamp(margin - 3, 0, 4) * 0.008 - deal, 0.1, 0.4);
    let feePct = clamp(limitFee + rng.range(0.02, 0.065), 0.12, 0.42);
    const limitMarketing = plan.marketing * rng.range(1.05, 1.3);
    const net = Math.max(0, plan.receipts * (1 - feePct) - plan.marketing);
    const hot = clamp(0.12 + (rec.critics - 58) / 65 + (margin - 2) / 10 + studio.commercial / 700 + record * D.proof.advance + trustIn(studio, f) * 0.12, 0, 0.6);
    // Nobody advances many times what a film cost to make. The rest is earned in theatres, or not at all.
    const cap = BAL.distribution.advanceCap * productionCost(f) + BAL.distribution.advanceBase;
    // Some companies would rather carry part of the campaign themselves than pay up front. They take a larger fee for it and advance less, and they only
    // offer it for a film they believe in: if it fails, that part of the money is gone and nobody owes it to them.
    const bold = noise01(s.seedNum, d.id, f.id, 91);
    const grows = noise01(s.seedNum, d.id, f.id, 93) < D.raise.often;
    const share = d.kind !== 'boutique' && hot > D.share.from && bold < D.share.often + record * 0.25 ? Math.floor(Math.min(D.share.most, (hot - D.share.from) * D.share.rate + 0.12, feePct * margin * 0.6) * 20) / 20 : 0;
    const charge = share ? (share * plan.marketing * D.share.price) / Math.max(1, plan.receipts) : 0;
    feePct = clamp(feePct + charge, 0.12, 0.45);
    const limitMg = Math.min(cap, net * clamp(hot + 0.15, 0, 0.6)) * (1 - share);
    let mg = roundMoney(Math.min(cap * 0.7, net * hot * rng.range(0.45, 0.85)) * (1 - share));
    const better = grows && !share ? roundMoney(mg + Math.max(0, limitMg - mg) * D.raise.more) : 0;
    const bar = sum(regions.map((r) => plan.total[r]! * REGIONS[r]!.ticketPrice)) * D.raise.at;
    const raise = better >= 100_000 && better > mg * 1.15 ? { gross: roundMoney(bar), to: better } : null;
    if (raise) mg = roundMoney(mg * (1 - D.raise.less));
    const reach = vec();
    const sold = { ...f, releaseType: format };
    for (const r of regions) reach[r] = idealScreens(plan.opening[r]!, r, clout(s, d, sold, r), sold);
    const terms: DealTerms = {
      regions,
      feePct: Math.round(feePct * 200) / 200,
      marketing: plan.marketing,
      recoupPct: Math.round((1 - share) * 100) / 100,
      minimumGuarantee: mg >= 50_000 ? mg : 0,
      reach,
      timing: d.kind === 'major' ? 'distributor' : 'mutual',
      format,
      rightsYears: d.kind === 'major' ? 15 : d.kind === 'specialty' ? 12 : 7,
      raise,
    };
    keen.set(d.id, hot);
    out.push({ id: newId(s), filmId: f.id, distributorId: d.id, terms, limitFee: limitFee + charge, limitMarketing, limitMg, countered: false, status: 'open', expires: s.week + BAL.distribution.offerWeeks, note: '' });
    // A company that works at home and abroad will usually also take home alone, at terms for home alone. The rest stays with whoever owns the film.
    if (!late && regions.includes(0) && regions.length > 1 && noise01(s.seedNum, d.id, f.id, 94) < 0.7) {
      const home = structuredClone(out.at(-1)!);
      home.id = newId(s);
      narrow(home, regions.filter((r) => r !== 0));
      // Smaller rights are worth a little less than their part of the whole: the same people do the same work for them.
      home.terms.feePct = Math.min(0.45, Math.round((home.terms.feePct + 0.01) * 200) / 200);
      if (home.terms.marketing >= 60_000) out.push(home);
    }
  }
  for (const o of out) compete(o, out, keen);
  // A studio choosing between plans is told when each company would open it. Rivals' own films are dated when they are signed.
  if (studio.isPlayer && !late) for (const o of out) o.terms.week = intendWeek(s, f, o);
  return out;
}
/** How well a company reads the calendar. */
const EYE: Record<Distributor['kind'], number> = { major: 0.95, specialty: 0.9, boutique: 0.75, digital: 0.85 };
/** The opening a company has in mind, from the public calendar and its own judgement of it. It draws no luck, so asking twice gives the same answer. */
function intendWeek(s: GameState, f: Film, o: DistributionOffer): number {
  const d = s.distributors[o.distributorId]!;
  const from = s.week + leadWeeks(o.terms.marketing) + 2;
  let [best, v] = [from, -1];
  for (let w = from; w < from + 20; w++) {
    const x = scoreWeek(s, f, w).score * (1 + noiseN(s.seedNum, d.id * 131 + f.id, w, 97) * 0.16 * (1.15 - EYE[d.kind])) * (1 - (w - from) * 0.004);
    if (x > v) [v, best] = [x, w];
  }
  return best;
}
/** What the date becomes when the contract is signed. The company keeps to its plan unless the calendar around it has changed for the worse. */
export function settleWeek(s: GameState, f: Film, t: DealTerms): number {
  const from = s.week + leadWeeks(t.marketing) + 2;
  const want = Math.max(from, t.week ?? from);
  let [best, v] = [want, scoreWeek(s, f, want).score * 1.12];
  for (let w = Math.max(from, want - 4); w <= want + 4; w++) { const x = scoreWeek(s, f, w).score; if (x > v) [v, best] = [x, w]; }
  return best;
}
/** What each region is expected to bring a buyer, from the screens it means to book there. */
const worthOf = (t: DealTerms, r: number) => t.reach[r]! * REGIONS[r]!.ticketPrice * REGIONS[r]!.distributorShare;
/** Takes territories out of an offer, with the part of the money that was meant for them. Nobody pays a worldwide price for half of the world. */
export function narrow(o: DistributionOffer, gone: number[]): void {
  const t = o.terms;
  const lost = t.regions.filter((r) => gone.includes(r));
  if (!lost.length) return;
  const all = sum(t.regions.map((r) => worthOf(t, r)));
  t.regions = t.regions.filter((r) => !gone.includes(r));
  const k = all > 0 ? sum(t.regions.map((r) => worthOf(t, r))) / all : 0;
  for (const r of lost) t.reach[r] = 0;
  t.marketing = roundMoney(t.marketing * k);
  t.minimumGuarantee = t.minimumGuarantee * k >= 50_000 ? roundMoney(t.minimumGuarantee * k) : 0;
  t.raise = t.raise && t.raise.to * k >= 100_000 ? { gross: roundMoney(t.raise.gross * k), to: roundMoney(t.raise.to * k) } : null;
  o.limitMarketing *= k;
  o.limitMg *= k;
}
/**
 * Companies after the same territories know about each other and open closer to the most they would pay. How much closer depends on how many of them
 * there are and on how much each one wants the film. Nobody goes past its own limit, so what is won here is no longer there to be bargained for.
 */
function compete(o: DistributionOffer, all: DistributionOffer[], keen: Map<number, number>): void {
  const others = all.filter((x) => x.distributorId !== o.distributorId && x.terms.regions.some((r) => o.terms.regions.includes(r)));
  const k = Math.min(0.7, others.length * 0.18) * clamp(sum([o, ...others].map((x) => keen.get(x.distributorId) ?? 0)) / (others.length + 1) / 0.35, 0, 1);
  if (k < 0.03) return;
  const t = o.terms;
  t.feePct = Math.round((t.feePct + (Math.max(0.12, o.limitFee) - t.feePct) * k) * 200) / 200;
  const mg = roundMoney(t.minimumGuarantee + Math.max(0, o.limitMg - t.minimumGuarantee) * k);
  if (mg >= 50_000) t.minimumGuarantee = Math.max(t.minimumGuarantee, mg);
  if (t.raise && t.raise.to <= t.minimumGuarantee * 1.1) t.raise = null;
}

/** What the producer would expect to bank from an offer. Used to compare offers and by the AI. */
export function expectedProducerNet(s: GameState, f: Film, t: DealTerms): { gross: number; receipts: number; net: number; opening: number[] } {
  const own = f.releaseType;
  if (!f.deals.length) f.releaseType = t.format;
  try {
    return producerNet(s, f, t);
  } finally {
    f.releaseType = own;
  }
}
function producerNet(s: GameState, f: Film, t: DealTerms): { gross: number; receipts: number; net: number; opening: number[] } {
  const mix = autoMix(s, f, t.marketing);
  const c = makeCampaign(s, f, t.marketing, t.regions, 0);
  const weeks = leadWeeks(t.marketing);
  const aware = REGIONS.map((reg, r) => (t.regions.includes(r) ? combineAwareness(baseAwareness(s, f, r), awarenessFrom(effectiveSpend(s, f, mix, (t.marketing * 0.88 * c.regions[r]!) / reg.mediaCost / weeks) * weeks * reg.mediaCost, r, f)) : 0));
  const interest = REGIONS.map((_, r) => interestFor(s, f, r, c));
  const fc = forecast(s, f, f.release?.week ?? s.week + 12, { awareness: aware, interest });
  let gross = 0;
  let receipts = 0;
  for (const r of t.regions) {
    const g = fc.total[r]! * REGIONS[r]!.ticketPrice;
    gross += g;
    receipts += g * REGIONS[r]!.distributorShare;
  }
  return { gross, receipts, net: Math.max(t.minimumGuarantee, receipts * (1 - t.feePct) - t.marketing * t.recoupPct, 0), opening: fc.opening.map((x, r) => (x * REGIONS[r]!.ticketPrice * 0.6)) };
}

/** The single counteroffer. The other side accepts, makes a last offer, or walks for good. */
export function counterDistribution(s: GameState, o: DistributionOffer, ask: { feePct: number; marketing: number; minimumGuarantee: number }): DistributionOffer['status'] {
  if (o.countered || o.status !== 'open') throw new Error('This offer has already been countered.');
  const rng = rngFor(s, 'negotiation');
  const f = s.films[o.filmId]!;
  const studio = s.studios[f.studioId]!;
  o.countered = true;
  const t = o.terms;
  // Distance past what they can live with, in comparable units.
  const feeGap = Math.max(0, o.limitFee - ask.feePct) / 0.05;
  const mktGap = Math.max(0, ask.marketing - o.limitMarketing) / Math.max(5e5, o.limitMarketing) / 0.35;
  const mgGap = Math.max(0, ask.minimumGuarantee - o.limitMg) / Math.max(2.5e5, o.limitMg * 0.5 + t.marketing * 0.1);
  const strain = feeGap + mktGap + mgGap;
  const good = relValue(s, o.distributorId, studio.id) / 300 + studio.reliability / 900;
  if (strain <= 0.001) {
    Object.assign(t, ask);
    o.status = 'final';
    o.note = 'They accept your terms.';
  } else if (rng.chance(clamp(BAL.distribution.counterWalkBase + strain * 0.2 - good, 0.03, 0.93))) {
    o.status = 'withdrawn';
    o.note = 'They have walked away. The offer is gone.';
    bumpRel(s, o.distributorId, studio.id, -4);
  } else {
    const k = rng.range(0.35, 0.85);
    t.feePct = Math.round((t.feePct + (Math.max(o.limitFee, ask.feePct) - t.feePct) * k) * 200) / 200;
    t.marketing = roundMoney(t.marketing + (Math.min(o.limitMarketing, ask.marketing) - t.marketing) * k);
    t.minimumGuarantee = roundMoney(Math.max(0, t.minimumGuarantee + (Math.min(o.limitMg, ask.minimumGuarantee) - t.minimumGuarantee) * k));
    o.status = 'final';
    o.note = 'This is their last word. Take it or leave it.';
  }
  // Money asked for up front is not promised a second time later.
  if (t.raise && t.raise.to <= t.minimumGuarantee * 1.1) t.raise = null;
  o.expires = Math.min(o.expires, s.week + 2);
  return o.status;
}

/** What a company brings that another does not, in one line. Shown beside its offer. */
export function pitchOf(s: GameState, d: Distributor, f: Film, past?: Dealings): string {
  if (past && past.alike > 0 && past.trust > 0.15) return `Has done well out of releasing ${past.alike === 1 ? 'a film' : 'films'} like this with you, and knows how to sell the next one.`;
  if (past && past.films > 1 && past.trust > 0.15) return `Has released ${past.films} of your films and wants to keep going.`;
  const g = d.genreBias[genreIdx(f.genre)]!;
  const kind = GENRE_DEFS[f.genre].label.toLowerCase();
  const done = provenAt(s, d, f.genre);
  const count = done.films >= 3 ? ` ${done.worked} of the ${done.films} ${kind} films it has released in ten years paid.` : '';
  if (!d.regions.includes(0)) return 'Knows theatres outside North America better than anyone, and spends well there.';
  if (d.kind !== 'major' && g >= 0.5) return `Lives on ${kind}. Its own audience hears about these first.${count}`;
  if (d.prestigeTaste >= 0.5) return (f.reception?.critics ?? 0) >= 70 ? 'Knows how to turn reviews like these into tickets.' : 'Prefers films critics love. This is a stretch for it.';
  if (d.kind === 'major') return f.scope === 'contained' && f.franchiseId === null ? 'Opens films everywhere at once, and a small one is not where its attention goes.' : `Opens films everywhere at once, and picks the date.${count}`;
  if (d.kind === 'boutique') return `Small campaigns, close attention.${count}`;
  return `A release of middling size, with no major behind it.${count}`;
}
export function acceptDistribution(s: GameState, o: DistributionOffer): Deal {
  const f = s.films[o.filmId]!;
  narrow(o, ALL.filter((r) => dealFor(f, r)));
  const deal: Deal = { ...o.terms, distributorId: o.distributorId, signedWeek: s.week, receipts: 0, marketingSpent: 0, paidToProducer: 0, ancillary: 0 };
  o.status = 'accepted';
  s.decisions = s.decisions.filter((d) => !((d.kind === 'digital' || d.kind === 'plan' || d.kind === 'impasse') && d.filmId === f.id));
  delete f.stuck;
  if (!f.deals.length) f.releaseType = deal.format;
  f.deals.push(deal);
  s.distributors[o.distributorId]!.pickups.push(s.week);
  payProducer(s, f, deal); // pays any minimum guarantee
  bumpRel(s, o.distributorId, f.studioId, 5, 1);
  for (const x of s.distributionOffers) {
    if (x.filmId !== f.id || x === o || x.status === 'accepted') continue;
    narrow(x, deal.regions);
    if (!x.terms.regions.length || x.terms.marketing < 20_000) x.status = 'declined';
  }
  return deal;
}

// ---------------------------------------------------------------- release dates

export interface WeekScore {
  week: number;
  score: number;
  season: number;
  fit: number;
  rivals: { film: Film; overlap: number }[];
}
/** Money on screen that anyone can see, plus a name people already know. A large budget alone does not make an event. */
export function isTentpole(s: GameState, f: Film): boolean {
  if (f.digitalOnly) return false;
  const cost = f.budget.physical + f.budget.post;
  if (cost < 75e6) return false;
  const known = f.franchiseId !== null && s.franchises[f.franchiseId]!.awareness >= 45;
  const star = f.characters.some((c) => c.importance === 'lead' && c.actorId !== null && s.talent[c.actorId]!.fame >= 78);
  return cost >= 150e6 || ((known || star) && f.scope === 'epic');
}
/** How hard a film presses on others: by its scale before it opens, and by what it is really selling once it has. */
function presence(g: Film, week: number): { near: number; size: number } | null {
  const gap = week - g.release!.week;
  const played = g.stage === 'released' ? g.release!.weeks[g.release!.weeks.length - 1] : undefined;
  if (played) {
    const left = played.gross[0] * 0.62 ** Math.max(0, week - played.week);
    return left < 1.5e6 ? null : { near: 0.62 / Math.max(1, Math.min(4, gap)), size: clamp(Math.log10(left / 1e6) / 1.7, 0.05, 1.3) };
  }
  if (gap < -2 || gap > 4) return null;
  return { near: gap === 0 ? 1 : gap < 0 ? 0.35 / -gap : 0.62 / gap, size: clamp(Math.log10(Math.max(1, g.budget.physical) / 2e6) / 1.9 + (g.franchiseId ? 0.2 : 0), 0.05, 1.2) };
}
/** Rates a release week: how many people go to the movies, how well the film suits the season, who else is there. */
export function scoreWeek(s: GameState, f: Film, week: number): WeekScore {
  const seg = segmentAppeal(f);
  const me = { seg, genre: f.genre, genre2: f.genre2, theme: f.theme, theme2: f.theme2 };
  const rivals: WeekScore['rivals'] = [];
  let pressure = 0;
  for (const g of activeFilms(s)) {
    if (g.id === f.id || !g.release) continue;
    const gap = week - g.release.week;
    const there = presence(g, week);
    if (!there) continue;
    const o = overlap(me, { seg: segmentAppeal(g), genre: g.genre, genre2: g.genre2, theme: g.theme, theme2: g.theme2 });
    // Even an unrelated film takes some of the week's attention and lobby space, and an event takes more of it from anything its own size.
    const event = Math.abs(gap) <= 1 && f.scope !== 'contained' && isTentpole(s, g) ? 0.16 : 0;
    pressure += (0.24 + o * 0.95 + event) * there.near * there.size + (gap === 0 ? 0.06 : 0);
    if (gap === 0 || (o > 0.4 && Math.abs(gap) <= 2)) rivals.push({ film: g, overlap: o });
  }
  // Home weighs most. The rest of the world keeps its own holidays.
  const season = seasonDemand(week, 0) * 0.72 + sum(ABROAD.map((r) => seasonDemand(week, r) * REGIONS[r]!.population)) * (0.28 / sum(ABROAD.map((r) => REGIONS[r]!.population)));
  const fit = seasonBoost(f, week);
  return { week, season, fit, rivals, score: (season * fit) / (1 + pressure * 0.62) };
}
export function pickReleaseWeek(s: GameState, f: Film, from: number, span: number, skill: number, rng: Rng): number {
  // Nothing opens before the first week of Year 1. Films ready early are spread over its first months, not piled onto day one.
  if (from < 0) {
    from = Math.floor(noise01(s.seedNum, f.id, 61) * BAL.world.openingSpread);
    span = 3;
  }
  const owner = s.studios[f.studioId]!;
  const blur = owner.ai ? 0.16 * BAL.rivalry[s.difficulty].read : 0.16;
  let best = from;
  let v = -1;
  for (let w = from; w < from + span; w++) {
    const small = f.scope === 'contained';
    const x = scoreWeek(s, f, w).score * seasonPull(owner, f, w) * (1 + rng.normal(0, blur * (1.15 - skill))) * (1 - (w - from) * (small ? 0.006 : 0.004));
    if (x > v) [v, best] = [x, w];
  }
  return best;
}

const ABROAD = [1, 2, 3, 4, 5];
/** Weeks either side of an opening in which another film can really hurt it. */
export const DATE_WINDOW = 2;
/** A film that matters to another's opening: it wants the same people, or it is an event. */
export function clashes(s: GameState, mine: Film, g: Film): 'same' | 'event' | null {
  const tag = (f: Film) => ({ seg: segmentAppeal(f), genre: f.genre, genre2: f.genre2, theme: f.theme, theme2: f.theme2 });
  if (g.budget.physical < mine.budget.physical * 0.12) return null;
  if (isTentpole(s, g)) return 'event';
  return overlap(tag(mine), tag(g)) >= 0.62 ? 'same' : null;
}
/** Tells the player when a rival's date moves into or out of the weeks around one of their own openings. */
function noteDate(s: GameState, g: Film, was: number | null, now: number): void {
  if (!s.studios[s.playerId] || g.studioId === s.playerId || !isPublic(g) || was === now) return;
  for (const f of activeFilms(s)) {
    if (f.studioId !== s.playerId || !f.release || f.stage === 'released') continue;
    const at = f.release.week;
    const before = was !== null && Math.abs(was - at) <= DATE_WINDOW;
    const after = Math.abs(now - at) <= DATE_WINDOW;
    if (!before && !after) continue;
    const how = clashes(s, f, g);
    const key = `${f.id}:${g.id}`;
    if (!how || s.week - (s.dateNotices[key] ?? -99) < 3) continue;
    s.dateNotices[key] = s.week;
    const who = s.studios[g.studioId]!.name;
    const kind = `${how === 'event' ? 'tentpole ' : ''}${GENRE_DEFS[g.genre].label.toLowerCase()} film`;
    const near = now === at ? 'the same week as' : now < at ? `${at - now === 1 ? 'a week' : 'two weeks'} before` : `${now - at === 1 ? 'a week' : 'two weeks'} after`;
    const text = after
      ? `${who} ${was === null ? 'has set' : 'moved'} ${g.title}, a ${how === 'event' ? kind : `competing ${kind}`}, ${was === null ? 'for' : 'to'} ${fridayLabel(now)}, ${near} ${f.title}.`
      : `${who} moved ${g.title}, a competing ${kind}, away from ${f.title}. It now opens ${fridayLabel(now)}.`;
    news(s, { kind: 'dates', text, filmId: g.id, studioId: g.studioId, concernsId: f.id, weight: 1 });
  }
}
export function announce(s: GameState, f: Film, week: number): Release {
  noteDate(s, f, f.release?.week ?? null, week);
  delete f.pencil;
  if (f.release) {
    f.release.week = week;
    // Only a date the trade has been told about counts as moved.
    if (f.stage === 'scheduled') f.release.moves++;
  } else f.release = { week, announced: s.week, moves: 0, bookings: [], chainScreens: new Array<number>(17).fill(0), promised: new Array<number>(17).fill(0), weeks: [], daily: [], wait: {}, openingDay: 0, openingWeekend: 0, pool: [], unserved: 0, selfReleased: [], late: 0, joined: {}, swell: vec(), opening: null, build: null };
  return f.release;
}

// ---------------------------------------------------------------- theatre circuits

export function guaranteeWeeks(f: Film, screens: number, r: number): number {
  // An event is sold as a few nights only. Circuits set aside two weeks and no more.
  if (f.releaseType === 'event') return BAL.formats.eventWeeks;
  const share = screens / REGIONS[r]!.screens;
  const base = share < 0.004 ? 1.5 : share < 0.02 ? 2.3 : share < 0.07 ? 3 : share < 0.16 ? 4 : 5;
  return Math.round(clamp(base + (f.franchiseId && share > 0.1 ? 1 : 0), 1, 8));
}

/** Leverage in a circuit negotiation, 0..1. */
export function bookingLeverage(s: GameState, f: Film, r: number, d: Distributor | null): number {
  const st = s.studios[f.studioId]!;
  const chains = CHAINS_BY_REGION[r]!;
  const rel = sum(chains.map((c) => relValue(s, st.id, chainId(c)))) / chains.length;
  return clamp((d ? clout(s, d, f, r) * 0.62 : st.commercial / 170 + st.recognition / 500) + rel / 330 + (f.franchiseId ? (s.franchises[f.franchiseId]!.popularity / 100) * 0.15 : 0) + clamp(((f.reception?.critics ?? 50) - 60) / 250, 0, 0.15) + marketHeat(s, f) * 0.05 + effect(s, st.id, 'distribution', 'booking'), 0, 1);
}

/** Most screens the circuits of a region could still commit to this film. The same sum used when a booking is made. */
export const screensOpen = (s: GameState, f: Film, r: number, week: number, weeks: number) => sum(splitAcrossCircuits(s, f, r, Infinity, week, weeks));

/** Theatres there have already shown the film. Terms for an opening can no longer be agreed, only for a longer run. */
export const alreadyOpen = (s: GameState, f: Film, r: number) => !!f.release?.bookings.some((b) => b.region === r) && s.week > opensAt(f.release, r);

/** Books a region outright. Used for distributors and AI studios, and to execute an accepted offer. */
export function bookRegion(s: GameState, f: Film, r: number, screens: number, share: number, weeks: number, floor = Math.floor(screens * BAL.exhibition.guaranteeFloor)): number {
  const rel = f.release!;
  const split = splitAcrossCircuits(s, f, r, screens, opensAt(rel, r), weeks);
  CHAINS_BY_REGION[r]!.forEach((c, i) => (rel.promised[c] = split[i]!));
  const got = sum(split);
  rel.bookings = rel.bookings.filter((b) => b.region !== r);
  if (got > 0) rel.bookings.push({ region: r, share, openingScreens: got, guaranteeWeeks: weeks, until: opensAt(rel, r) + weeks, base: got, fullWeek: opensAt(rel, r), floor: Math.min(got, floor), closed: false });
  return got;
}
/** Books every region that has a seller. Returns the share of the wanted domestic screens that was available. */
export function autoBook(s: GameState, f: Film, rng: Rng): number {
  let filled = 1;
  const rel = f.release!;
  const fc = forecast(s, f, rel.week);
  for (let r = 0; r < NR; r++) {
    if (rel.bookings.some((b) => b.region === r)) continue;
    const deal = dealFor(f, r);
    if (!deal && !rel.selfReleased.includes(r)) continue;
    const arm = s.studios[f.studioId]!.distributorId;
    const d = deal ? s.distributors[deal.distributorId]! : arm !== null ? s.distributors[arm]! : null;
    const lev = bookingLeverage(s, f, r, d);
    const read = Math.exp(rng.normal(0, 0.22));
    const screens = idealScreens(fc.opening[r]! * read, r, lev, f);
    if (fc.opening[r]! < 60 && r !== 0) continue;
    const [lo, hi] = REGIONS[r]!.domestic ? BAL.exhibition.shareBounds.domestic : BAL.exhibition.shareBounds.international;
    const share = Math.round(clamp(REGIONS[r]!.distributorShare + (lev - 0.45) * 0.1 + rng.normal(0, 0.008), lo, hi) * 200) / 200;
    const got = bookRegion(s, f, r, screens, share, guaranteeWeeks(f, screens, r));
    if (r === 0) filled = got / Math.max(1, screens);
  }
  return filled;
}

/** Turned down before any talks: too few people are expected. The player may ask again with a stronger plan. */
export const passedOver = (o: ExhibitionOffer) => o.kind === 'opening' && o.status === 'withdrawn' && !o.countered && o.screens === 0;
/** What the circuits of one region think of a film on its date, and the offer they would open with. Null screens: nobody would book it. Reads and changes nothing. */
export function opening(s: GameState, f: Film, r: number, expected = forecast(s, f, f.release!.week).opening[r]!): Omit<ExhibitionOffer, 'id' | 'filmId' | 'region' | 'kind' | 'countered' | 'expires' | 'note' | 'status'> | null {
  const rel = f.release!;
  const armId = s.studios[f.studioId]!.distributorId;
  const lev = bookingLeverage(s, f, r, armId !== null ? s.distributors[armId]! : null);
  const u = noise01(s.seedNum, f.id, r, 61);
  const read = Math.exp((u - 0.5) * 0.7) * (1 - Math.min(5, rel.moves) * 0.08);
  const ideal = idealScreens(expected * read, r, lev, f);
  const weeks = guaranteeWeeks(f, ideal, r);
  // Only screens that are free for the whole run are put on the table.
  const room = Math.min(Math.round(ideal * 1.35), screensOpen(s, f, r, opensAt(rel, r), weeks + 2));
  if (expected * read < BAL.exhibition.minScreens * BAL.exhibition.dropTickets * 7 || room < BAL.exhibition.minScreens) return null;
  const [lo, hi] = REGIONS[r]!.domestic ? BAL.exhibition.shareBounds.domestic : BAL.exhibition.shareBounds.international;
  const limitShare = clamp(REGIONS[r]!.distributorShare + (lev - 0.3) * 0.11, lo, hi);
  const screens = Math.min(room, Math.max(BAL.exhibition.minScreens, Math.round(ideal * 0.82)));
  return {
    screens,
    floor: Math.floor(screens * BAL.exhibition.guaranteeFloor),
    limitFloor: Math.round((BAL.exhibition.guaranteeFloor + 0.06 + lev * 0.28) * 1000) / 1000,
    share: Math.round(clamp(limitShare - 0.02 - u * 0.02, lo, hi) * 200) / 200,
    weeks,
    limitScreens: Math.min(room, Math.round(ideal * (1.02 + lev * 0.3))),
    limitShare,
    limitWeeks: weeks + (lev > 0.35 ? 2 : 1),
  };
}
/** Opening offers from the circuits of each self-released region. */
export function circuitOffers(s: GameState, f: Film): ExhibitionOffer[] {
  const rel = f.release!;
  const fc = forecast(s, f, rel.week);
  const out: ExhibitionOffer[] = [];
  for (const r of rel.selfReleased) {
    if (dealFor(f, r) || alreadyOpen(s, f, r) || s.exhibitionOffers.some((o) => o.filmId === f.id && o.region === r && o.kind === 'opening')) continue;
    const o = opening(s, f, r, fc.opening[r]!);
    const base = { id: newId(s), filmId: f.id, region: r, kind: 'opening' as const, countered: false, expires: rel.week, note: '' };
    if (o) out.push({ ...base, ...o, status: 'open' });
    else out.push({ ...base, screens: 0, share: 0, weeks: 0, floor: 0, limitScreens: 0, limitShare: 0, limitWeeks: 0, limitFloor: 0, status: 'withdrawn', note: 'No circuit here will book it. Too few people are expected to turn up. A bigger campaign, or a better fit for how you sell it, could change that.' });
  }
  return out;
}

export function counterExhibition(s: GameState, o: ExhibitionOffer, ask: { screens: number; share: number; weeks: number; floor?: number }): ExhibitionOffer['status'] {
  if (o.countered || o.status !== 'open') throw new Error('The circuits have already answered.');
  const rng = rngFor(s, 'negotiation');
  const f = s.films[o.filmId]!;
  const [lo, hi] = REGIONS[o.region]!.domestic ? BAL.exhibition.shareBounds.domestic : BAL.exhibition.shareBounds.international;
  // The guaranteed minimum is judged as a share of the opening count, so asking for more screens does not hide it.
  const kept = clamp((ask.floor ?? (o.floor / Math.max(1, o.screens)) * ask.screens) / Math.max(1, ask.screens), 0, 1);
  const want = { screens: Math.round(Math.max(1, ask.screens)), share: clamp(ask.share, lo, hi), weeks: clamp(Math.round(ask.weeks), 1, 8) };
  o.countered = true;
  const strain = Math.max(0, want.screens / Math.max(1, o.limitScreens) - 1) / 0.35 + Math.max(0, want.share - o.limitShare) / 0.025 + Math.max(0, want.weeks - o.limitWeeks) * 0.6 + Math.max(0, kept - o.limitFloor) / 0.18;
  if (strain <= 0.001) {
    Object.assign(o, want);
    o.floor = Math.round(want.screens * kept);
    o.status = 'final';
    o.note = 'The circuits agree to your terms.';
  } else if (rng.chance(clamp(0.08 + strain * 0.2, 0.05, 0.92))) {
    o.status = 'withdrawn';
    o.note = 'The circuits pulled the offer. A different opening date would restart the talks.';
    for (const c of CHAINS_BY_REGION[o.region]!) bumpRel(s, f.studioId, chainId(c), -3);
  } else {
    const k = rng.range(0.3, 0.8);
    const held = o.floor / Math.max(1, o.screens);
    o.screens = Math.round(o.screens + (Math.min(o.limitScreens, want.screens) - o.screens) * k);
    o.share = Math.round((o.share + (Math.min(o.limitShare, want.share) - o.share) * k) * 200) / 200;
    o.weeks = Math.round(o.weeks + (Math.min(o.limitWeeks, want.weeks) - o.weeks) * k);
    o.floor = Math.floor(o.screens * (held + (Math.min(o.limitFloor, kept) - held) * k));
    o.status = 'final';
    o.note = 'Their last offer.';
  }
  return o.status;
}

/**
 * Open offers follow what the circuits still have. When another film takes screens, the offer says so
 * before anyone accepts it, and an accepted offer is always booked in full.
 */
export function refreshOffer(s: GameState, o: ExhibitionOffer): boolean {
  if (o.status !== 'open' && o.status !== 'final') return false;
  const f = s.films[o.filmId]!;
  const rel = f.release;
  if (!rel) return false;
  const was = o.screens;
  const from = o.kind === 'opening' ? rel.week : s.week;
  let open = screensOpen(s, f, o.region, from, o.weeks);
  if (open >= o.screens) return false;
  if (o.kind === 'extension') while (open < 1 && o.weeks > 1) open = screensOpen(s, f, o.region, from, --o.weeks);
  open = Math.min(open, was);
  if (open < 1) {
    o.status = 'withdrawn';
    o.note = o.kind === 'opening' ? 'Other films have taken every screen. Try another date.' : 'Other films have taken every screen.';
    s.decisions = s.decisions.filter((d) => d.data.offerId !== o.id);
    return true;
  }
  o.floor = Math.floor((o.floor / Math.max(1, was)) * open);
  o.screens = open;
  o.limitScreens = Math.min(o.limitScreens, open);
  o.note = `Other films booked some of these screens. The offer is now ${open.toLocaleString('en-US')} for ${o.weeks} week${o.weeks > 1 ? 's' : ''}. It was ${was.toLocaleString('en-US')}.`;
  return true;
}
/** What moving to another week does to theatres already under contract. Shown before the move and applied as shown. */
export function rebooking(s: GameState, f: Film, week: number): { region: number; had: number; open: number }[] {
  return (f.release?.bookings ?? []).map((b) => ({ region: b.region, had: b.openingScreens, open: Math.min(b.openingScreens, screensOpen(s, f, b.region, week, b.guaranteeWeeks)) }));
}

/** Films whose commitment has ended face the circuits again. Returns films whose run is over everywhere. */
export function reviewRuns(s: GameState, running: Film[], askPlayer: (f: Film, r: number, screens: number, weeks: number) => void): Film[] {
  const E = BAL.exhibition;
  const due: { f: Film; b: RegionBooking; busy: number }[] = [];
  for (const f of running) {
    const last = f.release!.weeks[f.release!.weeks.length - 1]!;
    for (const b of f.release!.bookings) if (!b.closed && s.week + 1 >= b.until) due.push({ f, b, busy: last.screens[b.region]! > 0 ? last.tickets[b.region]! / last.screens[b.region]! : 0 });
  }
  // The fullest rooms are renewed first.
  due.sort((x, y) => y.busy - x.busy || x.f.id - y.f.id || x.b.region - y.b.region);
  for (const { f, b } of due) {
    const rel = f.release!;
    const last = rel.weeks[rel.weeks.length - 1]!;
    const r = b.region;
    const screens = last.screens[r]!;
    const per = screens > 0 ? last.tickets[r]! / 7 / screens : 0;
    const talk = rel.swell[r]!;
    const trend = holdOf(f, r);
    // A slow release stays where it is, a week at a time, until there is something to decide.
    const build = rel.build;
    if (build?.stage === 'ending') {
      b.closed = true;
      continue;
    }
    if (build?.stage === 'small' && build.asked < BAL.formats.build.times && s.week - rel.week < 12 && per * trend >= E.dropTickets * 1.5) {
      extendRun(s, f, r, Math.max(E.minScreens, screens), 1, s.week + 1, Infinity);
      continue;
    }
    // A run sold as a few nights only comes back for more when the rooms were full.
    if ((f.releaseType === 'event' && per * trend < E.targetTickets * 0.9) || per * trend < E.dropTickets || last.gross[r]! < BAL.boxOffice.minRunGross * (r === 0 ? 1 : 0.4) || s.week - rel.week > 26 + Math.max(0, talk) * 14) {
      b.closed = true;
      continue;
    }
    const hot = per * trend > E.targetTickets * 1.05;
    const weeks = per * trend > E.targetTickets * 0.6 ? 2 : 1;
    const next = Math.max(E.minScreens, Math.round(clamp((per * trend) / E.targetTickets, 0.35, hot ? 2.6 : 1) * screens));
    if (rel.selfReleased.includes(r) && !dealFor(f, r) && s.studios[f.studioId]!.isPlayer && !hands(s, f, 'release')) {
      if (!s.exhibitionOffers.some((o) => o.filmId === f.id && o.region === r && o.kind === 'extension' && (o.status === 'open' || o.status === 'final'))) askPlayer(f, r, next, weeks + 1);
      continue;
    }
    // Only a minimum is promised, and never most of what is left, so one renewal cannot shut out a film people still want. The rest follows ticket sales.
    const room = (w: number) => Math.round(screensOpen(s, f, r, s.week + 1, w) * E.renewal);
    const floor = Math.max(E.minScreens, Math.floor(next * E.guaranteeFloor));
    const w = weeks > 1 && room(weeks) < floor ? 1 : weeks;
    extendRun(s, f, r, Math.min(floor, Math.max(E.minScreens, room(w))), w, s.week + 1, Infinity);
  }
  return running.filter((f) => f.release!.bookings.every((b) => b.closed));
}
export function extendRun(s: GameState, f: Film, r: number, screens: number, weeks: number, from: number, floor = Math.floor(screens * BAL.exhibition.guaranteeFloor)): void {
  const rel = f.release!;
  const b = rel.bookings.find((x) => x.region === r)!;
  // Free this film's own hold first, then contract the new screens out of what the circuits have left.
  b.until = from;
  const split = splitAcrossCircuits(s, f, r, screens, from, weeks);
  const got = sum(split);
  if (got < 1) {
    b.closed = true;
    return;
  }
  CHAINS_BY_REGION[r]!.forEach((c, i) => (rel.promised[c] = split[i]!));
  b.base = got;
  // Agreed terms are met in full in the first week. A bare minimum is topped up by demand from the start.
  b.fullWeek = floor === Infinity ? from - 1 : from;
  b.until = from + weeks;
  b.floor = Math.min(got, floor);
}
