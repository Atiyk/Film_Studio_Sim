/** The business around the films: money, staff, loans, long deals, campaigns, partners and the record books. */
import { describe, expect, it } from 'vitest';
import { advanceTo } from '../src/engine/advance';
import * as cmd from '../src/engine/commands';
import { backendShare, bumpRel, filmCost, outWeek, player, receive, relOf, sum } from '../src/engine/core';
import { newGame } from '../src/engine/game';
import { carried, periods, statement, waterfall } from '../src/engine/insight/accounts';
import { marketList, readMarket } from '../src/engine/insight/intel';
import { spread } from '../src/engine/insight/ratings';
import { businessTies, knownFor, regard } from '../src/engine/insight/studio';
import { endPact, PACT_DEFS, pactFee, pactInterest, pactPenalty, stepAgreements } from '../src/engine/systems/agreements';
import { goDigital } from '../src/engine/systems/ai';
import { autoBeats, beatState } from '../src/engine/systems/beats';
import { SPLITS } from '../src/engine/config/marketing';
import { planBrief, suggestBudget } from '../src/engine/systems/brief';
import { campaignEvents } from '../src/engine/systems/buzz';
import { MAX_BACKEND, shareDue, sign } from '../src/engine/systems/casting';
import { fatigueFrom, foundFranchise } from '../src/engine/systems/franchise';
import { debt } from '../src/engine/systems/loans';
import { transfer } from '../src/engine/systems/rights';
import { isPartnership, partnersOf } from '../src/engine/systems/partners';
import { nextLevel, weeklyPayroll, yearlyPayroll } from '../src/engine/systems/departments';
import { worth } from '../src/engine/insight/finance';
import type { Deal, Film, GameState } from '../src/engine/types';
import { checkInvariants } from '../src/sim/invariants';
import { actors, byFame, copy, lab, must, play, run, world } from './helpers';

const start = (difficulty: 'easy' | 'normal' | 'hard') => newGame({ seed: 'start', studioName: 'Test', color: '#2f43c4', mark: 0, difficulty });
const released = (s: GameState, o: Partial<Parameters<typeof lab>[1]> = {}) => play(s, lab(s, { marketing: 20e6, week: s.week + 8, quality: 72, ...o }));

describe('a new studio', () => {
  it('gets exactly the money its difficulty promises, in the same world', () => {
    const [e, n, h] = (['easy', 'normal', 'hard'] as const).map(start) as [GameState, GameState, GameState];
    expect([e, n, h].map((s) => player(s).cash)).toEqual([15e6, 10e6, 5e6]);
    const titles = (s: GameState) => Object.values(s.films).map((f) => f.title);
    expect(titles(e)).toEqual(titles(h));
    expect(Object.values(e.talent).map((t) => t.name)).toEqual(Object.values(n.talent).map((t) => t.name));
  });
  it('has no history, no overhead and no reputation to show', () => {
    const s = start('normal');
    const me = player(s);
    expect([me.prestige, me.commercial, me.recognition]).toEqual([0, 0, 0]);
    expect(regard(s)).toEqual({ talent: null, reliability: null });
    expect(knownFor(me)).toBeNull();
    expect(businessTies(s).every((t) => !t.tie)).toBe(true);
    expect(weeklyPayroll(s)).toBe(0);
    // Nobody released anything or won anything before Year 1.
    for (const f of Object.values(s.films)) {
      expect(f.awards).toEqual([]);
      if (f.release) expect(f.release.week).toBeGreaterThanOrEqual(0);
    }
    const cash = me.cash;
    run(s, 26);
    expect(player(s).cash).toBe(cash);
  });
  it('opens onto a spread of films, not a pile in the first week', () => {
    const s = start('normal');
    run(s, 26);
    const by = Array.from({ length: 26 }, (_, w) => Object.values(s.films).filter((f) => f.release?.week === w && f.release.weeks.length).length);
    expect(by[0]).toBeGreaterThan(0);
    expect(Math.max(...by.slice(0, 4))).toBeLessThanOrEqual(12);
    expect(by.filter((n) => n > 0).length).toBeGreaterThan(20);
  });
});

describe('a bank loan', () => {
  it('costs interest, is paid down every week, and is never income', () => {
    const s = world('loan', 0);
    player(s).commercial = 60;
    player(s).reliability = 80;
    const cash = player(s).cash;
    const l = must(cmd.borrow(s, 2e6));
    expect(player(s).cash).toBe(cash + 2e6);
    expect(debt(s)).toBe(2e6);
    const before = worth(s).total;
    run(s, 13);
    expect(l.balance).toBeLessThan(2e6);
    expect(worth(s).total).toBeLessThan(before);
    const q = periods(s, 'quarter')[0]!;
    expect(statement(q)!.profit).toBeLessThan(0);
    must(cmd.payOff(s, l.id, l.balance));
    expect(s.loans).toEqual([]);
  });
  it('has a limit that borrowing uses up', () => {
    const s = world('loan', 0);
    let total = 0;
    for (let i = 0; i < 50; i++) {
      const r = cmd.borrow(s, 500_000);
      if (!r.ok) break;
      total += 500_000;
    }
    expect(total).toBeLessThan(10e6);
    expect(cmd.borrow(s, 500_000).ok).toBe(false);
  });
});

describe('departments', () => {
  it('cost nothing until one opens, then their yearly pay, then nothing again', () => {
    const s = world('staff', 0);
    player(s).cash = 50e6;
    const plan = nextLevel(s, 'production')!;
    must(cmd.expandDepartment(s, 'production'));
    expect(player(s).cash).toBe(50e6 - plan.fee);
    expect(yearlyPayroll(s)).toBe(0);
    run(s, plan.weeks + 1);
    expect(s.departments.production.level).toBe(1);
    expect(yearlyPayroll(s)).toBe(plan.yearly);
    const cash = player(s).cash;
    run(s, 4);
    expect(cash - player(s).cash).toBe(4 * Math.round(plan.yearly / 52));
    must(cmd.shrinkDepartment(s, 'production'));
    expect(yearlyPayroll(s)).toBe(0);
  });
});

describe('a share of the profit', () => {
  const setup = () => {
    const s = world('share', 0);
    player(s).cash = 50e6;
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'thriller', scope: 'contained' })));
    f.stage = 'packaging';
    return { s, f };
  };
  it('offered to someone who never signs is owed to nobody', () => {
    const { s, f } = setup();
    const [a, b, c, d] = byFame(s, 1).slice(0, 4) as [ReturnType<typeof actors>[number], ReturnType<typeof actors>[number], ReturnType<typeof actors>[number], ReturnType<typeof actors>[number]];
    for (const t of [a, b, c, d]) must(cmd.setBackend(s, f.id, t.id, 0.1));
    expect(backendShare(f)).toBe(0);
    receive(s, f, 5e6, 'ancillary', 'Test');
    expect(f.backendPaid).toBe(0);
  });
  it('is paid from profit only, once, and never from a loss', () => {
    const { s, f } = setup();
    f.characters[0]!.actorId = byFame(s, 1)[0]!.id;
    f.backend = [{ talentId: f.characters[0]!.actorId, pct: 0.1 }];
    f.costs.physical = 3e6;
    receive(s, f, 3e6 - (filmCost(f) - 3e6), 'theatrical', 'Test');
    expect(f.backendPaid).toBe(0);
    const spent = filmCost(f);
    receive(s, f, 2e6, 'ancillary', 'Test');
    expect(f.backendPaid).toBe(Math.floor(0.1 * Math.max(0, f.receipts - spent)));
    const once = f.backendPaid;
    receive(s, f, 0, 'ancillary', 'Test');
    expect(f.backendPaid).toBe(once);
  });
});

describe('a multi-picture deal', () => {
  it('fixes the fee, the raises and the penalty on the day it is signed', () => {
    const s = world('deal', 0);
    const me = player(s);
    Object.assign(me, { cash: 100e6, commercial: 70, prestige: 70, talentStanding: 80 });
    const t = byFame(s, -1).find((x) => x.fame < 45 && x.pact === null && cmd.pactTalks(s, x.id, 'multi', 3, 1.5, { raise: 0.3 }).ok)!;
    bumpRel(s, t.id, me.id, 60);
    const talks = must(cmd.pactTalks(s, t.id, 'multi', 3, 1.5, { raise: 0.3, backend: 0.05 }));
    expect(talks.willing).toBe(true);
    must(cmd.signAgreement(s, t.id, 'multi', 3, 1.5, { raise: 0.3, backend: 0.05 }));
    const a = Object.values(s.agreements).find((x) => x.talentId === t.id)!;
    expect(a).toMatchObject({ films: 3, raise: 0.3, backend: 0.05, base: talks.terms.base });
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'action', scope: 'epic' })));
    // Becoming a star does not change what was agreed.
    t.fame = 95;
    expect(pactFee(s, t, f, 1)).toBe(a.base);
    a.used.push(-1);
    expect(pactFee(s, t, f, 1)).toBeCloseTo(a.base * 1.3);
    expect(pactPenalty(a)).toBe(a.penalty * 2);
  });
  it('tied to a franchise covers only that franchise', () => {
    const s = world('deal', 0);
    Object.assign(player(s), { cash: 100e6, commercial: 80, prestige: 80 });
    const f = released(s);
    const fr = foundFranchise(s, f);
    const t = byFame(s, -1).find((x) => x.fame < 40 && x.pact === null)!;
    bumpRel(s, t.id, s.playerId, 80);
    must(cmd.signAgreement(s, t.id, 'multi', 2, 1.5, { raise: 0.4, franchiseId: fr.id }));
    const other = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama' })));
    expect(pactFee(s, t, other, 1)).toBeNull();
    other.franchiseId = fr.id;
    expect(pactFee(s, t, other, 1)).not.toBeNull();
  });
});

describe('a franchise', () => {
  it('pays for its first film once: a small film does not found a fortune', () => {
    const s = world('tiny', 0);
    const f = released(s, { marketing: 150_000, quality: 58, prefs: { scope: 'contained', genre: 'horror' }, regions: [0] });
    expect(sum(f.gross)).toBeLessThan(5e6);
    const before = worth(s).total;
    foundFranchise(s, f);
    expect(worth(s).total - before).toBeLessThan(500_000);
  });
  it('tires sooner when the next film comes quickly or disappoints', () => {
    const [soon, later] = [0.6, 4].map((gap) => fatigueFrom(gap, 7.4, 7.4, 'sequel', 0)) as [number, number];
    expect(soon).toBeGreaterThan(later);
    expect(fatigueFrom(3, 4.5, 7, 'sequel', 0)).toBeGreaterThan(fatigueFrom(3, 8, 7, 'sequel', 0));
  });
  it('earns loyalty from being liked, not from being seen', () => {
    const loyalty = [8.2, 4.4].map((audience) => {
      const s = world('loyal', 0);
      const f = released(s);
      f.reception!.audience = audience;
      return foundFranchise(s, f).loyalty;
    });
    expect(loyalty[0]).toBeGreaterThan(loyalty[1]!);
  });
});

describe('campaign moments', () => {
  it('come once each, in order, for the price shown', () => {
    const s = world('beats', 0);
    const f = lab(s, { marketing: 8e6, week: 20 });
    f.modes.release = 'manual';
    const { cost, why } = beatState(s, f, 'trailer');
    expect(why).toBeNull();
    const [cash, aware] = [player(s).cash, sum(f.awareness)];
    must(cmd.useBeat(s, f.id, 'trailer'));
    expect(player(s).cash).toBe(cash - cost);
    expect(sum(f.awareness)).toBeGreaterThan(aware);
    expect(cmd.useBeat(s, f.id, 'trailer').ok).toBe(false);
    expect(cmd.useBeat(s, f.id, 'announcement').ok).toBe(false);
    expect(beatState(s, f, 'final').why).not.toBeNull();
    // Looking changes nothing.
    const was = JSON.stringify(s);
    beatState(s, f, 'final');
    expect(JSON.stringify(s)).toBe(was);
  });
});

describe('a campaign brief', () => {
  it('stays inside its budget and does what the objective says', () => {
    const s = world('brief', 0);
    const f = lab(s, { marketing: 8e6, week: 20 });
    f.stage = 'finished';
    for (const o of Object.values(SPLITS)) expect(planBrief(s, f, 3e6, o.split).budget).toBe(3e6);
    expect(planBrief(s, f, 3e6, SPLITS.abroad.split).regions[0]).toBeLessThan(planBrief(s, f, 3e6, SPLITS.reach.split).regions[0]);
    expect(planBrief(s, f, 3e6, SPLITS.prestige.split).holdback).toBeGreaterThan(planBrief(s, f, 3e6, SPLITS.reach.split).holdback);
    expect(suggestBudget(s, f, SPLITS.core.split)).toBeLessThan(suggestBudget(s, f, SPLITS.reach.split));
    must(cmd.briefCampaign(s, f.id, 3e6, SPLITS.core.split));
    expect(f.campaign!.budget).toBe(3e6);
  });
});

describe('a partnership', () => {
  it('takes two films and a good feeling, and shows for both people', () => {
    const s = world('pals', 0);
    const [a, b] = actors(s).slice(0, 2) as [ReturnType<typeof actors>[number], ReturnType<typeof actors>[number]];
    bumpRel(s, a.id, b.id, 50, 1);
    expect(isPartnership(s, a.id, b.id)).toBe(false);
    bumpRel(s, a.id, b.id, 5, 1);
    expect(relOf(s, a.id, b.id)!.n).toBe(2);
    expect(partnersOf(s, a.id)[0]).toMatchObject({ id: b.id, films: 2 });
    expect(partnersOf(s, b.id)[0]).toMatchObject({ id: a.id });
  });
});

describe('the books', () => {
  const played = () => {
    const s = world('books', 0);
    const f = lab(s, { marketing: 12e6, week: 8, quality: 74, regions: [0, 1] });
    return { s, f: play(s, f) };
  };
  it('follow a film from the box office to the studio without losing a dollar', () => {
    const { s, f } = played();
    run(s, 60);
    const w = waterfall(s, f);
    expect(w.domestic + w.international).toBe(sum(f.gross));
    expect(Math.abs(w.rentals + w.fees + w.recouped + w.balance - w.theatrical)).toBeLessThanOrEqual(2);
    expect(w.theatrical + w.home + w.investors + w.talent + w.investment + w.production + w.marketing).toBe(w.net);
    const h = w.homeParts!;
    expect(h.digital + h.television + h.licensing).toBe(w.home);
    expect(h.digital).toBeGreaterThan(0);
  });
  it('explain the change in the bank, period by period', () => {
    const { s } = played();
    run(s, 20);
    for (const p of periods(s, 'quarter').concat(periods(s, 'year'))) expect(Math.abs(p.open + sum(Object.values(p.flows)) - p.close)).toBeLessThanOrEqual(2);
  });
  it('carry the cost of unreleased films instead of calling it a loss', () => {
    const s = world('books', 0);
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama' })));
    f.costs.physical = 4e6;
    expect(carried(s)).toBeGreaterThanOrEqual(4e6);
  });
});

describe('home rights', () => {
  it('earn nothing more once sold, however loved the film', () => {
    const s = world('sold', 0);
    const f = released(s, { quality: 90, critics: 97 });
    must(cmd.sellHomeRights(s, f.id));
    const had = f.ancillary;
    run(s, 52 * 7);
    expect(f.ancillary).toBe(had);
  });
  it('sold straight to digital still have the right date', () => {
    const s = world('sold', 0);
    const f = lab(s, { marketing: 1e6, week: s.week + 8 });
    f.stage = 'finished';
    f.created = s.week - 40;
    goDigital(s, f);
    expect(outWeek(f)).toBe(s.week);
  });
});

describe('market research', () => {
  it('changes nothing by looking', () => {
    const s = world('look', 1);
    const was = JSON.stringify(s);
    for (const g of ['horror', 'action', null] as const) for (const t of ['supernatural', 'space', null]) readMarket(s, g, t);
    for (const scope of ['genre', 'theme'] as const) for (const place of [null, 0, 3]) marketList(s, scope, place);
    expect(JSON.stringify(s)).toBe(was);
  });
});

describe('ratings', () => {
  it('spread votes so that their average is the score shown', () => {
    for (const mean of [1.2, 4.1, 6.8, 9.4]) {
      const v = spread(mean, 1, 10, 1);
      expect(sum(v.map((x) => x.share))).toBeCloseTo(1, 6);
      expect(sum(v.map((x) => x.share * x.mark))).toBeCloseTo(mean, 3);
    }
    expect(sum(spread(3.7, 0.5, 5, 0.5).map((x) => x.share * x.mark))).toBeCloseTo(3.7, 3);
  });
  it('never praise a film the critics rejected', () => {
    const s = world('reviews', 0);
    const f: Film = lab(s, { marketing: 1e6, week: 20, quality: 52 });
    expect(f.reception!.critics).toBeLessThan(35);
    expect(f.reception!.reasons.filter((r) => r.good && ['script', 'direction', 'cast'].includes(r.key))).toEqual([]);
  });
});

describe('a yearbook', () => {
  it('is written from the year that happened, once a year', () => {
    const s = start('normal');
    run(s, 110);
    expect(s.yearbooks.length).toBe(2);
    const b = s.yearbooks[0]!;
    const films = Object.values(s.films).filter((f) => f.release?.weeks.length && f.release.week < 52);
    expect(b.films).toBe(films.length);
    for (const id of b.top) expect(s.films[id]!.release!.week).toBeLessThan(52);
    expect(b.player!.films).toBe(0);
  });
});

describe('time', () => {
  it('stops before money runs out, and before offers lapse', () => {
    const s = world('stops', 0);
    const f = lab(s, { marketing: 1e6, week: 20, quality: 74 });
    Object.assign(f, { stage: 'finished', release: null, campaign: null, screened: null });
    f.modes.release = 'manual';
    f.deals = [];
    const kinds = new Set<string>();
    for (let i = 0; i < 12 && !kinds.has('expiring'); i++) {
      for (const r of advanceTo(s, { kind: 'decision' })) for (const e of r.stops) kinds.add(e.kind);
    }
    expect(kinds.has('offer') || kinds.has('expiring')).toBe(true);
    expect(checkInvariants(copy(s))).toEqual([]);
  });
});

/** Each of these was once a way to get something for nothing, or to lose something for no reason. */
describe('holes that stay closed', () => {
  const deal = (s: GameState, f: Film): Deal => ({ distributorId: +Object.keys(s.distributors)[0]!, regions: [0, 1, 2, 3, 4, 5], feePct: 0.25, marketing: 20e6, minimumGuarantee: 0, recoupPct: 1, timing: 'studio', format: 'wide', ancillaryPct: 0, signedWeek: s.week, receipts: 0, marketingSpent: 0, paidToProducer: 0, ancillary: 0, filmId: f.id }) as unknown as Deal;
  const packaged = () => {
    const s = world('holes', 0);
    Object.assign(player(s), { cash: 200e6, commercial: 80, prestige: 80, talentStanding: 90 });
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'thriller', scope: 'moderate' })));
    f.stage = 'packaging';
    f.script = { ...f.script, quality: 80, drafts: 2 };
    return { s, f };
  };
  it('charge for the final push', () => {
    const s = world('beats', 0);
    const f = lab(s, { marketing: 8e6, week: s.week + 2 });
    f.modes.release = 'manual';
    const { cost, why } = beatState(s, f, 'final');
    expect(why).toBeNull();
    const cash = player(s).cash;
    must(cmd.useBeat(s, f.id, 'final'));
    expect(cash - player(s).cash).toBe(cost);
    expect(cost).toBeGreaterThan(0);
  });
  it('send the bill for a sold campaign to the distributor', () => {
    const s = world('beats', 0);
    const f = lab(s, { marketing: 8e6, week: s.week + 8 });
    f.modes.release = 'manual';
    f.release!.selfReleased = [];
    f.deals = [deal(s, f)];
    const d = s.distributors[f.deals[0]!.distributorId]!;
    const [mine, theirs, spent] = [player(s).cash, d.cash, f.campaign!.spent];
    autoBeats(s, f);
    expect(f.beats.trailer).toBe(s.week);
    expect(player(s).cash).toBe(mine);
    const paid = f.deals[0]!.marketingSpent;
    expect(paid).toBeGreaterThan(0);
    expect(theirs - d.cash).toBeCloseTo(paid);
    expect(f.campaign!.spent - spent).toBeCloseTo(paid);
  });
  it('keep all profit shares under the cap when people sign, not just when shares are offered', () => {
    const { s, f } = packaged();
    const cast = byFame(s, 1).slice(0, f.characters.length + 1);
    // Everyone is promised a share while nobody has signed.
    for (const t of cast) must(cmd.setBackend(s, f.id, t.id, 0.1));
    expect(cast.length).toBeGreaterThan(3);
    for (let i = 0; i < 3; i++) sign(s, f, cast[i]!, f.characters[i]!, 1000);
    expect(backendShare(f)).toBeCloseTo(MAX_BACKEND);
    const t = Object.values(s.talent).find((x) => x.kind === 'director' && x.retired === null && x.pact === null && cmd.approach(s, f.id, x.id, null).ok && must(cmd.approach(s, f.id, x.id, null)).willing)!;
    f.backend.push({ talentId: t.id, pct: 0.1 });
    const r = cmd.offer(s, f.id, t.id, null, 1e9);
    expect(r.ok).toBe(false);
    expect(f.directorId).toBeNull();
  });
  it('do not let a small share replace the one a multi-picture deal promises', () => {
    const { s, f } = packaged();
    const t = byFame(s, -1).find((x) => x.fame < 45 && x.pact === null)!;
    bumpRel(s, t.id, s.playerId, 80);
    t.bookings = [];
    f.backend.push({ talentId: t.id, pct: 0.01 });
    must(cmd.signAgreement(s, t.id, 'multi', 2, 1.5, { raise: 0.4, backend: 0.08 }));
    expect(cmd.setBackend(s, f.id, t.id, 0.02).ok).toBe(false);
    expect(shareDue(s, f, t)).toBe(0.08);
    sign(s, f, t, f.characters[0]!, 1000);
    expect(f.backend).toEqual([{ talentId: t.id, pct: 0.08 }]);
  });
  it('free people from a series that has been sold', () => {
    const s = world('deal', 0);
    Object.assign(player(s), { cash: 100e6, commercial: 80, prestige: 80 });
    const fr = foundFranchise(s, released(s));
    const t = byFame(s, -1).find((x) => x.fame < 40 && x.pact === null)!;
    bumpRel(s, t.id, s.playerId, 80);
    must(cmd.signAgreement(s, t.id, 'multi', 2, 1.5, { raise: 0.4, franchiseId: fr.id }));
    transfer(s, fr, Object.values(s.studios).find((x) => x.ai)!, 1e6);
    const other = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama' })));
    expect(pactFee(s, t, other, 1)).not.toBeNull();
  });
  it('renew a multi-picture deal on the terms it had', () => {
    const s = world('deal', 0);
    Object.assign(player(s), { cash: 100e6, commercial: 80, prestige: 80, talentStanding: 90 });
    const t = byFame(s, -1).find((x) => x.fame < 40 && x.pact === null)!;
    bumpRel(s, t.id, s.playerId, 80);
    must(cmd.signAgreement(s, t.id, 'multi', 2, 1.5, { raise: 0.3, backend: 0.1 }));
    const a = Object.values(s.agreements).find((x) => x.talentId === t.id)!;
    // Lukewarm at the standard terms, willing at the generous ones they already have.
    const score = () => pactInterest(s, t, player(s), 'multi', 1, { raise: 0.3, backend: 0.1 }).score;
    const plain = () => pactInterest(s, t, player(s), 'multi').score;
    t.pact = null;
    const gap = score() - plain();
    expect(gap).toBeGreaterThan(5);
    bumpRel(s, t.id, s.playerId, -((plain() + gap / 2 - PACT_DEFS.multi.bar) * 2));
    t.pact = a.id;
    a.end = s.week + 8;
    stepAgreements(s);
    expect(s.decisions.find((d) => d.kind === 'agreement')!.options.map((o) => o.id)).toContain('renew');
    endPact(s, a);
  });
  it('leave a delegated campaign to the team', () => {
    const s = world('beats', 0);
    const f = lab(s, { marketing: 30e6, week: s.week + 12, quality: 50, crowd: 45 });
    f.modes.release = 'manual';
    f.modes.marketing = 'delegate';
    s.settings.modes.production = 'manual';
    f.campaign!.startWeek = s.week;
    for (let i = 0; i < 200; i++) campaignEvents(s, f);
    expect(f.campaign!.log.length).toBeGreaterThan(3);
    expect(s.decisions.filter((d) => d.kind === 'campaign')).toEqual([]);
    f.modes.marketing = 'manual';
    for (let i = 0; i < 200; i++) campaignEvents(s, f);
    expect(s.decisions.some((d) => d.kind === 'campaign')).toBe(true);
  });
  it('plan a delegated campaign again when its brief changes', () => {
    const s = world('brief', 0);
    const f = lab(s, { marketing: 8e6, week: s.week + 12 });
    f.modes.release = 'manual';
    must(cmd.setDelegation(s, f.id, { marketing: 'delegate' }, { brief: { budget: 6e6, split: SPLITS.reach.split } }));
    // The first trailer comes out of the same approval.
    expect(f.campaign!.budget).toBeGreaterThan(6e6 * 0.85);
    expect(f.campaign!.budget).toBeLessThanOrEqual(6e6);
    f.campaign!.spent = f.adsPaid = 1e6;
    must(cmd.setDelegation(s, f.id, {}, { brief: { budget: 3e6, split: SPLITS.core.split } }));
    expect(f.campaign!.budget).toBeLessThanOrEqual(3e6);
    expect(f.campaign!.spent).toBe(1e6);
  });
  it('let a department go even when there is no money left', () => {
    const s = start('hard');
    s.departments.casting = { level: 1, plan: null, pay: null };
    player(s).cash = -50e6;
    must(cmd.shrinkDepartment(s, 'casting'));
    expect(player(s).cash).toBeLessThan(-50e6);
    expect(s.departments.casting.level).toBe(0);
  });
  it('hold a film to the format its distributor paid for', () => {
    const s = world('beats', 0);
    const f = lab(s, { marketing: 8e6, week: s.week + 12 });
    f.stage = 'finished';
    f.deals = [deal(s, f)];
    expect(cmd.setReleaseType(s, f.id, 'limited').ok).toBe(false);
    expect(f.releaseType).toBe('wide');
  });
});
