import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { player } from '../src/engine/core';
import { addBooking, interest, isFree, openNegotiation, roleFit, shootWindow } from '../src/engine/systems/casting';
import { displace, extendShoot, resolveConflict } from '../src/engine/systems/production';
import type { Film, GameState } from '../src/engine/types';
import { actors, must, run, world } from './helpers';

function packaged(s: GameState): Film {
  player(s).cash = 500e6;
  player(s).prestige = player(s).commercial = 70;
  const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained' })));
  f.script = { quality: 72, originality: 60, drafts: 1, writerId: null, writerFee: 0, log: [] };
  f.stage = 'packaging';
  return f;
}
function willing(s: GameState, f: Film) {
  const c = f.characters[0]!;
  const t = actors(s).find((x) => roleFit(s, x, c, f) > 0 && isFree(x, ...shootWindow(f)) && interest(s, x, f, player(s), c).willing)!;
  return { c, t };
}

describe('three-attempt negotiation', () => {
  it('raises the ask after every refusal, ends after three, and cannot be reset', () => {
    const s = world();
    const f = packaged(s);
    const { c, t } = willing(s, f);
    const n = must(cmd.approach(s, f.id, t.id, c.id)).negotiation!;
    let last = n.ask;
    for (let i = 1; i <= 3; i++) {
      expect(must(cmd.offer(s, f.id, t.id, c.id, 1000)).accepted).toBe(false);
      expect(n.ask).toBeGreaterThan(last);
      expect(n.attempts).toBe(i);
      last = n.ask;
      // Leaving and coming back, or trying another role, finds the same talks.
      expect(must(cmd.approach(s, f.id, t.id, c.id)).negotiation).toBe(n);
      const other = f.characters.find((x) => x.id !== c.id && roleFit(s, t, x, f) > 0);
      if (other && i < 3) {
        cmd.approach(s, f.id, t.id, other.id);
        cmd.approach(s, f.id, t.id, c.id);
        expect(n.attempts).toBe(i);
        expect(n.ask).toBeGreaterThanOrEqual(last * 0.98);
        last = n.ask;
      }
    }
    expect(n.status).toBe('dead');
    expect(cmd.offer(s, f.id, t.id, c.id, 1e9).ok).toBe(false);
    // Time does not reopen them either, whether or not the actor is still free.
    run(s, 6);
    const later = cmd.approach(s, f.id, t.id, c.id);
    expect(later.ok && later.value.willing).toBe(false);
    expect(s.negotiations[n.key]!.status).toBe('dead');
  });
  it('accepts the full asking price at once, and signs a real booking', () => {
    const s = world();
    const f = packaged(s);
    const { c, t } = willing(s, f);
    const ask = must(cmd.approach(s, f.id, t.id, c.id)).negotiation!.ask;
    expect(must(cmd.offer(s, f.id, t.id, c.id, ask)).accepted).toBe(true);
    expect(c.actorId).toBe(t.id);
    expect(t.bookings.some((b) => b.filmId === f.id)).toBe(true);
  });
});

describe('who fits a role', () => {
  it('ignores fame entirely', () => {
    const s = world();
    const f = packaged(s);
    const { c, t } = willing(s, f);
    const before = roleFit(s, t, c, f);
    t.fame = 99;
    t.followers = 80e6;
    expect(roleFit(s, t, c, f)).toBe(before);
  });
  it('shows talent and fame are different things across the population', () => {
    const s = world('test', 2);
    const l = actors(s);
    expect(l.filter((t) => t.fame > 50 && t.skills[0] < 58).length).toBeGreaterThan(0);
    expect(l.filter((t) => t.fame < 15 && t.skills[0] > 70).length).toBeGreaterThanOrEqual(3);
  });
});

describe('calendars', () => {
  it('refuses to double-book anyone', () => {
    const s = world();
    const t = actors(s).find((x) => x.bookings.length === 0)!;
    addBooking(t, 1, 1000, 1010);
    expect(() => addBooking(t, 2, 1009, 1015)).toThrow();
    addBooking(t, 2, 1010, 1015);
    expect(isFree(t, 995, 1000)).toBe(true);
    expect(isFree(t, 999, 1001)).toBe(false);
  });
  it('blocks an actor who is already shooting something else', () => {
    const s = world();
    const f = packaged(s);
    const { c, t } = willing(s, f);
    const [a, b] = shootWindow(f);
    t.bookings = [{ filmId: 999_999, start: a + 1, end: b + 1 }];
    const r = cmd.approach(s, f.id, t.id, c.id);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/committed elsewhere/);
  });
  it('turns an overrun into a conflict on the next film, with real choices', () => {
    for (const how of ['wait', 'around', 'recast']) {
      const s = world();
      const first = packaged(s);
      const { c, t } = willing(s, first);
      must(cmd.offer(s, first.id, t.id, c.id, must(cmd.approach(s, first.id, t.id, c.id)).negotiation!.ask));
      const second = packaged(s);
      const role = second.characters[0]!;
      Object.assign(role, { gender: 'any', ageMin: 16, ageMax: 90 });
      second.plan.start = shootWindow(first)[1];
      addBooking(t, second.id, ...shootWindow(second));
      role.actorId = t.id;
      first.stage = 'shooting';
      first.weeksLeft = 3;
      extendShoot(s, first, 2);
      expect(second.conflicts).toHaveLength(1);
      const d = s.decisions.find((x) => x.kind === 'conflict' && x.filmId === second.id)!;
      expect(d.options.map((o) => o.id)).toContain('wait');
      const start = second.plan.start;
      if (!d.options.some((o) => o.id === how)) continue;
      must(cmd.decide(s, d.id, how));
      expect(second.conflicts).toHaveLength(0);
      if (how === 'wait') expect(second.plan.start).toBe(start + 2);
      if (how === 'recast') expect(role.actorId).toBeNull();
      if (how === 'around') expect(role.lateFrom).toBe(start + 2);
      const list = t.bookings.slice().sort((x, y) => x.start - y.start);
      for (let i = 1; i < list.length; i++) expect(list[i]!.start).toBeGreaterThanOrEqual(list[i - 1]!.end);
    }
    expect(displace).toBeTypeOf('function');
    expect(resolveConflict).toBeTypeOf('function');
  });
  it('charges nothing for looking and keeps the first quote', () => {
    const s = world();
    const f = packaged(s);
    const { c, t } = willing(s, f);
    const a = openNegotiation(s, f, t, c).ask;
    run(s, 1);
    expect(openNegotiation(s, f, t, c).ask).toBe(a);
  });
});
