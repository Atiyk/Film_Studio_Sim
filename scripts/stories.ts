/**
 * Prints the runs of the films that did something unusual, week by week, picked by rule and not by eye:
 * `npx tsx scripts/stories.ts 5 [seed]`. Gross is worldwide, in millions.
 */
import { filmCost, filmProfit, sum } from '../src/engine/core';
import { advanceWeek, newGame } from '../src/engine/game';
import type { Film } from '../src/engine/types';

const [years, seed] = [Number(process.argv[2] ?? 5), process.argv[3] ?? 'stories'];
const s = newGame({ seed, studioName: 'Test', color: '#2f43c4', mark: 0, difficulty: 'normal' });
for (let i = 0; i < years * 52; i++) advanceWeek(s);
const films = Object.values(s.films).filter((f) => f.stage === 'library' && (f.release?.weeks.length ?? 0) > 2);
const gross = (f: Film) => sum(f.gross);
const spent = (f: Film) => filmCost(f) + sum(f.deals.map((d) => d.marketingSpent));
const made = (f: Film) => f.budget.physical + f.budget.post;
const first = (f: Film) => sum(f.release!.weeks[0]!.gross);
const peak = (f: Film) => f.release!.weeks.reduce((a, w, i, all) => (sum(w.gross) > sum(all[a]!.gross) ? i : a), 0);
const top = (list: Film[], by: (f: Film) => number) => [...list].sort((a, b) => by(b) - by(a))[0];
const M = (x: number) => (x / 1e6).toFixed(x < 1e7 ? 1 : 0);
const middle = (list: Film[]) => [...list].sort((a, b) => filmProfit(a) - filmProfit(b))[Math.floor(list.length / 2)];
const small = films.filter((f) => made(f) < 5e6);
const picks: [string, Film | undefined][] = [
  ['The middle one of the small films that made money', middle(small.filter((f) => filmProfit(f) > 0))],
  ['The middle one of the small films that lost money', middle(small.filter((f) => filmProfit(f) <= 0))],
  ['Most for its cost, made for under $15M', top(films.filter((f) => made(f) < 15e6), (f) => gross(f) / made(f))],
  ['Most for its cost, $15M to $100M', top(films.filter((f) => made(f) >= 15e6 && made(f) < 100e6), (f) => gross(f) / made(f))],
  ['Biggest of all', top(films, gross)],
  ['Latest peak among films over $50M', top(films.filter((f) => gross(f) > 50e6), (f) => peak(f) + gross(f) / first(f) / 100)],
  ['Biggest loss against what theatres paid back', top(films, (f) => spent(f) - gross(f) * 0.45)],
  ['Biggest opening that fell apart', top(films.filter((f) => first(f) > 60e6), (f) => first(f) / gross(f))],
];
for (const [why, f] of picks) {
  if (!f) continue;
  const w = f.release!.weeks;
  console.log(`\n${why}: ${f.title} (${s.studios[f.studioId]!.name}, ${f.genre}, made for $${M(made(f))}M, ${f.reception!.critics}% critics, ${f.reception!.audience.toFixed(1)} audience)`);
  console.log(`  Worldwide $${M(gross(f))}M over ${w.length} weeks. Expected first week $${M(f.expected)}M, took $${M(first(f))}M.${f.moment ? ` ${f.moment.text}` : ''}`);
  console.log(`  Production, people and rights $${M(filmCost(f))}M, advertising $${M(sum(f.deals.map((d) => d.marketingSpent)) || f.costs.marketing)}M. The studio ${filmProfit(f) >= 0 ? 'made' : 'lost'} $${M(Math.abs(filmProfit(f)))}M.`);
  console.log(`  By week: ${w.map((x) => M(sum(x.gross))).join(' ')}`);
  console.log(`  Screens: ${w.map((x) => sum(x.screens)).join(' ')}`);
}
