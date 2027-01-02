import { line, type LineKey } from '../config/lines';
import { BAL } from '../config/balance';
import { NG } from '../config/genres';
import { CHAINS_BY_REGION, NR, REGIONS } from '../config/regions';
import { bumpRel, chainId, domestic, filmCost, filmProfit, international, news, receive, rngFor, sum } from '../core';
import { clamp } from '../rng';
import type { Deal, Film, GameState, Studio } from '../types';
import { payProducer } from './boxoffice';
import { offerWindow } from './digital';
import { deactivate } from './film';
import { genreIdx, regionShare } from './filmmath';
import { canFound, foundFranchise, franchiseResult } from './franchise';
import { noteResult } from './market';
import { careerEffects } from './talent';
import { careerNews } from './events';
import { money } from './production';
import { reportedBudget } from '../insight/market';

export function openingNews(s: GameState, f: Film): void {
  const rel = f.release!;
  const wk = rel.weeks[0]!;
  const st = s.studios[f.studioId]!;
  const perScreen = domestic(wk.screens) ? rel.openingWeekend / domestic(wk.screens) : 0;
  const expected = f.expected;
  const ratio = expected > 0 ? sum(wk.gross) / expected : 1;
  const base = { filmId: f.id, studioId: st.id };
  const say = (key: LineKey) => line(s, key, f.id, { film: f.title, studio: st.name, money: money(rel.openingWeekend), n: domestic(wk.screens).toLocaleString('en-US') });
  if (wk.rank === 1 && rel.openingWeekend > 90e6) news(s, { kind: 'record', text: say('opensBig'), ...base, weight: 3 });
  else if (ratio > 1.7 && rel.openingWeekend > 3e6) news(s, { kind: 'hit', text: say('surprise'), ...base, weight: 3 });
  else if (ratio < 0.5 && filmCost(f) + sum(f.deals.map((d) => d.marketingSpent)) > 60e6) news(s, { kind: 'flop', text: say('stumbles'), ...base, weight: 3 });
  else if (perScreen > 14_000 && domestic(wk.screens) < 1200) news(s, { kind: 'hit', text: say('soldOut'), ...base, weight: 2 });
  else if (st.isPlayer) news(s, { kind: 'release', text: line(s, 'firstWeek', f.id, { film: f.title, money: money(sum(wk.gross)) }), ...base, weight: 1 });
}

const STANDING = ['commercial', 'prestige', 'recognition'] as const;
/** What a film of this size, return and reviews does for a studio's three standings, from where they would be without it. */
function standingFrom(st: Studio, had: readonly number[], size: number, roi: number, critics: number): [number, number, number] {
  const [c, p, r] = STANDING.map((k, i) => st[k] - had[i]!) as [number, number, number];
  const earned = clamp(size * 86 + roi * 13, 0, 100);
  const praised = clamp((critics - 22) * 1.12, 0, 88);
  return [(earned - c) * (earned > c ? 0.085 : 0.045 * (0.5 + size)), (praised - p) * (praised > p ? 0.07 : 0.05), (size * 70 - r) * 0.05 + size * 1.2];
}
const sizeOf = (gross: number) => clamp(Math.log10(Math.max(1, gross) / 1e6) / 3, 0, 1);
/** Weeks of tickets before anybody draws conclusions about the studio. */
export const NOTICED = 4;
/**
 * A hit is public long before its last theatre closes. From the fourth week a studio is given what the tickets sold so far have already earned it, judged as if
 * the film will lose everything it cost, so that the end of the run only ever adds to it. `studioResult` settles the rest against the same total.
 */
export function creditRun(s: GameState, f: Film): void {
  const weeks = f.release?.weeks.length ?? 0;
  if (weeks < NOTICED || !f.reception) return;
  const st = s.studios[f.studioId]!;
  const had = f.credited ?? [0, 0, 0];
  const now = standingFrom(st, had, sizeOf(sum(f.gross)), -1, f.reception.critics).map((x, i) => Math.round(Math.max(had[i]!, x) * 1000) / 1000) as [number, number, number];
  if (now.every((x, i) => x === had[i])) return;
  const known = st.recognition;
  STANDING.forEach((k, i) => { st[k] = clamp(st[k] + now[i]! - had[i]!, 0, 100); });
  if (!f.credited && known < 25 && now[0] >= 2) news(s, { kind: 'studio', text: `${f.title} has taken ${money(sum(f.gross))} worldwide in ${weeks} weeks, and ${st.name} is no longer a name people have to look up.`, filmId: f.id, studioId: st.id, weight: st.isPlayer ? 3 : 2 });
  f.credited = now;
}

export function studioResult(s: GameState, f: Film): void {
  const st = s.studios[f.studioId]!;
  const rec = f.reception!;
  const gross = sum(f.gross);
  const cost = Math.max(1, filmCost(f));
  const outlook = f.receipts + projectedAncillary(f) * (1 - f.equity.share) - f.investorPaid + f.equity.amount - f.backendPaid;
  const roi = clamp(outlook / cost - 1, -1, 3);
  const size = sizeOf(gross);
  // Both standings chase what the studio's recent films actually did, so neither can only go up.
  // What the run already brought while it was playing is taken out first, so the whole film counts once.
  const had = f.credited ?? [0, 0, 0];
  delete f.credited;
  const whole = standingFrom(st, had, size, clamp(roi, -1, 1.5), rec.critics);
  STANDING.forEach((k, i) => { st[k] = clamp(st[k] - had[i]! + whole[i]!, 0, 100); });
  const g = genreIdx(f.genre);
  const liked = clamp((rec.audience - 5.4) / 3, 0, 1);
  for (let i = 0; i < NG; i++) st.identity.genre[i] = clamp(st.identity.genre[i]! * 0.93 + (i === g ? 0.16 * (0.35 + liked) : f.genre2 && i === genreIdx(f.genre2) ? 0.05 * liked : 0), 0, 1);
  for (const k in st.identity.theme) if ((st.identity.theme[k]! *= 0.93) < 0.03) delete st.identity.theme[k];
  st.identity.theme[f.theme] = clamp((st.identity.theme[f.theme] ?? 0) + 0.16 * (0.35 + liked), 0, 1);
  // A name for a particular kind of film comes only from films people liked, and fades slowly. Several can be held at once.
  const pair = `${f.genre}|${f.theme}`;
  for (const k in st.identity.pair) if (k !== pair && (st.identity.pair[k] = Math.round(st.identity.pair[k]! * 975) / 1000) < 0.03) delete st.identity.pair[k];
  const loved = clamp((rec.audience - 6.3) / 2.2, 0, 1) * (0.4 + size * 0.6);
  if (loved > 0) st.identity.pair[pair] = Math.round(clamp((st.identity.pair[pair] ?? 0) + loved * 0.34, 0, 1) * 1000) / 1000;
  st.talentStanding = clamp(st.talentStanding + f.environment * 3 + clamp(roi, -0.5, 1) * 0.6, 0, 100);
  if (gross > 1e6) {
    const share = regionShare(f.gross);
    for (let r = 0; r < NR; r++) st.regional[r] = Math.round(clamp(st.regional[r]! + clamp(share[r]! / [0.42, 0.2, 0.2, 0.06, 0.08, 0.04][r]! - 1, -0.7, 1.4) * 3, 50, 160));
  }
  // Partners remember whether the film paid off for them.
  for (const d of f.deals) {
    const net = d.receipts - d.marketingSpent - d.paidToProducer;
    // Everyone in the trade has had an honest flop. It costs less goodwill than a success earns.
    const paid = clamp(net / Math.max(1e6, d.marketingSpent), -1, 1.5);
    bumpRel(s, d.distributorId, st.id, paid * (paid < 0 ? 4 : 7));
  }
  for (const b of f.release!.bookings) {
    const first = f.release!.weeks[0]!;
    const per = first.screens[b.region]! ? first.tickets[b.region]! / 7 / first.screens[b.region]! : 0;
    const mood = clamp((per - 45) / 45, -1, 1.2) * 3;
    for (const c of CHAINS_BY_REGION[b.region]!) bumpRel(s, st.id, chainId(c), mood, 1);
  }
}

// ---------------------------------------------------------------- after theatres

type HomeTerms = Pick<Deal, 'regions' | 'feePct' | 'marketing' | 'recoupPct' | 'minimumGuarantee'>;
/** What home release, streaming and television should bring the producer after a given box office. */
function homeValue(f: Film, gross: number, deals: (HomeTerms & { spent: number; receipts: number })[]): number {
  const A = BAL.ancillary;
  const aud = f.reception?.audience ?? 5.5;
  const cr = f.reception?.critics ?? 45;
  const love = clamp(0.38 + (aud - 5) * 0.27 + (cr - 45) / 150, 0.15, 2.2);
  const size = f.scope === 'epic' ? 6 : f.scope === 'moderate' ? 2.6 : 1.5;
  const evergreen = [f.theme, f.theme2].includes('christmas') ? 1.35 : f.format === 'animation' ? 1.25 : 1;
  // Services pay for titles their subscribers have heard of. A film nobody saw brings little, unless critics made its name.
  const heard = clamp(Math.log10(Math.max(1, gross) / 2.5e5) / 2.1, 0, 1);
  const serious = ['drama', 'documentary', 'thriller', 'musical'].includes(f.genre) ? 1 : 0.6;
  const acclaim = clamp((cr - 68) / 28, 0, 1) * serious;
  // Home value grows more slowly than the box office.
  const value = (A.base * size * BAL.home[f.genre] * Math.min(1.5, 0.08 + heard * 0.92 + acclaim * 0.8) + A.perGross * Math.pow(gross, 0.9) * (1 + acclaim * 0.2)) * love * evergreen;
  let keep = 0;
  for (let r = 0; r < NR; r++) {
    const w = [0.52, 0.18, 0.13, 0.04, 0.07, 0.06][r]!;
    const d = deals.find((x) => x.regions.includes(r));
    keep += w * (d ? 1 - d.feePct * 0.6 : 0.94);
  }
  // Marketing the distributor never recouped from theatres comes out of its share of home revenue first.
  let owed = 0;
  for (const d of deals) owed += Math.max(0, d.spent * d.recoupPct + Math.max(0, d.minimumGuarantee) - d.receipts * (1 - d.feePct));
  return Math.max(0, Math.round(value * keep - owed * 0.5));
}
export const projectedAncillary = (f: Film) => homeValue(f, sum(f.gross), f.deals.map((d) => ({ ...d, spent: d.marketingSpent })));
/** The same estimate before a release, for weighing theatres against a flat digital sale. */
export const expectedHome = (f: Film, gross: number, receipts: number, terms: HomeTerms | null) => homeValue(f, gross, terms ? [{ ...terms, spent: terms.marketing, receipts }] : []);

/** How much of a film's home income should have arrived by a given week. */
export function libraryBy(L: NonNullable<Film['library']>, week: number): number {
  const span = BAL.ancillary.years * 52;
  const t = week - L.start + 4;
  if (week < L.start) return 0;
  return Math.round(L.total * (t >= span ? 1 : (1 - Math.exp(-t / 55)) / (1 - Math.exp(-span / 55))));
}
/** Library income arrives every four weeks, steeply at first, then a long tail. */
export function stepLibrary(s: GameState): void {
  if (s.week % 4 !== 0) return;
  for (const f of Object.values(s.films)) {
    const L = f.library;
    if (!L || s.week < L.start) continue;
    // Old films people still love are licensed again every year. Forgotten ones are not.
    const age = s.week - L.start;
    if (age >= BAL.ancillary.years * 52 && Math.floor(age / 52) !== Math.floor((age - 4) / 52)) relicense(s, f);
    if (L.paid >= L.total) continue;
    const t = s.week - L.start + 4;
    const due = libraryBy(L, s.week) - L.paid;
    if (due <= 0) continue;
    L.paid += due;
    receive(s, f, due, 'ancillary', t <= 26 ? 'Digital and home release' : t <= 104 ? 'Streaming and television' : 'Library licensing');
  }
}

/** What a film would bring in a normal year once its first five are over. */
export function yearlyLicence(f: Film): number {
  if (!f.library || f.library.sold || !f.reception) return 0;
  const r = f.reception;
  const lasting = clamp((r.audience - 5.8) / 2, 0, 1.3) * 0.7 + clamp((r.critics - 60) / 35, 0, 1) * 0.5 + (f.awards.some((a) => a.won) ? 0.3 : 0);
  const x = Math.round(f.library.total * BAL.ancillary.tail * lasting);
  return x >= 5_000 ? x : 0;
}
function relicense(s: GameState, f: Film): void {
  const x = yearlyLicence(f);
  if (!x || s.studios[f.studioId]!.closed !== null) return;
  f.library!.total += x;
}
/** New attention for a finished film: an award, or the next chapter of its series. Adds to what home release still owes. */
export function catalogueLift(f: Film, share: number): void {
  if (f.library && !f.library.sold) f.library.total += Math.round(f.library.total * share);
}

export function toLibrary(s: GameState, f: Film): void {
  f.stage = 'library';
  f.library = { start: Math.max(s.week + 1, (f.release?.week ?? s.week) + BAL.ancillary.startAfter), total: projectedAncillary(f), paid: 0 };
  deactivate(s, f);
}

/** A theatrical run has ended everywhere. Settles what it meant for everyone involved. */
export function closeRun(s: GameState, f: Film): void {
  const gross = sum(f.gross);
  const st = s.studios[f.studioId]!;
  for (const d of f.deals) payProducer(s, f, d, true);
  studioResult(s, f);
  careerEffects(s, f);
  franchiseResult(s, f);
  const all = filmCost(f) + sum(f.deals.map((d) => d.marketingSpent));
  noteResult(s, f);
  toLibrary(s, f);
  offerWindow(s, f);
  const net = filmProfit(f) + f.library!.total;
  const base = { filmId: f.id, studioId: st.id };
  // What a rival was left with is its own business. The trade goes by tickets and the budget as reported.
  const paid = reportedBudget(s, f);
  const end = { film: f.title, studio: st.name, money: money(gross) };
  if (st.isPlayer ? net > 80e6 || (gross > all * 6 && gross > 15e6) : gross > 15e6 && (gross > Math.max(paid * 3.4, 60e6 + paid * 2) || gross > paid * 7)) news(s, { kind: 'hit', text: line(s, 'triumph', f.id, end), ...base, weight: 2 });
  else if (st.isPlayer ? net < -45e6 : paid > 40e6 && gross < paid * 1.5) news(s, { kind: 'flop', text: line(s, 'disappoints', f.id, end), ...base, weight: 2 });
  if (domestic(f.gross) > 1e6 && international(f.gross) > domestic(f.gross) * 3 && gross > 20e6) {
    const r = f.gross.indexOf(Math.max(...f.gross));
    news(s, { kind: 'hit', text: line(s, 'abroad', f.id, { film: f.title, region: REGIONS[r]!.name, n: Math.round((f.gross[r]! / gross) * 100) }), ...base, weight: 1 });
  }
  careerNews(s, f);
  // Rival studios turn their own successes into series.
  if (st.ai && canFound(s, f) && gross > Math.max(60e6, all * 3) && f.reception!.audience > 6.6 && rngFor(s, 'ai').chance(0.1 + st.ai.series * 0.35)) {
    const fr = foundFranchise(s, f);
    news(s, { kind: 'franchise', text: `${st.name} plans to build a franchise around ${f.title}.`, ...base, franchiseId: fr.id, weight: 2 });
  }
}

/** What a buyer pays in a hurry for everything a studio's films still have to earn at home. */
export function libraryValue(s: GameState, st: Studio): number {
  const left = Object.values(s.films).filter((f) => f.studioId === st.id && f.library && f.library.total > f.library.paid).map((f) => f.library!.total - f.library!.paid);
  return Math.round(sum(left) * 0.7 + left.length * 120_000);
}
