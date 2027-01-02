/**
 * What distributors offer for the same finished film at several budgets, from a studio nobody knows and from one with a record, and what the best of it is worth.
 *   npx tsx scripts/access.ts 3 [prefix] [--small]
 * Craft is held still at an ordinary, a good and an excellent level. The producer's net is worked out from the same forecast the offer screen uses, before luck.
 */
import { player } from '../src/engine/core';
import { bidsFor, expectedProducerNet } from '../src/engine/systems/distribution';
import { memoWeek, productionNeeds } from '../src/engine/systems/filmmath';
import { Rng, seedState } from '../src/engine/rng';
import { lab, run, world } from '../tests/helpers';

const [count = '3', prefix = 'fx'] = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const m = (x: number) => (x / 1e6).toFixed(1);
const KINDS = [['horror', 'survival'], ['comedy', 'romance'], ['drama', 'family'], ['thriller', 'crime'], ['scifi', 'space'], ['musical', 'music']] as const;
const SIZES = [['contained', 3e6], ['moderate', 10e6], ['moderate', 25e6], ['epic', 60e6]] as const;
const starts = Array.from({ length: Number(count) }, (_, i) => { const s = world(prefix + String(i)); run(s, 30); return s; });
const rows: Record<string, string | number>[] = [];
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
/** One film for each world and kind, so that from row to row nothing changes but what the row says. */
const films = starts.flatMap((s) => KINDS.map(([genre, theme]) => {
  const f = lab(s, { quality: 70, marketing: 1, week: s.week + 20, prefs: { genre, theme, scope: 'moderate' } });
  Object.assign(f, { stage: 'finished', release: null, campaign: null, adsPaid: 0, deals: [] });
  f.brief.budget = null;
  s.active = s.active.filter((x) => x !== f.id);
  return { s, f };
}));
/** `--small`: as it was before 0.16, when a studio's distribution arm could put no more than $2M behind a film. */
if (process.argv.includes('--small')) for (const s of starts) for (const d of Object.values(s.distributors)) if (d.studioId !== null) d.maxMarketing = 2e6;
for (const known of [false, true]) for (const q of [62, 72, 80]) for (const [scope, cost] of SIZES) {
  const got = { any: 0, n: [] as number[], fee: [] as number[], mg: [] as number[], ads: [] as number[], net: [] as number[], gross: [] as number[] };
  for (const { s, f } of films) {
    Object.assign(player(s), { commercial: known ? 45 : 2, prestige: known ? 45 : 5, recognition: known ? 45 : 2 });
    f.scope = scope;
    f.craft = { script: q, direction: q, cast: q, production: q, post: q, total: q, crowd: q + 1 };
    Object.assign(f.reception!, { critics: q });
    const need = productionNeeds(f);
    const k = cost / (need.physical + need.post);
    f.budget.physical = f.costs.physical = need.physical * k;
    f.budget.post = f.costs.post = need.post * k;
    const [bids, best] = memoWeek(() => { const list = bidsFor(s, f, new Rng(seedState(`${s.seed}${f.id}`))); return [list, list.map((b) => ({ b, x: expectedProducerNet(s, f, b.terms) })).sort((a, b) => b.x.net - a.x.net)[0]] as const; });
    got.n.push(new Set(bids.map((b) => b.distributorId)).size);
    if (!best) continue;
    got.any++;
    got.fee.push(best.b.terms.feePct); got.mg.push(best.b.terms.minimumGuarantee); got.ads.push(best.b.terms.marketing); got.net.push(best.x.net); got.gross.push(best.x.gross);
  }
  rows.push({ studio: known ? 'proven' : 'new', craft: q, 'cost $M': m(cost), 'some offer': `${got.any}/${films.length}`, companies: mean(got.n).toFixed(1), fee: mean(got.fee).toFixed(3), 'advance $M': m(mean(got.mg)), 'their ads $M': m(mean(got.ads)), 'gross $M': m(mean(got.gross)), 'producer, $ per $ of cost': (mean(got.net) / cost).toFixed(2) });
}
console.table(rows);
