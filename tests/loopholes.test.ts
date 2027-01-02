/** Bugs that once ended a career or paid out money for nothing. Each test sets up the exact situation. */
import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { player } from '../src/engine/core';
import { ask } from '../src/engine/systems/production';
import { homeRightsValue } from '../src/engine/commands';
import { foundFranchise } from '../src/engine/systems/franchise';
import { libraryValue } from '../src/engine/systems/results';
import { haggleSeries, listingOf, seriesValue } from '../src/engine/systems/rights';
import { adaptRivals } from '../src/engine/systems/rivals';
import { pactTerms, signPact } from '../src/engine/systems/agreements';
import { makeCampaign } from '../src/engine/systems/marketing';
import type { Film, GameState } from '../src/engine/types';
import { actors, lab, must, play, run, world } from './helpers';

const options = ['support', 'postpone', 'recast', 'continue'].map((id) => ({ id, label: id, detail: '' }));
function staffed(s: GameState): Film {
  const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained' }), 3e6));
  f.script = { quality: 65, originality: 55, drafts: 1, writerId: null, writerFee: 0, log: [] };
  f.stage = 'packaging';
  f.directorId = Object.values(s.talent).find((t) => t.kind === 'director')!.id;
  f.characters.forEach((c, i) => (c.actorId = actors(s)[i]!.id));
  return f;
}

describe('a question about someone in the cast', () => {
  it('cannot empty the director’s chair once cameras roll', () => {
    const s = world();
    const f = staffed(s);
    const d = f.directorId;
    f.stage = 'shooting';
    for (const x of ['recast', 'postpone']) {
      const q = ask(s, { kind: 'talent', film: f, title: '', body: '', options, fallback: 'continue', weeks: 2, data: { talentId: d!, grade: 2 } });
      must(cmd.decide(s, q.id, x));
      expect(f.directorId).toBe(d);
      expect(f.stage).toBe('shooting');
    }
  });
  it('does not fire the director because the actor has already gone', () => {
    const s = world();
    const f = staffed(s);
    const c = f.characters[0]!;
    const actor = c.actorId!;
    const q = { kind: 'talent' as const, film: f, title: '', body: '', options, fallback: 'continue', weeks: 2, data: { talentId: actor, grade: 1 } };
    ask(s, q);
    must(cmd.dismiss(s, f.id, c.id));
    expect(s.decisions.some((x) => x.kind === 'talent')).toBe(false);
    must(cmd.decide(s, ask(s, q).id, 'recast'));
    expect(f.directorId).not.toBeNull();
  });
});

it('a retired writer stays on record while their script is unmade', () => {
  const s = world();
  const w = Object.values(s.talent).find((t) => t.kind === 'writer' && t.films.length === 0)!;
  const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained' })));
  f.script = { quality: 65, originality: 55, drafts: 1, writerId: w.id, writerFee: 0, log: [] };
  f.stage = 'packaging';
  w.retired = s.week;
  run(s, 110);
  expect(s.talent[w.id]).toBeDefined();
  expect(cmd.commissionRevision(s, f.id).ok).toBe(false);
});

describe('money', () => {
  it('from investors does not cover a contingency that may never be spent', () => {
    const s = world();
    const f = staffed(s);
    f.equityFraction = 0.4;
    const before = cmd.investorCash(f);
    f.budget.contingency += 10e6;
    expect(before).toBeGreaterThan(0);
    expect(cmd.investorCash(f)).toBe(before);
  });
  it('for library income is priced on the day it is sold', () => {
    const s = world();
    const f = play(s, lab(s, { quality: 78, marketing: 20e6, week: s.week + 10 }));
    while (!homeRightsValue(s, f)) run(s, 1);
    const q = ask(s, { kind: 'distress', film: null, title: '', body: '', options: [{ id: 'library', label: '', detail: '' }], fallback: 'library', weeks: 3, data: { value: libraryValue(s, player(s)) } });
    must(cmd.sellHomeRights(s, f.id));
    const cash = player(s).cash;
    must(cmd.decide(s, q.id, 'library'));
    expect(player(s).cash).toBe(cash);
  });
  it('approved for a film has to exist, however many times it is approved', () => {
    const s = world();
    const f = staffed(s);
    f.stage = 'post';
    player(s).cash = 5e6;
    let n = 0;
    while (n < 50 && cmd.raiseBudget(s, f.id, 1e6).ok) n++;
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(12);
    player(s).cash = 1e12;
    expect(cmd.raiseBudget(s, f.id, 5e9).ok).toBe(false);
  });
  it('for a retainer is what the agreement said', () => {
    // Someone who leaves the business early is not paid to the end, so take the first who stays.
    const picks = actors(world()).filter((x) => x.pact === null && x.fame > 20 && x.fame < 40).slice(0, 6);
    let done: { terms: ReturnType<typeof pactTerms>; paid: number } | null = null;
    for (const { id } of picks) {
      const s = world();
      const t = s.talent[id]!;
      const terms = pactTerms(t, 'exclusive', 0);
      signPact(s, player(s), t, terms);
      const from = s.week;
      player(s).cash = 50e6;
      run(s, terms.years * 52 + 1);
      if (t.retired !== null) continue;
      done = { terms, paid: -s.ledger.filter((e) => e.week >= from && e.label === 'Talent retainers').reduce((a, e) => a + e.amount, 0) };
      break;
    }
    const { terms, paid } = done!;
    expect(paid + terms.signing).toBe(terms.floor);
  });
});

describe('a series', () => {
  const owned = () => {
    const s = world('lab1');
    return { s, fr: foundFranchise(s, play(s, lab(s, { quality: 80, marketing: 40e6, week: s.week + 10 }))) };
  };
  it('is not worth more for a longer list of promises', () => {
    const { s, fr } = owned();
    const plan = () => must(cmd.publishChapter(s, must(cmd.addChapter(s, fr.id, 'sequel', s.week + 110)).id));
    plan();
    const v = seriesValue(fr);
    for (let i = 0; i < 6; i++) plan();
    expect(seriesValue(fr)).toBe(v);
  });
  it('cannot be bought after the owner has ended the talks', () => {
    const { s, fr } = owned();
    const st = Object.values(s.studios).find((x) => x.ai && x.closed === null)!;
    fr.ownerId = st.id;
    fr.popularity = 50;
    let ended = false;
    for (let i = 0; i < 40 && !ended; i++) {
      s.listings = [];
      ended = haggleSeries(s, fr, 1).price === null;
    }
    expect(ended).toBe(true);
    player(s).cash = 1e9;
    expect(cmd.buyFranchise(s, fr.id).ok).toBe(false);
    run(s, 1);
    expect(listingOf(s, fr.id)).toBeDefined();
    expect(cmd.haggleFranchise(s, fr.id, 1e6).ok).toBe(false);
  });
});

it('a rival that runs out of money is refinanced, shrinks, and keeps its series', () => {
  const s = world('lab1');
  const st = Object.values(s.studios).find((x) => x.ai && x.closed === null)!;
  const fr = foundFranchise(s, play(s, lab(s, { quality: 80, marketing: 40e6, week: s.week + 10 })));
  fr.ownerId = st.id;
  const standing = st.commercial;
  st.cash = -5e9;
  adaptRivals(s);
  expect(st.closed).toBeNull();
  expect(st.cash).toBeGreaterThan(0);
  expect(st.commercial).toBeLessThan(standing);
  expect(st.ai!.stance).toBe('rebuilding');
  expect(fr.ownerId).toBe(st.id);
  // Bad years on end never take it below a working slate.
  for (let i = 0; i < 20; i++) {
    st.cash = -5e9;
    adaptRivals(s);
  }
  expect(st.closed).toBeNull();
  expect(st.ai!.slate).toBeGreaterThanOrEqual(1.5);
  expect(st.ai!.slate).toBeLessThan(st.ai!.base.slate + 1);
});

it('a territory that is left and taken up again can be booked again', () => {
  const s = world('deals');
  const f = lab(s, { quality: 74, marketing: 12e6, week: s.week + 12 });
  f.stage = 'finished';
  f.release!.bookings = [];
  f.release!.promised.fill(0);
  must(cmd.askCircuits(s, f.id));
  const o = s.exhibitionOffers.find((x) => x.filmId === f.id && x.region === 0 && x.status === 'open')!;
  must(cmd.takeExhibition(s, o.id));
  const all = f.release!.selfReleased.slice();
  must(cmd.setSelfRelease(s, f.id, all.filter((r) => r !== 0)));
  must(cmd.setSelfRelease(s, f.id, all));
  f.campaign = makeCampaign(s, f, 12e6, all, 0);
  must(cmd.askCircuits(s, f.id));
  expect(s.exhibitionOffers.some((x) => x.filmId === f.id && x.region === 0 && x.status === 'open')).toBe(true);
});

it('a film that is already playing cannot agree new terms for its opening', () => {
  const s = world('deals');
  const f = lab(s, { quality: 74, marketing: 12e6, week: s.week + 3 });
  const quote = () => s.exhibitionOffers.find((x) => x.filmId === f.id && x.region === 0 && x.kind === 'opening' && x.status === 'open');
  must(cmd.askCircuits(s, f.id));
  const o = { ...quote()! };
  while (f.stage !== 'released') run(s, 1);
  s.exhibitionOffers = [{ ...o, expires: s.week + 9 }];
  const before = JSON.stringify(f.release!.bookings);
  expect(cmd.takeExhibition(s, o.id).ok).toBe(false);
  expect(JSON.stringify(f.release!.bookings)).toBe(before);
  s.exhibitionOffers = [];
  cmd.askCircuits(s, f.id);
  expect(quote()).toBeUndefined();
});
