/** Rebuilds the shared starting world. Run it only together with a new WORLD_VERSION. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildCanon } from '../src/engine/gen/canon';
import { violations } from '../src/sim/invariants';

const s = buildCanon();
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
