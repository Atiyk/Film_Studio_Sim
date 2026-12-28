import { BAL } from './config/balance';
import canon from './data/world.json' with { type: 'json' };
import { diverge } from './gen/canon';
import { Rng, seedState } from './rng';
import { foundPlayerStudio, type NewGameOptions } from './gen/world';
import { availableProperties, offerProperty } from './systems/properties';
import { advanceWeek } from './tick';
import type { GameState } from './types';

/** The shared starting world: Year 1, week 1, before anyone has founded a new studio. */
export function industry(seed: string, difficulty: GameState['difficulty'] = 'standard'): GameState {
  const s = JSON.parse(JSON.stringify(canon)) as GameState;
  s.difficulty = difficulty;
  // Difficulty changes how well rivals read the business. It does not change who or what exists.
  const k = BAL.difficulty[difficulty].aiSkill / BAL.difficulty.standard.aiSkill;
  for (const st of Object.values(s.studios)) st.ai!.skill = Math.min(1.05, Math.round(st.ai!.skill * k * 1000) / 1000);
  diverge(s, seed);
  return s;
}
/** Founds the player's studio in the shared world. Only what happens from here on differs between games. */
export function newGame(o: NewGameOptions): GameState {
  const s = industry(o.seed, o.difficulty);
  for (let w = 0; w < (o.historyYears ?? 0) * 52; w++) advanceWeek(s);
  s.playerStart = s.week;
  foundPlayerStudio(s, o);
  // The same three affordable pieces of material are on every new desk.
  const cheap = availableProperties(s).sort((a, b) => a.ask - b.ask || a.id - b.id);
  const desk = new Rng(seedState(`${s.worldVersion}/desk`));
  for (const p of [cheap[0], cheap[2], cheap[5]]) if (p) offerProperty(s, desk, p);
  return s;
}
export { advanceWeek };
export type { NewGameOptions };
