import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { follows, player, relKey } from '../src/engine/core';
import { observed } from '../src/engine/insight/marketing';
import { interest, shootWindow } from '../src/engine/systems/casting';
import { introLine, introOf, stepIntroductions } from '../src/engine/systems/introductions';
import type { Film, GameState, Talent } from '../src/engine/types';
import { decode, encode } from '../src/persistence/codec';
import { migrate } from '../src/persistence/migrations';
import { actors, lab, must, play, run, world } from './helpers';

/** A film being cast whose director has made one good film with the actor and with the studio before. */
function setUp(seed: string, past: { critics: number; audience: number; perf: number; bond: number }): { s: GameState; f: Film; by: Talent; who: Talent } {
  const s = world(seed);
  const old = play(s, lab(s, { marketing: 2e6, week: s.week + 12, quality: 74 }));
  const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'thriller', genre2: null, theme: 'mystery', theme2: null, tone: 'suspenseful', scope: 'contained', format: 'live', rating: 'PG-13', runtime: 100, structure: 'mystery' })));
  f.stage = 'packaging';
  f.script.quality = 70;
  const lead = f.characters.find((c) => c.importance === 'lead')!;
  const by = Object.values(s.talent).filter((t) => t.kind === 'director' && t.retired === null)[0]!;
  const who = actors(s).filter((t) => t.gender === (lead.gender === 'any' ? t.gender : lead.gender) && t.fame < 40 && t.pact === null)[0]!;
  lead.ageMin = 16; lead.ageMax = 90;
  who.skills = [84, 80, 76, 70]; who.prof = who.prof.map(() => 75); who.bookings = []; who.fame = 30;
  by.bookings = [];
  old.directorId = by.id;
  const part = old.characters.find((c) => c.importance === 'lead')!;
  part.actorId = who.id; part.perf = past.perf;
  Object.assign(old.reception!, { critics: past.critics, audience: past.audience });
  by.films.push(old.id); who.films.push(old.id);
  s.relations[relKey(by.id, who.id)] = { v: past.bond, n: 1, w: s.week };
  s.relations[relKey(by.id, f.studioId)] = { v: 20, n: 1, w: s.week };
  f.directorId = by.id;
  return { s, f, by, who };
}
const weeks = (s: GameState, n: number) => { for (let i = 0; i < n; i++) { s.week++; stepIntroductions(s); } };

describe('a word from somebody who knows them', () => {
  it('comes from a real film that went well, and makes them readier to talk about that one part', async () => {
    const { s, f, by, who } = setUp('word', { critics: 78, audience: 7.6, perf: 80, bond: 40 });
    const lead = f.characters.find((c) => c.importance === 'lead')!;
    const cold = interest(s, who, f, player(s), lead).score;
    const bond = JSON.stringify(s.relations);
    weeks(s, 20);
    const i = f.intros!.find((x) => x.who === who.id)!;
    expect(i.by).toBe(by.id);
    expect(s.films[i.film]!.characters.some((c) => c.actorId === who.id)).toBe(true);
    s.week = i.week;
    const warm = interest(s, who, f, player(s), lead);
    expect(warm.score - cold).toBeGreaterThan(5);
    expect(warm.score - cold).toBeLessThan(11);
    expect(introLine(s, f, who.id, lead.id)).toContain(by.name);
    // Nothing is signed, nothing is paid and no relationship moves because somebody was mentioned.
    expect(lead.actorId).toBeNull();
    expect(JSON.stringify(s.relations)).toBe(bond);
    expect(f.intros!.length).toBeLessThanOrEqual(2);
    expect(new Set(f.intros!.map((x) => x.role)).size).toBe(f.intros!.length);
    expect((await decode(await encode(s))).films[f.id]!.intros).toEqual(f.intros);
    // It is about one part, it does not last, and it goes with whoever said it.
    expect(introOf(s, f, who.id, 999)).toBeUndefined();
    f.directorId = null;
    expect(introOf(s, f, who.id, lead.id)).toBeUndefined();
    f.directorId = by.id;
    s.week += 11;
    expect(introOf(s, f, who.id, lead.id)).toBeUndefined();
  });
  it('is not given for work that went badly, for a strained pair, or for somebody who is busy', () => {
    const named = (x: ReturnType<typeof setUp>) => (weeks(x.s, 20), (x.f.intros ?? []).some((i) => i.who === x.who.id));
    expect(named(setUp('word', { critics: 30, audience: 4, perf: 80, bond: 40 }))).toBe(false);
    expect(named(setUp('word', { critics: 78, audience: 7.6, perf: 35, bond: 40 }))).toBe(false);
    expect(named(setUp('word', { critics: 78, audience: 7.6, perf: 80, bond: -20 }))).toBe(false);
    const busy = setUp('word', { critics: 78, audience: 7.6, perf: 80, bond: 40 });
    const [a, b] = shootWindow(busy.f);
    busy.who.bookings.push({ filmId: 1, start: a - 20, end: b + 40 });
    expect(named(busy)).toBe(false);
  });
});

describe('following people', () => {
  it('is one list, kept in the save, and brings an old shortlist along', async () => {
    const s = world('follow');
    const t = actors(s)[0]!;
    must(cmd.toggleFollow(s, 'talent', t.id));
    expect(follows(await decode(await encode(s)), t.id)).toBe(true);
    must(cmd.toggleFollow(s, 'talent', t.id));
    expect(follows(s, t.id)).toBe(false);
    const old = JSON.parse(JSON.stringify(s));
    old.schema = 15;
    old.shortlist = [t.id, actors(s)[1]!.id];
    old.follows = [{ kind: 'talent', id: t.id, since: 3 }];
    const now = migrate(old);
    expect(now.follows.map((x) => [x.id, x.since])).toEqual([[t.id, 3], [actors(s)[1]!.id, s.week]]);
    expect('shortlist' in now).toBe(false);
  });
});

describe('what was seen of a campaign', () => {
  it('is written from the counts kept at the time, and only when the answer changed', () => {
    const s = world('seen');
    const f = lab(s, { marketing: 30e6, week: s.week + 14 });
    run(s, 13);
    const seen = observed(f);
    expect(seen.some((x) => x.good === true && x.text.startsWith('Awareness at home'))).toBe(true);
    for (const x of seen) expect(f.tracking.some((t) => t.week === x.week)).toBe(true);
    expect(seen.map((x) => x.week)).toEqual(seen.map((x) => x.week).sort((a, b) => a - b));
    expect(seen.every((x) => !/\d|%|\$/.test(x.text))).toBe(true);
    // Later events do not rewrite it.
    const then = JSON.stringify(seen);
    f.awareness = f.awareness.map(() => 0.9) as Film['awareness'];
    expect(JSON.stringify(observed(f))).toBe(then);
    f.tracking = [];
    expect(observed(f)).toEqual([]);
  });
});
