import { hands } from './authority';
import { agreePlan, leftToSpend } from './approval';
import { BAL } from '../config/balance';
import { NR, REGIONS } from '../config/regions';
import { creditLimit, news, relValue, chainId, rngFor, spendable, sum, vec } from '../core';
import { CHAINS_BY_REGION } from '../config/regions';
import { clamp } from '../rng';
import type { Film, GameState } from '../types';
import { extendRun, screensOpen } from './distribution';
import { roundMoney } from './filmmath';
import { dealFor } from './marketing';
import { ask, money } from './production';
import { holdOf, satisfaction } from './response';

/**
 * A film that opens in a few theatres first. The studio pays for a small campaign and keeps the rest of its money. Once people have been, it knows
 * something nobody knew before, and circuits have seen their own ticket sales. Only then does anybody talk about going further: how many theatres,
 * and how much more money. Going wide is an option the film has to earn. It was never a promise.
 */
const P = BAL.formats.build;

export interface Widening {
  /** Screens circuits will commit in each region where the film plays, on top of nothing. Zero where they will not. */
  screens: number[];
  weeks: number;
  /** What the studio would spend from here to tell more people where it sells the film itself, including anything it held back. */
  campaign: number;
  /** How full the rooms are against what a circuit hopes for. */
  full: number;
}
const playing = (f: Film, r: number) => f.release!.bookings.some((b) => b.region === r && !b.closed);
/** What last week's rooms say: tickets for each screen and day against what circuits hope for, with how well the film is holding. */
export function demandOf(f: Film): number {
  const last = f.release!.weeks.at(-1);
  if (!last) return 0;
  let had = 0;
  let room = 0;
  for (let r = 0; r < NR; r++) {
    if (!last.screens[r] || !playing(f, r)) continue;
    had += (last.tickets[r]! / 7) * holdOf(f, r);
    room += last.screens[r]!;
  }
  return room ? had / room / BAL.exhibition.targetTickets : 0;
}
/** What circuits would really book now, out of screens nobody else holds. Null when there is nothing to offer, or no room for it this week. */
export function wideningOf(s: GameState, f: Film, from: number): Widening | null {
  const rel = f.release!;
  const last = rel.weeks.at(-1);
  const full = demandOf(f);
  if (!last || full < P.ready || satisfaction(f) <= 0) return null;
  const weeks = full > 1 ? 3 : 2;
  const screens = REGIONS.map((reg, r) => {
    const now = last.screens[r]!;
    if (!now || !playing(f, r)) return 0;
    const per = ((last.tickets[r]! / 7 / now) * holdOf(f, r)) / BAL.exhibition.targetTickets;
    if (per < P.ready * 0.8) return 0;
    // Circuits multiply what is full, and never past what a well filled film of this size gets.
    const most = reg.screens * P.most[f.scope];
    const want = Math.min(most, now * P.step * clamp(per, 0.5, 1.6) + (reg.screens / 50_000) * P.extra * clamp(per - 0.5, 0, 1));
    const got = Math.min(Math.round(want), screensOpen(s, f, r, from, weeks));
    return got > now * 1.25 ? got : 0;
  });
  if (!sum(screens)) return null;
  const held = f.campaign ? Math.max(0, f.campaign.budget - f.campaign.spent - sum(f.deals.map((d) => Math.max(0, d.marketing - d.marketingSpent)))) : 0;
  const own = sum(screens.map((x, r) => (dealFor(f, r) ? 0 : x * REGIONS[r]!.mediaCost)));
  return { screens, weeks, campaign: own ? roundMoney(Math.max(held, own * P.perScreen)) : 0, full };
}
/**
 * Books what was offered and commits the money. Where another film has taken the screens since, this one keeps what it has. When that is so everywhere,
 * nothing is spent and circuits look again later. Returns the screens booked.
 */
export function widen(s: GameState, f: Film, w: Widening, from: number): number {
  const rel = f.release!;
  const last = rel.weeks.at(-1)!;
  const booked = vec();
  for (let r = 0; r < NR; r++) {
    if (!w.screens[r] || !playing(f, r)) continue;
    const n = Math.min(w.screens[r]!, screensOpen(s, f, r, from, w.weeks));
    if (n < last.screens[r]! * 1.1) continue;
    extendRun(s, f, r, n, w.weeks, from);
    booked[r] = rel.bookings.find((b) => b.region === r)!.base;
  }
  const got = sum(booked);
  if (!got) {
    rel.build = { ...rel.build!, week: s.week, blocked: true };
    return 0;
  }
  rel.build = { ...rel.build!, stage: 'wider', week: s.week, blocked: false };
  const c = f.campaign;
  if (!c) return got;
  // The money goes where the theatres are, and each company pays only for its own places: a distributor what its contract still holds, the studio what it agreed to today.
  const dollars = vec();
  const put = (amount: number, regions: number[]) => {
    const some = regions.some((r) => booked[r]) ? regions.filter((r) => booked[r]) : regions;
    const t = sum(some.map((r) => Math.max(1, booked[r]!) * REGIONS[r]!.mediaCost));
    for (const r of some) dollars[r]! += (amount * Math.max(1, booked[r]!) * REGIONS[r]!.mediaCost) / t;
  };
  for (const d of f.deals) put(Math.max(0, d.marketing - d.marketingSpent), d.regions);
  const own = REGIONS.flatMap((_, r) => (booked[r] && !dealFor(f, r) ? [r] : []));
  if (own.length) put(w.campaign * Math.min(1, sum(own.map((r) => booked[r]!)) / sum(own.map((r) => w.screens[r]!))), own);
  const all = sum(dollars);
  c.budget = Math.round(c.spent + all);
  if (all > 0) c.regions = dollars.map((x) => x / all) as typeof c.regions;
  return got;
}
/**
 * Once a week, for every slow release that has yet to go wide. The player is asked at most three times, with three weeks between, and only when there is
 * something real to say yes to. Distributors, delegates and rivals answer the same question with the same offer.
 */
export function stepBuild(s: GameState, f: Film): void {
  const rel = f.release!;
  const b = rel.build;
  if (!b || b.stage === 'wider' || b.stage === 'ending' || rel.weeks.length < P.wait) return;
  const mine = f.studioId === s.playerId && !hands(s, f, 'release') && rel.selfReleased.some((r) => playing(f, r));
  const w = wideningOf(s, f, s.week + 1);
  if (!w) {
    // Full rooms and no free screens: worth waiting for, and worth saying once.
    if (demandOf(f) >= P.ready && satisfaction(f) > 0 && !b.blocked) {
      rel.build = { ...b, blocked: true };
      if (f.studioId === s.playerId) news(s, { kind: 'release', text: `${f.title} is filling its theatres, and circuits have no screens to spare this week. They will look again.`, filmId: f.id, studioId: f.studioId, weight: 2 });
    }
    return;
  }
  if (b.asked >= P.times || (b.blocked && s.week - b.week < 1) || (b.asked > 0 && s.week - b.week < P.apart) || s.decisions.some((d) => d.kind === 'platform' && d.filmId === f.id)) return;
  rel.build = { ...b, asked: b.asked + 1, week: s.week, blocked: false };
  if (!mine) return void decide(s, f, w);
  const list = w.screens.map((x, r) => (x ? `${x.toLocaleString('en-US')} in ${REGIONS[r]!.name}` : '')).filter(Boolean).join(', ');
  const spent = f.adsPaid;
  const more = askFor(s, f, w);
  ask(s, {
    kind: 'platform',
    film: f,
    title: `Theatres want more of ${f.title}`,
    body: `It plays on ${sum(rel.weeks.at(-1)!.screens).toLocaleString('en-US')} screens and they are filling. Circuits offer ${list}, for ${w.weeks} weeks from now. ${w.campaign ? `To make it known there your team would commit ${money(w.campaign)} more, on top of ${money(spent)} already spent. Neither comes back if people stay away.` : 'Your distributor pays for making it known there, out of the campaign it has already promised.'}`,
    options: [
      { id: 'wider', label: 'Go wider', detail: w.campaign ? `Books the screens and commits ${money(w.campaign)}.` : 'Books the screens. It costs you nothing more.' },
      ...(more ? [{ id: 'more', label: 'Ask for more theatres', detail: `One try at about ${Math.round((P.ask - 1) * 100)}% more screens${more.campaign ? `, with ${money(more.campaign)} behind them` : ''}. If they refuse, you get what is on the table now.` }] : []),
      { id: 'stay', label: 'Stay as it is', detail: 'No new money. Screens follow ticket sales, and circuits may ask again if it keeps filling.' },
      { id: 'finish', label: 'Let it finish', detail: 'It plays out what is booked and nothing more is spent.' },
    ],
    fallback: 'stay',
    weeks: 2,
    data: { campaign: w.campaign, weeks: w.weeks, ...Object.fromEntries(w.screens.map((x, r) => [`r${r}`, x])) },
  });
}
function askFor(s: GameState, f: Film, w: Widening): Widening | null {
  const screens = w.screens.map((x, r) => (x ? Math.min(Math.round(x * P.ask), screensOpen(s, f, r, s.week + 1, w.weeks)) : 0));
  return sum(screens) > sum(w.screens) * 1.08 ? { ...w, screens, campaign: roundMoney((w.campaign * sum(screens)) / sum(w.screens)) } : null;
}
/** What a distributor, a rival or the player's own team does with the offer. A cap set by the player is a cap here too. */
function decide(s: GameState, f: Film, w: Widening): void {
  const st = s.studios[f.studioId]!;
  // A distributor spends what its contract says and no more. A studio stops where it would hurt, and the player's team at what was approved.
  const cap = st.isPlayer ? leftToSpend(f) : Infinity;
  const purse = Math.max(0, (st.isPlayer ? spendable(s, st) : st.cash + creditLimit(s, st) * 0.4) * 0.3);
  const got = widen(s, f, { ...w, campaign: roundMoney(Math.min(cap, purse, w.campaign)) }, s.week + 1);
  if (got && st.isPlayer) news(s, { kind: 'release', text: `${f.title} fills its first theatres and goes wider, to ${got.toLocaleString('en-US')} screens.`, filmId: f.id, studioId: st.id, weight: 2 });
}
/** Carries out the player's answer. Nothing is booked or spent twice: the offer goes with the question. */
export function answerBuild(s: GameState, f: Film, d: Record<string, number>, choice: string): void {
  const rel = f.release;
  if (f.stage !== 'released' || !rel?.build || rel.build.stage === 'wider') return;
  if (choice === 'finish') {
    rel.build = { ...rel.build, stage: 'ending', week: s.week };
    return;
  }
  if (choice !== 'wider' && choice !== 'more') return;
  let w: Widening = { screens: REGIONS.map((_, r) => d[`r${r}`] ?? 0), weeks: d.weeks!, campaign: d.campaign!, full: demandOf(f) };
  if (choice === 'more') {
    const more = askFor(s, f, w);
    const regions = w.screens.flatMap((x, r) => (x ? [r] : []));
    const tie = sum(regions.map((r) => sum(CHAINS_BY_REGION[r]!.map((c) => relValue(s, f.studioId, chainId(c)))) / CHAINS_BY_REGION[r]!.length)) / Math.max(1, regions.length);
    const yes = rngFor(s, 'negotiation').chance(clamp(0.3 + (w.full - 0.8) * 0.5 + tie / 160, 0.1, 0.9));
    if (more && yes) w = more;
    news(s, { kind: 'deal', text: more && yes ? `Circuits give ${f.title} more theatres than they first offered.` : `Circuits hold to their first offer for ${f.title}.`, filmId: f.id, studioId: f.studioId, weight: 2 });
  }
  const got = widen(s, f, w, s.week);
  // The price was on the button. Only what is new comes on top of what was approved before.
  if (got) agreePlan(s, f);
  if (!got) news(s, { kind: 'release', text: `Other films took the screens first. ${f.title} stays where it is, and nothing more was spent.`, filmId: f.id, studioId: f.studioId, weight: 2 });
}
