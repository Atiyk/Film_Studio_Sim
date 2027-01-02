/**
 * The same finished film under the same contract with every distributor that could take it, so that the only thing that changes is who releases it.
 *   npx tsx scripts/partners.ts 2 [kind]
 * `bids` and `best offer` are how often a company bids and how often its offer is worth most. Then one company takes home, or Europe, for the same money: real
 * opening screens, how many people had heard of the film, and what it took there.
 */
import { spawn } from 'node:child_process';
import * as cmd from '../src/engine/commands';
import { newId } from '../src/engine/core';
import { bidsFor, expectedProducerNet, idealScreens, planRelease } from '../src/engine/systems/distribution';
import { clout } from '../src/engine/systems/specialty';
import { memoWeek } from '../src/engine/systems/filmmath';
import { Rng, seedState } from '../src/engine/rng';
import type { Film, GameState, ReleaseType } from '../src/engine/types';
import { lab, type Lab, must, play, run, world } from '../tests/helpers';

const KINDS: Record<string, Omit<Lab, 'week'> & { type: ReleaseType; cost: number }> = {
  'small horror': { prefs: { genre: 'horror', theme: 'supernatural', scope: 'contained' }, quality: 66, crowd: 69, critics: 62, marketing: 3e6, type: 'limited', cost: 3e6 },
  'prestige drama': { prefs: { genre: 'drama', theme: 'family', scope: 'contained' }, quality: 80, crowd: 74, critics: 90, marketing: 2.5e6, type: 'platform', cost: 5e6 },
  documentary: { prefs: { genre: 'documentary', theme: 'medical', scope: 'contained' }, quality: 74, crowd: 72, critics: 84, marketing: 1e6, type: 'limited', cost: 1.5e6 },
  'romantic comedy': { prefs: { genre: 'comedy', theme: 'romance', tone: 'feelgood', scope: 'moderate' }, quality: 67, crowd: 73, critics: 60, marketing: 9e6, type: 'wide', cost: 16e6 },
  event: { prefs: { genre: 'action', theme: 'revenge', scope: 'epic' }, quality: 71, crowd: 78, critics: 62, marketing: 30e6, type: 'wide', cost: 80e6 },
};
const [count = '2', only = ''] = process.argv.slice(2);
if (!only) {
  for (const k of Object.keys(KINDS)) spawn(process.execPath, [...process.execArgv, process.argv[1]!, count, k], { stdio: 'inherit' });
} else {
  const { type, cost, ...film } = KINDS[only]!;
  const ready = (i: number): { s: GameState; f: Film } => {
    const s = world(`part${i}`);
    run(s, 8);
    const f = lab(s, { ...film, type, week: s.week + 14, ordinary: true });
    const k = cost / (f.budget.physical + f.budget.post);
    f.budget.physical = f.costs.physical = f.budget.physical * k;
    f.budget.post = f.costs.post = f.budget.post * k;
    Object.assign(f, { stage: 'finished', release: null, campaign: null, adsPaid: 0, deals: [] });
    return { s, f };
  };
  const first = ready(0).s;
  const majors = Object.values(first.distributors).filter((d) => d.kind === 'major').sort((a, b) => b.leverage - a.leverage).slice(0, 2);
  const names = [...majors, ...Object.values(first.distributors).filter((d) => d.studioId === null)].map((d) => d.name);
  const n = Number(count);
  const sign = (s: GameState, f: Film, name: string, regions: number[], marketing: number) => {
    const d = Object.values(s.distributors).find((x) => x.name === name)!;
    f.releaseType = type;
    const plan = planRelease(s, f, regions, marketing);
    const reach = [0, 1, 2, 3, 4, 5].map((r) => (regions.includes(r) ? idealScreens(plan.opening[r]!, r, clout(s, d, f, r), f) : 0)) as unknown as Film['gross'];
    const id = newId(s);
    s.distributionOffers.push({ id, filmId: f.id, distributorId: d.id, terms: { regions, feePct: 0.3, marketing, recoupPct: 1, minimumGuarantee: 0, reach, timing: 'distributor', format: type, rightsYears: 12, raise: null, week: s.week + 16 }, limitFee: 0.3, limitMarketing: marketing, limitMg: 0, countered: false, status: 'open', expires: s.week + 4, note: '' });
    must(cmd.takeDistribution(s, id));
  };
  // Who bids, and whose offer is worth most to the producer, over many draws of the same market.
  const bid: Record<string, number> = {};
  const best: Record<string, number> = {};
  const DRAWS = 12;
  for (let i = 0; i < n; i++) {
    const { s, f } = ready(i);
    for (let k = 0; k < DRAWS; k++) {
      const bids = memoWeek(() => bidsFor(s, f, new Rng(seedState(`${s.seed}${f.id}${k}`))).map((b) => ({ name: s.distributors[b.distributorId]!.name, net: expectedProducerNet(s, f, b.terms).net })).sort((a, b) => b.net - a.net));
      for (const name of new Set(bids.map((b) => b.name))) bid[name] = (bid[name] ?? 0) + 1;
      if (bids[0]) best[bids[0].name] = (best[bids[0].name] ?? 0) + 1;
    }
  }
  const pct = (x: number | undefined) => `${Math.round(((x ?? 0) / n / DRAWS) * 100)}%`;
  const rows = names.map((name) => {
    const got = { screens: 0, known: 0, home: 0, europe: 0 };
    const at = (ground: number) => Object.values(first.distributors).find((d) => d.name === name)!.regions.includes(ground);
    for (let i = 0; i < n; i++) {
      if (at(0)) {
        const { s, f } = ready(i);
        sign(s, f, name, [0], film.marketing * 0.6);
        must(cmd.confirmRelease(s, f.id));
        play(s, f);
        got.screens += f.release!.bookings.find((b) => b.region === 0)?.openingScreens ?? 0;
        got.known += f.awareness[0];
        got.home += f.gross[0];
      }
      if (at(1)) {
        const { s, f } = ready(i);
        sign(s, f, names[0]!, [0], film.marketing * 0.6);
        sign(s, f, name === names[0] ? names[1]! : name, [1], film.marketing * 0.2);
        must(cmd.confirmRelease(s, f.id));
        play(s, f);
        got.europe += f.gross[1];
      }
    }
    return { film: only, company: name, bids: pct(bid[name]), 'best offer': pct(best[name]), screens: Math.round(got.screens / n), known: (got.known / n).toFixed(3), 'home $M': (got.home / n / 1e6).toFixed(2), 'europe $M': (got.europe / n / 1e6).toFixed(2) };
  });
  console.table(rows);
  console.log('Everybody else, share of draws with a bid:', Object.entries(bid).filter(([k]) => !names.includes(k)).map(([k, x]) => `${k} ${pct(x)}/${pct(best[k])}`).join(', '));
}
