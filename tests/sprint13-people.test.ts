import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { bumpRel, player, relKey } from '../src/engine/core';
import { careerPhase } from '../src/engine/insight/careers';
import { identity, suits } from '../src/engine/insight/identity';
import { autoHire, isFree, openNegotiation, shootWindow } from '../src/engine/systems/casting';
import { leaning, loyalty, stepCourtship } from '../src/engine/systems/courtship';
import { atHome, craftLean } from '../src/engine/systems/filmmath';
import { careerEffects } from '../src/engine/systems/talent';
import type { Character, Film, GameState, Talent } from '../src/engine/types';
import { checkInvariants } from '../src/sim/invariants';
import { actors, copy, lab, must, world } from './helpers';

const directors = (s: GameState) => Object.values(s.talent).filter((t) => t.kind === 'director' && t.retired === null);

describe('a shared past', () => {
  /** Two films that want the same person over the same weeks, with the rival's offer on its last day. */
  const torn = () => {
    const s = world('loyal', 0);
    player(s).cash = 200e6;
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'moderate' })));
    Object.assign(f, { stage: 'packaging' });
    Object.assign(f.script, { quality: 72, drafts: 1 });
    f.plan.start = s.week + 20;
    const g = Object.values(s.films).find((x) => x.studioId !== s.playerId && s.studios[x.studioId]!.ai && ['concept', 'writing', 'packaging'].includes(x.stage))!;
    Object.assign(g, { stage: 'packaging', directorId: null, purse: 90e6, genre: f.genre, genre2: null, franchiseId: null });
    Object.assign(g.script, { quality: 72, drafts: 1 });
    Object.assign(g.plan, { start: f.plan.start, shootWeeks: f.plan.shootWeeks });
    const t = directors(s).filter((x) => isFree(x, ...shootWindow(f)) && !x.pact).map((x) => ({ x, d: Math.abs(leaning(s, x, f, null, g, null) - 2) })).sort((a, b) => a.d - b.d)[0]!.x;
    const n = openNegotiation(s, f, t, null);
    n.attempts = 1;
    n.rival = { studioId: g.studioId, filmId: g.id, characterId: null, offer: 1e6, since: s.week - 3, until: s.week };
    return { s, f, g, t, n };
  };
  it('can turn a close call, and signs nobody', () => {
    const plain = torn();
    stepCourtship(plain.s);
    expect(plain.g.directorId).toBe(plain.t.id);
    const warm = torn();
    warm.s.relations[relKey(warm.t.id, warm.s.playerId)] = { v: 60, n: 4, w: warm.s.week };
    const ask = warm.n.ask;
    stepCourtship(warm.s);
    expect([warm.g.directorId, warm.f.directorId, warm.n.rival, warm.n.status, warm.n.ask]).toEqual([null, null, null, 'open', ask]);
  });
  it('does not beat a far better film, and takes several films to earn', () => {
    const { s, f, g, t } = torn();
    s.relations[relKey(t.id, s.playerId)] = { v: 60, n: 4, w: s.week };
    f.script.quality = 20;
    g.script.quality = 95;
    stepCourtship(s);
    expect(g.directorId).toBe(t.id);
    const c = world('loyal', 0);
    const x = directors(c)[0]!;
    for (let i = 0; i < 40; i++) bumpRel(c, x.id, c.playerId, 1.5);
    const talk = loyalty(c, x, c.playerId);
    c.relations[relKey(x.id, c.playerId)]!.n = 4;
    expect(loyalty(c, x, c.playerId)).toBeGreaterThan(talk + 5);
    c.relations[relKey(x.id, c.playerId)] = { v: -60, n: 2, w: 0 };
    expect(loyalty(c, x, c.playerId)).toBeLessThan(0);
  });
});

describe('a breakout', () => {
  const rate = (skill: number, crowd: number) => {
    const s0 = world('break', 0);
    let won = 0;
    for (let i = 0; i < 60; i++) {
      const s = copy(s0);
      s.seedNum += i * 97;
      for (const k of Object.keys(s.rng)) s.rng[k as keyof typeof s.rng] = [...new Uint32Array([i * 7919 + 13, i * 104729 + 7, i * 1299709 + 3, i + 1])].map((x) => x | 0) as never;
      const f = lab(s, { marketing: 5e6, week: s.week + 4, quality: 70, crowd });
      const c = f.characters.find((x) => x.importance === 'lead')!;
      const t = s.talent[c.actorId!]!;
      Object.assign(t, { fame: 12, skills: [skill, skill, 55, 55], log: [] });
      c.perf = Math.min(92, skill + 8);
      f.gross = [60e6, 4e6, 6e6, 3e6, 4e6, 2e6];
      Object.assign(f.reception!, { audience: crowd >= 70 ? 7.6 : 5, votes: 9000, critics: 66 });
      f.release!.weeks.push({ week: s.week, gross: f.gross.slice(), screens: [2000, 0, 0, 0, 0, 0] } as never);
      careerEffects(s, f);
      if (t.log.some((l) => l.kind === 'breakout')) { won++; expect(t.fame).toBeGreaterThan(18); expect(t.fame).toBeLessThan(60); }
    }
    return won / 60;
  };
  it('comes to skilled unknowns in films people liked, and is never certain', () => {
    const [able, poor, flop] = [rate(74, 74), rate(48, 74), rate(74, 48)];
    expect(able).toBeGreaterThan(0.15);
    expect(able).toBeLessThan(0.95);
    expect(able).toBeGreaterThan(poor + 0.1);
    expect(able).toBeGreaterThan(flop);
  });
});

describe('who a filmmaker is', () => {
  it('is read from how they work, and then from what they made', () => {
    const s = world('who', 0);
    const t = directors(s).find((x) => !x.films.length)!;
    expect(identity(s, t)!.why).toMatch(/No films in this record/);
    for (let i = 0; i < 4; i++) { const f = lab(s, { marketing: 1e6, week: s.week + 4, prefs: { genre: 'horror', theme: 'mystery' } }); f.directorId = t.id; f.stage = 'library'; t.films.push(f.id); }
    expect(identity(s, t)).toMatchObject({ label: 'Horror specialist' });
    expect(identity(s, actors(s)[0]!)).toBeNull();
    for (const x of directors(s)) for (const y of suits(x)) expect(y.genres.length).toBeGreaterThan(0);
    for (const x of Object.values(s.talent).slice(0, 200)) expect(careerPhase(s, x).label).toBeTruthy();
  });
  it('gives a modest edge at home, and none on average', () => {
    const s = world('who', 0);
    const cast = (n: number) => Array.from({ length: n }, () => ({ importance: 'supporting' }) as Character);
    const all: number[] = [];
    for (const t of directors(s)) for (const scope of ['contained', 'moderate', 'epic'] as const) for (const n of [2, 3, 4, 5]) all.push(craftLean(t, { scope, characters: cast(n) }));
    expect(Math.max(...all.map(Math.abs))).toBeLessThanOrEqual(1.6);
    expect(Math.abs(all.reduce((a, b) => a + b, 0) / all.length)).toBeLessThan(0.25);
    const t = { ...directors(s)[0]!, pref: [1, -1, 0, 0, 0, 0, 0, 0] };
    const shape = { scope: 'moderate' as const, characters: cast(3) };
    expect(atHome(t, { ...shape, genre: 'drama' }) - atHome(t, { ...shape, genre: 'comedy' })).toBeCloseTo(5);
  });
  it('is weighed by everybody who hires', () => {
    const s = world('who', 0);
    const pick = (keen: number) => {
      const c = copy(s);
      const f: Film = must(cmd.createProject(c, cmd.draftConcept(c, { genre: 'horror', scope: 'contained' })));
      Object.assign(f, { stage: 'packaging' });
      Object.assign(f.script, { quality: 75, drafts: 1 });
      const pool: Talent[] = directors(c).filter((t) => isFree(t, ...shootWindow(f)) && t.fame < 40).slice(0, 2);
      for (const t of pool) Object.assign(t, { skills: [60, 60, 60, 60], fame: 15, reputation: 30, prof: t.prof.map(() => 60), traits: [], lastSalary: 0, pref: t.pref.map(() => 0) });
      pool[1]!.pref = pool[1]!.pref.map(() => keen);
      return [autoHire(c, f, 'director', null, { skill: 1.16, cap: 5e6, pool, strategy: 'balanced', window: shootWindow(f) }), pool[1]!] as const;
    };
    const [hired, fan] = pick(1);
    expect(hired!.t).toBe(fan);
  });
});
it('a studio with people who know it stays sound', () => expect(checkInvariants(world('who', 0))).toEqual([]));
