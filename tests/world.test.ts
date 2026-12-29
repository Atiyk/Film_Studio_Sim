/** The starting world every standard game shares. */
import { describe, expect, it } from 'vitest';
import canon from '../src/engine/data/world.json';
import { MAJOR_SEEDS, OTHER_SHARE } from '../src/engine/config/studios';
import { sum } from '../src/engine/core';
import { advanceWeek, industry, newGame } from '../src/engine/game';
import { buildCanon } from '../src/engine/gen/canon';
import { SCHEMA, WORLD_VERSION } from '../src/engine/gen/world';
import { shareTable } from '../src/engine/systems/shares';
import type { GameState } from '../src/engine/types';
import { checkInvariants } from '../src/sim/invariants';

const o = { studioName: 'Test Pictures', color: '#2f43c4', mark: 0, difficulty: 'normal' } as const;
const strip = (s: GameState) => {
  // The first survey of the market carries its own small errors, drawn from the seed.
  const { rng, seed, seedNum, research, ...rest } = JSON.parse(JSON.stringify(s)) as GameState;
  void rng;
  void research;
  void seed;
  void seedNum;
  return JSON.stringify(rest);
};

describe('the shared starting world', () => {
  it('is stored in the current format, and its builder always gives the same answer', () => {
    expect(canon.worldVersion).toBe(WORLD_VERSION);
    expect(canon.schema).toBe(SCHEMA);
    // The stored file is the shipped world. The builder is only run again to make a new version of it.
    expect(JSON.stringify(buildCanon()) === JSON.stringify(buildCanon())).toBe(true);
  });
  it('is identical in every new game, whatever the seed', () => {
    expect(strip(newGame({ ...o, seed: 'one' })) === strip(newGame({ ...o, seed: 'two' }))).toBe(true);
  });
  it('starts in Year 1, week 1, with no past at all', () => {
    const s = newGame({ ...o, seed: 'x' });
    expect(s.epoch).toBe(1);
    expect(s.week).toBe(0);
    expect(s.awards).toEqual([]);
    expect(s.years).toEqual([]);
    expect(s.news).toEqual([]);
    expect(s.franchises).toEqual({});
    expect(s.market.totalHistory).toEqual([]);
    for (const f of Object.values(s.films)) {
      expect(['released', 'library', 'abandoned', 'shelved']).not.toContain(f.stage);
      expect(sum(f.gross)).toBe(0);
      expect(f.awards).toEqual([]);
      if (f.release) expect(f.release.week).toBeGreaterThanOrEqual(0);
    }
    for (const t of Object.values(s.talent)) {
      // Only work already finished and waiting to open. Nobody has a past.
      for (const id of t.films) expect(['finished', 'scheduled'], t.name).toContain(s.films[id]!.stage);
      expect(t.log).toEqual([]);
    }
    for (const st of Object.values(s.studios)) expect(st.yearly).toEqual([]);
  });
  it('opens with a consistent pipeline at every stage', () => {
    const s = industry('x');
    expect(checkInvariants(s)).toEqual([]);
    const stages = new Set(Object.values(s.films).map((f) => f.stage));
    for (const x of ['writing', 'packaging', 'preproduction', 'shooting', 'post', 'scheduled']) expect(stages, x).toContain(x);
    for (const f of Object.values(s.films)) {
      if (!['shooting', 'post', 'finished', 'scheduled'].includes(f.stage)) continue;
      expect(f.directorId, f.title).not.toBeNull();
      for (const c of f.characters) if (c.importance !== 'minor') expect(c.actorId, `${f.title}: ${c.name}`).not.toBeNull();
      if (f.stage === 'shooting') for (const c of f.characters) if (c.actorId !== null) expect(s.talent[c.actorId]!.bookings.some((b) => b.filmId === f.id)).toBe(true);
    }
  });
  it('has the eight named majors, whose expected shares add up with everyone else', () => {
    const s = industry('x');
    for (const m of MAJOR_SEEDS) {
      const st = Object.values(s.studios).find((x) => x.name === m.name)!;
      expect(st.ai!.share).toBe(m.share);
      expect(st.distributorId).not.toBeNull();
    }
    expect(sum(MAJOR_SEEDS.map((m) => m.share)) + OTHER_SHARE).toBeCloseTo(100, 0);
  });
  it('has a full industry of people within the agreed ranges', () => {
    const s = industry('x');
    const n = (k: string) => Object.values(s.talent).filter((t) => t.kind === k).length;
    expect(n('actor')).toBeGreaterThanOrEqual(400);
    expect(n('director')).toBeGreaterThanOrEqual(80);
    expect(n('writer')).toBeGreaterThanOrEqual(100);
    expect(JSON.stringify(s)).not.toMatch(/potential/i);
  });
  it('gives a new player no following, films, series or mandate', () => {
    const s = newGame({ ...o, seed: 'x' });
    const me = s.studios[s.playerId]!;
    expect(sum(me.identity.genre)).toBe(0);
    expect(me.identity.pair).toEqual({});
    expect(Object.values(s.films).some((f) => f.studioId === me.id)).toBe(false);
    expect(me.distributorId).toBeNull();
  });
});

describe('market share', () => {
  it('counts every dollar once, for the company that released the film', () => {
    const s = industry('share');
    for (let w = 0; w < 52; w++) advanceWeek(s);
    const y = s.years[0]!;
    const rows = shareTable(s, [y.year]);
    expect(sum(rows.map((r) => r.gross))).toBeCloseTo(y.gross[0], 0);
    expect(sum(rows.map((r) => r.share))).toBeCloseTo(1, 6);
    expect(sum(rows.map((r) => r.films))).toBeLessThanOrEqual(y.films);
    // No awards season before there is a finished year to honour.
    expect(s.awards.map((a) => a.show)).toEqual(['meridian']);
    expect(s.awards[0]!.categories.every((c) => c.winner === -1)).toBe(true);
  });
});
