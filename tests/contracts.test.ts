import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { CHAINS, REGIONS } from '../src/engine/config/regions';
import { filmCost, filmProfit, player, receive, sum } from '../src/engine/core';
import { entitlement, payProducer, settle } from '../src/engine/systems/boxoffice';
import { acceptDistribution, bidsFor } from '../src/engine/systems/distribution';
import { rngFor } from '../src/engine/core';
import type { Deal, DistributionOffer } from '../src/engine/types';
import { lab, must, play, run, world } from './helpers';

const deal = (x: Partial<Deal> = {}): Deal => ({ distributorId: 0, regions: [0], feePct: 0.25, marketing: 10e6, raise: null, recoupPct: 1, minimumGuarantee: 0, reach: [0, 0, 0, 0, 0, 0], timing: 'mutual', format: 'wide', rightsYears: 7, signedWeek: 0, receipts: 0, marketingSpent: 0, paidToProducer: 0, ancillary: 0, ...x });

describe('distribution waterfall', () => {
  it('pays receipts less fee less marketing, and never less than the guarantee', () => {
    expect(entitlement(deal({ receipts: 40e6, marketingSpent: 10e6 }))).toBe(20e6);
    expect(entitlement(deal({ receipts: 8e6, marketingSpent: 10e6 }))).toBe(0);
    expect(entitlement(deal({ receipts: 8e6, marketingSpent: 10e6, minimumGuarantee: 2e6 }))).toBe(2e6);
    expect(entitlement(deal({ receipts: 40e6, marketingSpent: 10e6, minimumGuarantee: 2e6 }))).toBe(20e6);
  });
  it('holds back the committed campaign during the run and settles on what was spent', () => {
    const d = deal({ receipts: 20e6, marketingSpent: 6e6 });
    expect(entitlement(d)).toBe(5e6);
    expect(entitlement(d, true)).toBe(9e6);
  });
  it('is cumulative: a dollar is never paid twice', () => {
    const s = world();
    const f = lab(s, { marketing: 5e6, week: s.week + 6 });
    const d = deal({ distributorId: Number(Object.keys(s.distributors)[0]), receipts: 40e6, marketingSpent: 10e6 });
    f.deals.push(d);
    const cash = player(s).cash;
    payProducer(s, f, d);
    payProducer(s, f, d);
    expect(player(s).cash - cash).toBe(20e6);
    d.receipts += 4e6;
    payProducer(s, f, d);
    expect(player(s).cash - cash).toBe(23e6);
  });
  it('splits one gross between circuits, distributor and studio with nothing lost', () => {
    const s = world();
    const f = lab(s, { marketing: 5e6, week: s.week + 6 });
    const d = deal({ distributorId: Number(Object.keys(s.distributors)[0]), regions: [1], feePct: 0.3, marketing: 1e6, marketingSpent: 1e6 });
    f.deals.push(d);
    f.release!.selfReleased = [0];
    f.release!.bookings = [0, 1].map((region) => ({ region, share: region ? 0.4 : 0.5, openingScreens: 10, guaranteeWeeks: 1, until: 0, floor: 1, base: 1, fullWeek: 0, closed: false }));
    const cash = player(s).cash;
    settle(s, f, { week: s.week, gross: [10e6, 5e6, 0, 0, 0, 0], screens: [10, 10, 0, 0, 0, 0], tickets: [1, 1, 0, 0, 0, 0], rank: 1 });
    // 50% of 10M direct, plus 40% of 5M less 30% fee less 1M marketing.
    expect(player(s).cash - cash).toBe(5e6 + (2e6 * 0.7 - 1e6));
    expect(f.receipts).toBe(f.theatrical + f.ancillary);
  });
  it('pays investors their share of every receipt and nothing more', () => {
    const s = world();
    const f = lab(s, { marketing: 1e6, week: s.week + 6 });
    f.equity = { share: 0.4, amount: 3e6 };
    const cash = player(s).cash;
    receive(s, f, 10e6, 'theatrical', 'x');
    expect(player(s).cash - cash).toBe(6e6);
    expect(f.investorPaid).toBe(4e6);
    expect(filmProfit(f)).toBe(10e6 + 3e6 - 4e6 - filmCost(f));
  });
});

describe('player finances', () => {
  it('explains every dollar of cash in the ledger over two years', () => {
    const s = world();
    const start = player(s).cash - sum(s.ledger.map((e) => e.amount));
    const f = lab(s, { marketing: 5e6, week: s.week + 8 });
    const seeded = 2e9 - start; // lab() grants cash directly
    s.ledger = [];
    const c0 = player(s).cash;
    play(s, f);
    run(s, 40);
    expect(player(s).cash - c0).toBe(sum(s.ledger.map((e) => e.amount)));
    expect(seeded).toBeGreaterThan(0);
  });
});

describe('screens', () => {
  it('gives every region circuits that add up to its inventory', () => {
    REGIONS.forEach((r, i) => expect(sum(CHAINS.filter((c) => c.region === i).map((c) => c.screens))).toBe(r.screens));
    expect(REGIONS[0]!.screens).toBe(50_000);
    expect(sum(REGIONS.slice(1).map((r) => r.screens))).toBe(100_000);
    expect(CHAINS.filter((c) => c.region === 0).length).toBeGreaterThanOrEqual(5);
  });
});

function offers(critics = 85) {
  const s = world('deals');
  const f = lab(s, { quality: 74, critics, marketing: 1e6, week: s.week + 12 });
  f.stage = 'finished';
  f.modes.release = 'manual';
  f.release = null;
  f.campaign = null;
  s.distributionOffers = [];
  for (let i = 0; i < 12 && s.distributionOffers.length < 2; i++) s.distributionOffers.push(...bidsFor(s, f, rngFor(s, 'offers')));
  return { s, f, list: s.distributionOffers };
}
describe('company negotiations', () => {
  it('allows exactly one distribution counteroffer', () => {
    const { s, list } = offers();
    const o = list[0]!;
    must(cmd.haggleDistribution(s, o.id, { feePct: o.terms.feePct - 0.02, marketing: o.terms.marketing, minimumGuarantee: o.terms.minimumGuarantee }));
    expect(o.countered).toBe(true);
    expect(cmd.haggleDistribution(s, o.id, { feePct: 0.1, marketing: 0, minimumGuarantee: 0 }).ok).toBe(false);
    expect(['final', 'withdrawn']).toContain(o.status);
  });
  it('withdraws more often when the ask is absurd', () => {
    let gone = 0;
    let kept = 0;
    for (let i = 0; i < 24; i++) {
      const { s, list } = offers();
      for (let k = 0; k < i; k++) rngFor(s, 'negotiation').next();
      const o = list[0]! as DistributionOffer;
      const p = list[1]! as DistributionOffer;
      cmd.haggleDistribution(s, o.id, { feePct: 0.05, marketing: o.terms.marketing * 4, minimumGuarantee: o.terms.marketing * 6 });
      cmd.haggleDistribution(s, p.id, { feePct: p.terms.feePct - 0.005, marketing: p.terms.marketing, minimumGuarantee: p.terms.minimumGuarantee });
      if (o.status === 'withdrawn') gone++;
      if (p.status !== 'withdrawn') kept++;
    }
    expect(gone).toBeGreaterThan(14);
    expect(kept).toBeGreaterThan(18);
  });
  it('never sells the same territory twice', () => {
    const { s, f, list } = offers();
    for (const o of list) acceptDistribution(s, o);
    const all = f.deals.flatMap((d) => d.regions);
    expect(new Set(all).size).toBe(all.length);
  });
  it('allows one exhibition counteroffer and books no more screens than exist', () => {
    const s = world('deals');
    const f = lab(s, { quality: 74, marketing: 20e6, week: s.week + 12 });
    f.stage = 'finished';
    f.modes.release = 'manual';
    f.release!.bookings = [];
    f.release!.promised.fill(0);
    must(cmd.askCircuits(s, f.id));
    const o = s.exhibitionOffers.find((x) => x.filmId === f.id && x.region === 0)!;
    expect(o.status).toBe('open');
    must(cmd.haggleExhibition(s, o.id, { screens: Math.round(o.screens * 1.05), share: o.share, weeks: o.weeks }));
    expect(cmd.haggleExhibition(s, o.id, { screens: 1, share: 0.4, weeks: 1 }).ok).toBe(false);
    if (o.status !== 'withdrawn') {
      const got = must(cmd.takeExhibition(s, o.id));
      expect(got).toBeLessThanOrEqual(50_000);
      expect(cmd.takeExhibition(s, o.id).ok).toBe(false);
    }
    // Asking again cannot reroll a region that already answered.
    const n = s.exhibitionOffers.length;
    must(cmd.askCircuits(s, f.id));
    expect(s.exhibitionOffers.length).toBe(n);
  });
});
