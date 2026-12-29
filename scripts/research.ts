/**
 * How often market research at each Marketing level gives the word the market would give, including the weeks when a survey has gone old.
 * Six careers of three years by default: `npx tsx scripts/research.ts 6 3`.
 */
import { LEVEL_NAMES, RESEARCH } from '../src/engine/config/departments';
import { GENRES } from '../src/engine/config/genres';
import { THEME_IDS } from '../src/engine/config/themes';
import { advanceWeek, newGame } from '../src/engine/game';
import { classify, competitionFor } from '../src/engine/insight/intel';
import { survey, truth } from '../src/engine/systems/research';
import type { Research } from '../src/engine/types';

const [seeds, years] = [Number(process.argv[2] ?? 6), Number(process.argv[3] ?? 3)];
const KEYS = ['demand', 'trend', 'outlook'] as const;
const hit = LEVEL_NAMES.map(() => ({ genre: { demand: 0, trend: 0, outlook: 0, n: 0 }, pair: { demand: 0, trend: 0, outlook: 0, opposite: 0, n: 0 } }));
for (let i = 0; i < seeds; i++) {
  const s = newGame({ seed: `research-${i}`, studioName: 'Test', color: '#2f43c4', mark: 0, difficulty: 'normal' });
  const held: (Research | null)[] = LEVEL_NAMES.map(() => null);
  for (let w = 0; w < years * 52; w++) {
    advanceWeek(s);
    for (let level = 0; level < LEVEL_NAMES.length; level++) {
      s.departments.marketing = { level, plan: null, pay: null };
      if (!held[level] || s.week - held[level]!.week >= RESEARCH.refresh[level]!) held[level] = survey(s);
    }
    if (w % 5) continue;
    s.departments.marketing = { level: 5, plan: null, pay: null };
    const now = truth(s);
    for (const g of GENRES) for (const t of [null, ...THEME_IDS.filter((_, k) => (k + w) % 6 === 0)]) {
      const c = competitionFor(s, g, t).level;
      const right = classify(now, g, t, c, 5);
      for (let level = 0; level < LEVEL_NAMES.length; level++) {
        if (t && level < RESEARCH.themes) continue;
        const said = classify(held[level]!, g, t, c, level);
        const row = t ? hit[level]!.pair : hit[level]!.genre;
        row.n++;
        for (const k of KEYS) if (said[k] === right[k]) row[k]++;
        if (t && [said.outlook, right.outlook].sort().join() === 'favorable,weak') hit[level]!.pair.opposite++;
      }
    }
  }
}
const pct = (a: number, n: number) => (n ? `${((a / n) * 100).toFixed(1)}%` : 'not read');
console.table(hit.map((x, l) => ({ level: LEVEL_NAMES[l], 'genre demand': pct(x.genre.demand, x.genre.n), 'genre trend': pct(x.genre.trend, x.genre.n), 'genre opportunity': pct(x.genre.outlook, x.genre.n), 'pair demand': pct(x.pair.demand, x.pair.n), 'pair opportunity': pct(x.pair.outlook, x.pair.n), 'opposite call': pct(x.pair.opposite, x.pair.n) })));
