import { SCHEMA } from '../engine/gen/world';
import type { GameState } from '../engine/types';

type Raw = Record<string, unknown> & { schema?: unknown };
/** Each entry lifts a save from the schema in its key to the next one. Never edit a shipped entry; add another. */
const STEPS: Record<number, (s: Raw) => void> = {
  // 1 -> 2: critics and audiences began grading against recent films.
  1: (s) => {
    const market = s.market as Record<string, unknown>;
    market.standard ??= { craft: 63, crowd: 64 };
  },
};

export class SaveError extends Error {}

/** Brings a parsed save up to date, or explains why it cannot be used. */
export function migrate(raw: unknown): GameState {
  if (!raw || typeof raw !== 'object') throw new SaveError('This file does not contain a saved game.');
  const s = raw as Raw;
  if (typeof s.schema !== 'number') throw new SaveError('This file does not contain a saved game.');
  if (s.schema > SCHEMA) throw new SaveError('This save comes from a newer version of the game.');
  while ((s.schema as number) < SCHEMA) {
    const step = STEPS[s.schema as number];
    if (!step) throw new SaveError('This save is too old to open.');
    step(s);
    s.schema = (s.schema as number) + 1;
  }
  const g = s as unknown as GameState;
  const shape = g.talent && g.studios && g.films && g.rng && g.market && Array.isArray(g.active) && Number.isFinite(g.week) && g.studios[g.playerId];
  if (!shape) throw new SaveError('This save is missing part of its data.');
  return g;
}
