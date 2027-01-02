import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { bumpRel, player } from '../src/engine/core';
import { heardOf, lookout, shootWindow } from '../src/engine/systems/casting';
import type { Character, Film, GameState, TalentKind } from '../src/engine/types';
import { type Called, callers, castingCall, lineFor } from '../src/ui/castingCall';
import { applyFilters, type Job, lookFor, NO_FILTERS, planFor, rowsFor, sortRows, withinReach } from '../src/ui/talentTools';
import { copy, must, world } from './helpers';

const frozen = <T>(s: GameState, get: () => T): T => { const before = JSON.stringify(s); const out = get(); expect(JSON.stringify(s)).toBe(before); return out; };

/** A new studio with ten million dollars, and a small film waiting for its people. */
function ready(seed: string, genre: Film['genre'] = 'comedy', total = 1_650_000) {
  const s = world(seed, 0);
  player(s).cash = 10e6;
  const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre, scope: 'contained', original: true } as never), total));
  return { s, f };
}
const jobs = (f: Film): Job[] => [{ film: f, kind: 'writer', role: null }, ...(f.stage === 'packaging' ? [{ film: f, kind: 'director' as TalentKind, role: null }, { film: f, kind: 'actor' as TalentKind, role: f.characters[0]! }] : [])];
const packaged = (seed: string, genre?: Film['genre'], total?: number) => { const x = ready(seed, genre, total); x.f.stage = 'packaging'; return x; };
const lead = (f: Film): Character => f.characters.find((c) => c.importance === 'lead')!;
const level = (s: GameState, n: number) => { s.departments.casting.level = n; s.departments.development.level = n; };
const sure = (l: Called[]) => l.filter((x) => !x.stretch);
const fitOf = (x: Called | undefined) => x?.row.fit ?? 0;

describe('a studio with no casting department', () => {
  it('hears of more people the longer a film has been looking, so it does not ask the same few forever', () => {
    const { s, f } = packaged('call1');
    const count = () => Object.values(s.talent).filter((t) => t.kind === 'actor' && t.retired === null && heardOf(s, f, t, lookout(0.8))).length;
    const soon = count();
    s.week = f.created + 12;
    expect(count()).toBe(soon);
    s.week = f.created + 30;
    expect(count()).toBeGreaterThan(soon * 1.5);
    f.stage = 'shooting';
    expect(count()).toBe(soon);
  });
});

describe('a casting call', () => {
  it('gives a new studio a short list of real people it could sign, for every kind of job', () => {
    for (const seed of ['call1', 'call2']) {
      const { s, f } = packaged(seed);
      for (const job of jobs(f)) {
        const list = frozen(s, () => castingCall(s, job));
        expect(sure(list).length).toBeGreaterThan(0);
        expect(list.length).toBeLessThanOrEqual(5);
        for (const x of list) {
          expect(s.talent[x.row.t.id]).toBe(x.row.t);
          expect(x.row.fit!).toBeGreaterThan(0);
        }
        for (const x of sure(list)) expect(withinReach(x.row, job)).toBe(true);
        for (const x of list.filter((y) => y.stretch)) expect(withinReach(x.row, job)).toBe(false);
      }
    }
  });
  it('gives the same answer however often it is asked, and a new one when the job changes', () => {
    const { s, f } = packaged('again');
    const job: Job = { film: f, kind: 'actor', role: lead(f) };
    const ids = () => castingCall(s, job).map((x) => x.row.t.id);
    const first = ids();
    for (let i = 0; i < 4; i++) expect(ids()).toEqual(first);
    expect(copy(s)).toEqual(s);
    // Whoever heads the list takes another job over the same weeks.
    const [a, b] = shootWindow(f);
    s.talent[sure(castingCall(s, job))[0]!.row.t.id]!.bookings.push({ filmId: 999999, start: a - 2, end: b + 2, label: 'Elsewhere' } as never);
    expect(ids()).not.toEqual(first);
  });
  it('puts nobody forward who cannot play the part or has walked away', () => {
    const { s, f } = packaged('parts');
    const c = lead(f);
    Object.assign(c, { gender: 'f', ageMin: 30, ageMax: 38 });
    const job: Job = { film: f, kind: 'actor', role: c };
    const list = castingCall(s, job);
    expect(list.every((x) => x.row.t.gender === 'f')).toBe(true);
    const gone = sure(list)[0]!.row.t;
    s.negotiations[`${f.id}:${gone.id}`] = { ...must(cmd.approach(s, f.id, gone.id, c.id)).negotiation!, status: 'dead' };
    expect(castingCall(s, job).some((x) => x.row.t.id === gone.id)).toBe(false);
  });
  it('looks at more people and judges them better as the department improves, and is never perfect', () => {
    const score = (n: number) => {
      let got = 0; let hits = 0; let cases = 0;
      for (let k = 0; k < 7; k++) {
        const { s, f } = packaged(`skill${k}`, k % 2 ? 'drama' : 'comedy', 4e6);
        level(s, n);
        for (const c of f.characters.filter((x) => x.importance !== 'minor')) {
          const job: Job = { film: f, kind: 'actor', role: c };
          const best = Math.max(...rowsFor(s, 'actor', job).filter((r) => withinReach(r, job)).map((r) => r.fit!));
          const found = Math.max(0, ...sure(castingCall(s, job)).map(fitOf));
          got += best - found; cases++;
          if (found >= best - 0.01) hits++;
        }
      }
      return { short: got / cases, hits: hits / cases };
    };
    const [none, top] = [score(0), score(5)];
    expect(top.short).toBeLessThan(none.short);
    expect(top.hits).toBeGreaterThan(none.hits);
    // Somebody who reads the whole list can still do better than the best staff.
    expect(top.hits).toBeLessThan(1);
    expect(none.short).toBeGreaterThan(1);
  });
  it('says what is in the way of anybody who would take some work', () => {
    const kinds = new Set<string>();
    for (let k = 0; k < 10; k++) {
      const { s, f } = packaged(`stretch${k}`, k % 2 ? 'drama' : 'thriller', 3e6);
      level(s, 4);
      for (const job of jobs(f)) {
        for (const x of castingCall(s, job)) {
          if (!x.stretch) continue;
          kinds.add(x.stretch);
          if (x.stretch === 'Busy') expect(x.row.free).toBe(false);
          if (x.stretch === 'Needs persuading') expect(x.row.willing).toBe(false);
          if (x.stretch === 'Over the plan') expect(x.row.ask).toBeGreaterThan(planFor(job));
        }
      }
    }
    expect(kinds.size).toBe(3);
  });
  it('remembers who the studio has worked with', () => {
    const { s, f } = packaged('mate', 'drama', 4e6);
    const job: Job = { film: f, kind: 'actor', role: lead(f) };
    const t = rowsFor(s, 'actor', job).filter((r) => withinReach(r, job)).sort((a, b) => b.fit! - a.fit!)[3]!.t;
    bumpRel(s, t.id, s.playerId, 60);
    expect(castingCall(s, job).some((x) => x.row.t.id === t.id)).toBe(true);
  });
  it('finds nobody rather than somebody impossible when there is no money', () => {
    const { s, f } = packaged('broke');
    f.people.cast = 0;
    f.characters.forEach((c) => { c.actorId = null; });
    const job: Job = { film: f, kind: 'actor', role: lead(f) };
    expect(lineFor(job)).toBe(0);
    expect(sure(castingCall(s, job))).toEqual([]);
    expect(callers(s, job)).toMatch(/no Casting department/);
  });
});

describe('looking through everybody', () => {
  it('opens on people who could be signed and keeps the rest one press away', () => {
    const { s, f } = packaged('universe');
    for (const job of jobs(f)) {
      const all = rowsFor(s, job.kind, job);
      const reach = lookFor(s, job, 'reach', all);
      expect(reach.length).toBeGreaterThan(0);
      expect(reach.every((x) => withinReach(x.row, job))).toBe(true);
      // Nobody is taken out of the full list, famous and unwilling included.
      expect(lookFor(s, job, 'all', all).length).toBe(all.length);
      expect(all.length).toBe(Object.values(s.talent).filter((t) => t.kind === job.kind && t.retired === null).length);
    }
    const job: Job = { film: f, kind: 'actor', role: lead(f) };
    const stars = lookFor(s, job, 'stars').map((x) => x.row);
    expect(stars.some((r) => !r.willing || r.ask > planFor(job))).toBe(true);
  });
  it('changes nothing about anybody when it is sorted or filtered', () => {
    const { s, f } = packaged('sorting');
    const job: Job = { film: f, kind: 'actor', role: lead(f) };
    frozen(s, () => {
      const rows = rowsFor(s, 'actor', job);
      for (const by of ['fit', 'skill', 'fame', 'ask', 'willing', 'free', 'name'] as const) {
        const sorted = sortRows(rows, by, f.genre);
        expect(new Set(sorted)).toEqual(new Set(rows));
      }
      expect(applyFilters(rows, { ...NO_FILTERS, free: true, willing: true }, []).every((r) => r.free && r.willing)).toBe(true);
    });
  });
});
