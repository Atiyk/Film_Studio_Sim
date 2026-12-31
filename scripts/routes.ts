/**
 * Releases the same finished film in every way open to it, in the same worlds: sold to a service, or opened as a few nights only, limited, platform
 * or wide. The point is that no way out is best for every film.
 *
 *   npx tsx scripts/routes.ts 4 concert prestige
 */
import { filmProfit, sum } from '../src/engine/core';
import { digitalValue } from '../src/engine/systems/digital';
import { gross, lab, type Lab, play, world } from '../tests/helpers';

const [count = '4', ...only] = process.argv.slice(2);
const seeds = Array.from({ length: Number(count) }, (_, i) => `matched-${i}`);
const m = (x: number) => (x / 1e6).toFixed(Math.abs(x) < 20e6 ? 1 : 0);

const KINDS: Record<string, Omit<Lab, 'marketing' | 'week'> & { cost: number }> = {
  concert: { prefs: { genre: 'documentary', theme: 'music', scope: 'contained' }, quality: 75, crowd: 82, critics: 80, cost: 2e6 },
  smalldoc: { prefs: { genre: 'documentary', theme: 'political', scope: 'contained' }, quality: 72, crowd: 66, critics: 84, cost: 1.5e6 },
  dance: { prefs: { genre: 'musical', theme: 'dance', scope: 'moderate' }, quality: 68, crowd: 76, critics: 60, cost: 15e6 },
  prestige: { prefs: { genre: 'drama', theme: 'family', scope: 'moderate' }, quality: 82, crowd: 76, critics: 93, cost: 9e6 },
  horror: { prefs: { genre: 'horror', theme: 'supernatural', scope: 'contained' }, quality: 60, crowd: 62, critics: 55, cost: 4e6 },
  comedy: { prefs: { genre: 'comedy', theme: 'romance', scope: 'moderate' }, quality: 64, crowd: 74, critics: 50, cost: 25e6 },
};
for (const [name, { cost, ...film }] of Object.entries(KINDS)) {
  if (only.length && !only.includes(name)) continue;
  let sold = 0;
  const rows = ([['event', 1], ['limited', 1], ['platform', 0.5], ['wide', 3]] as const).map(([type, spend]) => {
    const films = seeds.map((x) => {
      const s = world(x, 1);
      const f = lab(s, { ...film, type, marketing: Math.max(0.6e6, cost * 0.5) * spend, week: s.week + 10 });
      Object.assign(f.costs, { physical: cost * 0.8, post: cost * 0.2 });
      if (type === 'event') sold += (digitalValue(s, f) - cost) / seeds.length;
      return play(s, f);
    });
    return `  ${type.padEnd(8)} worldwide $${m(sum(films.map(gross)) / films.length)}M  profit in each world: ${films.map((f) => m(filmProfit(f))).join('  ')}`;
  });
  console.log(`${name}, made for $${m(cost)}M\n  ${'service'.padEnd(8)} profit on average: ${m(sold)}\n${rows.join('\n')}`);
}
