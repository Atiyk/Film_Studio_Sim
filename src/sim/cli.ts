/**
 * Headless runner.
 *   npm run sim -- --years 20 --seeds alpha,bravo        industry only
 *   npm run sim -- --bots --years 10 --seeds alpha,bravo  player strategies from a standard start
 */
import { advanceWeek, newGame } from '../engine/game';
import { emptyState, seedWorld } from '../engine/gen/world';
import { player, sum } from '../engine/core';
import type { Difficulty, GameState } from '../engine/types';
import { act, POLICIES } from './bot';
import { checkInvariants } from './invariants';
import { measure } from './metrics';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? (process.argv[i + 1] ?? d) : d;
};
const years = Number(arg('years', '10'));
const seeds = arg('seeds', 'alpha').split(',');
const difficulty = arg('difficulty', 'standard') as Difficulty;
const M = (x: number) => (x / 1e6).toFixed(1);
const pct = (x: number) => `${Math.round(x * 100)}%`;

if (process.argv.includes('--bots')) {
  const rows: Record<string, unknown>[] = [];
  for (const seed of seeds) {
    const world = JSON.stringify(newGame({ seed, studioName: 'Test Pictures', color: '#2f43c4', mark: 0, difficulty, startYear: 2026 }));
    for (const p of POLICIES) {
      const s = JSON.parse(world) as GameState;
      let low = Infinity;
      let mid = 0;
      for (let w = 0; w < years * 52 && !s.gameOver; w++) {
        act(s, p);
        advanceWeek(s);
        low = Math.min(low, player(s).cash);
        if (w === 52 * 5) mid = player(s).cash;
      }
      const films = Object.values(s.films).filter((f) => f.studioId === s.playerId && f.stage === 'library');
      const me = player(s);
      rows.push({ seed, plan: p.name, end: s.gameOver ? `closed yr ${((s.week - s.playerStart) / 52).toFixed(1)}` : 'open', 'cash $M': M(me.cash), 'yr5 $M': M(mid), 'low $M': M(low), films: films.length, digital: films.filter((f) => f.digitalOnly).length, 'gross $M': M(sum(films.map((f) => sum(f.gross)))), 'best $M': M(Math.max(0, ...films.map((f) => sum(f.gross)))), critics: Math.round(sum(films.map((f) => f.reception!.critics)) / Math.max(1, films.length)), prestige: Math.round(me.prestige), commercial: Math.round(me.commercial), awards: sum(films.map((f) => f.awards.filter((a) => a.won).length)) });
      const bad = checkInvariants(s);
      if (bad.length) console.log(seed, p.name, bad.slice(0, 5));
    }
  }
  console.table(rows);
} else {
  for (const seed of seeds) {
    const s = emptyState({ seed, difficulty, startYear: 2026, historyYears: 0 });
    const t0 = performance.now();
    seedWorld(s);
    let bad: string[] = [];
    for (let w = 0; w < years * 52; w++) {
      advanceWeek(s);
      if (w % 52 === 51 && !bad.length) bad = checkInvariants(s);
    }
    const m = measure(s);
    console.log(`\n${seed}: ${years} years in ${((performance.now() - t0) / 1000).toFixed(1)}s, save ${M(JSON.stringify(s).length)} MB, ${bad.length ? `INVARIANTS BROKEN: ${bad.slice(0, 5).join('; ')}` : 'invariants hold'}`);
    console.table(m.years.map((y) => ({ year: y.year, 'domestic $B': (y.domestic / 1e9).toFixed(1), 'worldwide $B': (y.worldwide / 1e9).toFixed(1), films: y.films })));
    console.table({
      'median cost / gross $M': `${M(m.medianCost)} / ${M(m.medianGross)}`,
      'median return': pct(m.medianRoi),
      'hits / losses': `${pct(m.hitRate)} / ${pct(m.lossRate)}`,
      'sleepers': m.sleepers,
      'top opening day / weekend / worldwide $M': `${M(m.topOpeningDay)} / ${M(m.topOpeningWeekend)} / ${M(m.topWorldwide)}`,
      'median run, weeks': m.medianRunWeeks,
      'median multiple, second-week drop': `${m.medianMultiple.toFixed(2)}, ${pct(m.medianSecondDrop)}`,
      'critics mean / sd': `${m.criticsMean.toFixed(0)} / ${m.criticsSd.toFixed(0)}`,
      'audience mean / sd': `${m.audienceMean.toFixed(2)} / ${m.audienceSd.toFixed(2)}`,
      'top three studios': pct(m.concentration),
      'studios open / closed': `${m.studiosAlive} / ${m.studiosClosed}`,
      'franchises, breakouts': `${m.franchises}, ${m.breakouts}`,
      'average screen use': pct(m.avgUtil),
    });
    console.table(Object.fromEntries(Object.entries(m.byGenre).map(([g, v]) => [g, { films: v.n, 'median return': pct(v.roi), 'median gross $M': M(v.gross) }])));
  }
}
