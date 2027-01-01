import { readFileSync } from 'node:fs';
import { inflateSync, strFromU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { PRIORITY_IDS, SPLITS, split, USUAL } from '../src/engine/config/marketing';
import { outWeek, player, rngFor, sum } from '../src/engine/core';
import { advanceTo } from '../src/engine/advance';
import { advanceWeek } from '../src/engine/game';
import { blockers } from '../src/engine/insight/inbox';
import { campaignReport, signals } from '../src/engine/insight/marketing';
import { autoRelease, goDigital } from '../src/engine/systems/ai';
import { leftToSpend, planned } from '../src/engine/systems/approval';
import { allModes } from '../src/engine/systems/authority';
import { evenSplit, planBrief, respond, shiftSplit, splitMoney, splitProblem } from '../src/engine/systems/brief';
import { bondWord, cameHome, noteTie, premiereOffers } from '../src/engine/systems/digital';
import { DIGITAL_BUYERS } from '../src/engine/config/digital';
import { atHome } from '../src/engine/insight/athome';
import { filmography } from '../src/engine/insight/library';
import { making } from '../src/engine/insight/money';
import { filmPnl } from '../src/engine/insight/pnl';
import { planRelease } from '../src/engine/systems/distribution';
import { raise, standsStill, stepStuck } from '../src/engine/systems/impasse';
import type { Film, GameState } from '../src/engine/types';
import { decode, encode } from '../src/persistence/codec';
import { upgrade } from '../src/persistence/migrations';
import { checkInvariants } from '../src/sim/invariants';
import { copy, lab, must, play, run, world } from './helpers';

const frozen = <T,>(s: GameState, read: () => T): T => { const was = JSON.stringify(s); const out = read(); expect(JSON.stringify(s)).toBe(was); return out; };
const clean = (s: GameState) => { expect(checkInvariants(s)).toEqual([]); expect(JSON.parse(JSON.stringify(s))).toEqual(s); };
const adsPaid = (s: GameState, f: Film) => -sum(s.ledger.filter((e) => e.filmId === f.id && e.kind === 'marketing').map((e) => e.amount));
const unreleased = (s: GameState, o: Partial<Parameters<typeof lab>[1]> = {}): Film => { const f = lab(s, { marketing: 0, week: s.week + 12, ...o }); Object.assign(f, { stage: 'finished', release: null, campaign: null, deals: [] }); f.brief.budget = null; s.decisions = []; return f; };
const stuckOn = (s: GameState, f: Film) => s.decisions.filter((d) => d.kind === 'impasse' && d.filmId === f.id);

describe('an advertising budget', () => {
  it('is split in whole shares that always come to the whole', () => {
    for (const x of [split(33, 33, 33, 0, 0), split(1, 1, 1, 1, 1), split(0, 0, 0, 0, 0), split(7, 0, 0, 0, 0)]) expect(sum(Object.values(evenSplit(x)))).toBe(100);
    let x = { ...USUAL };
    for (const [k, v] of [['broad', 0], ['core', 100], ['prestige', 37], ['abroad', 1], ['momentum', 99], ['core', 50]] as const) { x = shiftSplit(x, k, v); expect(splitProblem(x)).toBeNull(); expect(x[k]).toBe(v); }
    for (const total of [1, 99, 1_000_003, 2_345_677]) expect(sum(Object.values(splitMoney(total, split(33, 33, 33, 1, 0))))).toBe(total);
    expect(splitProblem(split(50, 49, 0, 0, 0))).toMatch(/99%/);
    expect(splitProblem(split(120, -20, 0, 0, 0))).not.toBeNull();
  });
  it('of nothing stays nothing, whoever runs the film and however long they have', async () => {
    for (const mode of ['manual', 'recommend', 'delegate'] as const) {
      let s = world('zero', 0);
      let f = lab(s, { marketing: 0, week: s.week + 8, quality: 80 });
      must(cmd.setDelegation(s, f.id, allModes(mode), { brief: { ...f.brief, budget: 0 } }));
      const was = adsPaid(s, f);
      s = await decode(await encode(s));
      f = s.films[f.id]!;
      for (let i = 0; i < 20; i++) { advanceWeek(s); s.decisions = s.decisions.filter((d) => d.kind !== 'awardpush'); }
      expect(adsPaid(s, f), mode).toBe(was);
      expect([f.adsPaid, f.campaign?.spent ?? 0]).toEqual([0, 0]);
      expect(f.release!.weeks.length).toBeGreaterThan(0);
      clean(s);
    }
  });
  it('that nobody has approved is asked about once and not spent', () => {
    const s = world('ask', 0);
    const f = unreleased(s, { quality: 84 });
    f.modes = allModes('delegate');
    const cash = player(s).cash;
    for (let i = 0; i < 6; i++) autoRelease(s, player(s), f, rngFor(s, 'ai'));
    const asked = s.decisions.filter((d) => d.filmId === f.id);
    expect(asked).toHaveLength(1);
    expect([f.stage, f.adsPaid, player(s).cash]).toEqual(['finished', 0, cash]);
  });
  it('is never passed, whatever staff add to it on the way', () => {
    const s = world('cap', 0);
    const f = lab(s, { marketing: 3e6, week: s.week + 12, quality: 78 });
    f.modes = allModes('delegate');
    for (let i = 0; i < 30; i++) { advanceWeek(s); expect(f.adsPaid).toBeLessThanOrEqual(f.brief.budget! + 1); }
    expect(f.adsPaid).toBeGreaterThan(1e6);
    clean(s);
  });
  it('can be raised only by the player, and never set under what has been spent', () => {
    const s = world('raise', 0);
    const f = lab(s, { marketing: 2e6, week: s.week + 8 });
    run(s, 5);
    const paid = f.adsPaid;
    expect(paid).toBeGreaterThan(0);
    expect(cmd.setDelegation(s, f.id, {}, { brief: { ...f.brief, budget: 0 } })).toMatchObject({ ok: false });
    must(cmd.setDelegation(s, f.id, {}, { brief: { ...f.brief, budget: Math.ceil(paid) } }));
    run(s, 2);
    expect(f.adsPaid).toBeLessThanOrEqual(Math.ceil(paid) + 1);
    must(cmd.setDelegation(s, f.id, {}, { brief: { ...f.brief, budget: 5e6 } }));
    expect(leftToSpend(f)).toBeGreaterThan(2e6);
  });
  it('leaves a distributor’s own money alone, and keeps it apart in the report', () => {
    const s = world('deal', 0);
    const f = unreleased(s, { quality: 82 });
    f.brief.budget = 0;
    let n = 0;
    while (!s.distributionOffers.some((o) => o.filmId === f.id) && n++ < 30) run(s, 1);
    const o = s.distributionOffers.find((x) => x.filmId === f.id);
    if (!o) return;
    f.modes = allModes('manual');
    must(cmd.takeDistribution(s, o.id));
    for (let i = 0; i < 60 && f.stage !== 'library'; i++) { if (!f.release) must(cmd.setReleaseDate(s, f.id, s.week + 10)); if (f.stage === 'finished') cmd.confirmRelease(s, f.id); advanceWeek(s); }
    const r = campaignReport(f)!;
    expect(f.adsPaid).toBe(0);
    expect(r.theirs).toBeGreaterThan(0);
    expect(r.funded).toEqual([]);
  });
  it('buys different things when it is meant for different things', () => {
    const s = world('aims', 0);
    const f = lab(s, { marketing: 4e6, week: s.week + 12 });
    const [broad, core, abroad, talk] = [SPLITS.reach, SPLITS.core, SPLITS.abroad, SPLITS.talk].map((x) => planBrief(s, f, 4e6, x.split)) as [ReturnType<typeof planBrief>, ReturnType<typeof planBrief>, ReturnType<typeof planBrief>, ReturnType<typeof planBrief>];
    expect(broad.mix.tv!).toBeGreaterThan(core.mix.tv ?? 0);
    expect(abroad.regions[0]).toBeLessThan(broad.regions[0]);
    expect(talk.holdback).toBeGreaterThan(broad.holdback);
  });
  it('moves only what has not been spent, and keeps the total', () => {
    const s = world('move', 0);
    const f = lab(s, { marketing: 3e6, week: s.week + 8 });
    run(s, 4);
    const [total, paid, budget, funded] = [f.campaign!.budget, f.adsPaid, f.brief.budget, { ...f.campaign!.funded }];
    must(cmd.redirectCampaign(s, f.id, SPLITS.abroad.split));
    expect([f.campaign!.budget, f.adsPaid, f.brief.budget, f.campaign!.funded]).toEqual([total, paid, budget, funded]);
    expect(cmd.redirectCampaign(s, f.id, split(50, 0, 0, 0, 0))).toMatchObject({ ok: false });
    run(s, 2);
    expect(f.campaign!.funded.abroad - funded.abroad).toBeGreaterThan(0);
    const r = frozen(s, () => campaignReport(f)!);
    expect(sum(r.funded.map((x) => x.amount)) + r.once).toBeCloseTo(f.adsPaid, -1);
  });
  it('answers a real response once, and only with what is left', () => {
    const s = world('answer', 0);
    const f = lab(s, { marketing: 3e6, week: s.week + 6, quality: 88, crowd: 92, critics: 88 });
    while (f.stage !== 'released') advanceWeek(s);
    f.campaign!.spent = f.campaign!.budget - 5e5;
    f.adsPaid = f.brief.budget! - 5e5;
    f.release!.swell[0] = 0.5;
    f.release!.weeks.length = 1;
    const [was, left] = [f.brief.budget, planned(f)];
    expect(signals(f)[0]).toMatchObject({ good: true });
    expect(respond(s, f)).toMatch(/telling others/);
    expect(f.brief.split).toEqual(SPLITS.talk.split);
    expect([f.brief.budget, planned(f)]).toEqual([was, left]);
    expect(respond(s, f)).toBeNull();
  });
  it('can be valued at nothing, and a film still has an audience without it', () => {
    const s = world('none', 0);
    const f = lab(s, { marketing: 0, week: s.week + 12, quality: 84, prefs: { genre: 'horror' } });
    const p = planRelease(s, f, [0], 0);
    expect(p.marketing).toBe(0);
    expect(p.receipts).toBeGreaterThan(0);
  });
});

describe('a film nobody will show', () => {
  const unbooked = (s: GameState, mode: 'manual' | 'delegate') => {
    const f = lab(s, { marketing: 1e6, week: s.week + 3, quality: 50, crowd: 48, critics: 30 });
    f.modes = allModes(mode);
    f.release!.bookings = [];
    f.release!.promised.fill(0);
    f.release!.selfReleased = [0];
    return f;
  };
  it('stops time once, with one question and only real answers', () => {
    for (const mode of ['manual', 'delegate'] as const) {
      const s = world('stop', 0);
      const f = unbooked(s, mode);
      f.release!.week = s.week;
      f.modes.release = 'manual';
      const cash = player(s).cash;
      advanceTo(s, { kind: 'weeks', n: 8 });
      const q = stuckOn(s, f);
      expect(q, mode).toHaveLength(1);
      expect(blockers(s)).toContain(q[0]);
      expect([f.stage, f.release]).toEqual(['finished', null]);
      const at = s.week;
      expect(advanceTo(s, { kind: 'weeks', n: 8 })).toEqual([]);
      expect(s.week).toBe(at);
      for (const o of q[0]!.options) {
        const c = copy(s);
        const g = c.films[f.id]!;
        must(cmd.decide(c, q[0]!.id, o.id));
        if (o.id === 'sell') expect([g.digitalOnly, g.homeWeek, c.ledger.filter((e) => e.filmId === g.id && e.label === 'Digital licence').length]).toEqual([true, c.week, 1]);
        if (o.id === 'later' || o.id === 'small') expect([g.stage, g.release!.bookings.length > 0]).toEqual(['scheduled', true]);
        if (o.id === 'hold') expect([g.stage, g.release, g.stuck!.week]).toEqual(['finished', null, c.week]);
        expect(stuckOn(c, g)).toEqual([]);
        clean(c);
      }
      expect(player(s).cash).toBeLessThanOrEqual(cash + 1);
    }
  });
  it('is never sold or cut down by a team with every job in its hands', () => {
    const s = world('whole', 0);
    const f = unreleased(s, { quality: 42, crowd: 52, critics: 25 });
    f.modes = allModes('delegate');
    f.brief.budget = 0;
    for (let i = 0; i < 5; i++) autoRelease(s, player(s), f, rngFor(s, 'ai'));
    expect([f.digitalOnly ?? false, f.release, f.stage]).toEqual([false, null, 'finished']);
    expect(stuckOn(s, f)).toHaveLength(1);
  });
  it('is left alone on hold until somebody new turns up, through a save and back', async () => {
    let s = world('hold', 0);
    let f = unreleased(s, { quality: 42, crowd: 52, critics: 25 });
    f.modes = allModes('delegate');
    f.brief.budget = 0;
    autoRelease(s, player(s), f, rngFor(s, 'ai'));
    must(cmd.decide(s, stuckOn(s, f)[0]!.id, 'hold'));
    s = await decode(await encode(s));
    f = s.films[f.id]!;
    f.stuck!.seen = [...new Set([...f.stuck!.seen, 'd0', 'd1', 'd2', 'd3', 't'])].sort();
    const told = s.inbox.length;
    run(s, 12);
    expect(stuckOn(s, f)).toEqual([]);
    expect(s.distributionOffers.filter((o) => o.filmId === f.id)).toEqual([]);
    expect(s.inbox.slice(told).filter((n) => n.filmId === f.id)).toEqual([]);
    expect(f.adsPaid).toBe(0);
    // Somebody who was not there before reopens it, once.
    f.stuck!.seen = f.stuck!.seen.filter((x) => x[0] !== 'd');
    const buyers = premiereOffers(s, f).length;
    expect(standsStill(s, f)).toBe(buyers === 0);
    if (buyers) { autoRelease(s, player(s), f, rngFor(s, 'ai')); expect(stuckOn(s, f).length + Number(f.stage === 'scheduled')).toBe(1); }
  });
  it('comes back at once when the player asks the team to look again', () => {
    const s = world('again', 0);
    const f = unreleased(s, { quality: 42, crowd: 52, critics: 25 });
    f.modes = allModes('manual');
    raise(s, f, 'unwanted');
    expect(raise(s, f, 'unwanted')).toBeNull();
    must(cmd.decide(s, stuckOn(s, f)[0]!.id, 'hold'));
    expect(stepStuck(s, f)).toBeNull();
    must(cmd.lookAgain(s, f.id));
    expect(stuckOn(s, f)).toHaveLength(1);
    expect(cmd.lookAgain(s, f.id)).toMatchObject({ ok: false });
  });
  it('is sold at the price shown or not at all', () => {
    const s = world('price', 0);
    const f = unreleased(s, { quality: 62, crowd: 66 });
    const d = raise(s, f, 'unwanted')!;
    expect(d.options.map((o) => o.id)).toContain('sell');
    d.data.price! *= 2;
    const cash = player(s).cash;
    must(cmd.decide(s, d.id, 'sell'));
    expect([f.digitalOnly ?? false, player(s).cash]).toEqual([false, cash]);
    expect(stuckOn(s, f)).toHaveLength(1);
  });
});

describe('the day a film came out', () => {
  it('is the day it was sold to a service, not the day critics saw it', async () => {
    let s = world('date', 0);
    const f = unreleased(s, { quality: 66 });
    const seen = f.reception!.history[0]?.week ?? s.week;
    run(s, 1);
    s.decisions = [];
    f.modes = allModes('manual');
    run(s, 4);
    expect(goDigital(s, f)).toBe(true);
    const sold = s.week;
    expect(outWeek(f)).toBe(sold);
    expect(sold).toBeGreaterThan(seen);
    s = await decode(await encode(s));
    expect(outWeek(s.films[f.id]!)).toBe(sold);
  });
});

describe('a game saved by 0.13', () => {
  const save = (films: object[], more: object = {}) => ({ schema: 14, playerId: 1, ledger: [{ week: 90, filmId: 7, label: 'Digital licence', amount: 5 }], films: Object.fromEntries(films.map((f, i) => [i + 5, { id: i + 5, studioId: 1, deals: [], costs: { marketing: 0 }, ...f }])), ...more });
  const up = (films: object[]) => { const s = save(films); upgrade(s as unknown as Parameters<typeof upgrade>[0]); return s as unknown as GameState; };
  it('keeps what was approved and spent, and turns no old zero into money', () => {
    const s = up([
      { stage: 'packaging', brief: { budget: null, objective: 'efficient' } },
      { stage: 'scheduled', brief: { budget: null, objective: 'reach' }, costs: { marketing: 300 }, campaign: { budget: 1000, spent: 250 } },
      { stage: 'library', brief: { budget: 0, objective: 'prestige' }, digitalOnly: true, library: { start: 88 } },
      { stage: 'finished', brief: { budget: 700, objective: 'international' }, askHome: true },
    ]);
    const [a, b, c, d] = [5, 6, 7, 8].map((i) => s.films[i]!);
    expect([a!.brief.budget, a!.brief.split]).toEqual([null, SPLITS.core.split]);
    expect([b!.brief.budget, b!.adsPaid]).toEqual([1050, 300]);
    expect([c!.brief.budget, c!.homeWeek]).toEqual([0, 90]);
    expect([d!.brief.budget, 'askHome' in d!]).toEqual([700, false]);
    for (const f of [a, b, c, d]) expect(sum(PRIORITY_IDS.map((k) => f!.brief.split[k]))).toBe(100);
    expect(JSON.stringify(s)).not.toMatch(/objective/);
  });
});

describe('films at home', () => {
  it('count as their own channel, and never as ticket sales', () => {
    const s = world('home', 0);
    const f = unreleased(s, { quality: 66, crowd: 68, critics: 74 });
    const offer = premiereOffers(s, f)[0]!;
    must(cmd.sellDigital(s, f.id, offer.buyer));
    const row = filmography(s).find((r) => r.f.id === f.id)!;
    expect([row.gross, row.licence, row.status]).toEqual([null, offer.price, 'home']);
    const p = filmPnl(s, f);
    expect(p.worldwide).toBe(0);
    expect(p.groups.find((g) => g.id === 'home')!.lines[0]).toMatchObject({ amount: offer.price });
    expect(f.reception!.votes).toBeGreaterThan(0);
  });
  it('are ranked by the votes that came in over four weeks, and only once they are out', () => {
    const s = world('home', 0);
    const [a, b, c] = [unreleased(s, { crowd: 72, quality: 70 }), unreleased(s, { crowd: 60 }), unreleased(s)];
    must(cmd.sellDigital(s, a.id, premiereOffers(s, a)[0]!.buyer));
    must(cmd.sellDigital(s, b.id, premiereOffers(s, b)[0]!.buyer));
    a.home!.votes = [10, 20, 30, 40];
    b.home!.votes = [5, 500];
    const list = frozen(s, () => atHome(s)).filter((x) => [a, b, c].includes(x.f));
    expect(list.map((x) => [x.f.id, x.fresh, x.weeks])).toEqual([[b.id, 505, 2], [a.id, 100, 4]]);
    const was = a.reception!.votes;
    s.decisions = [];
    run(s, 2);
    expect(a.home!.votes).toEqual([20, 30, 40, a.reception!.votes - was]);
  });
  it('a film from theatres arrives at home later, and is old news in time', () => {
    const s = world('home2', 0);
    const f = play(s, lab(s, { marketing: 8e6, week: s.week + 4, quality: 70 }));
    expect(f.home).toBeUndefined();
    while (s.week <= f.library!.start) advanceWeek(s);
    expect(cameHome(s, f)).toBe(f.library!.start);
    expect(atHome(s).find((x) => x.f === f)).toMatchObject({ way: 'theatres' });
    run(s, 16);
    expect(f.home).toBeUndefined();
  });
  it('the services want different films, leave different rights and remember a studio', () => {
    const s = world('home', 0);
    const horror = unreleased(s, { prefs: { genre: 'horror', theme: 'mystery' }, quality: 56, crowd: 64, critics: 50 });
    const drama = unreleased(s, { prefs: { genre: 'drama', theme: 'mystery' }, quality: 76, crowd: 58, critics: 92 });
    const names = (f: Film) => premiereOffers(s, f).map((o) => DIGITAL_BUYERS[o.buyer]!.name);
    expect(names(horror)[0]).toBe('After Midnight');
    expect(names(drama)[0]).toBe('The Reading Room');
    expect(names(horror)).not.toContain('The Reading Room');
    expect(new Set(DIGITAL_BUYERS.map((b) => b.rights.later)).size).toBe(4);
    const i = DIGITAL_BUYERS.findIndex((b) => b.name === 'The Reading Room');
    const plain = premiereOffers(s, drama).find((o) => o.buyer === i)!.price;
    drama.reception!.audience = 8;
    for (let n = 0; n < 3; n++) noteTie(s, drama, i);
    drama.reception!.audience = 0;
    const warm = premiereOffers(s, drama).find((o) => o.buyer === i)!.price;
    expect(warm).toBeGreaterThan(plain);
    expect(warm).toBeLessThan(plain * 1.12);
    expect(bondWord(s, s.playerId, i)).toMatch(/well/);
    // A friend is no reason to buy a film it has no use for.
    horror.studioId = s.playerId;
    expect(names(horror)).not.toContain('The Reading Room');
  });
});

describe('the approved budget', () => {
  it('stays apart from what has been spent, from the greenlight to the finished film', async () => {
    let s = world('approved', 0);
    const f = unreleased(s);
    Object.assign(f, { stage: 'preproduction', authorized: 2e6 });
    Object.assign(f.costs, { development: 100_000, talent: 200_000, physical: 0, post: 0, overrun: 0, marketing: 50_000, rights: 30_000 });
    expect(making(f)).toEqual({ approved: 2e6, spent: 300_000, done: false, saved: null });
    Object.assign(f, { stage: 'shooting' });
    f.costs.physical = 900_000;
    expect(making(f)).toMatchObject({ approved: 2e6, spent: 1_200_000, done: false });
    f.stage = 'finished';
    f.costs.post = 300_000;
    s = await decode(await encode(s));
    expect(making(s.films[f.id]!)).toEqual({ approved: 2e6, spent: 1_500_000, done: true, saved: 500_000 });
    f.costs.overrun = 700_000;
    expect(making(f).saved).toBe(-200_000);
  });
});

describe('a career from version 0.13', () => {
  it('keeps every film, contract, person and dollar, and plays on', async () => {
    const bytes = new Uint8Array(readFileSync('tests/fixtures/save-v14.atl'));
    const was = JSON.parse(strFromU8(inflateSync(bytes.slice(8)))) as GameState;
    const s = await decode(bytes);
    expect((was as { schema: number }).schema).toBe(14);
    expect(player(s).cash).toBe(player(was).cash);
    expect(Object.keys(s.films)).toEqual(Object.keys(was.films));
    expect(Object.keys(s.talent)).toEqual(Object.keys(was.talent));
    expect(s.ledger).toEqual(was.ledger);
    const own = Object.values(s.films).filter((f) => f.studioId === s.playerId);
    for (const f of own) {
      const old = was.films[f.id]!;
      expect([f.title, f.stage, f.release?.week, f.gross, f.costs, f.characters.map((c) => c.actorId)]).toEqual([old.title, old.stage, old.release?.week, old.gross, old.costs, old.characters.map((c) => c.actorId)]);
      expect(sum(Object.values(f.brief.split))).toBe(100);
    }
    // A campaign already agreed to goes on. Nothing beyond it is approved.
    const going = own.filter((f) => f.stage === 'scheduled' && f.campaign);
    expect(going.length).toBeGreaterThan(0);
    // Where a distributor pays, its money is not the player's to approve.
    for (const f of going) if (!f.deals.length) expect(f.brief.budget).toBeGreaterThanOrEqual(Math.floor(f.campaign!.budget));
    clean(s);
    const t = await decode(await encode(s));
    expect(t).toEqual(s);
    run(s, 12);
    clean(s);
  });
});
