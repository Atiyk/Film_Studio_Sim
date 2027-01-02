import { SEGMENTS } from '../config/genres';
import { PRIORITY_IDS, split, SPLITS } from '../config/marketing';
import { REGIONS } from '../config/regions';
import { sum } from '../core';
import { leftToSpend } from '../systems/approval';
import { segmentAppeal } from '../systems/filmmath';
import type { Film, GameState, Priority, Split } from '../types';

/** How a campaign is going, in a word. The number behind it is never shown. */
export function campaignWord(s: GameState, f: Film): { word: string; note: string } | null {
  const c = f.campaign;
  if (!c || s.week < c.startWeek || c.spent <= 0 || !['scheduled', 'released'].includes(f.stage)) return null;
  const x = Math.max(...c.momentum);
  if (x >= 0.7) return { word: 'Everyone is talking', note: 'People are passing it on faster than the ads can.' };
  if (x >= 0.52) return { word: 'Building', note: 'Each week finds it a little better known than the money explains.' };
  if (x >= 0.32) return { word: 'Steady', note: 'It is doing what it was paid to do.' };
  return { word: 'Losing steam', note: 'People have seen it and moved on. Something fresh would help.' };
}

/** What a campaign has done so far, from what was paid and what was seen. It says nothing about what it will do or what it earned. */
export interface CampaignReport {
  approved: number | null;
  spent: number;
  left: number;
  /** Paid by distributors under their own contracts. */
  theirs: number;
  /** What the studio's campaign money went to, largest first. Trailers and premieres are in `once`. */
  funded: { id: Priority; amount: number }[];
  once: number;
  /** People who had heard of it, at home and abroad: when the count began, in the last week before it opened, and in the last week counted. */
  aware: { place: string; first: number; open: number | null; now: number }[];
}
export function campaignReport(f: Film): CampaignReport | null {
  const theirs = sum(f.deals.map((d) => d.marketingSpent));
  const funded = PRIORITY_IDS.map((id) => ({ id, amount: f.campaign?.funded[id] ?? 0 })).filter((x) => x.amount >= 1).sort((a, b) => b.amount - a.amount);
  if (!theirs && !f.adsPaid && f.brief.budget === null) return null;
  const t = f.tracking;
  const at = f.release ? t.findLast((x) => x.week <= f.release!.week) : undefined;
  const aware = t.length > 1 ? (['North America', 'International'] as const).map((place, i) => ({ place, first: t[0]!.aware[i]!, open: at ? at.aware[i]! : null, now: t.at(-1)!.aware[i]! })) : [];
  return { approved: f.brief.budget, spent: f.adsPaid, left: leftToSpend(f), theirs, funded, once: Math.max(0, f.adsPaid - sum(funded.map((x) => x.amount))), aware };
}
/** Something the public has really done since the film opened, and the shares of the remaining money that would answer it. */
export interface Signal { text: string; good: boolean; split: Split | null }
/** Read from the weeks that have been played. Nothing here is a forecast. */
export function signals(f: Film): Signal[] {
  const rel = f.release;
  if (f.stage !== 'released' || !rel?.weeks.length) return [];
  const out: Signal[] = [];
  const playing = REGIONS.map((_, r) => r).filter((r) => rel.weeks.at(-1)!.screens[r]! > 0);
  const loud = playing.reduce((a, r) => (rel.swell[r]! > rel.swell[a]! ? r : a), playing[0] ?? 0);
  const x = rel.swell[loud] ?? 0;
  if (x >= 0.25) out.push({ text: `People who have seen it in ${REGIONS[loud]!.name} are telling others to go.`, good: true, split: loud > 0 && rel.selfReleased.includes(loud) ? split(0, 15, 0, 45, 40) : SPLITS.talk.split });
  else if (x <= -0.15) out.push({ text: 'People who have seen it are warning others off. More advertising will reach fewer who can be talked into it.', good: false, split: null });
  const c = f.reception?.crowd;
  if (c) {
    const all = sum(c.saw) || 1;
    const fit = segmentAppeal(f);
    const want = sum(fit) || 1;
    // A group that came in far greater numbers than the film was made for, and liked what it saw.
    const g = c.saw.map((n, i) => ({ i, more: n / all / (fit[i]! / want), part: n / all, liked: c.liked[i]! })).filter((y) => y.part >= 0.1 && y.more >= 1.25 && y.liked >= 7).sort((a, b) => b.more - a.more)[0];
    if (g) out.push({ text: `${SEGMENTS[g.i]} are turning up in numbers nobody planned for, and they like it.`, good: true, split: split(0, 75, 0, 0, 25) });
  }
  return out;
}

/** What a count of the public is called. Each word starts at its figure. */
const HEARD: [number, string][] = [[0, 'hardly known'], [0.05, 'limited'], [0.14, 'growing'], [0.28, 'wide'], [0.48, 'nearly everybody']];
const WANTED: [number, string][] = [[0, 'cool'], [0.1, 'mild'], [0.18, 'steady'], [0.28, 'strong'], [0.4, 'very strong']];
/** Nobody reports a change over a hair's breadth, so a count that sits on a line does not go back and forth. */
const CLEAR = 0.012;
export interface Seen { week: number; text: string; good: boolean | null }
/**
 * What the weekly counts showed as they came in, written only from counts kept at the time. A line appears when the answer changed, and a count that never
 * moved is said once. It is what was seen and not what it will mean.
 */
export function observed(f: Film): Seen[] {
  const t = f.tracking;
  if (!t.length) return [];
  const out: Seen[] = [];
  const read = (name: string, bands: [number, string][], get: (x: Film['tracking'][number]) => number) => {
    const at = (x: number) => bands.findLastIndex(([from]) => x >= from);
    let was = at(get(t[0]!));
    out.push({ week: t[0]!.week, text: `${name}: ${bands[was]![1]} at the first count`, good: null });
    let moved = false;
    for (const x of t.slice(1)) {
      const v = get(x);
      const now = at(v);
      if (now === was || (now > was ? v < bands[now]![0] + CLEAR : v > bands[was]![0] - CLEAR)) continue;
      out.push({ week: x.week, text: `${name}: ${bands[was]![1]} to ${bands[now]![1]}`, good: now > was });
      was = now;
      moved = true;
    }
    if (!moved && t.length >= 4) out.push({ week: t.at(-1)!.week, text: `${name}: little change since the first count`, good: null });
  };
  read('Awareness at home', HEARD, (x) => x.aware[0]);
  read('Awareness abroad', HEARD, (x) => x.aware[1]);
  read('Interest at home, among people who know it', WANTED, (x) => x.want[0]);
  return out.sort((a, b) => a.week - b.week);
}
