/**
 * Plays one $260M film as the next chapter of a healthy, a tired and a burned-out series, and as an original, at three levels of quality in the same
 * worlds. It shows what an audience that is waiting is worth, and what one that has had enough costs.
 *
 *   npx tsx scripts/series.ts 4 [healthy tired burned original]
 */
import * as cmd from '../src/engine/commands';
import { filmProfit, player, rngFor, sum } from '../src/engine/core';
import { announce, autoBook } from '../src/engine/systems/distribution';
import { foundFranchise, franchiseConcept } from '../src/engine/systems/franchise';
import { makeCampaign, refreshInterest } from '../src/engine/systems/marketing';
import { criticsScreening } from '../src/engine/systems/reception';
import type { Film, GameState } from '../src/engine/types';
import { byFame, gross, lab, must, play, world } from '../tests/helpers';

const [count = '4', ...only] = process.argv.slice(2);
const seeds = Array.from({ length: Number(count) }, (_, i) => `matched-${i}`);
const m = (x: number) => (x / 1e6).toFixed(0);
const ALL = [0, 1, 2, 3, 4, 5];
const STATES = {
  healthy: { popularity: 85, loyalty: 80, awareness: 95, hunger: 75, fatigue: 5, run: 0.8, hype: 70 },
  tired: { popularity: 80, loyalty: 50, awareness: 95, hunger: 30, fatigue: 65, run: 0.2, hype: 25 },
  burned: { popularity: 78, loyalty: 35, awareness: 95, hunger: 15, fatigue: 92, run: 0, hype: 10 },
  original: null,
};
function chapter(s: GameState, state: keyof typeof STATES, q: number): Film {
  const base = play(s, lab(s, { prefs: { genre: 'action', theme: 'heist', scope: 'epic', title: 'Chapter One' }, marketing: 60e6, week: s.week + 8, quality: 72, type: 'wide' }));
  player(s).cash = 3e9;
  const at = STATES[state];
  const fr = at && Object.assign(foundFranchise(s, base), at);
  const f = must(cmd.createProject(s, fr ? franchiseConcept(s, rngFor(s, 'names'), fr, 'sequel') : cmd.draftConcept(s, { genre: 'action', theme: 'heist', scope: 'epic' })));
  const cast = byFame(s, -1).slice(10, 16);
  f.characters.forEach((c, i) => {
    c.actorId ??= cast[i]?.id ?? null;
    c.perf = q;
  });
  Object.assign(f.budget, { physical: 170e6, post: 50e6 });
  Object.assign(f.costs, { physical: 170e6, post: 50e6, talent: 40e6 });
  f.craft = { script: q, direction: q, cast: q, production: q, post: q, total: q, crowd: q };
  f.script = { quality: q, originality: 52, drafts: 1, writerId: null, writerFee: 0, log: [] };
  f.stage = 'finished';
  f.modes.release = 'delegate';
  criticsScreening(s, f);
  refreshInterest(s, f);
  f.releaseType = 'wide';
  announce(s, f, s.week + 16).selfReleased = ALL;
  f.campaign = makeCampaign(s, f, 120e6, ALL, 16);
  autoBook(s, f, rngFor(s, 'ai'));
  f.stage = 'scheduled';
  if (fr) Object.assign(fr, { hunger: at.hunger, fatigue: at.fatigue });
  return play(s, f);
}
for (const state of Object.keys(STATES) as (keyof typeof STATES)[]) {
  if (only.length && !only.includes(state)) continue;
  for (const q of [76, 60, 46]) {
    const films = seeds.map((x) => chapter(world(x, 1), state, q));
    console.log(`${state.padEnd(9)} quality ${q}  worldwide $${m(sum(films.map(gross)) / films.length)}M  profit in each world, $M: ${films.map((f) => m(filmProfit(f))).join('  ')}`);
  }
}
