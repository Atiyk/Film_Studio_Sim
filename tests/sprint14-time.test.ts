import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { advanceTo } from '../src/engine/advance';
import { player, sum } from '../src/engine/core';
import { LINES } from '../src/engine/config/lines';
import { frontPage } from '../src/engine/insight/frontpage';
import { before, followed, steps } from '../src/engine/insight/period';
import { results, studioWeek } from '../src/engine/insight/weekly';
import { pieces } from '../src/engine/insight/paper';
import { stories } from '../src/engine/insight/stories';
import type { GameState } from '../src/engine/types';
import { decode, encode } from '../src/persistence/codec';
import { actors, copy, lab, must, run, world } from './helpers';

const jump = (s: GameState, n: number) => { const was = before(s); advanceTo(s, { kind: 'weeks', n }); must(cmd.closeRun(s, was, n)); return s.lastRun!; };

describe('what a jump brought', () => {
  it('covers exactly the weeks that passed, with the cash on each side and tickets counted once', async () => {
    const s = world('digest');
    const f = lab(s, { marketing: 8e6, week: s.week + 2, quality: 76 });
    player(s).cash = 50e6;
    for (const n of [1, 2, 4, 8]) {
      const from = s.week;
      const cash = player(s).cash;
      const books = s.ledger.length;
      const r = jump(s, n);
      expect([r.from, r.to]).toEqual([from, s.week]);
      expect(r.cash).toEqual([Math.round(cash), Math.round(player(s).cash)]);
      // The ledger for those weeks says the same.
      const moved = sum(s.ledger.slice(books).map((e) => e.amount));
      expect(Math.abs(r.cash[1] - r.cash[0] - moved)).toBeLessThan(Math.max(5, Math.abs(moved) * 1e-3));
      const weeks = f.release!.weeks.filter((w) => w.week >= r.from && w.week < r.to);
      expect(studioWeek(s, r.from, r.to - 1).gross ?? 0).toBeCloseTo(sum(weeks.map((w) => sum(w.gross))), 0);
    }
    const kept = await decode(await encode(s));
    expect(kept.lastRun).toEqual(s.lastRun);
    const was = JSON.stringify(s);
    steps(s, s.lastRun!); followed(s, s.lastRun!); results(s, s.lastRun!.from, s.lastRun!.to - 1);
    expect(JSON.stringify(s)).toBe(was);
  });
  it('is one line for each film that moved on, and nothing for a film whose result is told', () => {
    const s = world('moves');
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { scope: 'contained' })));
    f.stage = 'writing';
    const was = before(s);
    s.week += 2;
    f.stage = 'packaging';
    must(cmd.closeRun(s, was, 8));
    const r = s.lastRun!;
    expect([r.to - r.from, r.of]).toEqual([2, 8]);
    const mine = steps(s, r).filter((x) => x.filmId === f.id);
    expect(mine.map((x) => x.text)).toEqual(['Script finished.']);
    expect(cmd.closeRun(s, before(s), 1).ok).toBe(false);
  });
  it('mentions people the player follows only for what really happened to them', () => {
    const s = world('watch');
    const t = actors(s).find((x) => x.bookings.length === 0 && x.retired === null)!;
    must(cmd.toggleFollow(s, 'talent', t.id));
    const from = s.week;
    s.week += 4;
    expect(followed(s, { from, to: s.week }).some((x) => x.talentId === t.id)).toBe(false);
    t.bookings.push({ filmId: 1, start: from - 10, end: from + 1 });
    expect(followed(s, { from, to: s.week }).map((x) => x.text)).toContain(`${t.name} is free again.`);
  });
});

describe('the paper', () => {
  it('says where and when every figure was taken', () => {
    for (const key of ['opensBig', 'surprise', 'stumbles', 'firstWeek', 'triumph', 'disappoints', 'grows', 'phenomenon', 'hold', 'holdUp', 'seriesDown', 'seriesUp', 'lovedFlop', 'dislikedHit'] as const)
      for (const x of LINES[key]) if (x.includes('{money}')) expect(x, x).toMatch(/worldwide|North America/);
  });
  it('rounds up new labels, and writes about a studio only from its own record', () => {
    const s = world('labels');
    const ids = Object.values(s.studios).filter((x) => x.ai).slice(0, 4).map((x) => x.id);
    for (const id of ids) s.news.push({ id: s.nextId++, week: s.week, kind: 'studio', text: `The trade has a new label for ${s.studios[id]!.name}: drama specialist.`, studioId: id, weight: 1 });
    const one = stories(s, s.news.slice(-4));
    expect(one.length).toBe(1);
    expect(one[0]!.rest.length).toBe(4);
    // A studio with nothing out has nothing written about it.
    const t = copy(s);
    for (let w = 0; w < 60; w++) { t.week++; expect(pieces(t).some((p) => p.id === 'studio' && p.lines.some((l) => l.studio === t.playerId))).toBe(false); }
  });
  it('brings followed stories forward without making any up', () => {
    const s = world('front');
    run(s, 30);
    const page = frontPage(s);
    const ids = [page.lead, ...page.seconds].flatMap((x) => (x ? [x.id] : []));
    const other = s.news.find((n) => n.weight >= 2 && n.week >= s.week - 2 && n.studioId !== undefined && !ids.includes(n.id));
    if (other) s.follows.push({ kind: 'studio', id: other.studioId!, since: 0 });
    const now = frontPage(s);
    expect([now.lead, ...now.seconds].every((x) => !x || s.news.includes(x))).toBe(true);
  });
});
