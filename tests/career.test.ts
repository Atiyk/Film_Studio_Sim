/** Whole careers played by the headless players, checked for broken rules every year. */
import { describe, expect, it } from 'vitest';
import { advanceWeek } from '../src/engine/game';
import { act, POLICIES } from '../src/sim/bot';
import { checkInvariants } from '../src/sim/invariants';
import { world } from './helpers';

describe('a whole player career', () => {
  it.each(POLICIES.map((p) => [p.name, p] as const))('%s runs from concept to library with no broken rules', (_, p) => {
    const s = world('career', 0);
    for (let i = 0; i < 52 * 4 && !s.gameOver; i++) {
      act(s, p);
      advanceWeek(s);
      if (i % 26 === 0) expect(checkInvariants(s)).toEqual([]);
    }
    expect(checkInvariants(s)).toEqual([]);
    expect(Object.values(s.films).filter((f) => f.studioId === s.playerId && f.stage === 'library').length).toBeGreaterThan(0);
  });
});
