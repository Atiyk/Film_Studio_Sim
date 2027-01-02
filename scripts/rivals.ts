/**
 * What the rivals make when nobody plays, by the kind of company each one is.
 *   npx tsx scripts/rivals.ts 10 a,b [hard]
 * Every film they start after the first year counts. `top two` is the share of a company's films in its two favorite genres, and `peak` the share opening in the busiest weeks.
 */
import { weekOfYear } from '../src/engine/config/calendar';
import { productionCost } from '../src/engine/core';
import { advanceWeek } from '../src/engine/game';
import { PLANS, type Plan, planOf } from '../src/engine/systems/playbook';
import type { Film, GameState } from '../src/engine/types';
import { gross, world } from '../tests/helpers';

const [years = '10', seeds = 'a,b', difficulty = 'normal'] = process.argv.slice(2);
const mid = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
const pct = (x: number) => `${Math.round(x * 100)}%`;
interface Row { companies: number; films: Film[]; top: number[] }
const got = new Map<Plan, Row>();
for (const seed of seeds.split(',')) {
  const s: GameState = world(`rivals-${seed}`, 0);
  s.difficulty = difficulty as GameState['difficulty'];
  const was = new Map(Object.values(s.studios).map((x) => [x.id, planOf(x)]));
  for (let i = 0; i < Number(years) * 52; i++) advanceWeek(s);
  for (const x of Object.values(s.studios)) {
    const plan = was.get(x.id);
    if (!plan) continue;
    const films = Object.values(s.films).filter((f) => f.studioId === x.id && f.created > 52 && f.stage === 'library');
    const row: Row = got.get(plan) ?? { companies: 0, films: [], top: [] };
    got.set(plan, row);
    row.companies++;
    row.films.push(...films);
    const by = new Map<string, number>();
    for (const f of films) by.set(f.genre, (by.get(f.genre) ?? 0) + 1);
    const two = [...by.values()].sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0);
    if (films.length >= 5) row.top.push(two / films.length);
  }
}
const busy = (f: Film) => { const w = weekOfYear(f.release!.week); return (w >= 18 && w <= 30) || w >= 45; };
const line = (r: Row) => {
  const cost = r.films.map((f) => productionCost(f));
  const part = (is: (f: Film) => boolean) => pct(r.films.filter(is).length / r.films.length);
  return {
    companies: r.companies,
    films: r.films.length,
    'cost, middle': `$${(mid(cost) / 1e6).toFixed(1)}M`,
    'over $60M': part((f) => productionCost(f) > 60e6),
    'in a series': part((f) => f.franchiseId !== null),
    'top two': pct(mid(r.top)),
    peak: pct(r.films.filter((f) => f.release && busy(f)).length / Math.max(1, r.films.filter((f) => f.release).length)),
    'straight home': part((f) => !!f.digitalOnly),
    critics: mid(r.films.map((f) => f.reception?.critics ?? 0)),
    'gross for $1': mid(r.films.filter((f) => f.release && !f.digitalOnly).map((f) => gross(f) / Math.max(1, productionCost(f)))).toFixed(1),
  };
};
console.table(Object.fromEntries((Object.keys(PLANS) as Plan[]).filter((p) => got.has(p)).map((p) => [p, line(got.get(p)!)])));
