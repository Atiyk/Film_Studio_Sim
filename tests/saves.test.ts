import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { crc32, decode, encode } from '../src/persistence/codec';
import { migrate } from '../src/persistence/migrations';
import { corruptSave, deleteSave, listSaves, readSave, writeSave } from '../src/persistence/store';
import { SCHEMA } from '../src/engine/gen/world';
import { readFileSync } from 'node:fs';
import { player } from '../src/engine/core';
import { checkInvariants } from '../src/sim/invariants';
import type { GameState } from '../src/engine/types';
import { copy, run, world } from './helpers';

const slot = (id: string) => ({ id, career: 'c1', kind: 'manual' as const, label: 'Before the premiere' });

describe('save format', () => {
  it('round-trips the whole game and continues the same story', async () => {
    const a = world();
    run(a, 5);
    const b = await decode(await encode(a));
    expect(b).toEqual(a);
    run(a, 20);
    run(b, 20);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
  it('compresses to something a phone can store', async () => {
    const a = world();
    const bytes = await encode(a);
    expect(bytes.length).toBeLessThan(JSON.stringify(a).length / 3);
  });
  it('rejects damage and foreign files with plain words', async () => {
    const bytes = await encode(world());
    const bad = bytes.slice();
    bad[bad.length >> 1]! ^= 0xff;
    await expect(decode(bad)).rejects.toThrow(/damaged/);
    await expect(decode(bytes.slice(0, bytes.length - 40))).rejects.toThrow(/damaged/);
    await expect(decode(new TextEncoder().encode('{"hello": "world"}'))).rejects.toThrow(/does not contain/);
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
  it('upgrades old saves and refuses ones from the future', () => {
    const old = copy(world()) as unknown as Record<string, unknown>;
    old.schema = 1;
    delete (old.market as Record<string, unknown>).standard;
    // Films of that age said who does what with switches.
    for (const f of Object.values(old.films as Record<string, Record<string, unknown>>)) { delete f.modes; f.delegate = {}; }
    const s = migrate(old);
    expect(s.schema).toBe(SCHEMA);
    expect(s.market.standard.craft).toBeGreaterThan(0);
    run(s, 3);
    expect(() => migrate({ ...copy(world()), schema: SCHEMA + 1 })).toThrow(/newer version/);
    expect(() => migrate({ schema: SCHEMA })).toThrow(/missing/);
    expect(() => migrate(null)).toThrow();
  });
});

describe('a career begun before the shared world', () => {
  it('opens, keeps its people, films and calendar, and plays on', async () => {
    const bytes = new Uint8Array(readFileSync(new URL('./fixtures/save-v2.atl', import.meta.url)));
    const s = await decode(bytes);
    expect(s.schema).toBe(SCHEMA);
    expect(s.worldVersion).toBe(0);
    expect(s.epoch).toBeGreaterThan(1900);
    const mine = Object.values(s.films).filter((f) => f.studioId === s.playerId);
    expect(mine.map((f) => f.title)).toContain('The Sworn Kingpin');
    expect(mine.every((f) => f.authorized === null)).toBe(true);
    expect(checkInvariants(s)).toEqual([]);
    const cash = player(s).cash;
    expect(cash).toBeTypeOf('number');
    run(s, 60);
    expect(checkInvariants(s)).toEqual([]);
    expect((await decode(await encode(s))).week).toBe(s.week);
  });
});

describe('a career begun in version 0.2', () => {
  const open = () => decode(new Uint8Array(readFileSync(new URL('./fixtures/save-v3.atl', import.meta.url))));
  it('keeps its money, films and series, and gains the new records', async () => {
    const s = await open();
    expect(s.schema).toBe(SCHEMA);
    // It was saved on the hardest of the four old settings.
    expect(s.difficulty).toBe('hard');
    expect(player(s).cash).toBe(372433);
    expect(s.worldVersion).toBe(1);
    const mine = Object.values(s.films).filter((f) => f.studioId === s.playerId);
    expect(mine).toHaveLength(10);
    expect(mine.every((f) => f.releaseType === 'wide' && f.backend.length === 0)).toBe(true);
    expect(Object.values(s.departments).every((d) => d.level === 0 && d.pay === null)).toBe(true);
    expect(s.loans).toEqual([]);
    for (const fr of Object.values(s.franchises)) expect(fr.awareness).toBeGreaterThan(0);
    // The quarterly accounts add up to the cash in hand, with investor money kept apart from income.
    expect(s.books.at(-1)!.close).toBe(player(s).cash);
    for (const [i, q] of s.books.entries()) {
      expect(q.close - q.open).toBe(Object.values(q.flows).reduce((a, x) => a + x, 0));
      if (i) expect(q.open).toBe(s.books[i - 1]!.close);
    }
    expect(s.ledger.some((e) => e.kind === 'equity')).toBe(true);
    expect(checkInvariants(s)).toEqual([]);
  });
  it('remembers that home rights were sold', () => {
    const film = (id: number, start: number, total: number, paid: number) => ({ id, studioId: 1, stage: 'library', release: null, delegate: {}, deals: [], reception: null, library: { start, total, paid } });
    const old = { schema: 3, week: 400, epoch: 1, playerId: 1, difficulty: 'standard', studios: { 1: { id: 1, name: 'Old House', cash: 1 } }, films: { 1: film(1, 380, 5e5, 5e5), 2: film(2, 380, 5e6, 5e5), 3: film(3, 20, 5e5, 5e5) }, franchises: {}, agreements: {}, talent: {}, distributionOffers: [], ledger: [], decisions: [], rng: {}, market: { genre: [] }, active: [] };
    const s = migrate(old as never) as unknown as GameState;
    expect([1, 2, 3].map((i) => s.films[i]!.library!.sold)).toEqual([true, undefined, undefined]);
  });
  it('plays on for two years and saves in the new format', async () => {
    const s = await open();
    run(s, 104);
    expect(checkInvariants(s)).toEqual([]);
    expect(s.yearbooks.length).toBeGreaterThan(0);
    expect((await decode(await encode(s))).week).toBe(s.week);
  });
});

describe('save slots', () => {
  it('keeps several careers side by side', async () => {
    const a = world('test');
    const b = world('deals');
    await writeSave(a, slot('a'));
    await writeSave(b, { ...slot('b'), career: 'c2', kind: 'auto' });
    const list = await listSaves();
    expect(list.map((x) => x.id).sort()).toEqual(['a', 'b']);
    expect(list.find((x) => x.id === 'b')).toMatchObject({ seed: 'deals', kind: 'auto', studio: 'Test Pictures', week: b.week });
    expect((await readSave('a')).state).toEqual(a);
    await deleteSave('a');
    expect((await listSaves()).map((x) => x.id)).toEqual(['b']);
    await expect(readSave('a')).rejects.toThrow(/no longer exists/);
  });
  it('falls back to the previous copy when the newest is damaged', async () => {
    const s = world();
    await writeSave(s, slot('x'));
    const week = s.week;
    run(s, 2);
    await writeSave(s, slot('x'));
    await corruptSave('x', new Uint8Array([0x41, 0x54, 0x4c, 0x32, 1, 2, 3, 4, 5, 6]));
    const r = await readSave('x');
    expect(r.recovered).toBe(true);
    expect(r.state.week).toBe(week);
  });
  it('keeps an older game exactly as it was before playing on in the new format', async () => {
    const bytes = new Uint8Array(readFileSync(new URL('./fixtures/save-v2.atl', import.meta.url)));
    await writeSave(world(), slot('old'));
    await corruptSave('old', bytes);
    const first = await readSave('old');
    expect(first.kept).toBe(true);
    await writeSave(first.state, slot('old'));
    expect((await readSave('old')).kept).toBe(false);
    expect((await listSaves()).find((x) => x.id === 'old:original')?.label).toBe('Before the update');
    expect((await readSave('old:original')).state).toEqual(await decode(bytes));
  });
});
