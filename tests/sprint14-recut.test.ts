import { expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { player } from '../src/engine/core';
import { raise } from '../src/engine/systems/impasse';
import { advanceWeek } from '../src/engine/tick';
import { checkInvariants } from '../src/sim/invariants';
import { lab, must, world } from './helpers';

const stranded = () => {
  const s = world('recut');
  player(s).cash += 2e7;
  const f = lab(s, { quality: 66, crowd: 66, marketing: 1e6, week: s.week + 12 });
  Object.assign(f, { studioId: s.playerId, stage: 'finished', screened: s.week, release: null, campaign: null, recut: false });
  if (!s.active.includes(f.id)) s.active.push(f.id);
  raise(s, f, 'unwanted');
  return { s, f, q: s.decisions.find((d) => d.kind === 'impasse' && d.filmId === f.id)! };
};

it('a film sent back to the edit takes its question with it, and cannot open before the new cut is seen', () => {
  const { s, f, q } = stranded();
  expect(q).toBeTruthy();
  must(cmd.recut(s, f.id));
  expect(s.decisions.some((d) => d.filmId === f.id && (d.kind === 'impasse' || d.kind === 'digital'))).toBe(false);
  // A career saved with the old question still open has to be safe too.
  s.decisions.push(q);
  for (const o of q.options) if (o.id === 'small' || o.id === 'later') must(cmd.decide(s, q.id, o.id));
  expect([f.stage, f.release]).toEqual(['finished', null]);
  for (let i = 0; i < 6; i++) advanceWeek(s);
  expect(f.reception).not.toBeNull();
  expect(checkInvariants(s)).toEqual([]);
});
it('a shelved film asks nothing more', () => {
  const { s, f } = stranded();
  must(cmd.shelve(s, f.id));
  expect(s.decisions.some((d) => d.filmId === f.id)).toBe(false);
});
