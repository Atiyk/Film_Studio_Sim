import { readFileSync } from 'node:fs';
import { inflateSync, strFromU8 } from 'fflate';
import { expect, it } from 'vitest';
import { player } from '../src/engine/core';
import { planCheck } from '../src/engine/insight/readiness';
import { decode, encode } from '../src/persistence/codec';
import { checkInvariants } from '../src/sim/invariants';
import type { GameState } from '../src/engine/types';
import { run } from './helpers';

it('a career from version 0.15 keeps every film, word, contract and dollar, has one list of people, and plays on', async () => {
  const bytes = new Uint8Array(readFileSync('tests/fixtures/save-v15.atl'));
  const was = JSON.parse(strFromU8(inflateSync(bytes.slice(8)))) as GameState & { schema: number; shortlist: number[] };
  const s = await decode(bytes);
  expect(was.schema).toBe(15);
  expect(player(s).cash).toBe(player(was).cash);
  expect(s.ledger).toEqual(was.ledger);
  expect(Object.keys(s.talent)).toEqual(Object.keys(was.talent));
  for (const old of Object.values(was.films)) {
    const f = s.films[old.id]!;
    expect([f.title, f.synopsis, f.stage, f.release?.week, f.gross, f.costs, f.home, f.brief, f.digitalOnly, f.deals, f.authorized, f.characters.map((c) => [c.name, c.actorId, c.salary])])
      .toEqual([old.title, old.synopsis, old.stage, old.release?.week, old.gross, old.costs, old.home, old.brief, old.digitalOnly, old.deals, old.authorized, old.characters.map((c) => [c.name, c.actorId, c.salary])]);
    // A budget the player has lived with is not questioned after the fact.
    expect(planCheck(s, f)).toBeNull();
  }
  for (const p of Object.values(s.properties)) expect([p.title, p.ask, p.format]).toEqual([was.properties[p.id]!.title, was.properties[p.id]!.ask, 'live']);
  // The two lists became one, and somebody who was on both is there once.
  const people = s.follows.filter((x) => x.kind === 'talent').map((x) => x.id);
  expect(people.sort()).toEqual([...new Set([...was.shortlist, ...was.follows.filter((x) => x.kind === 'talent').map((x) => x.id)])].sort());
  expect('shortlist' in s).toBe(false);
  expect(checkInvariants(s)).toEqual([]);
  expect(await decode(await encode(s))).toEqual(s);
  run(s, 12);
  expect(checkInvariants(s)).toEqual([]);
});
