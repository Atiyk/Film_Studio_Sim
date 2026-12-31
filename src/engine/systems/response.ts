import { BAL } from '../config/balance';
import { GENRE_DEFS } from '../config/genres';
import { REGIONS } from '../config/regions';
import { THEME_DEFS } from '../config/themes';
import { filmCost, news, sum } from '../core';
import { line } from '../config/lines';
import { money } from './production';
import { clamp, noiseN } from '../rng';
import type { Film, GameState } from '../types';
import { breadthOf } from './audience';
import { opensAt } from './boxoffice';
import { genreIdx } from './filmmath';
import { reached } from './marketing';
import { holderOf } from './records';

/**
 * Three things decide what a film takes, and they are kept apart on purpose.
 *
 * Potential: what is on paper and could be known. The idea, the people, the money on screen, the campaign, the date (systems/marketing.ts).
 * Execution: how good the finished film is (systems/production.ts).
 * Response: what audiences make of it, which nobody controls. It lives here, and it is never one roll on the final gross. It has four
 * parts, each with a cause anyone could point to: whether the idea caught on before opening, who turned up on the night, whether
 * the film has something in it that people pass on, and what then happens week by week.
 */
const R = BAL.response as typeof BAL.response & { hard: Partial<Record<Film['genre'], number>> };

/** How far a film's fate is open. An original idea can go further either way than the fifth chapter of something. */
function openness(f: Film): number {
  const fresh = clamp((f.script.originality - 50) / 35, -0.6, 1);
  return clamp(1 + (f.scope === 'epic' ? 0.22 : 0) + fresh * 0.3 - (f.franchiseId !== null && f.mode !== 'reboot' ? 0.12 : 0) + (f.direction === 'artistic' || f.direction === 'filmmaker' ? 0.1 : f.direction === 'commercial' ? -0.1 : 0), 0.55, 1.5);
}
/** How well made and properly paid for a film is, from 0 to 1. This is what a studio controls, and what protects it. */
export function solidity(f: Film): number {
  if (!f.craft) return 0.4;
  return clamp((f.craft.total * 0.5 + f.craft.crowd * 0.5 - 56) / 24, 0, 1);
}
/** Whether the idea caught on while the film was being sold, in log-odds of interest. Good work takes the worst off a bad draw and nothing off a good one. */
export function resonance(s: GameState, f: Film): number {
  const z = clamp(noiseN(s.seedNum, f.id, 41), -2.2, 3);
  if (z > 0) return z * R.idea * openness(f) * R.event[f.scope];
  // Another chapter has to be wanted again on the day it opens. The more of them people have seen, the less it helps that this one is made as well as the others.
  const seen = familiar(s, f);
  return z * R.idea * openness(f) * (1 - solidity(f) * R.shield * (1 - seen)) * (1 + seen * R.again);
}
/** How used people are to what this film is another chapter of, from 0 for anything new to 1. */
export function familiar(s: GameState, f: Film): number {
  const fr = f.franchiseId === null ? undefined : s.franchises[f.franchiseId];
  if (!fr || f.mode === 'reboot') return 0;
  const before = fr.films.filter((id) => id !== f.id && (s.films[id]?.release?.weeks.length ?? 0) > 0).length;
  return clamp(before / 4, 0, 1) * (f.mode === 'spinoff' || f.mode === 'standalone' ? 0.6 : 1);
}
/** Who turned up on the night against what tracking said. Tracking is surest about series and about films everybody has heard of. */
export function turnout(s: GameState, f: Film, r: number): number {
  const z = clamp(noiseN(s.seedNum, f.id, 47) * 0.85 + noiseN(s.seedNum, f.id, 48, r) * 0.5, -2.2, 2.4);
  const sure = (f.franchiseId !== null ? 0.75 : 1) * (1.15 - f.awareness[r]! * 0.4);
  return Math.exp(z * R.night * sure * openness(f) * (z < 0 ? 1 - solidity(f) * R.shield : 1));
}
/**
 * How people who thought this much of a film feel on the way out, from -1 to 1. It is steepest between a fair film and a good one and levels off
 * at both ends: a legend is loved more than a great film, but not ten times more. Horror and documentary crowds mark hard, and still drag
 * their friends along.
 */
const feeling = (f: Film, score: number): number => Math.tanh((score + (R.hard[f.genre] ?? 0) - R.pleased.at) / R.pleased.width);
export const satisfaction = (f: Film): number => (f.reception ? feeling(f, f.reception.audience) : 0);
/** The same for one kind of moviegoer, who talks to people like themselves about the film they saw, whatever the public score says. */
export const pleasedBy = (f: Film, g: number): number => (f.reception?.crowd ? feeling(f, f.reception.crowd.liked[g]!) : satisfaction(f));
/**
 * Whether enough people liked it for talk to catch at all, 0 to 1. A film most people enjoyed is over this bar, and one they adored is only a
 * little further over it. How far the talk then goes is a matter of what the film is (`carry`), not of its score.
 */
export const devotion = (f: Film): number => {
  if (!f.reception) return 0;
  const q = clamp((f.reception.audience + (R.hard[f.genre] ?? 0) - R.devoted.from) / (R.devoted.to - R.devoted.from), 0, 1);
  return q * q * (3 - 2 * q);
};
/**
 * How well circuits expect a film to hold next week. After one weekend all they have is what people said on the way out. From then on they go by
 * what the film has really done.
 */
export function holdOf(f: Film, r: number): number {
  const w = f.release!.weeks;
  const [last, before] = [w[w.length - 1]?.tickets[r] ?? 0, w[w.length - 2]?.tickets[r] ?? 0];
  const seen = before > 0 ? 0.42 + clamp(last / before, 0.2, 1.3) * 0.45 : 0.67 + satisfaction(f) * 0.1;
  return clamp(seen + f.release!.swell[r]! * 0.1, 0.3, 1.05);
}
/**
 * How much of the film people carry out with them: a performance to imitate, an ending to argue over, an idea they have not seen before.
 * It sets how far word of mouth can go once it starts, and it is worth nothing unless people liked the film. A film with something for
 * everybody has further to go than one made for a few, however much those few love it.
 */
export function carry(s: GameState, f: Film): number {
  const loved = devotion(f);
  if (loved <= 0) return 0;
  const best = Math.max(0, ...f.characters.filter((c) => c.importance !== 'minor').map((c) => c.perf ?? 0));
  const x = clamp((breadthOf(f) - 0.62) / 0.25, -1, 1) * R.wide + clamp((f.script.originality - 52) / 28, -0.8, 1.2) * R.fresh + clamp((best - 72) / 16, -1, 1) * R.performance + (f.franchiseId !== null ? -0.15 : R.find[f.scope]) + clamp(noiseN(s.seedNum, f.id, 51), -2.2, 2.6) * R.spread * R.scope[f.scope];
  return clamp(R.carry * loved * Math.exp(x), 0, R.most * R.scope[f.scope]);
}

/**
 * After each week, talk about a film feeds on itself. Full rooms and good holds make it grow, faster the more of it there already is, until
 * everyone it could reach has been reached. A film people disliked does the reverse, and does it fastest when a great many saw it at once.
 * Success in one part of the world is heard about in the others.
 */
export function stepResponse(s: GameState, running: Film[]): void {
  for (const f of running) {
    const rel = f.release!;
    const last = rel.weeks[rel.weeks.length - 1]!;
    const before = rel.weeks[rel.weeks.length - 2];
    const top = carry(s, f);
    const liked = top > 0 ? R.spark : 0;
    const sour = Math.max(0, -satisfaction(f) - R.sourAt) * 1.8;
    const loudest = Math.max(...rel.swell);
    // Being loved by a few is not news anywhere else. It takes a country where most people have heard of the film.
    const talked = clamp((f.awareness[rel.swell.indexOf(loudest)]! - R.abroad.known) / 0.4, 0, 1);
    for (let r = 0; r < REGIONS.length; r++) {
      const was = rel.swell[r]!;
      const age = s.week - opensAt(rel, r);
      if (!last.screens[r]) {
        // Not playing there. The news still arrives.
        rel.swell[r] = r3(loudest > was ? was + (loudest * 0.5 - was) * 0.2 : was * 0.9);
        continue;
      }
      // A film the whole of one country is talking about is news in the next one, more so for the kind of story that travels. A success at home alone stays at home.
      if (loudest > R.abroad.from && loudest > was + 0.1) {
        const news = R.abroad.rate * talked * clamp((loudest - R.abroad.from) / 1.2, 0, 1) * travels(s, f, r) * Math.max(0, 0.92 - f.awareness[r]!);
        f.awareness[r] = f.awareness[r]! + news;
        reached(s, f, r, news);
      }
      const full = last.tickets[r]! / 7 / last.screens[r]! / BAL.exhibition.targetTickets;
      const hold = before && before.tickets[r]! > 0 ? last.tickets[r]! / before.tickets[r]! : 0.75;
      let now: number;
      if (sour > 0) {
        const goal = -sour * (0.45 + f.awareness[r]! * 0.75);
        now = was + (goal - was) * 0.6;
      } else {
        const alive = clamp(0.35 + (full - 0.45) * 0.7 + (hold - 0.72) * 1.5, 0, 1.7);
        const tired = age > R.lasts ? 0.86 ** (age - R.lasts) : 1;
        const spark = 0.035 + Math.max(0, loudest - was) * 0.12;
        now = was + R.rate * liked * alive * (Math.max(0, was) + spark) * (1 - was / Math.max(0.05, top * tired));
        if (alive < 0.35) now -= was * 0.18;
      }
      rel.swell[r] = r3(clamp(now, -1, R.most * R.scope[f.scope]));
    }
    report(s, f);
  }
}
/** How readily word about a film crosses into a region: what kind of story it is, and whether it happens to suit the place. */
const travels = (s: GameState, f: Film, r: number): number => clamp(GENRE_DEFS[f.genre].travel * (THEME_DEFS[f.theme]!.travel ?? 1) * (0.55 + s.market.taste[r]![genreIdx(f.genre)]! * 0.45) * Math.exp(noiseN(s.seedNum, f.id, r, 53) * 0.45), 0.2, 2.2);
const TOLD = { grows: 1, phenomenon: 2, collapses: 4 } as const;
/**
 * Tells the trade when the public has made up its mind about a film, once each way it can go. Where most of the tickets are sold decides
 * which way that is. Never on opening week: nobody knows yet.
 */
function report(s: GameState, f: Film): void {
  const rel = f.release!;
  const n = rel.weeks.length;
  if (n < 3) return;
  const last = rel.weeks[n - 1]!.gross;
  const now = sum(rel.swell.map((x, r) => x * last[r]!)) / Math.max(1, sum(last));
  const top = Math.max(...rel.swell);
  const total = sum(f.gross);
  const mine = f.studioId === s.playerId;
  const told = rel.told ?? 0;
  const say = (key: keyof typeof TOLD, kind: 'hit' | 'flop', weight: 2 | 3) => {
    rel.told = told | TOLD[key];
    const text = line(s, key, f.id, { film: f.title, money: money(total), first: money(sum(rel.weeks[0]!.gross)), n });
    news(s, { kind, text, filmId: f.id, studioId: f.studioId, weight });
    f.incidents.push({ week: s.week, text, good: kind === 'hit' });
  };
  // A small film can be a phenomenon too, but only by leaving its own size far behind.
  const huge = total > 400e6 || (total > 60e6 && total > filmCost(f) * 9);
  if (!(told & 6) && top >= 0.9 && now >= 0.6 && huge) say('phenomenon', 'hit', 3);
  else if (!told && now >= 0.4 && total > 4e6) say('grows', 'hit', mine || total > 60e6 ? 3 : 2);
  else if (!(told & 6) && now <= -0.5 && (filmCost(f) > 60e6 || mine)) say('collapses', 'flop', filmCost(f) > 100e6 || mine ? 3 : 2);
}
/** Says so when a film passes everything released before it. Nothing is a record until there is a history to beat. */
export function recordNews(s: GameState, running: Film[]): void {
  if (s.week < 78) return;
  // Whatever holds the record now is the least a film has to pass. Older saves have no record book until their first week is over.
  const held = s.records?.length ? holderOf(s, 'world') : undefined;
  const big = running.filter((f) => sum(f.gross) > 4e8 && !(held && held.filmId !== f.id && sum(f.gross) <= held.value));
  if (!big.length) return;
  const all = Object.values(s.films).map((f) => ({ f, gross: sum(f.gross) }));
  for (const f of big) {
    const total = sum(f.gross);
    const before = total - sum(f.release!.weeks[f.release!.weeks.length - 1]!.gross);
    let top: Film | null = null;
    let most = 0;
    for (const x of all) if (x.f !== f && x.gross > most) [top, most] = [x.f, x.gross];
    if (top && before <= most && total > most) news(s, { kind: 'record', text: line(s, 'tops', f.id, { film: f.title, money: money(total), old: top.title }), filmId: f.id, studioId: f.studioId, weight: 4 });
  }
}
/** The loudest a film is being talked about anywhere, from -1 to above 1. */
export const swellOf = (f: Film): number => {
  const v = f.release?.swell ?? [];
  const up = Math.max(0, ...v);
  return up > 0.05 ? up : Math.min(0, ...v);
};
/** How the public talk about a film stands, in words. Null when it is ordinary. */
export function talkWord(f: Film): { word: string; good: boolean; note: string } | null {
  if (f.stage !== 'released') return null;
  const x = swellOf(f);
  if (x >= 0.9) return { word: 'A phenomenon', good: true, note: 'People who never go to the movies are going to this one.' };
  if (x >= 0.45) return { word: 'Catching fire', good: true, note: 'Every week brings people the campaign never reached.' };
  if (x >= 0.18) return { word: 'Building', good: true, note: 'People are telling their friends.' };
  if (x <= -0.55) return { word: 'Rejected', good: false, note: 'Audiences are warning each other off it, and circuits have noticed.' };
  if (x <= -0.2) return { word: 'Souring', good: false, note: 'People who saw it are not recommending it.' };
  return null;
}
/** Total tickets as a share of what a film sold in its first week. Used to tell a sleeper from a hit that opened big. */
export const legs = (f: Film): number => {
  const w = f.release?.weeks ?? [];
  return w.length ? sum(w.map((x) => sum(x.gross))) / Math.max(1, sum(w[0]!.gross)) : 0;
};
const r3 = (x: number) => (x === 0 ? 0 : Math.round(x * 1000) / 1000 || 0);
