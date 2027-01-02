import { BAL } from '../config/balance';
import { RESEARCH } from '../config/departments';
import { NG } from '../config/genres';
import { NR, REGIONS } from '../config/regions';
import { noiseN } from '../rng';
import { activeFilms, calendarYear, isPublic } from '../core';
import { GENRES } from '../config/genres';
import { THEME_IDS, themeIndex } from '../config/themes';
import { classify, crowded, research } from '../insight/intel';
import type { GameState, Research } from '../types';
import { levelOf } from './departments';
import { genreIdx } from './filmmath';

/** Any number, as long as it never changes. */
const TRADE = 7331;
/** The market exactly as it stands, in the same form a survey takes. */
export function truth(s: GameState, level = levelOf(s, s.playerId, 'marketing')): Research {
  const m = s.market;
  return { week: s.week, level, genre: m.genre.slice(), theme: m.theme.slice(), taste: m.taste.map((row) => row.slice()), heat: { ...m.comboHeat }, crowd: rivalry(s) };
}
/**
 * How much is out there for the same people: what is playing now, by the tickets it sells, and what the trade knows is coming in the next months, by its
 * date and its size. Plans nobody has announced are not in it, whoever is asking. Worldwide first, then each region, around 1 for an ordinary season.
 * It is about other films only. How many people want such films is a separate question, and this never changes the answer to it.
 */
export function rivalry(s: GameState): NonNullable<Research['crowd']> {
  const genre = Array.from({ length: NR + 1 }, () => new Array<number>(NG).fill(0));
  const theme = Array.from({ length: NR + 1 }, () => new Array<number>(THEME_IDS.length).fill(0));
  for (const f of activeFilms(s)) {
    if (!f.release || !isPublic(f) || f.studioId === s.playerId) continue;
    const last = f.release.weeks[f.release.weeks.length - 1];
    const away = f.release.week - s.week;
    if (!last && (away > 26 || (f.stage !== 'scheduled' && f.stage !== 'released' && f.stage !== 'finished' && f.stage !== 'post' && f.stage !== 'shooting' && f.stage !== 'preproduction'))) continue;
    for (let r = 0; r < NR; r++) {
      const usual = REGIONS[r]!.weeklyOccasions;
      // A film on its way counts by the size the trade can see, and less the further off it is.
      const size = last ? (last.tickets[r]! / usual) * 1.4 : r !== 0 && f.scope === 'contained' && !f.franchiseId ? 0.004 : Math.min(0.3, ((f.budget.physical + f.budget.post) / 1e6) ** 0.72 / 180) * Math.exp(-Math.max(0, away - 4) / 14);
      if (size <= 0) continue;
      const put = (row: number[][], i: number, k: number) => {
        row[r + 1]![i]! += size * k;
        row[0]![i]! += size * k * WEIGHT[r]!;
      };
      put(genre, genreIdx(f.genre), 1);
      if (f.genre2) put(genre, genreIdx(f.genre2), 0.4);
      put(theme, themeIndex[f.theme]!, 1);
      if (f.theme2) put(theme, themeIndex[f.theme2]!, 0.5);
    }
  }
  const round = (rows: number[][]) => rows.map((row) => row.map(r3));
  return { genre: round(genre), theme: round(theme) };
}
const WEIGHT = REGIONS.map((x) => x.weeklyOccasions / REGIONS.reduce((a, y) => a + y.weeklyOccasions, 0));
const r3 = (x: number) => Math.round(x * 1000) / 1000 + 0;
/**
 * One survey. Its mistakes are fixed by the seed, the week and the question, and are written down with the result, so opening
 * a screen again, reloading or changing tabs never gives a second opinion.
 */
export function survey(s: GameState, level = levelOf(s, s.playerId, 'marketing')): Research {
  const t = truth(s, level);
  const e = RESEARCH.error[t.level]!;
  if (e === 0) return t;
  // The same people make much the same mistake twice, so only half of each miss is new in every survey.
  // The trade has its own habits, which are the same in every career and have nothing to do with who a studio hires.
  const [who, from] = t.level === 0 ? [TRADE, 0] : [s.seedNum, 500];
  const miss = (kind: number, i: number, k = 1) => (noiseN(who, (kind + from) * 1000 + i, 0, 77) * 0.7 + noiseN(who, (kind + from) * 1000 + i, t.week, 77) * 0.7) * e * k;
  // What everybody believes is what everybody saw a while ago. The first weeks of a game have nothing older to go by.
  const past = t.level === 0 ? s.market.history.findLast((h) => h.week <= s.week - RESEARCH.behind) : undefined;
  if (past) Object.assign(t, { genre: past.genre.slice(), theme: past.theme.slice() });
  return {
    ...t,
    genre: t.genre.map((x, i) => r3(x + miss(1, i, t.level < RESEARCH.covered.until ? (BAL.market.usualLoad[i]! >= RESEARCH.covered.load ? RESEARCH.covered.major : RESEARCH.covered.minor) : 1))),
    theme: t.theme.map((x, i) => r3(x + miss(4, i))),
    taste: Array.from({ length: NR }, (_, r) => Array.from({ length: NG }, (_, g) => r3(t.taste[r]![g]! + miss(7 + r, g, 0.8)))),
    heat: {},
    // The calendar is printed in the trade papers. Reading how much of it is really after the same people is where a small team goes wrong.
    crowd: { genre: t.crowd!.genre.map((row, p) => row.map((x, i) => r3(x * Math.exp(miss(20 + p, i, RESEARCH.crowd))))), theme: t.crowd!.theme.map((row, p) => row.map((x, i) => r3(x * Math.exp(miss(30 + p, i, RESEARCH.crowd))))) },
  };
}
/** Orders a new survey when the last one is old enough, or as soon as a better team is in place. */
export function stepResearch(s: GameState): void {
  if (!s.studios[s.playerId]) return;
  if (!s.trade || s.week - s.trade.week >= RESEARCH.refresh[0]) s.trade = survey(s, 0);
  const level = levelOf(s, s.playerId, 'marketing');
  const r = s.research;
  // Without a team there is only the trade to go by.
  if (level === 0) return void (s.research = null);
  if (r && r.level === level && s.week - r.week < RESEARCH.refresh[level]!) return;
  s.research = survey(s);
}

/** Every kind of film a survey can cover, in the order an archived view lists them. */
export const KINDS: [genre: (typeof GENRES)[number] | null, theme: string | null][] = [...GENRES.map((g): [typeof g, null] => [g, null]), ...THEME_IDS.map((t): [null, string] => [null, t])];
/** Year end: files away what the studio believed that day, right or wrong. No new survey is made for it. */
export function keepView(s: GameState): void {
  if (!s.studios[s.playerId] || (!s.research && !s.trade && levelOf(s, s.playerId, 'marketing') < 5)) return;
  const d = research(s);
  const level = Math.min(d.level, levelOf(s, s.playerId, 'marketing'));
  const places = [null, ...Array.from({ length: NR }, (_, r) => r)];
  s.views.push({ year: calendarYear(s), week: d.week, level, tiers: places.map((place) => KINDS.map(([g, t]) => classify(d, g, t, place, level) ?? 0).join('')), crowds: d.crowd ? places.map((place) => KINDS.map(([g, t]) => crowded(d, g, t, place, level) ?? 0).join('')) : null });
}
