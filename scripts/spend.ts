/**
 * The same finished film made for more or less money: what it does for the box office, and what the producer keeps of each extra dollar.
 *   npx tsx scripts/spend.ts 6 [prefix]
 * Craft is held still, so this is only what money adds to how many people a film can reach. Better work on top of it would come from spending well.
 */
import { filmProfit } from '../src/engine/core';
import { advanceWeek } from '../src/engine/game';
import { productionNeeds } from '../src/engine/systems/filmmath';
import { copy, gross, lab, run, world } from '../tests/helpers';

const [count = '6', prefix = 'fx'] = process.argv.slice(2);
const at = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))] ?? 0;
const KINDS = [['horror', 'survival'], ['comedy', 'romance'], ['drama', 'family'], ['thriller', 'crime']] as const;
const SCOPES = [['contained', 4e6], ['moderate', 15e6], ['epic', 40e6]] as const;
const STEPS = [[1, 1.4], [1.4, 2], [2, 4]] as const;

const starts = Array.from({ length: Number(count) }, (_, i) => {
  const s = world(prefix + String(i));
  run(s, 40);
  return s;
});
for (const [scope, marketing] of SCOPES) {
  const tries = new Map<number, { gross: number; net: number; cost: number }[]>();
  for (const times of [1, 1.4, 2, 4]) {
    const list = [];
    for (const start of starts) for (const [genre, theme] of KINDS) {
      const s = copy(start);
      const f = lab(s, { quality: 74, crowd: 76, marketing, type: scope === 'contained' ? 'limited' : 'wide', week: s.week + 6, prefs: { genre, theme, scope } });
      const need = productionNeeds(f);
      f.budget.physical = f.costs.physical = need.physical * times;
      f.budget.post = f.costs.post = need.post * times;
      for (let w = 0; w < 70 && f.stage !== 'library'; w++) advanceWeek(s);
      list.push({ gross: gross(f), net: filmProfit(f), cost: (need.physical + need.post) * times });
    }
    tries.set(times, list);
  }
  for (const [from, to] of STEPS) {
    const [a, b] = [tries.get(from)!, tries.get(to)!];
    const grew = a.map((x, i) => b[i]!.gross / Math.max(1, x.gross));
    const kept = a.map((x, i) => (b[i]!.net - x.net) / (b[i]!.cost - x.cost));
    console.log(scope, 'from', from, 'to', to, 'times what the story needs:', a.length, 'pairs, gross x' + at(grew, 0.5).toFixed(2), 'net per extra dollar', at(kept, 0.5).toFixed(2), 'p10', at(kept, 0.1).toFixed(2), 'p90', at(kept, 0.9).toFixed(2), 'worth it', Math.round((100 * kept.filter((x) => x > 0).length) / kept.length) + '%');
  }
}
