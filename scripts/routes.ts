/**
 * Releases the same finished film in every way open to it, in the same worlds: sold to a service, or opened as a few nights only, limited, platform
 * or wide. The point is that no way out is best for every film. Each film is made five times in every world with nothing changed but its luck,
 * because one film can be adored or ignored and a single one of each says nothing.
 *
 *   npx tsx scripts/routes.ts 4 concert prestige
 */
import { filmProfit, sum } from '../src/engine/core';
import { digitalValue } from '../src/engine/systems/digital';
import type { GameState } from '../src/engine/types';
import { byFame, gross, lab, type Lab, middle, play, world } from '../tests/helpers';

const [count = '4', ...only] = process.argv.slice(2);
const DRAWS = 5;
const seeds = Array.from({ length: Number(count) }, (_, i) => `matched-${i}`);
const m = (x: number) => (x / 1e6).toFixed(Math.abs(x) < 20e6 ? 1 : 0);
const half = (list: number[]) => middle([...list].sort((a, b) => a - b));

/** `known`: played by people the public has heard of. Nobody makes an expensive film without them. */
const KINDS: Record<string, Omit<Lab, 'marketing' | 'week'> & { cost: number; known?: boolean }> = {
  concert: { prefs: { genre: 'documentary', theme: 'music', scope: 'contained' }, quality: 75, crowd: 82, critics: 80, cost: 2e6 },
  smalldoc: { prefs: { genre: 'documentary', theme: 'political', scope: 'contained' }, quality: 72, crowd: 66, critics: 84, cost: 1.5e6 },
  dance: { prefs: { genre: 'musical', theme: 'dance', scope: 'moderate' }, quality: 68, crowd: 76, critics: 60, cost: 15e6 },
  prestige: { prefs: { genre: 'drama', theme: 'family', scope: 'moderate' }, quality: 82, crowd: 76, critics: 93, cost: 9e6 },
  horror: { prefs: { genre: 'horror', theme: 'supernatural', scope: 'contained' }, quality: 60, crowd: 62, critics: 55, cost: 4e6 },
  comedy: { prefs: { genre: 'comedy', theme: 'romance', scope: 'moderate' }, quality: 64, crowd: 74, critics: 50, cost: 25e6 },
  action: { prefs: { genre: 'action', theme: 'revenge', scope: 'epic' }, quality: 72, crowd: 82, critics: 62, cost: 60e6, known: true },
};
for (const [name, { cost, known, ...film }] of Object.entries(KINDS)) {
  if (only.length && !only.includes(name)) continue;
  const sold: number[] = [];
  const rows = ([['event', 1], ['limited', 1], ['platform', 0.5], ['wide', 3]] as const).map(([type, spend]) => {
    const films = seeds.flatMap((x) => {
      const start = JSON.stringify(world(x, 1));
      return Array.from({ length: DRAWS }, (_, i) => {
        const s = JSON.parse(start) as GameState;
        s.nextId += i * 37;
        const f = lab(s, { ...film, ...(known ? { stars: byFame(s, -1).slice(5, 11) } : {}), type, marketing: Math.max(0.6e6, cost * 0.5) * spend, week: s.week + 10 });
        Object.assign(f.costs, { physical: cost * 0.8, post: cost * 0.2 });
        if (type === 'event') sold.push(digitalValue(s, f) - cost);
        return play(s, f);
      });
    });
    const net = films.map(filmProfit);
    return `  ${type.padEnd(8)} middle worldwide $${m(half(films.map(gross)))}M  middle profit $${m(half(net))}M  average $${m(sum(net) / net.length)}M  loses ${net.filter((x) => x < 0).length} of ${net.length}  best $${m(Math.max(...net))}M`;
  });
  console.log(`${name}, made for $${m(cost)}M\n  ${'service'.padEnd(8)} middle profit $${m(half(sold))}M\n${rows.join('\n')}`);
}
