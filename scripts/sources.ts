/**
 * The four ways to start a film, in the same worlds, with the same money and the same habits afterwards: an original shaped to the market, the first original idea
 * that turned up, a finished script, a script that came with people, and a book or graphic novel. What is paid for a script comes out of the film's own total.
 * Whoever chooses sees what a player sees: the market words, the reader's score, the following and who is attached.
 *
 *   npx tsx scripts/sources.ts 24 [prefix]
 */
import { spawn } from 'node:child_process';
import * as cmd from '../src/engine/commands';
import { filmCost, filmProfit, libraryLeft, outWeek, player, rngFor, sum } from '../src/engine/core';
import { advanceWeek, newGame } from '../src/engine/game';
import { readMarket } from '../src/engine/insight/intel';
import { makeProperty, offerProperty } from '../src/engine/systems/properties';
import type { Film, GameState, Property } from '../src/engine/types';
import { carry, type Policy } from '../src/sim/bot';
import { copy, run } from '../tests/helpers';

const ROUTES = { shaped: 'Original, shaped', first: 'Original, first idea', script: 'Finished script', package: 'Script with people', book: 'Book or graphic novel' } as const;
type Route = keyof typeof ROUTES;
const LIST = Object.keys(ROUTES) as Route[];
const SIZES = [
  { total: 3e6, cash: 12e6, standing: 0, scope: 'contained' },
  { total: 15e6, cash: 70e6, standing: 35, scope: 'moderate' },
] as const;
const PLAN: Policy = { name: 'One film', genres: [], scopes: [], strategy: 'balanced', level: 1, least: 0.5, preset: 'balanced', bet: 0.9, slate: 1, self: true, investors: 0, campaign: 'core', script: 68, writers: 1.3 };
/** How many ideas or scripts somebody looks at before choosing one. */
const LOOKS = 8;
interface Out { route: Route; size: number; ok: boolean; script: number; quality: number; critics: number; audience: number; cost: number; gross: number; net: number; weeks: number }

const heat = (s: GameState, x: { genre: Film['genre']; theme: string }) => (readMarket(s, x.genre, x.theme).tier ?? 3) * 2 + (readMarket(s, x.genre, null).tier ?? 3);
function begin(s: GameState, route: Route, z: (typeof SIZES)[number]): Film | null {
  if (route === 'shaped' || route === 'first') {
    const ideas = Array.from({ length: route === 'first' ? 1 : LOOKS }, () => cmd.draftConcept(s, { scope: z.scope, format: 'live' }));
    const f = cmd.createProject(s, ideas.sort((a, b) => heat(s, b) - heat(s, a))[0]!, z.total);
    return f.ok ? f.value : null;
  }
  const rng = rngFor(s, 'offers');
  const offers: { id: number; p: Property }[] = [];
  for (let i = 0; offers.length < LOOKS && i < 200; i++) {
    const p = makeProperty(s, rng, { kind: route === 'book' ? rng.pick(['book', 'graphic'] as const) : 'screenplay', scope: z.scope });
    const o = offerProperty(s, rng, p);
    if (o.ask < z.total * 0.25 && p.attached.length > 0 === (route === 'package')) offers.push({ id: o.id, p });
  }
  const worth = (p: Property) => heat(s, p) + (route === 'book' ? p.following / 8 + p.reader / 25 : p.reader / 4);
  for (const { id } of offers.sort((a, b) => worth(b.p) - worth(a.p))) {
    const got = cmd.buyProperty(s, id);
    if (!got.ok) continue;
    const f = got.value as Film;
    cmd.setBudgetTotal(s, f.id, z.total);
    return f;
  }
  return null;
}
function one(seed: string, size: number): Out[] {
  const z = SIZES[size]!;
  const base = newGame({ seed, studioName: 'Test Pictures', color: '#2f43c4', mark: 0, difficulty: 'normal' });
  run(base, 20);
  Object.assign(player(base), { cash: z.cash, prestige: z.standing, commercial: z.standing, recognition: z.standing * 0.6 });
  base.decisions = [];
  return LIST.map((route) => {
    const s = copy(base);
    const f = begin(s, route, z);
    const from = s.week;
    for (let w = 0; f && w < 52 * 5 && f.stage !== 'library' && f.stage !== 'abandoned'; w++) {
      carry(s, f, PLAN);
      advanceWeek(s);
    }
    if (!f || f.stage !== 'library' || !f.craft) return { route, size, ok: false, script: 0, quality: 0, critics: 0, audience: 0, cost: 0, gross: 0, net: 0, weeks: 0 };
    return { route, size, ok: true, script: f.script.quality, quality: f.craft.total, critics: f.reception?.critics ?? 0, audience: f.reception?.audience ?? 0, cost: filmCost(f), gross: sum(f.gross), net: filmProfit(f) + libraryLeft(f), weeks: outWeek(f) - from };
  });
}
const [count = '24', prefix = 'src', part = ''] = process.argv.slice(2);
if (part) {
  const [i = 0, of = 1] = part.split('/').map(Number);
  const out: Out[] = [];
  for (let n = i; n < Number(count); n += of) out.push(...one(`${prefix}${n}`, Math.floor(n / of) % SIZES.length));
  console.log(JSON.stringify(out));
} else {
  const workers = Number(process.env.WORKERS ?? 4);
  const job = (i: number) => new Promise<Out[]>((done) => {
    let text = '';
    const p = spawn(process.execPath, [...process.execArgv, process.argv[1]!, count, prefix, `${i}/${workers}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    p.stdout.on('data', (x: Buffer) => (text += String(x)));
    p.on('close', () => done(JSON.parse(text) as Out[]));
  });
  const all = (await Promise.all(Array.from({ length: workers }, (_, i) => job(i)))).flat();
  const mean = (a: number[]) => (a.length ? sum(a) / a.length : 0);
  const at = (a: number[], q: number) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * q)] ?? 0;
  const m = (x: number) => (x / 1e6).toFixed(1);
  for (const [i, z] of SIZES.entries()) {
    console.log(`\nA film of $${m(z.total)}M`);
    console.table(LIST.map((route) => {
      const r = all.filter((x) => x.route === route && x.size === i);
      const x = r.filter((y) => y.ok);
      const net = x.map((y) => y.net);
      return {
        route: ROUTES[route], films: `${x.length}/${r.length}`, script: mean(x.map((y) => y.script)).toFixed(0), quality: mean(x.map((y) => y.quality)).toFixed(1), critics: mean(x.map((y) => y.critics)).toFixed(0),
        audience: mean(x.map((y) => y.audience)).toFixed(1), 'cost $M': m(mean(x.map((y) => y.cost))), 'net $M, mean': m(mean(net)), low: m(at(net, 0.25)), middle: m(at(net, 0.5)), high: m(at(net, 0.75)), 'top tenth': m(at(net, 0.9)),
        lose: `${Math.round(mean(net.map((y) => Number(y < 0))) * 100)}%`, weeks: mean(x.map((y) => y.weeks)).toFixed(0),
      };
    }));
  }
}
