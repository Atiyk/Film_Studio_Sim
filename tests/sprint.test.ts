/** Rules added with the shared world: exact budgets, live premises, honest bookings, dated forecasts, long-term deals. */
import { setLevel } from '../src/engine/systems/departments';
import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { filmCost, player, rngFor, sum } from '../src/engine/core';
import { advanceTo } from '../src/engine/advance';
import { synopsisText, TOKENS } from '../src/engine/gen/synopsis';
import { newFaces, reshape } from '../src/engine/gen/concept';
import { ceremony, isLight, nominate, SHOWS } from '../src/engine/systems/awards';
import { splitAcrossCircuits } from '../src/engine/systems/boxoffice';
import { absorb, allocate, BUDGET_KEYS, budgetTotal, exposure, fullBudget } from '../src/engine/systems/budget';
import { answerCampaign } from '../src/engine/systems/buzz';
import { isFree, shootWindow } from '../src/engine/systems/casting';
import { finalForecast } from '../src/engine/systems/tracking';
import { foundFranchise } from '../src/engine/systems/franchise';
import { statusOf } from '../src/engine/systems/roadmap';
import { transfer } from '../src/engine/systems/rights';
import { bidAsOffer } from '../src/engine/systems/filmMarket';
import type { RegionVec } from '../src/engine/config/regions';
import type { Film, GameState } from '../src/engine/types';
import { checkInvariants } from '../src/sim/invariants';
import { actors, lab, must, play, run, world } from './helpers';

const orphans = (f: Pick<Film, 'synopsis' | 'characters'>) => [...f.synopsis.matchAll(TOKENS)].filter((m) => !f.characters.some((c) => c.id === Number(m[1])));

describe('a premise follows its characters', () => {
  it('through renames, new structures, new faces and cuts, for many concepts', () => {
    const s = world('test', 0);
    for (let i = 0; i < 40; i++) {
      const f = must(cmd.createProject(s, cmd.draftConcept(s, {})));
      const named = f.characters.find((c) => f.synopsis.includes(`{#${c.id}}`));
      if (named) {
        must(cmd.editCharacter(s, f.id, named.id, { name: 'Zed Quill' }));
        expect(synopsisText(f.synopsis, f.characters)).toContain('Zed Quill');
      }
      const doc = f.genre === 'documentary';
      for (const x of doc ? ['investigation', 'portrait'] : ['ensemble', 'hero', 'triangle']) {
        if (!cmd.restructure(s, f.id, x).ok) continue;
        expect(orphans(f)).toEqual([]);
        if (!f.characters.some((c) => c.name === 'Zed Quill')) expect(synopsisText(f.synopsis, f.characters)).not.toContain('Zed');
      }
      const old = f.characters.map((c) => c.name);
      must(cmd.recastStory(s, f.id));
      expect(orphans(f)).toEqual([]);
      const now = synopsisText(f.synopsis, f.characters);
      for (const n of old) if (!f.characters.some((c) => c.name === n)) expect(now).not.toContain(n);
      const spare = f.characters.find((c) => c.importance !== 'lead');
      if (spare) must(cmd.removeCharacter(s, f.id, spare.id));
      expect(orphans(f)).toEqual([]);
      expect(f.relations.every((r) => f.characters.some((c) => c.id === r.a) && f.characters.some((c) => c.id === r.b))).toBe(true);
    }
  });
  it('in the editor too, before there is a project', () => {
    const s = world('test', 0);
    const rng = rngFor(s, 'names');
    const c = cmd.draftConcept(s, { genre: 'drama', structure: 'hero' });
    const a = { ...c, ...reshape(s, rng, c, 'ensemble') };
    expect(orphans(a)).toEqual([]);
    expect(orphans({ ...a, ...newFaces(s, rng, a) })).toEqual([]);
  });
  it('and links names typed by hand', () => {
    const s = world('test', 0);
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama' })));
    const c = f.characters[0]!;
    must(cmd.editProject(s, f.id, { synopsis: `${c.name} walks out.` }));
    must(cmd.editCharacter(s, f.id, c.id, { name: 'Ada Marsh' }));
    expect(synopsisText(f.synopsis, f.characters)).toBe('Ada Marsh walks out.');
  });
});

describe('budgets are exact', () => {
  it('to the dollar, at any size and split', () => {
    const s = world('test', 0);
    s.studios[s.playerId]!.cash = 2e9;
    for (const total of [150_000, 850_000, 4_500_000, 27_750_000, 175_000_000, 1_234_567])
      for (const p of ['balanced', 'screen', 'names', 'lean'] as const) {
        const f = must(cmd.createProject(s, cmd.draftConcept(s, {}), total, p));
        expect(budgetTotal(f)).toBe(total);
        expect(f.authorized).toBe(total);
        for (const k of BUDGET_KEYS) expect(fullBudget(f)[k]).toBeGreaterThanOrEqual(0);
      }
    expect(cmd.createProject(s, cmd.draftConcept(s, {}), 10).ok).toBe(false);
    expect(cmd.createProject(s, cmd.draftConcept(s, {}), NaN).ok).toBe(false);
  });
  it('and do not change when the story does', () => {
    const s = world('test', 0);
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained' }), 2_345_678));
    const before = fullBudget(f);
    must(cmd.editProject(s, f.id, { scope: 'epic', genre: 'scifi' }));
    expect(fullBudget(f)).toEqual(before);
  });
  it('and never grow on their own: trouble is paid from the reserve, then cut from the film', () => {
    const s = world('test', 0);
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained' }), 3e6));
    f.stage = 'shooting';
    f.castPromise = f.people.cast + f.people.director;
    const room = exposure(f).room;
    expect(room).toBeGreaterThan(0);
    const cut = absorb(s, f, room + 200_000);
    expect(cut).toBeGreaterThan(199_000);
    expect(exposure(f).projected).toBeLessThanOrEqual(3e6);
    expect(f.adjust.production).toBeLessThan(0);
    must(cmd.raiseBudget(s, f.id, 50_000));
    expect(f.authorized).toBe(3_050_000);
  });
  it('and refuse a package that costs more than was approved', () => {
    const s = world('test', 0);
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained' }), 2e6));
    f.directorFee = 900_000;
    expect(cmd.overBudget(f)).toBeGreaterThan(0);
    expect(cmd.greenlightProblems(s, f).some((x) => x.includes('you approved'))).toBe(true);
  });
  it('splits an exact total without losing a dollar', () => {
    const s = world('test', 0);
    const c = cmd.draftConcept(s, {});
    for (let i = 0; i < 200; i++) expect(sum(Object.values(allocate(100_000 + i * 33_333, c)))).toBe(100_000 + i * 33_333);
  });
});

function booking(s: GameState): Film {
  const f = lab(s, { quality: 74, marketing: 12e6, week: s.week + 12 });
  f.stage = 'finished';
  f.modes.release = 'manual';
  f.release!.bookings = [];
  f.release!.promised.fill(0);
  must(cmd.askCircuits(s, f.id));
  return f;
}
describe('theatre contracts', () => {
  it('book exactly the number that was accepted, in every region, and open on it', () => {
    for (const seed of ['deals', 'lab1', 'lab2']) {
      const s = world(seed);
      const f = booking(s);
      const taken: [number, number][] = [];
      for (const o of s.exhibitionOffers.filter((x) => x.filmId === f.id && x.status === 'open')) {
        const n = o.screens;
        expect(must(cmd.takeExhibition(s, o.id))).toBe(n);
        const b = f.release!.bookings.find((x) => x.region === o.region)!;
        expect(b.openingScreens).toBe(n);
        expect(b.floor).toBe(o.floor);
        taken.push([o.region, n]);
      }
      expect(taken.length).toBeGreaterThan(0);
      must(cmd.confirmRelease(s, f.id));
      while (f.stage === 'scheduled') run(s, 1);
      for (const [r, n] of taken) expect(f.release!.weeks[0]!.screens[r]).toBe(n);
    }
  });
  it('split odd numbers between circuits without losing one', () => {
    const s = world('deals');
    const f = lab(s, { marketing: 5e6, week: s.week + 12 });
    for (let r = 0; r < 6; r++) {
      const most = sum(splitAcrossCircuits(s, f, r, 1e6, f.release!.week, 2));
      for (const n of [7, 63, 66, 101, 999, 3333]) expect(sum(splitAcrossCircuits(s, f, r, n, f.release!.week, 2))).toBe(Math.min(n, most));
    }
  });
  it('say so before acceptance when another film takes the screens', () => {
    const s = world('deals');
    const f = booking(s);
    const o = s.exhibitionOffers.find((x) => x.filmId === f.id && x.region === 0 && x.status === 'open')!;
    const was = o.screens;
    // Six wide rivals land on the same week.
    for (let i = 0; i < 8; i++) {
      const g = lab(s, { marketing: 1e6, week: f.release!.week, regions: [0] });
      g.release!.bookings = [];
      const split = splitAcrossCircuits(s, g, 0, 18_000, g.release!.week, 4);
      g.release!.promised = g.release!.promised.map((_, c) => split[c] ?? 0);
      g.release!.bookings = [{ region: 0, share: 0.5, openingScreens: sum(split), guaranteeWeeks: 4, until: g.release!.week + 4, base: sum(split), fullWeek: g.release!.week, floor: sum(split), closed: false }];
    }
    const r = cmd.takeExhibition(s, o.id);
    expect(r.ok).toBe(false);
    expect(o.status === 'withdrawn' || o.screens < was).toBe(true);
    expect(o.note.length).toBeGreaterThan(10);
    if (o.status !== 'withdrawn') expect(must(cmd.takeExhibition(s, o.id))).toBe(o.screens);
  });
  it('allow a counter on the guaranteed minimum, and keep to it', () => {
    const s = world('lab2');
    const f = booking(s);
    const o = s.exhibitionOffers.find((x) => x.filmId === f.id && x.region === 0)!;
    must(cmd.haggleExhibition(s, o.id, { screens: o.screens, share: o.share, weeks: o.weeks, floor: Math.floor(o.screens * o.limitFloor) }));
    expect(o.status).toBe('final');
    expect(o.floor / o.screens).toBeGreaterThan(0.55);
    must(cmd.takeExhibition(s, o.id));
    must(cmd.confirmRelease(s, f.id));
    while (f.stage === 'scheduled') run(s, 1);
    const b = f.release!.bookings.find((x) => x.region === 0)!;
    for (let i = 1; i < b.guaranteeWeeks; i++) {
      run(s, 1);
      if (!b.closed) expect(f.release!.weeks[i]!.screens[0]).toBeGreaterThanOrEqual(o.floor);
    }
  });
});

describe('asking for more screens', () => {
  it('never puts the current booking at risk', () => {
    const s = world('lab1');
    const f = booking(s);
    const o = s.exhibitionOffers.find((x) => x.filmId === f.id && x.region === 0)!;
    must(cmd.takeExhibition(s, o.id));
    must(cmd.confirmRelease(s, f.id));
    while (f.stage === 'scheduled') run(s, 1);
    const w = f.release!.weeks[0]!;
    w.tickets[0] = w.screens[0]! * 7 * 240;
    const b = f.release!.bookings.find((x) => x.region === 0)!;
    const before = { ...b };
    must(cmd.askExpansion(s, f.id, 0));
    expect(b).toEqual(before);
    const d = s.decisions.find((x) => x.kind === 'extension')!;
    must(cmd.decide(s, d.id, 'keep'));
    expect(b).toEqual(before);
    must(cmd.askExpansion(s, f.id, 0));
    const more = s.exhibitionOffers.find((x) => x.extra && x.status === 'open')!;
    expect(more.screens).toBeGreaterThan(w.screens[0]!);
    must(cmd.takeExhibition(s, more.id));
    run(s, 1);
    expect(f.release!.weeks[1]!.screens[0]).toBe(more.screens);
  });
});

describe('forecasts are dated', () => {
  it('keeps each one and judges the opening by the last', () => {
    const s = world('lab1');
    const f = booking(s);
    must(cmd.setCampaign(s, f.id, { budget: 12e6, angle: f.campaign!.angle, mix: f.campaign!.mix, holdback: 0.1 }));
    const early = f.forecasts[f.forecasts.length - 1]!;
    expect(early.kind).toBe('plan');
    const o = s.exhibitionOffers.find((x) => x.filmId === f.id && x.region === 0 && x.status === 'open')!;
    must(cmd.takeExhibition(s, o.id));
    const booked = f.forecasts[f.forecasts.length - 1]!;
    expect(booked.kind).toBe('booked');
    expect(booked.why.length).toBeGreaterThan(5);
    must(cmd.confirmRelease(s, f.id));
    while (f.stage === 'scheduled') run(s, 1);
    const last = finalForecast(f)!;
    expect(last.kind).toBe('final');
    expect(f.expected).toBe(last.opening);
    expect(last.week).toBe(f.release!.week);
    // The earlier estimates are still there to look back on.
    expect(f.forecasts.some((x) => x.kind === 'plan' || x.kind === 'booked')).toBe(true);
    // Never more than the booked seats could hold.
    expect(last.domestic).toBeLessThanOrEqual(o.screens * 250 * 7 * 15);
    expect(f.tracking.length).toBeGreaterThan(3);
  });
});

describe('replacing someone after the greenlight', () => {
  it('has to fit the approved budget, or the budget has to be raised', () => {
    const s = world('test', 0);
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'comedy', scope: 'contained' }), 2e6));
    f.script = { quality: 68, originality: 60, drafts: 1, writerId: null, writerFee: 0, log: [] };
    f.stage = 'preproduction';
    f.budget.contingency = 0;
    f.authorized = exposure(f).projected + 5_000;
    const c = f.characters.find((x) => x.importance === 'lead')!;
    f.directorId = null;
    const t = actors(s).filter((x) => cmd.approach(s, f.id, x.id, c.id).ok).find((x) => {
      const a = must(cmd.approach(s, f.id, x.id, c.id));
      return a.willing && a.negotiation!.ask > 10_000;
    })!;
    const ask = must(cmd.approach(s, f.id, t.id, c.id)).negotiation!.ask;
    const refused = cmd.offer(s, f.id, t.id, c.id, ask);
    expect(refused.ok).toBe(false);
    must(cmd.raiseBudget(s, f.id, ask));
    expect(must(cmd.offer(s, f.id, t.id, c.id, ask)).accepted).toBe(true);
    expect(exposure(f).projected).toBeLessThanOrEqual(f.authorized!);
    expect(f.castPromise).toBe(ask);
  });
});

describe('agreements', () => {
  const pair = () => {
    const s = world('test');
    const t = actors(s).filter((x) => x.pact === null && x.awayUntil <= s.week).sort((a, b) => a.fame - b.fame)[20]!;
    Object.assign(player(s), { prestige: 70, commercial: 70, cash: 300e6 });
    return { s, t };
  };
  it('cost what they say, keep rivals out, and end with the penalty agreed', () => {
    const { s, t } = pair();
    const talk = must(cmd.pactTalks(s, t.id, 'exclusive'));
    expect(talk.willing).toBe(true);
    const cash = player(s).cash;
    must(cmd.signAgreement(s, t.id, 'exclusive'));
    expect(player(s).cash).toBe(cash - talk.terms.signing);
    expect(cmd.pactTalks(s, t.id, 'exclusive').ok).toBe(false);
    run(s, 30);
    for (const b of t.bookings) if (b.start > s.week - 30 && s.films[b.filmId]!.created > s.week - 30) expect(s.films[b.filmId]!.studioId).toBe(s.playerId);
    const a = Object.values(s.agreements).find((x) => x.talentId === t.id)!;
    must(cmd.cancelAgreement(s, a.id));
    expect(t.pact).toBeNull();
    expect(checkInvariants(s)).toEqual([]);
  });
  it('do not let anyone skip the calendar', () => {
    const { s, t } = pair();
    must(cmd.signAgreement(s, t.id, 'multi', 3));
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained' })));
    f.script = { quality: 72, originality: 60, drafts: 1, writerId: null, writerFee: 0, log: [] };
    f.stage = 'packaging';
    const [a, b] = shootWindow(f);
    t.bookings = [{ filmId: 999_999, start: a, end: b }];
    expect(isFree(t, a, b)).toBe(false);
    expect(cmd.approach(s, f.id, t.id, f.characters[0]!.id).ok).toBe(false);
  });
});

describe('series', () => {
  const owned = () => {
    const s = world('lab1');
    const f = play(s, lab(s, { quality: 80, marketing: 40e6, week: s.week + 10 }));
    return { s, f, fr: foundFranchise(s, f) };
  };
  it('plan chapters whose status comes from the film itself', () => {
    const { s, fr } = owned();
    const i = must(cmd.addChapter(s, fr.id, 'sequel', s.week + 110));
    expect(statusOf(s, i)).toBe('proposed');
    must(cmd.publishChapter(s, i.id));
    expect(statusOf(s, i)).toBe('announced');
    const c = must(cmd.draftChapter(s, i.id));
    expect(c.title).toBe(i.title);
    const g = must(cmd.createFromChapter(s, i.id, c));
    expect(statusOf(s, i)).toBe('development');
    expect(g.characters.some((x) => x.originId !== null)).toBe(true);
    must(cmd.abandon(s, g.id));
    expect(statusOf(s, i)).toBe('cancelled');
    const j = must(cmd.addChapter(s, fr.id, 'sequel', s.week + 160));
    must(cmd.publishChapter(s, j.id));
    const loyal = fr.loyalty;
    must(cmd.dropChapter(s, j.id));
    expect(fr.loyalty).toBeLessThan(loyal);
  });
  it('change hands for money, and the old owner loses control', () => {
    const { s, fr } = owned();
    const buyer = Object.values(s.studios).find((x) => x.ai && x.closed === null && x.cash > 200e6)!;
    const [a, b] = [player(s).cash, buyer.cash];
    transfer(s, fr, buyer, 25e6);
    expect(player(s).cash - a).toBe(25e6);
    expect(buyer.cash - b).toBe(-25e6);
    expect(cmd.addChapter(s, fr.id, 'sequel', s.week + 110).ok).toBe(false);
    expect(cmd.listFranchise(s, fr.id, 1e6).ok).toBe(false);
  });
});

describe('releasing other producers’ films', () => {
  it('needs a distribution arm, then competes with a real offer', () => {
    const s = world('test');
    const f = Object.values(s.films).find((x) => x.stage === 'finished' && s.studios[x.studioId]!.distributorId === null && x.studioId !== s.playerId) ?? lab(s, { marketing: 0, week: s.week + 12 });
    s.filmMarket = [{ filmId: f.id, listed: s.week, closes: s.week + 3, bid: null }];
    Object.assign(f, { stage: 'finished' });
    const bid = { feePct: 0.2, marketing: 2e6, minimumGuarantee: 1e6, regions: [0] };
    expect(cmd.bidForFilm(s, f.id, bid).ok).toBe(false);
    Object.assign(player(s), { commercial: 50, cash: 100e6 });
    setLevel(s, 'distribution', 3);
    f.deals = [];
    must(cmd.bidForFilm(s, f.id, bid));
    const o = bidAsOffer(s, f)!;
    expect(o.terms).toMatchObject({ feePct: 0.2, marketing: 2e6, minimumGuarantee: 1e6, regions: [0] });
    expect(o.distributorId).toBe(player(s).distributorId);
  });
});

describe('campaign events', () => {
  it('spend only what the player agreed to', () => {
    const s = world('lab1');
    const f = lab(s, { marketing: 5e6, week: s.week + 12 });
    f.release!.selfReleased = [0, 1, 2, 3, 4, 5];
    const c = f.campaign!;
    const budget = c.budget;
    answerCampaign(s, f, { k: 1, push: 400_000 }, 'ride');
    expect(c.budget).toBe(budget);
    answerCampaign(s, f, { k: 1, push: 400_000 }, 'push');
    expect(c.budget).toBeCloseTo(budget + 400_000, 0);
    expect(sum(c.regions)).toBeCloseTo(1, 6);
    answerCampaign(s, f, { k: 3, region: 2 }, 'shift');
    expect(sum(c.regions)).toBeCloseTo(1, 6);
  });
});

describe('partners in different territories', () => {
  it('each spend what they promised once, however often the plan is redrawn', () => {
    const s = world('lab1');
    // Good enough to play long enough to spend it all.
    const f = lab(s, { quality: 80, marketing: 0, week: s.week + 14, regions: [] });
    const [a, b] = Object.keys(s.distributors).map(Number);
    const terms = { feePct: 0.25, raise: null, recoupPct: 1, minimumGuarantee: 0, timing: 'mutual' as const, format: 'wide' as const, receipts: 0, paidToProducer: 0, ancillary: 0, signedWeek: s.week, rightsYears: 10, reach: [1, 1, 1, 1, 1, 1] as RegionVec };
    f.deals = [
      { ...terms, distributorId: a!, regions: [1, 2, 3, 4, 5], marketing: 2e6, marketingSpent: 2e6 },
      { ...terms, distributorId: b!, regions: [0], marketing: 3e6, marketingSpent: 0 },
    ];
    f.campaign = null;
    f.stage = 'finished';
    must(cmd.confirmRelease(s, f.id));
    while (f.release!.weeks.length < 5 && (f.stage as string) !== 'library') run(s, 1);
    expect(f.deals[0]!.marketingSpent).toBeCloseTo(2e6, 0);
    expect(f.deals[1]!.marketingSpent).toBeCloseTo(3e6, 0);
  });
});

describe('two awards seasons', () => {
  it('judge the same year differently, and never give what they do not have', () => {
    const s = world('test', 2);
    // Move to a moment when both can be asked about the year just finished.
    while (s.week % 52 !== 0) run(s, 1);
    const seasons = s.awards.filter((a) => a.show === 'meridian');
    expect(seasons.length).toBeGreaterThan(0);
    run(s, 11);
    const m = s.awards.findLast((a) => a.show === 'meridian')!;
    const l = s.awards.findLast((a) => a.show === 'laurel')!;
    expect(m.year).toBe(l.year);
    expect(m.categories.length).toBeLessThanOrEqual(16);
    expect(l.categories.length).toBeLessThanOrEqual(11);
    for (const rec of [m, l])
      for (const c of rec.categories) {
        expect(c.winner, c.name).toBeGreaterThanOrEqual(0);
        expect(c.nominees.length).toBeGreaterThan(1);
        for (const n of c.nominees) {
          const f = s.films[n.filmId]!;
          if (f.release) expect(Math.floor(f.release.week / 52) + s.epoch).toBe(rec.year);
          if (c.name.includes('Documentary')) expect(f.genre).toBe('documentary');
          if (c.name.includes('Animated')) expect(f.format).toBe('animation');
          if (c.name === 'Best Drama') expect(isLight(f)).toBe(false);
          if (c.name === 'Best Comedy or Musical') expect(isLight(f)).toBe(true);
          if (c.name.includes('International')) expect(f.origin).not.toBe(0);
        }
      }
  });
  it('give nothing twice', () => {
    const s = world('test', 2);
    expect(ceremony(s, 'laurel')).toBeNull();
    expect(SHOWS.meridian.ceremony).toBe(2);
    const empty = world('test', 0);
    expect(nominate(empty, 'laurel')).toBeNull();
  });
});

describe('fast-forward', () => {
  it('stops for things that need an answer and counts weeks otherwise', () => {
    const s = world('test', 0);
    const r = advanceTo(s, { kind: 'date', week: 6 });
    expect(s.week).toBe(r.length);
    expect(s.week).toBeLessThanOrEqual(6);
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained' }), 2e6));
    must(cmd.setDelegation(s, f.id, { writing: 'delegate', casting: 'delegate' }));
    for (let i = 0; i < 4 && f.stage === 'concept'; i++) advanceTo(s, { kind: 'milestone', filmId: f.id });
    expect(f.stage).not.toBe('concept');
  });
});

describe('home rights', () => {
  it('can be sold once, for what is left', () => {
    const s = world('lab1');
    const f = play(s, lab(s, { quality: 70, marketing: 8e6, week: s.week + 10 }));
    const v = cmd.homeRightsValue(s, f);
    const cash = player(s).cash;
    expect(must(cmd.sellHomeRights(s, f.id))).toBe(v);
    expect(player(s).cash).toBe(cash + v);
    expect(cmd.sellHomeRights(s, f.id).ok).toBe(false);
    expect(filmCost(f)).toBeGreaterThan(0);
  });
});
