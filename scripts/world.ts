/**
 * Rebuilds the shared starting world. Run it only together with a new WORLD_VERSION.
 * `--keep` leaves every company, film, contract and date as they are, and only brings the people nobody knows and the shape of the file up to date.
 * `--shape` leaves the people as they are too, and only adds what a new version of the file needs.
 * `--words` is `--shape`, and tells every film and script in it again with the stories the game writes now. Nobody is recast, and no date, price, genre or company changes.
 * `--compare 8` writes nothing. It plays the first year of eight run-ups on four seeds each and prints how far the shares land from the
 * described industry, in points, so a fair one can be named in RUN_UP.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { rngFor } from '../src/engine/core';
import { ownName } from '../src/engine/commands';
import { restory } from '../src/engine/gen/concept';
import { buildCanon, diverge, HIDDEN } from '../src/engine/gen/canon';
import { SCHEMA, WORLD_VERSION } from '../src/engine/gen/world';
import { shareTable } from '../src/engine/systems/shares';
import { hideTalent } from '../src/engine/systems/talent';
import { advanceWeek } from '../src/engine/tick';
import type { GameState } from '../src/engine/types';
import { upgrade } from '../src/persistence/migrations';
import { violations } from '../src/sim/invariants';

const at = process.argv.indexOf('--compare');
if (at > 0) {
  for (let k = 0; k < Number(process.argv[at + 1] ?? 8); k++) {
    const start = JSON.stringify(buildCanon(k));
    const got = new Map<string, { share: number; expected: number }>();
    for (const seed of ['p', 'q', 'r', 't']) {
      const g = JSON.parse(start) as GameState;
      diverge(g, seed);
      for (let w = 0; w < 53; w++) advanceWeek(g);
      for (const r of shareTable(g, [g.years[0]!.year])) if (r.expected) got.set(r.name, { share: (got.get(r.name)?.share ?? 0) + r.share * 25, expected: r.expected * 100 });
    }
    console.log(`run-up ${k}: ${Math.hypot(...[...got.values()].map((x) => x.share - x.expected)).toFixed(1)} points away`);
  }
  process.exit(0);
}
const read = () => JSON.parse(readFileSync(new URL('../src/engine/data/world.json', import.meta.url), 'utf8')) as GameState;
const s = process.argv.includes('--words') ? words() : process.argv.includes('--shape') ? shape() : process.argv.includes('--keep') ? keep() : buildCanon();
function shape(): GameState {
  const w = read();
  upgrade(w as unknown as Record<string, unknown>);
  // Nothing has been released before the first week, so there is nothing to look back on.
  w.records = [];
  return w;
}
function words(): GameState {
  const w = shape();
  w.worldVersion = WORLD_VERSION;
  // Dice of its own, so that a game started from the file rolls what it would have rolled.
  const rng = rngFor(JSON.parse(JSON.stringify(w)) as GameState, 'names');
  const open = { idea: null, own: [] as string[] };
  for (const f of Object.values(w.films)) {
    const x = restory(rng, { ...f, ...open }, w.usedTitles, false, !ownName(f));
    Object.assign(f, { title: x.title, synopsis: x.synopsis, characters: x.characters });
  }
  for (const p of Object.values(w.properties)) {
    if (!p.characters?.length || p.sourceFilmId !== null) continue;
    const x = restory(rng, { ...p, ...open, characters: p.characters }, w.usedTitles);
    Object.assign(p, { title: x.title, synopsis: x.synopsis, characters: x.characters });
  }
  return w;
}
function keep(): GameState {
  const w = read();
  upgrade(w as unknown as Record<string, unknown>);
  w.records = [];
  hideTalent(w, rngFor(w, 'world'), HIDDEN);
  for (const a of Object.values(w.agreements)) a.role ??= null;
  return Object.assign(w, { schema: SCHEMA, worldVersion: WORLD_VERSION, feats: [], found: {} });
}
const bad = violations(s);
if (bad.length) {
  console.error(bad.join('\n'));
  process.exit(1);
}
const dir = new URL('../src/engine/data/', import.meta.url);
mkdirSync(dir, { recursive: true });
const text = JSON.stringify(s);
writeFileSync(new URL('world.json', dir), text);
const stages: Record<string, number> = {};
for (const f of Object.values(s.films)) stages[f.stage] = (stages[f.stage] ?? 0) + 1;
console.log(`World ${s.worldVersion}: ${Object.keys(s.studios).length} studios, ${Object.keys(s.talent).length} people, ${JSON.stringify(stages)}, ${Math.round(text.length / 1024)} KB`);
