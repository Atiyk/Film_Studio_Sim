/**
 * Headless runner.
 *   npm run sim -- --years 20 --seeds alpha,bravo          the industry on its own
 *   npm run sim -- --years 10 --runs 24                    seeds run-1 to run-24
 *   npm run sim -- --bots --years 10 --seeds alpha         player strategies from a standard start
 *   npm run sim -- --bots --stage established --seeds a           the same plans with a larger studio: startup, emerging, established, major
 *   npm run sim -- --bots --rows                           every run, not only the summary
 *   npm run sim -- --bots --learners                       players who change their plan with what they learn, and one who never does
 *   npm run sim -- --bots --plans "Low-budget horror"      only the named strategies, separated by /
 *   npm run sim -- --years 10 --set market.fatigue=0.03    try another value of one constant
 *   npm run sim -- --years 10 --json out.json --csv films.csv
 * Seeds are shared out over the processor cores. --jobs 1 keeps everything in one process.
 * A run is fully described by its seed, difficulty, years and --set values. The same line gives the same result.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { BAL } from '../engine/config/balance';
import { REFERENCE_MIX } from '../engine/config/demand';
import { filmCost, filmProfit, libraryLeft, outWeek, player, sum } from '../engine/core';
import { advanceWeek, industry, newGame } from '../engine/game';
import { worth } from '../engine/insight/finance';
import { debt } from '../engine/systems/loans';
import { noiseN } from '../engine/rng';
import { resonance } from '../engine/systems/response';
import type { Difficulty, Film, GameState } from '../engine/types';
import { act, GROWERS, LEARNERS, POLICIES, type Policy, STRESS } from './bot';
import { checkInvariants } from './invariants';
import { cohorts, type FilmLine, linesOf, type Milestones, milestonesOf, progress } from './milestones';
import { bandOf, craftOfYear, type IndustryReport, measure, outcomeOf, totalCost } from './metrics';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? (process.argv[i + 1] ?? d) : d;
};
const all = (k: string) => process.argv.flatMap((x, i) => (x === `--${k}` ? [process.argv[i + 1] ?? ''] : []));
const years = Number(arg('years', '10'));
const runs = Number(arg('runs', '0'));
const seeds = runs ? Array.from({ length: runs }, (_, i) => `run-${i + 1 + Number(arg('from', '0'))}`) : arg('seeds', 'alpha').split(',');
const difficulty = arg('difficulty', 'normal') as Difficulty;
const quiet = process.argv.includes('--quiet');
const M = (x: number) => (x / 1e6).toFixed(1);
const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`;
const mean = (a: number[]) => (a.length ? sum(a) / a.length : 0);

for (const x of all('set')) {
  const [path = '', raw = ''] = x.split('=');
  const keys = path.split('.');
  let at = BAL as unknown as Record<string, unknown>;
  for (const k of keys.slice(0, -1)) at = at[k] as Record<string, unknown>;
  const last = keys[keys.length - 1]!;
  if (!at || !(last in at)) throw new Error(`No such constant: ${path}`);
  at[last] = JSON.parse(raw);
}

/**
 * Where a studio might stand when a test begins. Only for testing: every real game starts small. The career is played honestly for `WARMUP` years first, so its films,
 * relationships and record are its own. Then its cash is set to the stage's, and its standing raised to the stage's if it is lower. Cash means money in the bank.
 */
const STAGES: Record<string, { cash: number; prestige: number; commercial: number }> = {
  startup: { cash: 10e6, prestige: 0, commercial: 0 },
  emerging: { cash: 30e6, prestige: 20, commercial: 24 },
  established: { cash: 150e6, prestige: 36, commercial: 48 },
  major: { cash: 1.1e9, prestige: 50, commercial: 72 },
};
const stage = arg('stage', '');
const WARMUP = 3;
function grow(s: GameState, p: Policy, x: { cash: number; prestige: number; commercial: number }): void {
  for (let w = 0; w < WARMUP * 52; w++) {
    if (player(s).cash < 3e6) player(s).cash = 6e6;
    act(s, p);
    advanceWeek(s);
  }
  const me = player(s);
  Object.assign(me, { cash: x.cash, prestige: Math.max(me.prestige, x.prestige), commercial: Math.max(me.commercial, x.commercial), recognition: Math.max(me.recognition, x.commercial * 0.6) });
}

const bots = process.argv.includes('--bots');
const jobs = Math.min(seeds.length, Number(arg('jobs', String(availableParallelism()))));
if (jobs > 1) {
  const dir = mkdtempSync(join(tmpdir(), 'sim-'));
  const drop = new Set(['runs', 'from', 'seeds', 'jobs', 'json', 'csv']);
  const pass = process.argv.slice(2).filter((x, i, a) => !(x.startsWith('--') && drop.has(x.slice(2))) && !(a[i - 1]?.startsWith('--') && drop.has(a[i - 1]!.slice(2))));
  const queue = seeds.map((seed, i) => ({ seed, out: join(dir, `${i}`) }));
  const parts = queue.slice();
  const worker = async () => {
    for (let q = queue.shift(); q; q = queue.shift()) {
      const { seed, out } = q;
      await new Promise<void>((done, fail) => {
        const p = spawn(process.execPath, [...process.execArgv, process.argv[1]!, ...pass, '--quiet', '--seeds', seed, '--jobs', '1', '--json', `${out}.json`, '--csv', `${out}.csv`], { stdio: ['ignore', 'pipe', 'inherit'] });
        p.stdout.on('data', (x: Buffer) => String(x).split('\n').forEach((l) => /years in|INVARIANTS/.test(l) && console.log(l)));
        p.on('exit', (code) => (code ? fail(new Error(`Seed ${seed} stopped with code ${code}`)) : done()));
      });
    }
  };
  await Promise.all(Array.from({ length: jobs }, worker));
  const got = parts.map((x) => JSON.parse(readFileSync(`${x.out}.json`, 'utf8')) as { results: unknown[] });
  const results = got.flatMap((x) => x.results);
  if (bots) {
    table(results as Row[]);
    journeys(results as Row[]);
  }
  else summary(results as Run[]);
  save(results);
  if (!bots && arg('csv', '')) writeFileSync(arg('csv', ''), parts.map((x, i) => readFileSync(`${x.out}.csv`, 'utf8').split('\n').slice(i ? 1 : 0).join('\n')).join('\n'));
} else if (bots) {
  const names = arg('plans', '');
  const from = process.argv.includes('--stress') ? STRESS : process.argv.includes('--growers') ? GROWERS : process.argv.includes('--learners') ? LEARNERS : POLICIES;
  const plans = names ? [...POLICIES, ...LEARNERS, ...GROWERS, ...STRESS].filter((p) => names.split('/').includes(p.name)) : from;
  const rows: Row[] = [];
  for (const seed of seeds) {
    const fresh = newGame({ seed, studioName: 'Test Pictures', color: '#2f43c4', mark: 0, difficulty });
    const world = JSON.stringify(fresh);
    for (const p of plans) {
      const s = JSON.parse(world) as GameState;
      if (stage && stage !== 'startup') grow(s, p, STAGES[stage]!);
      const from = s.week;
      const start = player(s).cash;
      let low = Infinity;
      let mid = 0;
      let third = 0;
      let owed = 0;
      let rescues = 0;
      let bad: string[] = [];
      for (let w = 0; w < years * 52 && !s.gameOver; w++) {
        const loans = s.loans.length;
        act(s, p);
        if (s.loans.length > loans && s.loans[s.loans.length - 1]!.kind === 'rescue') rescues++;
        advanceWeek(s);
        low = Math.min(low, player(s).cash);
        owed = Math.max(owed, debt(s));
        if (w === Math.min(52 * 5, years * 26)) mid = worth(s).total;
        if (w === 155) third = worth(s).total;
        if (w % 26 === 25 && !bad.length) bad = checkInvariants(s);
      }
      const films = Object.values(s.films).filter((f) => f.studioId === s.playerId && f.stage === 'library' && f.created >= from);
      const me = player(s);
      const v = worth(s);
      const own = (f: Film) => filmCost(f) - f.equity.amount;
      const profit = films.map((f) => filmProfit(f) + libraryLeft(f));
      const opened = films.filter((f) => !f.digitalOnly);
      const order = films.slice().sort((a, b) => a.library!.start - b.library!.start).map((f) => filmProfit(f) + libraryLeft(f));
      rows.push({
        seed, plan: p.name, end: s.gameOver ? `closed yr ${(s.week / 52).toFixed(1)}` : 'open', 'cash $M': M(me.cash), 'start $M': M(start), 'mid value $M': M(mid), 'value $M': M(v.total), 'low $M': M(low), 'peak debt $M': M(owed), rescues,
        films: films.length, digital: films.length - opened.length, 'gross $M': M(sum(films.map((f) => sum(f.gross)))), 'best $M': M(Math.max(0, ...films.map((f) => sum(f.gross)))),
        'profit $M': M(sum(profit)), 'best profit $M': M(Math.max(0, ...profit)), 'worst profit $M': M(Math.min(0, ...profit)), 'film ROI': sum(films.map(own)) > 0 ? pct(sum(profit) / sum(films.map(own))) : '0%', hits: pct(mean(profit.map((x) => (x > 0 ? 1 : 0)))), 'mean cost $M': M(mean(films.map(filmCost))),
        'first $M': M(order[0] ?? 0), 'first five $M': M(sum(order.slice(0, 5))), 'first five hits': order.slice(0, 5).filter((x) => x > 0).length, 'biggest budget $M': M(Math.max(0, ...films.map((f) => filmCost(f) - f.costs.marketing))), 'value yr3 $M': M(third),
        critics: Math.round(mean(films.map((f) => f.reception!.critics))), prestige: Math.round(me.prestige), commercial: Math.round(me.commercial), awards: sum(films.map((f) => f.awards.filter((a) => a.won).length)),
        firsts: milestonesOf(s, from), list: linesOf(s, from), year: Number((s.week / 52).toFixed(1)),
      });
      if (bad.length) console.log(`INVARIANTS BROKEN  --seeds ${seed} --plans "${p.name}":`, bad.slice(0, 5));
    }
  }
  if (!quiet) {
    table(rows);
    journeys(rows);
  }
  save(rows);
} else {
  const reports: Run[] = [];
  const films: string[] = [];
  let broken = 0;
  for (const seed of seeds) {
    const s = industry(seed, difficulty);
    const t0 = performance.now();
    let bad: string[] = [];
    let slow = 0;
    const craft: number[] = [];
    const known = new Map<number, [string, string, string]>();
    for (let w = 0; w < years * 52; w++) {
      const t = performance.now();
      advanceWeek(s);
      // Old films lose their campaign details to keep saves small, so they are written down while the film is new.
      if (arg('csv', '')) for (const id of s.active) {
        const f = s.films[id]!;
        if (f.stage === 'released' && !known.has(id)) known.set(id, [package_(s, f).toFixed(2), (f.campaign?.mismatch ?? 0).toFixed(2), f.awareness[0].toFixed(2)]);
      }
      slow = Math.max(slow, performance.now() - t);
      if (w % 52 === 51) craft.push(craftOfYear(s));
      if (w % 13 === 12 && !bad.length) bad = checkInvariants(s).map((x) => `week ${w + 1}: ${x}`);
    }
    if (bad.length) broken++;
    const took = (performance.now() - t0) / 1000;
    const m = measure(s);
    reports.push({ seed, craft, ...m });
    if (arg('csv', '')) for (const f of Object.values(s.films)) if (f.stage === 'library' && f.craft && (f.release || f.digitalOnly)) films.push([seed, s.epoch + Math.floor(outWeek(f) / 52), JSON.stringify(f.title), s.studios[f.studioId]!.name, f.genre, f.theme, f.scope, Math.round(totalCost(f)), Math.round(sum(f.gross)), Math.round(f.gross[0]), f.craft.total, f.reception!.critics, f.reception!.audience, bandOf(f), outcomeOf(s, f), f.digitalOnly ? `digital-${f.digitalWhy}` : f.releaseType, Math.round(f.costs.marketing + sum(f.deals.map((d) => d.marketingSpent))), Math.round(filmProfit(f) + libraryLeft(f)), ((f.release?.weeks[0] ? sum(f.release.weeks[0].gross) : 0) / Math.max(1, f.expected)).toFixed(2), f.source, f.release?.weeks.length ?? 0, f.release?.weeks[0] ? Math.round(sum(f.release.weeks[0].gross)) : 0, f.franchiseId !== null && f.mode ? 1 : 0, f.release ? Math.max(0, ...f.release.weeks.map((w, i) => (sum(w.gross) > sum(f.release!.weeks[0]!.gross) * 1.05 ? i + 1 : 0))) : 0, Math.round(filmCost(f) - f.costs.marketing), Math.round(f.craft.crowd), known.get(f.id)?.[0] ?? 0, known.get(f.id)?.[1] ?? 0, f.release?.weeks[0] ? Math.round(sum(f.release.weeks[0].screens)) : 0, known.get(f.id)?.[2] ?? 0, f.release ? s.studios[f.studioId]!.distributorId === null && f.deals.length ? 'sold' : 'own' : '', f.moment?.kind ?? '', f.release ? Math.max(0, ...f.release.weeks.map((w) => sum(w.screens))) : 0].join(','));
    console.log(`${seed}: ${years} years in ${took.toFixed(1)}s, slowest week ${slow.toFixed(0)}ms, save ${M(JSON.stringify(s).length)} MB, ${bad.length ? `INVARIANTS BROKEN: ${bad.slice(0, 5).join('; ')}` : 'invariants hold'}`);
    if (!quiet) show(m);
  }
  if (seeds.length > 1) summary(reports);
  if (broken) console.log(`${broken} of ${seeds.length} runs broke an invariant.`);
  save(reports);
  if (arg('csv', '')) writeFileSync(arg('csv', ''), ['seed,year,title,studio,genre,theme,scope,cost,worldwide,domestic,craft,critics,audience,band,outcome,type,marketing,net,opening_vs_forecast,source,weeks,opening,series,peak,production,crowd,pull,mismatch,screens,aware,route,moment,mostscreens', ...films].join('\n'));
}
/** What the film's makers and sellers did for it, in log-odds of interest: everything knowable before opening, with the luck taken back out. */
function package_(s: GameState, f: Film): number {
  const want = Math.min(0.99, Math.max(0.01, f.interest[0]));
  return Math.log(want / (1 - want)) - resonance(s, f) - noiseN(s.seedNum, f.id, 43, 0) * BAL.marketing.local.home;
}
type Run = IndustryReport & { seed: string; craft: number[] };
type Row = Record<'seed' | 'plan' | 'end' | 'cash $M' | 'best $M', string> & Record<string, string | number | Milestones | FilmLine[]>;
function table(rows: Row[]): void {
  if (process.argv.includes('--rows')) console.table(rows.map((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'firsts' && k !== 'list'))));
  const at = (a: number[], q: number) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))]!.toFixed(1);
  const names = [...new Set(rows.map((r) => r.plan))];
  const num = (l: Row[], k: string) => l.map((r) => Number.parseFloat(String(r[k])));
  console.table(Object.fromEntries(names.map((n) => {
    const l = rows.filter((r) => r.plan === n);
    const v = num(l, 'value $M');
    return [n, {
      runs: l.length, open: pct(l.filter((r) => r.end === 'open').length / l.length), rescued: pct(mean(l.map((r) => (Number(r.rescues) > 0 ? 1 : 0)))),
      'cash $M p10': at(num(l, 'cash $M'), 0.1), 'cash p50': at(num(l, 'cash $M'), 0.5), 'cash p90': at(num(l, 'cash $M'), 0.9),
      'value $M p10': at(v, 0.1), 'value p50': at(v, 0.5), 'value p90': at(v, 0.9), grew: pct(mean(l.map((r) => (Number(r['value $M']) > Number(r['start $M']) ? 1 : 0)))),
    }];
  })));
  console.table(Object.fromEntries(names.map((n) => {
    const l = rows.filter((r) => r.plan === n);
    return [n, { films: at(num(l, 'films'), 0.5), 'mean cost $M': at(num(l, 'mean cost $M'), 0.5), 'profit $M': at(num(l, 'profit $M'), 0.5), ROI: `${at(num(l, 'film ROI'), 0.5)}%`, 'profitable films': `${at(num(l, 'hits'), 0.5)}%`, 'best film gross $M': at(num(l, 'best $M'), 0.5), 'best film profit $M': at(num(l, 'best profit $M'), 0.5), 'worst film $M': at(num(l, 'worst profit $M'), 0.5), 'peak debt $M': at(num(l, 'peak debt $M'), 0.5), critics: at(num(l, 'critics'), 0.5), prestige: at(num(l, 'prestige'), 0.5), commercial: at(num(l, 'commercial'), 0.5), awards: at(num(l, 'awards'), 0.5) }];
  })));
  console.table(Object.fromEntries(names.map((n) => {
    const l = rows.filter((r) => r.plan === n);
    const share = (k: string, over = 0) => pct(mean(num(l, k).map((x) => (x > over ? 1 : 0))));
    return [n, { 'first film profitable': share('first $M'), 'first five profitable': share('first five $M'), 'hits in first five': mean(num(l, 'first five hits')).toFixed(1), 'lowest cash $M p10': at(num(l, 'low $M'), 0.1), 'lowest cash p50': at(num(l, 'low $M'), 0.5), 'value yr 3 p10': at(num(l, 'value yr3 $M'), 0.1), 'value yr 3 p50': at(num(l, 'value yr3 $M'), 0.5), 'biggest budget p50': at(num(l, 'biggest budget $M'), 0.5), 'biggest budget p90': at(num(l, 'biggest budget $M'), 0.9) }];
  })));
}
/** How far careers get, and what films of each size do once a studio really makes them. The two are different questions, so they are answered apart. */
function journeys(rows: Row[]): void {
  for (const n of [...new Set(rows.map((r) => r.plan))]) {
    const l = rows.filter((r) => r.plan === n);
    console.log(`\n${n}: milestones, ${l.length} careers`);
    console.table(progress(l.map((r) => r.firsts as Milestones)));
    console.log(`${n}: finished films by what was spent making them`);
    console.table(cohorts(l.flatMap((r) => r.list as FilmLine[])));
  }
  console.log('\nEvery plan together: films in theatres by what was spent making them');
  console.table(cohorts(rows.flatMap((r) => r.list as FilmLine[])));
}
function save(x: unknown): void {
  if (arg('json', '')) writeFileSync(arg('json', ''), JSON.stringify({ years, seeds, difficulty, set: all('set'), results: x }, null, 1));
}
function show(m: IndustryReport): void {
  console.table(m.years.map((y) => ({ year: y.year, 'domestic $B': (y.domestic / 1e9).toFixed(1), 'worldwide $B': (y.worldwide / 1e9).toFixed(1), films: y.films })));
  console.table(general([m]));
}
function general(ms: IndustryReport[]): Record<string, string | number> {
  const a = (f: (m: IndustryReport) => number) => mean(ms.map(f));
  const y = ms.flatMap((m) => m.years);
  return {
    'domestic $B, low / mean / high': `${(Math.min(...y.map((x) => x.domestic)) / 1e9).toFixed(1)} / ${(mean(y.map((x) => x.domestic)) / 1e9).toFixed(1)} / ${(Math.max(...y.map((x) => x.domestic)) / 1e9).toFixed(1)}`,
    'worldwide $B, low / mean / high': `${(Math.min(...y.map((x) => x.worldwide)) / 1e9).toFixed(1)} / ${(mean(y.map((x) => x.worldwide)) / 1e9).toFixed(1)} / ${(Math.max(...y.map((x) => x.worldwide)) / 1e9).toFixed(1)}`,
    'films a year': `${Math.min(...y.map((x) => x.films))} to ${Math.max(...y.map((x) => x.films))}`,
    'median cost / gross $M': `${M(a((m) => m.medianCost))} / ${M(a((m) => m.medianGross))}`,
    'median return': pct(a((m) => m.medianRoi)),
    'hits / losses': `${pct(a((m) => m.hitRate))} / ${pct(a((m) => m.lossRate))}`,
    'top opening weekend / worldwide $M': `${M(Math.max(...ms.map((m) => m.topOpeningWeekend)))} / ${M(Math.max(...ms.map((m) => m.topWorldwide)))}`,
    'median run, multiple, second-week drop': `${a((m) => m.medianRunWeeks).toFixed(0)} weeks, ${a((m) => m.medianMultiple).toFixed(2)}, ${pct(a((m) => m.medianSecondDrop))}`,
    'critics mean / sd, audience mean / sd': `${a((m) => m.criticsMean).toFixed(0)} / ${a((m) => m.criticsSd).toFixed(0)}, ${a((m) => m.audienceMean).toFixed(2)} / ${a((m) => m.audienceSd).toFixed(2)}`,
    'studios open / closed, series': `${a((m) => m.studiosAlive).toFixed(0)} / ${a((m) => m.studiosClosed).toFixed(1)}, ${a((m) => m.franchises).toFixed(0)}`,
    'rival cash $M, worst / median / best': `${M(Math.min(...ms.map((m) => m.studios.worst)))} / ${M(a((m) => m.studios.median))} / ${M(Math.max(...ms.map((m) => m.studios.best)))}`,
    'actors, directors, writers': `${a((m) => m.talent.actors).toFixed(0)}, ${a((m) => m.talent.directors).toFixed(0)}, ${a((m) => m.talent.writers).toFixed(0)}`,
    'top-ten fame, stars over 60, of them new': `${a((m) => m.talent.fameTop10).toFixed(0)}, ${a((m) => m.talent.fameOver60).toFixed(0)}, ${a((m) => m.talent.newStars).toFixed(0)}`,
    'mean acting skill': a((m) => m.talent.actingMean).toFixed(1),
    'average screen use, digital only': `${pct(a((m) => m.avgUtil))}, ${pct(a((m) => m.digitalShare))}`,
  };
}
function summary(ms: Run[]): void {
  console.log(`\nAcross ${ms.length} seeds, ${years} years`);
  const at = (i: number) => mean(ms.map((m) => m.craft.at(i) ?? 0)).toFixed(1);
  console.table({ ...general(ms), 'film craft, first / middle / last year': `${at(0)} / ${at(years >> 1)} / ${at(-1)}` });
  const names = [...new Set(ms.flatMap((m) => m.shares.map((x) => x.name)))];
  const rows = names.map((n) => {
    const l = ms.map((m) => m.shares.find((x) => x.name === n)).filter((x) => x !== undefined);
    return { studio: n, expected: pct(l[0]!.expected ?? 0, 1), 'first year': pct(mean(l.map((x) => x.first)), 1), 'all years': pct(mean(l.map((x) => x.mean)), 1), low: pct(Math.min(...l.map((x) => x.mean)), 1), high: pct(Math.max(...l.map((x) => x.mean)), 1), 'films a year': mean(l.map((x) => x.films)).toFixed(1) };
  });
  rows.sort((a, b) => parseFloat(b.expected) - parseFloat(a.expected));
  rows.push({ studio: 'Other companies', expected: '9.0%', 'first year': pct(mean(ms.map((m) => m.others.first)), 1), 'all years': pct(mean(ms.map((m) => m.others.mean)), 1), low: pct(Math.min(...ms.map((m) => m.others.mean)), 1), high: pct(Math.max(...ms.map((m) => m.others.mean)), 1), 'films a year': mean(ms.map((m) => m.others.films)).toFixed(1) });
  console.table(rows);
  console.table(Object.fromEntries(Object.keys(ms[0]!.mix).map((g) => [g, { 'reference share': pct((REFERENCE_MIX as Record<string, number>)[g] ?? 0), 'share of gross': pct(mean(ms.map((m) => m.mix[g]!.gross)), 1), 'films a year': mean(ms.map((m) => m.mix[g]!.films)).toFixed(1), 'median return': pct(mean(ms.map((m) => m.byGenre[g]!.roi))), 'median gross $M': M(mean(ms.map((m) => m.byGenre[g]!.gross))) }])));
  const bands = ['poor', 'average', 'strong', 'exceptional'] as const;
  console.table(Object.fromEntries(bands.map((b) => {
    const n = sum(ms.map((m) => m.outcomes[b].n)) || 1;
    const p = (k: 'severe' | 'under' | 'meets' | 'breakout') => pct(sum(ms.map((m) => m.outcomes[b][k] * m.outcomes[b].n)) / n);
    return [b, { films: n, 'severe flop': p('severe'), 'under target': p('under'), 'meets target': p('meets'), breakout: p('breakout') }];
  })));
}
