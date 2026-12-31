/**
 * How often market research at each Marketing level gives the word the market would give, including the weeks when a survey has gone old.
 * Six careers of three years by default: `npx tsx scripts/research.ts 6 3`. A seed prefix can follow.
 */
import { LEVEL_NAMES, RESEARCH } from '../src/engine/config/departments';
import { GENRES } from '../src/engine/config/genres';
import { REGIONS } from '../src/engine/config/regions';
import { THEME_IDS } from '../src/engine/config/themes';
import { advanceWeek, newGame } from '../src/engine/game';
import { classify, crowded, needs, type Place, type Scope, TIERS } from '../src/engine/insight/intel';
import { survey, truth } from '../src/engine/systems/research';
import type { Research } from '../src/engine/types';
import type { Genre } from '../src/engine/config/genres';

const [seeds, years, prefix] = [Number(process.argv[2] ?? 6), Number(process.argv[3] ?? 3), process.argv[4] ?? 'research'];
type Kind = [Genre | null, string | null];
const KINDS: Record<Scope, Kind[]> = {
  genre: GENRES.map((g): Kind => [g, null]),
  theme: THEME_IDS.map((t): Kind => [null, t]),
};
const SCOPES = Object.keys(KINDS) as Scope[];
const WHERE = ['world', 'region'] as const;
const blank = () => ({ n: 0, exact: 0, near: 0, far: 0 });
const hit = LEVEL_NAMES.map(() => Object.fromEntries(SCOPES.flatMap((k) => WHERE.flatMap((w) => [[`${k} ${w}`, blank()], [`${k} ${w} competition`, blank()]]))));
const spread = Object.fromEntries(SCOPES.map((k) => [k, TIERS.map(() => 0)]));
const moves = Object.fromEntries(SCOPES.map((k) => [k, { n: 0, step: 0, jump: 0 }]));
for (let i = 0; i < seeds; i++) {
  const s = newGame({ seed: `${prefix}-${i}`, studioName: 'Test', color: '#2f43c4', mark: 0, difficulty: 'normal' });
  const held: (Research | null)[] = LEVEL_NAMES.map(() => null);
  let last: Research | null = null;
  for (let w = 0; w < years * 52; w++) {
    advanceWeek(s);
    for (let level = 0; level < LEVEL_NAMES.length; level++) {
      s.departments.marketing = { level, plan: null, pay: null };
      if (!held[level] || s.week - held[level]!.week >= RESEARCH.refresh[level]!) held[level] = survey(s);
    }
    s.departments.marketing = { level: 5, plan: null, pay: null };
    const now = truth(s);
    for (const scope of SCOPES) for (const [g, t] of KINDS[scope]) {
      const right = classify(now, g, t, null, 5)!;
      spread[scope]![right - 1]!++;
      if (last) {
        const d = Math.abs(right - classify(last, g, t, null, 5)!);
        moves[scope]!.n++;
        if (d === 1) moves[scope]!.step++;
        if (d > 1) moves[scope]!.jump++;
      }
      if (w % 5) continue;
      for (const [k, place] of [['world', null], ['region', (i + w) % REGIONS.length]] as [string, Place][]) {
        for (const [ask, tail] of [[classify, ''], [crowded, ' competition']] as const) {
          const truly = ask(now, g, t, place, 5)!;
          for (let level = needs(g, t, place); level < LEVEL_NAMES.length; level++) {
            const row = hit[level]![`${scope} ${k}${tail}`]!;
            const off = Math.abs(ask(held[level]!, g, t, place, level)! - truly);
            row.n++;
            row[off === 0 ? 'exact' : off === 1 ? 'near' : 'far']++;
          }
        }
      }
    }
    last = now;
  }
}
const pct = (a: number, n: number) => ((a / n) * 100).toFixed(1);
console.log('Right word / next word along / further out, in percent');
console.table(hit.map((x, l) => ({ level: LEVEL_NAMES[l], ...Object.fromEntries(Object.entries(x).map(([k, r]) => [k, r.n ? `${pct(r.exact, r.n)} / ${pct(r.near, r.n)} / ${pct(r.far, r.n)}` : 'not studied'])) })));
console.log('How often each word is the true one, in percent');
console.table(Object.fromEntries(SCOPES.map((k) => [k, Object.fromEntries(TIERS.map((t, i) => [t, pct(spread[k]![i]!, spread[k]!.reduce((a, b) => a + b, 0))]))])));
console.log('True words that change from one week to the next, in percent');
console.table(Object.fromEntries(SCOPES.map((k) => [k, { 'by one step': pct(moves[k]!.step, moves[k]!.n), 'by more': pct(moves[k]!.jump, moves[k]!.n) }])));
