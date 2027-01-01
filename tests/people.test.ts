/** Behaviour of people and studios. */
import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { bumpRel, player, sum } from '../src/engine/core';
import { interest, marketRate, openingAsk } from '../src/engine/systems/casting';
import { assembleCraft } from '../src/engine/systems/production';
import type { Film, GameState } from '../src/engine/types';
import { actors, copy, must, run, world } from './helpers';
import { foundFranchise, franchiseResult, modesFor } from '../src/engine/systems/franchise';
import { yearlyTalent } from '../src/engine/systems/talent';
import { franchiseTitle } from '../src/engine/gen/titles';
import { rngFor } from '../src/engine/core';
import { interestFor } from '../src/engine/systems/marketing';
import { lab, play } from './helpers';

/** Average craft of the same film shot many times with a given lead and director. */
function shoot(s: GameState, set: (f: Film, s: GameState) => void, n = 60): number {
  let t = 0;
  const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', genre2: null, theme: 'ambition', theme2: null, scope: 'contained', structure: 'coming', format: 'live' })));
  f.script = { quality: 65, originality: 55, drafts: 1, writerId: null, writerFee: 0, log: [] };
  f.costs.physical = f.budget.physical;
  f.costs.post = f.budget.post;
  f.directorId = Object.values(s.talent).find((x) => x.kind === 'director')!.id;
  set(f, s);
  for (let i = 0; i < n; i++) {
    assembleCraft(s, f);
    t += f.craft!.total;
  }
  return t / n;
}
const recast = (f: Film, id: number) => {
  for (const c of f.characters) Object.assign(c, { gender: 'any', ageMin: 16, ageMax: 90 });
  f.characters[0]!.actorId = id;
};

describe('talent', () => {
  it('a gifted unknown makes a better film than a famous average actor', () => {
    const s = world();
    const [a, b] = actors(s).slice(0, 2) as [ReturnType<typeof actors>[0], ReturnType<typeof actors>[0]];
    for (const t of [a, b]) Object.assign(t, { traits: [], born: s.week - 35 * 52, prof: t.prof.map(() => 60), pref: t.pref.map(() => 0) });
    a.skills = [88, 80, 75, 70];
    a.fame = 4;
    b.skills = [55, 60, 50, 60];
    b.fame = 92;
    const x = copy(s);
    expect(shoot(s, (f) => recast(f, a.id))).toBeGreaterThan(shoot(x, (f) => recast(f, b.id)) + 2);
    expect(marketRate(b)).toBeGreaterThan(marketRate(a) * 15);
  });
  it('specialists do better in their genre', () => {
    const s = world();
    const t = actors(s)[0]!;
    const x = copy(s);
    x.talent[t.id]!.prof[0] = 92;
    s.talent[t.id]!.prof[0] = 25;
    expect(shoot(x, (f) => recast(f, t.id))).toBeGreaterThan(shoot(s, (f) => recast(f, t.id)) + 2);
  });
  it('goodwill opens doors and lowers prices; bad blood closes them', () => {
    const s = world();
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained' })));
    f.script.drafts = 1;
    f.script.quality = 60;
    const t = actors(s).find((x) => x.fame > 25 && x.fame < 45)!;
    const cold = interest(s, t, f, player(s), f.characters[0]!).score;
    const price = openingAsk(s, t, f, player(s), f.characters[0]!).ask;
    bumpRel(s, t.id, player(s).id, 70);
    expect(interest(s, t, f, player(s), f.characters[0]!).score).toBeGreaterThan(cold + 10);
    expect(openingAsk(s, t, f, player(s), f.characters[0]!).ask).toBeLessThan(price);
    bumpRel(s, t.id, player(s).id, -200);
    expect(interest(s, t, f, player(s), f.characters[0]!).score).toBeLessThan(cold);
  });
  it('careers move: some rise, some fade, some retire, some arrive', () => {
    const s = world('careers');
    const before = Object.fromEntries(actors(s).map((t) => [t.id, t.fame]));
    run(s, 52 * 3);
    const now = Object.values(s.talent).filter((t) => t.id in before);
    expect(now.filter((t) => t.fame > before[t.id]! + 12).length).toBeGreaterThan(5);
    expect(now.filter((t) => t.fame < before[t.id]! - 3).length).toBeGreaterThan(5);
    expect(now.filter((t) => t.retired !== null).length).toBeGreaterThan(5);
    expect(actors(s).filter((t) => !(t.id in before)).length).toBeGreaterThan(20);
  });
});

describe('studios', () => {
  it('know-how in a genre rusts at the top and leaves the ordinary alone', () => {
    const s = world();
    const t = actors(s)[0]!;
    t.prof = t.prof.map((_, i) => (i === 0 ? 95 : 50));
    yearlyTalent(s);
    expect(t.prof[0]).toBeLessThan(94);
    expect(t.prof[0]).toBeGreaterThan(85);
    expect(t.prof[1]).toBe(50);
  });
  it('rivals keep recognisably different filmographies', () => {
    const s = world('test', 2);
    run(s, 52 * 3);
    const mix = Object.values(s.studios).filter((x) => x.ai).map((st) => {
      const l = Object.values(s.films).filter((f) => f.studioId === st.id && f.release && !f.archival);
      const n: Record<string, number> = {};
      for (const f of l) n[f.genre] = (n[f.genre] ?? 0) + 1;
      return { n: l.length, top: Object.entries(n).sort((a, b) => b[1] - a[1])[0], budget: sum(l.map((f) => f.budget.physical)) / Math.max(1, l.length) };
    }).filter((x) => x.n >= 5);
    expect(new Set(mix.map((x) => x.top![0])).size).toBeGreaterThanOrEqual(4);
    const b = mix.map((x) => x.budget).sort((x, y) => x - y);
    expect(b[b.length - 1]!).toBeGreaterThan(b[0]! * 8);
  });
  it('uses delegated casting that fills a film within its budget', () => {
    const s = world();
    player(s).cash = 80e6;
    player(s).commercial = player(s).prestige = 40;
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'comedy', scope: 'moderate', format: 'live' }), 40e6));
    f.script = { quality: 66, originality: 50, drafts: 1, writerId: null, writerFee: 0, log: [] };
    f.stage = 'packaging';
    f.plan.start = s.week + f.plan.preWeeks + 12;
    must(cmd.setDelegation(s, f.id, { casting: 'delegate' }, { strategy: 'balanced' }));
    for (let i = 0; i < 11 && cmd.greenlightProblems(s, f).length; i++) run(s, 1);
    expect(f.directorId).not.toBeNull();
    expect(f.characters.filter((c) => c.importance !== 'minor' && c.actorId === null)).toHaveLength(0);
    expect(sum(f.characters.map((c) => c.salary)) + f.directorFee).toBeLessThan(f.purse * 1.4);
  });
});

describe('franchises', () => {
  it('name a comedy sequel like a comedy', () => {
    const s = world();
    const names = Array.from({ length: 80 }, () => franchiseTitle(rngFor(s, 'names'), 'Who Invited Rosalind?', 'sequel', 1, 'Rosalind', {}, 'comedy'));
    expect(names.some((x) => x.includes(': '))).toBe(true);
    expect(names.filter((x) => /Reckoning|Aftermath|Wildfire|Crossfire/.test(x))).toEqual([]);
  });
  it('found, tire with overuse, and recover with rest', () => {
    const s = world('lab1');
    const f = play(s, lab(s, { quality: 78, marketing: 40e6, week: s.week + 10 }));
    const fr = foundFranchise(s, f);
    expect(fr.characters.length).toBeGreaterThan(1);
    const want = (fatigue: number) => {
      const g = { ...f, id: f.id, franchiseId: fr.id, mode: 'sequel' as const };
      const keep = fr.fatigue;
      fr.fatigue = fatigue;
      const v = interestFor(s, g, 0);
      fr.fatigue = keep;
      return v;
    };
    expect(want(90)).toBeLessThan(want(5));
    const chapter = (i: number, audience: number, gap: number) => franchiseResult(s, { ...f, id: 90_000 + i, characters: [], relations: [], franchiseId: fr.id, mode: 'sequel' as const, reception: { ...f.reception!, audience }, release: { ...f.release!, week: fr.lastRelease + gap } });
    // Loved films with time between them do not wear a series out.
    for (let i = 0; i < 4; i++) chapter(i, 7.8, 110);
    expect(fr.fatigue).toBeLessThan(15);
    // Weaker ones every six months do.
    for (let i = 4; i < 7; i++) chapter(i, 5.4, 26);
    const tired = fr.fatigue;
    expect(tired).toBeGreaterThan(55);
    run(s, 52);
    expect(fr.fatigue).toBeLessThan(tired * 0.65);
    run(s, 52);
    expect(fr.fatigue).toBeLessThan(tired * 0.4);
  });
  it('will not bring back the dead, except before they died', () => {
    const s = world('lab1');
    const f = lab(s, { marketing: 1e6, week: s.week + 10 });
    f.characters.forEach((c) => (c.fate = 'dies'));
    play(s, f);
    const fr = foundFranchise(s, f);
    expect(modesFor(s, fr)).not.toContain('sequel');
    expect(modesFor(s, fr)).toContain('prequel');
  });
});
