/**
 * Reads the film list an industry run writes and prints how films turned out, by budget and by how good the whole package was.
 *   npm run sim -- --years 8 --runs 32 --from 400 --csv films.csv
 *   npx tsx scripts/outcomes.ts films.csv [other.csv]
 * The multiple is worldwide gross over what the film cost to make, marketing left out. A loss is a producer who ends with less than was
 * put in, home release included. `pull` is everything about a film that could have been known before it opened.
 */
import { readFileSync } from 'node:fs';

interface Row { [k: string]: string }
const load = (file: string): Row[] => {
  const [head = '', ...lines] = readFileSync(file, 'utf8').trim().split('\n');
  const keys = head.split(',');
  return lines.filter((l) => l && !l.startsWith('seed,')).map((l) => {
    // Titles are quoted and may hold commas.
    const cells = [...l.matchAll(/("(?:[^"\\]|\\.)*"|[^,]*)(?:,|$)/g)].map((m) => m[1]!);
    return Object.fromEntries(keys.map((k, i) => [k, cells[i] ?? '']));
  });
};
const at = (a: number[], p: number) => a[Math.min(a.length - 1, Math.floor(p * a.length))] ?? 0;
const x = (r: Row, k: string) => Number(r[k]);
const M = (v: number) => (v / 1e6).toFixed(1);
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

const BUDGETS: [string, number, number][] = [['Below $5M', 0, 5e6], ['$5-15M', 5e6, 15e6], ['$15-40M', 15e6, 40e6], ['$40-100M', 40e6, 100e6], ['Above $100M', 100e6, Infinity]];
/** Craft alone, and craft with everything that sells a film. A film can be well made and badly placed. */
const TIERS: [string, (r: Row) => boolean][] = [
  ['Weak film', (r) => x(r, 'craft') < 60],
  ['Ordinary film', (r) => x(r, 'craft') >= 60 && x(r, 'craft') < 70],
  ['Good film, poorly placed', (r) => x(r, 'craft') >= 70 && (x(r, 'pull') < -1.9 || x(r, 'mismatch') > 0.25)],
  ['Good film, fairly placed', (r) => x(r, 'craft') >= 70 && x(r, 'mismatch') <= 0.25 && x(r, 'pull') >= -1.9 && x(r, 'pull') < -1.35],
  ['Good film, strongly placed', (r) => x(r, 'craft') >= 70 && x(r, 'craft') < 77 && x(r, 'mismatch') <= 0.25 && x(r, 'pull') >= -1.35],
  ['Exceptional whole package', (r) => x(r, 'craft') >= 77 && x(r, 'mismatch') <= 0.15 && x(r, 'pull') >= -1.35],
];
function table(rows: Row[]): Record<string, string | number> {
  const m = rows.map((r) => x(r, 'worldwide') / Math.max(1, x(r, 'production'))).sort((a, b) => a - b);
  const net = rows.map((r) => x(r, 'net')).sort((a, b) => a - b);
  const roi = rows.map((r) => x(r, 'net') / Math.max(1, x(r, 'production'))).sort((a, b) => a - b);
  const q = (p: number) => at(m, p).toFixed(p >= 0.9 ? 1 : 2);
  return { n: rows.length, P1: q(0.01), P5: q(0.05), P10: q(0.1), P25: q(0.25), P50: q(0.5), P75: q(0.75), P90: q(0.9), P95: q(0.95), P99: q(0.99), 'under 1x': pct(m.filter((v) => v < 1).length / Math.max(1, m.length)), loss: pct(net.filter((v) => v < 0).length / Math.max(1, net.length)), 'net $M P10': M(at(net, 0.1)), 'net P50': M(at(net, 0.5)), 'net P90': M(at(net, 0.9)), 'return P50': pct(at(roi, 0.5)) };
}
for (const file of process.argv.slice(2).filter((f) => !f.startsWith('--'))) {
  const all = load(file);
  const films = all.filter((r) => !r.type!.startsWith('digital'));
  console.log(`\n${file}: ${films.length} films in theatres, ${all.length - films.length} straight to digital, ${new Set(all.map((r) => r.seed)).size} seeds`);
  console.table({ ...Object.fromEntries(BUDGETS.map(([k, lo, hi]) => [k, table(films.filter((r) => x(r, 'production') >= lo && x(r, 'production') < hi))])), All: table(films) });
  console.table(Object.fromEntries(TIERS.map(([k, is]) => [k, table(films.filter(is))])));
  console.table(Object.fromEntries(BUDGETS.map(([k, lo, hi]) => [`Exceptional package, ${k}`, table(films.filter((r) => TIERS[5]![1](r) && x(r, 'production') >= lo && x(r, 'production') < hi))])));
  console.table(Object.fromEntries([['Original', '0'], ['Series', '1']].map(([k, v]) => [k, table(films.filter((r) => r.series === v))])));
  console.table(Object.fromEntries([...new Set(films.map((r) => r.genre!))].sort().map((g) => [g, table(films.filter((r) => r.genre === g))])));
  if (process.argv.includes('--types')) console.table(Object.fromEntries([...new Set(films.map((r) => r.type!))].map((g) => [g, table(films.filter((r) => r.type === g))])));
  const top = films.slice().sort((a, b) => x(b, 'worldwide') / x(b, 'production') - x(a, 'worldwide') / x(a, 'production')).slice(0, 5);
  console.table(top.map((r) => ({ title: r.title, genre: r.genre, 'production $M': M(x(r, 'production')), 'worldwide $M': M(x(r, 'worldwide')), craft: r.craft, audience: r.audience, moment: r.moment, 'best week': r.peak })));
}
