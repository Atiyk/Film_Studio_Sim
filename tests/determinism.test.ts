import { describe, expect, it } from 'vitest';
import { newGame } from '../src/engine/game';
import { player } from '../src/engine/core';
import { Rng, makeStreams } from '../src/engine/rng';
import { act, POLICIES } from '../src/sim/bot';
import { advanceWeek } from '../src/engine/tick';
import { copy, run, world } from './helpers';

const opts = { studioName: 'Test Pictures', color: '#2f43c4', mark: 0, difficulty: 'normal', historyYears: 1 } as const;

describe('seeded randomness', () => {
  it('gives the same future for the same seed and a different one for another', () => {
    const a = newGame({ ...opts, seed: 'one' });
    expect(JSON.stringify(newGame({ ...opts, seed: 'one' }))).toBe(JSON.stringify(a));
    const b = newGame({ ...opts, seed: 'two' });
    const gross = (s: typeof a) => Object.values(s.films).map((f) => Math.round(f.gross[0])).join();
    expect(gross(b)).not.toBe(gross(a));
  });
  it('continues identically after a save and reload, with a player acting', () => {
    const a = world();
    run(a, 7);
    const b = copy(a);
    for (let i = 0; i < 60; i++) {
      for (const s of [a, b]) {
        act(s, POLICIES[0]!);
        advanceWeek(s);
      }
    }
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
  it('keeps streams independent, so extra negotiation rolls do not change the market', () => {
    const a = makeStreams('x');
    const b = makeStreams('x');
    for (let i = 0; i < 50; i++) new Rng(a.negotiation).next();
    expect(new Rng(a.market).next()).toBe(new Rng(b.market).next());
  });
  it('does not change when screens are merely looked at', async () => {
    const { interest, openingAsk } = await import('../src/engine/systems/casting');
    const { forecast } = await import('../src/engine/systems/boxoffice');
    const s = world();
    while (!Object.values(s.films).some((x) => x.stage === 'packaging')) run(s, 1);
    const before = JSON.stringify(s);
    const f = Object.values(s.films).find((x) => x.stage === 'packaging')!;
    for (const t of Object.values(s.talent).slice(0, 40)) {
      interest(s, t, f, player(s), null);
      openingAsk(s, t, f, player(s), null);
    }
    forecast(s, f, s.week + 10);
    const { slateWatch, commitments } = await import('../src/engine/insight/slate');
    const { recordBook } = await import('../src/engine/insight/records');
    const { collaborations } = await import('../src/engine/insight/partnerships');
    const { comparables, tagsFor } = await import('../src/engine/insight/offers');
    const { eras, partnersFor, characterWord } = await import('../src/engine/insight/lineage');
    const { primaryStep } = await import('../src/ui/steps');
    slateWatch(s);
    commitments(s);
    for (const g of [null, 0, 3]) recordBook(s, g);
    for (const t of Object.values(s.talent).slice(0, 40)) collaborations(s, t);
    for (const o of s.distributionOffers) tagsFor(s, s.films[o.filmId]!, o, s.distributionOffers);
    for (const d of Object.values(s.distributors).slice(0, 5)) comparables(s, d.id, f);
    for (const fr of Object.values(s.franchises).slice(0, 10)) {
      eras(s, fr);
      partnersFor(s, fr);
      fr.characters.forEach(characterWord);
    }
    for (const x of Object.values(s.films).slice(-60)) primaryStep(s, x);
    expect(JSON.stringify(s)).toBe(before);
  });
});
