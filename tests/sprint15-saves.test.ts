import { readFileSync } from 'node:fs';
import { inflateSync, strFromU8 } from 'fflate';
import { expect, it } from 'vitest';
import { player } from '../src/engine/core';
import { required } from '../src/engine/insight/required';
import { patternsOf } from '../src/engine/insight/performances';
import { decode, encode } from '../src/persistence/codec';
import { checkInvariants } from '../src/sim/invariants';
import type { GameState } from '../src/engine/types';
import { copy, run } from './helpers';

it('a career from version 0.16 keeps every film, word, budget and dollar, is not told anything new about its past, and plays on', async () => {
  const bytes = new Uint8Array(readFileSync('tests/fixtures/save-v16.atl'));
  const was = JSON.parse(strFromU8(inflateSync(bytes.slice(8)))) as GameState & { schema: number };
  const s = await decode(bytes);
  expect(was.schema).toBe(16);
  expect(player(s).cash).toBe(player(was).cash);
  expect(s.ledger).toEqual(was.ledger);
  expect(s.talent).toEqual(was.talent);
  expect(s.yearbooks).toEqual(was.yearbooks);
  // Every film as it was: what it is called, what it is about, who is in it and how they did, what it cost and made.
  for (const old of Object.values(was.films)) expect(s.films[old.id]).toEqual(old);
  expect(s.properties).toEqual(was.properties);
  // A studio with a team of its own had its own survey. One without was reading the trade's.
  expect(was.research?.level === 0 ? s.trade : s.research).toEqual(was.research);
  expect(Object.values(s.films).some((f) => f.characters.some((c) => c.who))).toBe(false);
  // Openings from before the line was kept have none, and none is made up for them.
  const noted = Object.values(s.films).filter((f) => f.release?.opening);
  expect(noted.every((f) => f.release!.opening!.headline === undefined)).toBe(true);
  // Reading the new screens changes nothing.
  const before = copy(s);
  required(s);
  for (const t of Object.values(s.talent).slice(0, 200)) patternsOf(s, t);
  expect(s).toEqual(before);
  expect(checkInvariants(s)).toEqual([]);
  expect(await decode(await encode(s))).toEqual(s);
  run(s, 12);
  expect(s.trade).not.toBeNull();
  expect(checkInvariants(s)).toEqual([]);
});
