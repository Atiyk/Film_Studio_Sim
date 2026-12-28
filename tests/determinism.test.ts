import { describe, expect, it } from 'vitest';
import { newGame } from '../src/engine/game';
import { calendarYear, player } from '../src/engine/core';
import { Rng, makeStreams } from '../src/engine/rng';
import { act, POLICIES } from '../src/sim/bot';
import { advanceWeek } from '../src/engine/tick';
import { copy, run, world } from './helpers';

const opts = { studioName: 'Test Pictures', color: '#2f43c4', mark: 0, difficulty: 'standard', startYear: 2026, historyYears: 1 } as const;

describe('seeded randomness', () => {
  it('builds the same world from the same seed and a different one from another', () => {
    const a = newGame({ ...opts, seed: 'one' });
    expect(JSON.stringify(newGame({ ...opts, seed: 'one' }))).toBe(JSON.stringify(a));
    const b = newGame({ ...opts, seed: 'two' });
    expect(Object.values(b.talent).map((t) => t.name).join()).not.toBe(Object.values(a.talent).map((t) => t.name).join());
    expect(Object.values(b.films).map((f) => f.title).join()).not.toBe(Object.values(a.films).map((f) => f.title).join());
  });
  it('continues identically after a save and reload, with a player acting', () => {
    const a = world();
    run(a, 7);
    const b = copy(a);
    for (let i = 0; i < 60; i++) {
      for (const s of [a, b]) {
        act(s, POLICIES[0]!);
        advanceWeek(s);
      }
    }
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
  it('keeps streams independent, so extra negotiation rolls do not change the market', () => {
    const a = makeStreams('x');
    const b = makeStreams('x');
    for (let i = 0; i < 50; i++) new Rng(a.negotiation).next();
    expect(new Rng(a.market).next()).toBe(new Rng(b.market).next());
  });
  it('does not change when screens are merely looked at', async () => {
    const { interest, openingAsk } = await import('../src/engine/systems/casting');
    const { forecast } = await import('../src/engine/systems/boxoffice');
    const s = world();
    const before = JSON.stringify(s);
    const f = Object.values(s.films).find((x) => x.stage === 'packaging')!;
    for (const t of Object.values(s.talent).slice(0, 40)) {
      interest(s, t, f, player(s), null);
      openingAsk(s, t, f, player(s), null);
    }
    forecast(s, f, s.week + 10);
    expect(JSON.stringify(s)).toBe(before);
  });
  it('starts the player in the requested year with a populated industry', () => {
    const s = world('test', 2);
    expect(calendarYear(s)).toBe(2026);
    const kinds = (k: string) => Object.values(s.talent).filter((t) => t.kind === k && t.retired === null).length;
    expect(kinds('actor')).toBeGreaterThanOrEqual(300);
    expect(kinds('actor')).toBeLessThanOrEqual(500);
    expect(kinds('director')).toBeGreaterThanOrEqual(50);
    expect(kinds('director')).toBeLessThanOrEqual(90);
    expect(kinds('writer')).toBeGreaterThanOrEqual(60);
    expect(kinds('writer')).toBeLessThanOrEqual(110);
    const rivals = Object.values(s.studios).filter((x) => !x.isPlayer && x.closed === null).length;
    expect(rivals).toBeGreaterThanOrEqual(12);
    expect(rivals).toBeLessThanOrEqual(18);
    expect(JSON.stringify(s)).not.toMatch(/potential/i);
  });
});
