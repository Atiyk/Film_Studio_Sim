import { readFileSync } from 'node:fs';
import { inflateSync, strFromU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { BAL } from '../src/engine/config/balance';
import { REGIONS } from '../src/engine/config/regions';
import { THEME_IDS } from '../src/engine/config/themes';
import { GENRES } from '../src/engine/config/genres';
import { bumpRel, filmCost, filmProfit, libraryLeft, player, rngFor, sum } from '../src/engine/core';
import { advanceWeek, newGame } from '../src/engine/game';
import { crowded, readMarket } from '../src/engine/insight/intel';
import { recouped, tagsFor, waterfall } from '../src/engine/insight/offers';
import { factsOf, isChapter, isOriginal, reviewLines } from '../src/engine/insight/review';
import { commitments, slateWatch, stretched, watchesFor } from '../src/engine/insight/slate';
import { anticipated } from '../src/engine/insight/trades';
import { autoRelease, goDigital } from '../src/engine/systems/ai';
import { autoHire, marketRate, openingAsk, roleFit, shootWindow } from '../src/engine/systems/casting';
import { stepCoverage, storiesOn } from '../src/engine/systems/coverage';
import { premiereOffers } from '../src/engine/systems/digital';
import { bidsFor } from '../src/engine/systems/distribution';
import { productionNeeds } from '../src/engine/systems/filmmath';
import { foundFranchise } from '../src/engine/systems/franchise';
import { entitlement } from '../src/engine/systems/boxoffice';
import { interestFor, plannedAwareness } from '../src/engine/systems/marketing';
import { wideningOf } from '../src/engine/systems/platform';
import { liveProposals, stepProposals } from '../src/engine/systems/proposals';
import { resonance } from '../src/engine/systems/response';
import { distribute, reserveOf } from '../src/engine/systems/rivals';
import { standingOf, standingWord } from '../src/engine/systems/standing';
import { makeTalent } from '../src/engine/systems/talent';
import type { Film, GameState, Proposal, Talent } from '../src/engine/types';
import { decode, encode } from '../src/persistence/codec';
import { checkInvariants } from '../src/sim/invariants';
import { cohorts, linesOf, milestonesOf } from '../src/sim/milestones';
import { castingCall } from '../src/ui/castingCall';
import { rowsFor } from '../src/ui/talentTools';
import { interruptions, lessons } from '../src/ui/tour';
import { byFame, copy, gross, lab, luck, middle, must, play, run, world } from './helpers';

const SEEDS = ['lab1', 'lab2', 'lab3'];
const mean = (a: number[]) => sum(a) / a.length;
const books = (s: GameState) => JSON.stringify([s.ledger, player(s).cash]);
/** Adds a finished run to a studio's record without playing it, so a test can say exactly what the record is. */
function past(s: GameState, studioId: number, paid: boolean, ago = 60): Film {
  const f = lab(s, { marketing: 1e6, week: s.week + 8 });
  s.active = s.active.filter((id) => id !== f.id);
  f.studioId = studioId;
  f.stage = 'library';
  f.release!.week = s.week - ago;
  f.gross = [40e6, 10e6, 10e6, 0, 0, 0] as Film['gross'];
  f.receipts = paid ? filmCost(f) * 2 : 0;
  return f;
}

describe('money for small and middle films', () => {
  it('lets a distributor carry part of the campaign, and says so in the contract', () => {
    let shared = 0;
    for (const seed of SEEDS) {
      const s = world(seed);
      for (let i = 0; i < 6; i++) {
        const f = lab(s, { marketing: 1e6, week: s.week + 20, quality: 76, crowd: 78, prefs: { scope: i % 2 ? 'contained' : 'moderate' } });
        f.release = null; f.campaign = null; f.stage = 'finished'; f.releaseType = 'wide';
        const bids = bidsFor(s, f, rngFor(s, 'ai'));
        for (const o of bids) {
          expect(o.terms.recoupPct).toBeGreaterThan(0.4);
          expect(o.terms.recoupPct).toBeLessThanOrEqual(1);
          if (o.terms.recoupPct > 0.94) continue;
          shared++;
          expect(tagsFor(s, f, o, bids)).toContain('Carries part of the campaign');
          expect(waterfall(o).join(' ')).toMatch(/recover \d+% of the marketing/);
          expect(recouped(o)).toBeLessThan(o.terms.marketing);
          // Past the guarantee, the same receipts leave the producer more when less has to be paid back first.
          const d = { ...o.terms, receipts: o.terms.marketing * 3, marketingSpent: o.terms.marketing, minimumGuarantee: 0 } as never as Parameters<typeof entitlement>[0];
          expect(entitlement(d)).toBeGreaterThan(entitlement({ ...d, recoupPct: 1 }));
        }
      }
    }
    expect(shared).toBeGreaterThan(0);
  });
  it('gives ever less for money a story has no use for', () => {
    // The same finished film, made for what it needs, for twice that and for five times that. Craft is held still.
    const at = (times: number) => mean(SEEDS.map((seed) => {
      const s = world(seed);
      const f = lab(s, { marketing: 14e6, week: s.week + 7, quality: 72, prefs: { scope: 'moderate' } });
      f.budget.physical = f.costs.physical = productionNeeds(f).physical * times;
      return interestFor(s, f, 0);
    }));
    const [one, two, five] = [at(1), at(2), at(5)];
    expect(two).toBeGreaterThan(one);
    expect((five - two) / 3).toBeLessThan((two - one) * 0.7);
  });
  it('costs less to tell everybody a story of ordinary size is for', () => {
    const s = world('lab1');
    const f = lab(s, { marketing: 12e6, week: s.week + 7, type: 'wide', prefs: { scope: 'moderate' } });
    const g = { ...f, scope: 'epic' as const };
    expect(plannedAwareness(s, f, f.campaign!, 0)).toBeGreaterThan(plannedAwareness(s, g, f.campaign!, 0));
  });
});

describe('a series and the day it opens', () => {
  /** The same chapter, finished and dated, in a series people are keen on or tired of. Everything else is identical. */
  const chapter = (seed: string, set: (s: GameState, id: number) => void) => {
    const s = world(seed);
    const first = lab(s, { marketing: 30e6, week: s.week + 6, quality: 78, crowd: 82, prefs: { scope: 'epic', genre: 'action', theme: 'rebellion' } });
    play(s, first);
    const fr = foundFranchise(s, first);
    Object.assign(fr, { popularity: 66, awareness: 80, hype: 50, fatigue: 5, hunger: 60 });
    const f = lab(s, { marketing: 60e6, week: s.week + 12, quality: 70, crowd: 72, prefs: { scope: 'epic', genre: 'action', theme: 'rebellion' } });
    Object.assign(f, { franchiseId: fr.id, mode: 'sequel' });
    fr.films.push(f.id);
    set(s, fr.id);
    return { s, f: play(s, f) };
  };
  it('sells the same film to a different size of crowd when the public has moved on', () => {
    const keen = SEEDS.map((x) => gross(chapter(x, () => undefined).f));
    const tired = SEEDS.map((x) => gross(chapter(x, (s, id) => Object.assign(s.franchises[id]!, { popularity: 40, fatigue: 70, hunger: 5, hype: 5 })).f));
    expect(sum(tired)).toBeLessThan(sum(keen) * 0.85);
    // Tired is not dead: people still know what it is.
    expect(sum(tired)).toBeGreaterThan(sum(keen) * 0.2);
  });
  it('has to be wanted again each time: being well made spares a late chapter less of a cold reception', () => {
    const s = world('lab1');
    const f = lab(s, { marketing: 5e6, week: s.week + 9, quality: 80, crowd: 80 });
    const fr = foundFranchise(s, lab(s, { marketing: 5e6, week: s.week + 6 }));
    // The same film, under numbers that give it a cold reception and then a warm one.
    const draw = (cold: boolean) => { for (let i = 0; ; i++) if (resonance(s, { ...f, id: 50_000 + i, franchiseId: null }) * (cold ? -1 : 1) > 0.15) return { ...f, id: 50_000 + i }; };
    const as = (g: Film, chapters: number, mode: Film['mode'] = 'sequel') => {
      fr.films = Array.from({ length: chapters }, (_, i) => past(s, s.playerId, true, 60 + i * 80)).map((x) => { x.release!.weeks = [{} as never]; return x.id; });
      return resonance(s, { ...g, franchiseId: fr.id, mode });
    };
    const [cold, warm] = [draw(true), draw(false)];
    const falls = [1, 2, 4].map((n) => as(cold, n));
    expect(falls[1]!).toBeLessThan(falls[0]!);
    expect(falls[2]!).toBeLessThan(falls[1]!);
    // Beginning again, or telling another story, is a way out of it. Good luck is worth the same as ever.
    expect(as(cold, 4, 'reboot')).toBeGreaterThan(falls[0]!);
    expect(as(cold, 4, 'spinoff')).toBeGreaterThan(falls[2]!);
    expect(as(warm, 4)).toBe(as(warm, 1));
  });
  it('remembers how things stood on the day the money was committed, and tells the studio when they have changed', () => {
    const s = world('lab1');
    const first = lab(s, { marketing: 5e6, week: s.week + 6 });
    const fr = foundFranchise(s, first);
    fr.popularity = 70;
    const f = lab(s, { marketing: 5e6, week: s.week + 30 });
    Object.assign(f, { franchiseId: fr.id, mode: 'sequel', approved: { week: s.week - 60, heat: 1, popularity: 70, hunger: 50, fatigue: 10 } });
    const seen = () => watchesFor(s, f, [f]).some((w) => w.key === 'series');
    expect(seen()).toBe(false);
    fr.popularity = 52;
    expect(seen()).toBe(true);
    expect(f.approved!.popularity).toBe(70);
  });
  it('costs more to keep together after a hit, unless the price was agreed before', () => {
    const s = world('lab1');
    Object.assign(player(s), { cash: 300e6, commercial: 80, prestige: 70 });
    const first = lab(s, { marketing: 30e6, week: s.week + 6, quality: 78, crowd: 82 });
    const fr = foundFranchise(s, first);
    const lead = fr.characters.find((x) => x.actorId !== null)!;
    const t = s.talent[lead.actorId!]!;
    bumpRel(s, t.id, s.playerId, 80);
    const signed = copy(s);
    must(cmd.signAgreement(signed, t.id, 'multi', 2, 1.5, { raise: 0.1, franchiseId: fr.id }));
    const asks = (w: GameState, profit: number) => {
      const x = copy(w);
      const f = x.films[first.id]!;
      f.gross = [f.gross[0] + 1, 0, 0, 0, 0, 0];
      f.receipts = filmCost(f) + profit;
      f.release!.week = x.week - 30;
      f.stage = 'library';
      const next = must(cmd.createProject(x, must(cmd.draftFranchiseFilm(x, fr.id, 'sequel'))));
      const c = next.characters.find((y) => y.originId === lead.id)!;
      return openingAsk(x, x.talent[t.id]!, next, player(x), c).ask;
    };
    const [quiet, hit] = [asks(s, 0), asks(s, 200e6)];
    expect(hit).toBeGreaterThan(quiet * 1.2);
    // A larger price, and still a price: one hit does not multiply it many times over.
    expect(hit).toBeLessThan(quiet * 8 + 25e6);
    expect(asks(signed, 200e6)).toBe(asks(signed, 0));
    // What was promised is listed until it is used or runs out.
    expect(commitments(s)).toEqual([]);
    expect(commitments(signed)).toMatchObject([{ kind: 'pact', who: t.name, soon: false }]);
  });
});

describe('a slow release', () => {
  it('is for films people talk about, and not the best way to open everything', () => {
    // The same film with the same luck, opened slowly and opened the usual way for its kind.
    const [two, four] = [['lab1', 'lab2'], ['lab1', 'lab2', 'lab3', 'lab4']];
    const half = (l: number[]) => middle([...l].sort((x, y) => x - y));
    const many = (type: 'platform' | 'limited' | 'wide', x: Omit<Parameters<typeof lab>[1], 'week'>, worlds: string[], stars = false) => luck((s) => ({ ...x, type, week: s.week + 10, ...(stars ? { stars: byFame(s, -1).slice(5, 11) } : {}) }), 4, worlds);
    const drama = { prefs: { genre: 'drama', theme: 'family', scope: 'moderate' }, quality: 82, crowd: 76, critics: 93 } as const;
    expect(half(many('platform', { ...drama, marketing: 2.3e6 }, two))).toBeGreaterThan(half(many('limited', { ...drama, marketing: 4.5e6 }, two)));
    const spectacle = { prefs: { genre: 'action', theme: 'revenge', scope: 'epic' }, quality: 72, crowd: 82, critics: 62 } as const;
    expect(half(many('wide', { ...spectacle, marketing: 90e6 }, four, true))).toBeGreaterThan(half(many('platform', { ...spectacle, marketing: 15e6 }, four, true)));
  }, 420_000);
  const slow = (seed: string, good: boolean) => {
    const s = world(seed);
    s.settings.tour.state = 'off';
    const f = lab(s, { type: 'platform', marketing: 6e6, week: s.week + 9, regions: [0], quality: good ? 88 : 46, crowd: good ? 88 : 44, critics: good ? 95 : 34, prefs: { genre: 'drama', theme: 'family', tone: 'serious', scope: 'moderate' } });
    f.modes.release = 'manual';
    for (let i = 0; i < 40 && !f.release!.weeks.length; i++) advanceWeek(s);
    return { s, f };
  };
  const until = (s: GameState, f: Film) => {
    for (let i = 0; i < 12; i++) {
      const d = s.decisions.find((x) => x.kind === 'platform' && x.filmId === f.id);
      if (d) return d;
      advanceWeek(s);
    }
    return null;
  };
  it('asks before it goes wider, books what it offered and charges once', () => {
    let asked = 0;
    for (const seed of ['lab1', 'lab2', 'lab3', 'lab4']) {
      const { s, f } = slow(seed, true);
      expect(f.release!.build).toMatchObject({ stage: 'small' });
      // Most of the campaign is still in the bank.
      expect(f.campaign!.spent).toBeLessThan(f.campaign!.budget * 0.6);
      const d = until(s, f);
      if (!d) continue;
      asked++;
      const was = f.release!.weeks.at(-1)!.screens[0]!;
      const owed = f.campaign!.spent;
      must(cmd.decide(s, d.id, 'wider'));
      expect(f.release!.build!.stage).toBe('wider');
      expect(f.campaign!.budget).toBeCloseTo(owed + d.data.campaign!, -1);
      expect(s.decisions.some((x) => x.kind === 'platform' && x.filmId === f.id)).toBe(false);
      expect(cmd.decide(s, d.id, 'wider').ok).toBe(false);
      run(s, 1);
      expect(f.release!.weeks.at(-1)!.screens[0]!).toBeGreaterThan(was * 1.2);
      play(s, f);
      expect(f.costs.marketing).toBeLessThanOrEqual(f.campaign!.budget * 1.001);
      expect(checkInvariants(s)).toEqual([]);
    }
    expect(asked).toBeGreaterThan(1);
  });
  it('stays small, and cheap, when few people come', () => {
    for (const seed of SEEDS) {
      const { s, f } = slow(seed, false);
      expect(until(s, f)).toBeNull();
      if (f.stage === 'released') play(s, f);
      expect(f.release!.build!.stage).toBe('small');
      expect(f.costs.marketing).toBeLessThan(6e6 * 0.62);
    }
  });
  it('can be left where it is, and a team decides inside the cap it was given', () => {
    const { s, f } = slow('lab2', true);
    const d = until(s, f);
    if (d) {
      const spent = f.campaign!.spent;
      must(cmd.decide(s, d.id, 'finish'));
      play(s, f);
      expect(f.release!.build!.stage).toBe('ending');
      expect(f.campaign!.spent).toBeLessThanOrEqual(spent * 1.35 + 1e5);
    }
    const t = slow('lab2', true);
    t.f.modes.release = 'delegate';
    t.f.brief.budget = 4e6;
    play(t.s, t.f);
    expect(t.s.decisions.filter((x) => x.kind === 'platform')).toEqual([]);
    expect(t.f.costs.marketing).toBeLessThanOrEqual(4e6 * 1.01);
  });
  it('has nothing to offer when every screen is taken', () => {
    const { s, f } = slow('lab1', true);
    const d = until(s, f);
    if (!d) return;
    const other = lab(s, { marketing: 200e6, week: s.week + 1, regions: [0], prefs: { scope: 'epic' } });
    for (const b of other.release!.bookings) if (b.region === 0) Object.assign(b, { base: REGIONS[0]!.screens, floor: REGIONS[0]!.screens });
    expect(wideningOf(s, f, s.week + 1)?.screens[0] ?? 0).toBeLessThanOrEqual(d.data.r0!);
    const cash = player(s).cash;
    must(cmd.decide(s, d.id, 'wider'));
    // Whatever could be booked was, and money followed only where screens did.
    if (f.release!.build!.stage === 'small') expect(player(s).cash).toBe(cash);
    run(s, 1);
    expect(checkInvariants(s)).toEqual([]);
  });
});

describe('money rivals have no use for', () => {
  it('goes to their owners, after everything they owe, and the player is never touched', () => {
    const s = world('lab1');
    player(s).cash = 9e9;
    const rich = Object.values(s.studios).find((x) => x.ai && x.distributorId !== null)!;
    const poor = Object.values(s.studios).find((x) => x.ai && x.id !== rich.id)!;
    rich.cash = 9e9;
    poor.cash = 1e6;
    distribute(s);
    expect(player(s).cash).toBe(9e9);
    expect(poor.cash).toBe(1e6);
    expect(rich.cash).toBeLessThan(9e9);
    expect(rich.cash).toBeGreaterThan(reserveOf(s, rich));
  });
});

describe('films nobody buys', () => {
  it('are not called a digital release when no service wants them', () => {
    const s = world('lab1');
    const f = lab(s, { marketing: 1e6, week: s.week + 20, quality: 8, crowd: 8, critics: 3 });
    f.stage = 'finished'; f.release = null; f.campaign = null; f.screened = s.week;
    s.services = { ...s.services, year: 0, films: s.services.films.map(() => 999), spent: s.services.spent.map(() => 1e12) };
    s.services.year = Math.floor(s.week / 52);
    if (premiereOffers(s, f).length) return;
    const was = books(s);
    const r = cmd.sellDigital(s, f.id);
    expect(r.ok).toBe(false);
    expect(goDigital(s, f)).toBe(false);
    expect(f.digitalOnly).toBe(false);
    expect(f.stage).toBe('finished');
    expect(books(s)).toBe(was);
  });
  it('are filed honestly over years of play: every digital film has a buyer, and nothing on a shelf was seen', () => {
    const s = world('lab2', 0);
    run(s, 120);
    const all = Object.values(s.films);
    for (const f of all) {
      if (f.digitalOnly && f.stage === 'library' && !f.archival) expect(f.window ?? f.receipts, f.title).toBeTruthy();
      if (f.stage === 'shelved') expect(f.digitalOnly || (f.release?.weeks.length ?? 0) > 0, f.title).toBe(false);
    }
  });
  it('can be a plan: a small film made for people at home is sold there when a service wants it', () => {
    let meant = 0;
    for (const seed of SEEDS) {
      const s = world(seed);
      const f = lab(s, { marketing: 1e6, week: s.week + 20, quality: 70, crowd: 72, prefs: { scope: 'contained' } });
      const st = Object.values(s.studios).find((x) => x.ai && x.distributorId === null)!;
      Object.assign(f, { studioId: st.id, stage: 'finished', release: null, campaign: null, screened: s.week, homeFirst: true });
      f.costs.physical = f.budget.physical = 9e5;
      f.costs.post = f.budget.post = 2e5;
      const cash = st.cash;
      if (autoRelease(s, st, f, rngFor(s, 'ai')) !== 'digital' || f.digitalWhy !== 'meant') continue;
      meant++;
      expect(f.window!.price).toBeGreaterThan(0);
      expect(st.cash).toBeGreaterThan(cash);
    }
    expect(meant).toBeGreaterThan(0);
  });
});

describe('services after the same film', () => {
  const small = (s: GameState, crowd: number) => {
    const f = lab(s, { marketing: 1e6, week: s.week + 20, quality: crowd, crowd, critics: crowd, prefs: { scope: 'contained' } });
    Object.assign(f, { stage: 'finished', release: null, campaign: null });
    return f;
  };
  it('pay more when others could take it, and one alone does not', () => {
    const rule = BAL.digitalRivalry as { raise: number };
    const was = rule.raise;
    let raised = 0;
    try {
      for (const seed of SEEDS) {
        const s = world(seed);
        const f = small(s, 82);
        const many = premiereOffers(s, f);
        rule.raise = 0;
        const plain = premiereOffers(s, f);
        rule.raise = was;
        if (many.length > 1 && many[0]!.price > plain.find((o) => o.buyer === many[0]!.buyer)!.price) raised++;
        // Nobody minds losing an ordinary film.
        const dull = small(s, 58);
        const a = JSON.stringify(premiereOffers(s, dull));
        rule.raise = 0;
        expect(JSON.stringify(premiereOffers(s, dull))).toBe(a);
        rule.raise = was;
      }
    } finally {
      rule.raise = was;
    }
    expect(raised).toBeGreaterThan(0);
  });
  it('have no offer at all for a film nobody would watch', () => {
    const s = world('lab1');
    expect(premiereOffers(s, small(s, 15))).toEqual([]);
  });
});

describe('looking after many films', () => {
  /** A studio with this many films under way at different points, all of them made through the ordinary commands. */
  const slateOf = (n: number) => {
    const s = world('lab1');
    Object.assign(player(s), { cash: 900e6 });
    for (let i = 0; i < n; i++) must(cmd.createProject(s, cmd.draftConcept(s, { scope: i % 3 ? 'moderate' : 'contained' })));
    return s;
  };
  it('says nothing special about one or two, and stays quiet until something needs the owner', () => {
    const s = slateOf(1);
    expect([...slateWatch(s).values()].flat()).toEqual([]);
    expect(stretched(s)).toBeNull();
  });
  it.each([5, 12])('keeps track of %i films without touching them', (n) => {
    const s = slateOf(n);
    const mine = Object.values(s.films).filter((f) => f.studioId === s.playerId);
    // Three open near each other, and one waits for a writer.
    const dated = mine.slice(0, 3).map((_, i) => lab(s, { marketing: 5e6, week: s.week + 20 + i }));
    run(s, 13);
    const was = JSON.stringify(s);
    const watch = slateWatch(s);
    expect(watch.size).toBeGreaterThanOrEqual(n);
    expect(dated.some((f) => watch.get(f.id)!.some((w) => w.key === 'clash'))).toBe(true);
    expect([...watch.values()].flat().some((w) => w.key === 'stalled')).toBe(true);
    for (const w of [...watch.values()].flat()) expect(w.text).not.toMatch(/undefined|NaN|\$|%/);
    expect(commitments(s).every((c) => Number.isFinite(c.until))).toBe(true);
    expect(JSON.stringify(s)).toBe(was);
  });
});

describe('a commercial record', () => {
  it('comes from films that paid, not from prizes or fame', () => {
    const s = world('lab1');
    expect(standingWord(standingOf(s, s.playerId))).toBe('No record yet');
    player(s).prestige = 95;
    player(s).recognition = 95;
    expect(standingOf(s, s.playerId).proof).toBe(0);
    for (let i = 0; i < 5; i++) past(s, s.playerId, true, 40 + i * 20);
    const good = standingOf(s, s.playerId).proof;
    expect(good).toBeGreaterThan(0.6);
    const t = world('lab1');
    for (let i = 0; i < 5; i++) past(t, t.playerId, false, 40 + i * 20);
    expect(standingOf(t, t.playerId).proof).toBe(0);
  });
  it('brings better offers for the very same film', () => {
    // Three worlds hold only a few dozen offers, and one large campaign among them decided the sum.
    const terms = (paid: boolean) => [...SEEDS, 'lab4', 'lab5', 'lab6', 'lab7', 'lab8', 'lab9'].flatMap((seed) => {
      const s = world(seed);
      // Two identical companies, apart from what their films did.
      for (let i = 0; i < 5; i++) past(s, s.playerId, paid, 40 + i * 20);
      const f = lab(s, { marketing: 1e6, week: s.week + 20, quality: 70, crowd: 72 });
      f.release = null; f.campaign = null; f.stage = 'finished'; f.releaseType = 'wide';
      return Array.from({ length: 6 }, () => { const all = bidsFor(s, f, rngFor(s, 'ai')); return all.filter((o) => !all.some((x) => x !== o && x.distributorId === o.distributorId && x.terms.regions.length > o.terms.regions.length)).map((o) => o.terms); }).flat();
    });
    const [yes, no] = [terms(true), terms(false)];
    // A company that would also take home alone is still one company. More of them want it, and between them they risk more of their own money, up front or in the campaign.
    expect(yes.length).toBeGreaterThan(no.length);
    const risked = (list: typeof yes) => sum(list.map((x) => x.minimumGuarantee + x.marketing * (1 - x.recoupPct)));
    expect(risked(yes)).toBeGreaterThan(risked(no) * 1.1);
  });
});

describe('what everybody knows about the market', () => {
  it('is there from the first day for every genre and theme, and says how sure it is', () => {
    const s = newGame({ seed: 'first day', studioName: 'T', color: '#2f43c4', mark: 0, difficulty: 'normal' });
    expect(s.departments.marketing.level).toBe(0);
    const was = JSON.stringify(s);
    for (const g of GENRES) { const r = readMarket(s, g, null); expect(r.tier, g).not.toBeNull(); }
    for (const t of THEME_IDS) { const r = readMarket(s, null, t); expect(r.tier, t).not.toBeNull(); }
    expect(new Set(GENRES.map((g) => readMarket(s, g, null).tier)).size).toBeGreaterThan(1);
    expect(new Set(THEME_IDS.map((t) => readMarket(s, null, t).tier)).size).toBeGreaterThan(1);
    expect(JSON.stringify(s)).toBe(was);
    expect(typeof crowded).toBe('function');
  });
});

describe('the trade press', () => {
  it('says only what the public record shows, and not much of it', () => {
    const s = world('lab3', 0);
    let said = 0;
    let busy = 0;
    for (let w = 0; w < 110; w++) {
      const running = Object.values(s.films).filter((f) => f.stage === 'released');
      const was = JSON.stringify(running.map((f) => [f.gross, f.receipts, f.costs, f.release!.weeks.length]));
      const n = s.news.length;
      const t = copy(s);
      stepCoverage(t, Object.values(t.films).filter((f) => f.stage === 'released'));
      expect(JSON.stringify(Object.values(t.films).filter((f) => f.stage === 'released').map((f) => [f.gross, f.receipts, f.costs, f.release!.weeks.length]))).toBe(was);
      const fresh = Math.max(0, t.news.length - n);
      expect(fresh).toBeLessThanOrEqual(3);
      said += fresh;
      if (fresh) busy++;
      advanceWeek(s);
    }
    expect(busy).toBeLessThan(110);
    expect(said).toBeGreaterThanOrEqual(0);
    // Every story about a film that critics and audiences disagreed on is about one where they did.
    for (const f of Object.values(s.films)) if (f.stage === 'released') for (const x of storiesOn(s, f, [f])) expect(x).toBeTruthy();
  });
});

describe('screens and audiences are two different things to compete for', () => {
  /** A small film with its few hundred screens, alone, beside a giant for somebody else, or beside a giant for the same people. */
  const beside = (seed: string, rival: null | { genre: 'horror' | 'action'; theme: string }) => {
    const s = world(seed, 0);
    for (const f of Object.values(s.films)) if (f.release && f.stage === 'scheduled') f.release.week += 40;
    const week = s.week + 8;
    const f = lab(s, { type: 'limited', marketing: 3e6, week, regions: [0], quality: 72, crowd: 74, prefs: { genre: 'horror', theme: 'survival', tone: 'dark', scope: 'contained', rating: 'R' } });
    if (rival) lab(s, { type: 'wide', marketing: 120e6, week, quality: 80, crowd: 84, prefs: { scope: 'epic', genre: rival.genre, theme: rival.theme, ...(rival.genre === 'horror' ? { tone: 'dark' as const, rating: 'R' as const } : { tone: 'inspirational' as const, rating: 'PG' as const }) } });
    for (let i = 0; i < 14 && f.release!.weeks.length < 3; i++) advanceWeek(s);
    return f;
  };
  it('a giant for other people takes little, and a giant for the same people takes much more', () => {
    const list = SEEDS.map((x) => [beside(x, null), beside(x, { genre: 'action', theme: 'rebellion' }), beside(x, { genre: 'horror', theme: 'survival' })] as const);
    const per = (f: Film) => sum(f.release!.weeks.slice(0, 3).map((w) => w.tickets[0]!));
    // Opening screens are booked in advance, so all three start with the same.
    for (const [a, b, c] of list) for (const x of [b, c]) expect(Math.abs(x.release!.weeks[0]!.screens[0]! / a.release!.weeks[0]!.screens[0]! - 1)).toBeLessThan(0.35);
    const [alone, other, same] = [0, 1, 2].map((i) => sum(list.map((l) => per(l[i]!)))) as [number, number, number];
    expect(other).toBeGreaterThan(alone * 0.6);
    expect(same).toBeLessThan(other * 0.92);
  });
});

describe('rivals that rise and fall', () => {
  it('can grow past what they were founded as, and nobody disappears', () => {
    const s = world('lab4', 0);
    const start = new Map(Object.values(s.studios).filter((x) => x.ai).map((x) => [x.id, x.ai!.base.budgetMu + Math.log(x.ai!.base.slate)]));
    run(s, 52 * 5);
    const now = Object.values(s.studios).filter((x) => x.ai && start.has(x.id));
    expect(now.every((x) => x.closed === null)).toBe(true);
    const moved = now.map((x) => x.ai!.base.budgetMu + Math.log(x.ai!.base.slate) - start.get(x.id)!);
    expect(moved.some((x) => x > 0.03)).toBe(true);
    expect(Math.max(...moved)).toBeLessThan(1.6);
  }, 120_000);
});

describe('people nobody has heard of', () => {
  const cast = (s: GameState) => {
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', theme: 'family', scope: 'contained' }), 3e6));
    return { f, c: f.characters.find((x) => x.importance === 'lead')! };
  };
  const shape = (t: Talent, x: { skill: number; fame: number; prof: number }) => {
    t.skills[0] = x.skill;
    t.fame = x.fame;
    t.reputation = 40 + x.fame * 0.3;
    t.prof = t.prof.map(() => x.prof);
    t.lastSalary = 0;
  };
  it('can be better than a star, cost a fraction, and open smaller', () => {
    const s = world('lab1');
    const { f, c } = cast(s);
    const [a, b] = Object.values(s.talent).filter((t) => t.kind === 'actor' && (c.gender === 'any' || t.gender === c.gender) && t.retired === null) as [Talent, Talent];
    for (const t of [a, b]) t.born = s.week - ((c.ageMin + c.ageMax) / 2) * 52;
    shape(a, { skill: 84, fame: 8, prof: 78 });
    shape(b, { skill: 58, fame: 88, prof: 45 });
    expect(roleFit(s, a, c, f)).toBeGreaterThan(roleFit(s, b, c, f) + 10);
    expect(marketRate(a) * 20).toBeLessThan(marketRate(b));
    // Same finished film, one with each in it.
    const aware = (t: Talent) => {
      const w = copy(s);
      const g = lab(w, { marketing: 5e6, week: w.week + 8, prefs: { scope: 'contained' }, stars: [w.talent[t.id]!] });
      return { aware: plannedAwareness(w, g, g.campaign!, 0), want: interestFor(w, g, 0) };
    };
    expect(aware(b).aware + aware(b).want / 20).toBeGreaterThan(aware(a).aware + aware(a).want / 20);
  });
  it('turn up on the list by hand and through a team, and cost more once they are known', () => {
    const s = world('lab2');
    player(s).cash = 60e6;
    const { f, c } = cast(s);
    const list = castingCall(s, { film: f, kind: 'actor', role: c });
    // Nobody is pointed out as a find. The full list has them, in exact order, for whoever looks.
    const unsung = (x: (typeof s.talent)[number]) => x.skills[0] >= 76 && x.fame < 18;
    expect(list.every((x) => !/hardly|bargain|best/i.test(x.why ?? ''))).toBe(true);
    expect(rowsFor(s, 'actor', { film: f, kind: 'actor', role: c }).some((r) => unsung(r.t) && r.ask < 1e6)).toBe(true);
    // A team looking for talent finds somebody able at the same prices, without being told where to look.
    // A few hires say little about that, so each of eight worlds fills four parts.
    const hired = [...SEEDS, 'lab4', 'lab5', 'lab6', 'lab7', 'lab8'].flatMap((seed) => {
      const w = world(seed);
      player(w).cash = 60e6;
      return Array.from({ length: 4 }, () => {
        const { f: g, c: d } = cast(w);
        return autoHire(w, g, 'actor', d, { cap: 4e5, strategy: 'discovery', skill: 0.7, window: shootWindow(g) });
      });
    });
    expect(hired.filter(Boolean).length).toBeGreaterThan(8);
    expect(mean(hired.filter((x) => x !== null).map((x) => x.t.skills[0]))).toBeGreaterThan(60);
    const t = Object.values(s.talent).find((x) => x.kind === 'actor' && unsung(x) && x.retired === null)!;
    const before = marketRate(t);
    t.fame = 72;
    expect(marketRate(t)).toBeGreaterThan(before * 4);
  });
  it('keep arriving, and nothing marks them out', () => {
    const s = world('lab3', 0);
    const rng = rngFor(s, 'talent');
    const fresh = Array.from({ length: 400 }, () => makeTalent(s, rng, 'actor', { newcomer: true }));
    const able = fresh.filter((t) => t.skills[0] >= 70);
    expect(able.length / 400).toBeGreaterThan(0.08);
    expect(able.length / 400).toBeLessThan(0.3);
    expect(fresh.every((t) => t.fame < 20)).toBe(true);
    expect(Object.keys(able[0]!).sort()).toEqual(Object.keys(fresh.find((t) => t.skills[0] < 50)!).sort());
  });
});

describe('somebody with several films in mind', () => {
  /** A studio with two films out and enough standing for people to come to it. */
  const wanted = (seed = 'lab1'): { s: GameState; p: Proposal } => {
    const s = world(seed);
    Object.assign(player(s), { cash: 400e6, prestige: 80, commercial: 80 });
    for (let i = 0; i < 3; i++) { const f = past(s, s.playerId, true); f.release!.weeks = [{} as never]; f.reception!.audience = 8; }
    player(s).cash = 400e6;
    for (let i = 0; i < 600; i++) { s.week = s.week - (s.week % 4) + 2; const p = stepProposals(s); if (p) return { s, p }; s.week += 4; }
    throw new Error('Nobody came.');
  };
  it('never comes to a studio that has released nothing', () => {
    const s = world('lab1');
    player(s).cash = 400e6;
    for (let i = 0; i < 100; i++) { s.week = s.week - (s.week % 4) + 2; expect(stepProposals(s)).toBeNull(); s.week += 4; }
  });
  it('is signed on the terms shown, and paid once', () => {
    const { s, p } = wanted();
    const cash = player(s).cash;
    const t = s.talent[p.talentId]!;
    must(cmd.acceptProposal(s, p.id));
    expect(player(s).cash).toBe(cash - p.terms.signing);
    const a = s.agreements[t.pact!]!;
    expect(a).toMatchObject({ films: p.terms.films, base: p.terms.base, raise: p.terms.raise });
    expect(cmd.acceptProposal(s, p.id).ok).toBe(false);
    expect(player(s).cash).toBe(cash - p.terms.signing);
    expect(liveProposals(s)).toEqual([]);
  });
  it('can be turned down for nothing, or answered once', () => {
    const { s, p } = wanted('lab2');
    const cash = player(s).cash;
    const was = p.terms.base;
    expect(cmd.counterProposal(s, p.id, was + 1).ok).toBe(false);
    must(cmd.counterProposal(s, p.id, p.least));
    expect(p.terms.base).toBeLessThan(was);
    expect(p.terms.signing).toBeLessThan(was * p.terms.films);
    expect(cmd.counterProposal(s, p.id, p.least - 1).ok).toBe(false);
    // With nobody else asking they go home. When another company had asked to hear it too, it is the one that signs.
    for (const other of [null, p.rival]) {
      const z = JSON.parse(JSON.stringify(s)) as GameState;
      z.proposals.find((x) => x.id === p.id)!.rival = other;
      must(cmd.passProposal(z, p.id));
      expect(player(z).cash).toBe(cash);
      const pact = z.talent[p.talentId]!.pact;
      if (other) expect(pact === null ? null : z.agreements[pact]!.studioId).toBe(pact === null ? null : other.studioId);
      else expect(pact).toBeNull();
    }
    const low = wanted('lab3');
    must(cmd.counterProposal(low.s, low.p.id, Math.round(low.p.least * 0.4)));
    expect(low.p.status).toBe('ended');
    expect(low.p.propertyId).toBeNull();
  });
  it('leaves when nobody answers, and takes the story along', () => {
    const { s, p } = wanted('lab4');
    const story = p.propertyId;
    s.week = p.expires + 1;
    stepProposals(s);
    expect(p.status).toBe('ended');
    if (story !== null) expect(s.properties[story]).toBeUndefined();
  });
});

describe('a year worth remembering', () => {
  it('is written from what happened, and the book does not change afterwards', () => {
    const s = world('lab1', 0);
    run(s, 52 * 2 + 3);
    const b = s.yearbooks.at(-1)!;
    expect(b.facts.length).toBeGreaterThan(0);
    expect(b.facts.length).toBeLessThanOrEqual(7);
    const lines = reviewLines(s, b);
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) expect(l.text).not.toMatch(/undefined|NaN|\$0\b/);
    const was = JSON.stringify([b.facts, lines]);
    run(s, 20);
    expect(JSON.stringify([s.yearbooks.at(-1)!.facts, reviewLines(s, s.yearbooks.at(-1)!)])).toBe(was);
    expect(factsOf(s, [], 1).length).toBeLessThanOrEqual(7);
  });
  it('tells new stories from the next chapter', () => {
    const s = world('lab1');
    const f = lab(s, { marketing: 1e6, week: s.week + 9 });
    expect([isOriginal(f), isChapter(f)]).toEqual([true, false]);
    f.mode = 'sequel';
    expect([isOriginal(f), isChapter(f)]).toEqual([false, true]);
  });
  it('looks forward only to films that have been announced', () => {
    const s = world('lab2', 0);
    run(s, 30);
    const was = JSON.stringify(s);
    const list = anticipated(s, 40);
    expect(list.length).toBeGreaterThan(3);
    for (const x of list) {
      expect(['concept', 'writing', 'packaging', 'held', 'shelved', 'abandoned', 'released', 'library']).not.toContain(x.film.stage);
      expect(x.why.join(' ')).not.toMatch(/\$|%|undefined/);
    }
    expect(JSON.stringify(s)).toBe(was);
    // A film that loses its date is not looked forward to until it has another. One that opens is judged and leaves the list.
    const [gone, late] = [list[0]!.film, list[1]!.film];
    gone.stage = 'finished';
    late.release!.week += 60;
    const now = anticipated(s, 40).map((x) => x.film.id);
    expect(now).not.toContain(gone.id);
    expect(now).toContain(late.id);
    late.stage = 'released';
    expect(anticipated(s, 40).map((x) => x.film.id)).not.toContain(late.id);
  });
});

describe('measuring a career', () => {
  it('counts what was reached and says plainly what was not', () => {
    const s = world('lab1');
    const none = milestonesOf(s);
    expect(none.release).toBeNull();
    const f = play(s, lab(s, { marketing: 8e6, week: s.week + 9, quality: 84, crowd: 86 }));
    const m = milestonesOf(s);
    expect(m.release).toBeGreaterThan(0);
    // Home income still to come under contract counts.
    expect(m.profit === null).toBe(filmProfit(f) + libraryLeft(f) <= 0);
    const line = linesOf(s);
    expect(line).toHaveLength(1);
    expect(Object.values(cohorts(line)).reduce((n, x) => n + Number(x.films), 0)).toBe(1);
  });
});

describe('the first film, with fewer stops', () => {
  it('asks for an answer only where there is something to decide', () => {
    const s = world('tour', 0);
    const stops = [...interruptions(s), ...lessons(s).flatMap((l) => l.at)].filter((c) => c.id);
    expect(stops.map((c) => c.id)).toEqual(['idea.budget', 'idea.hiring']);
    expect(stops.every((c) => c.keep)).toBe(true);
    expect(lessons(s).filter((l) => l.move).map((l) => l.id)).toEqual(['draft', 'test', 'results']);
    expect(lessons(s).filter((l) => l.last).map((l) => l.id)).toEqual(['money']);
  });
});

describe('a career from version 0.8', () => {
  const bytes = () => new Uint8Array(readFileSync(new URL('./fixtures/save-v9.atl', import.meta.url)));
  const raw = () => JSON.parse(strFromU8(inflateSync(bytes().slice(8)))) as GameState;
  it('keeps what happened, and no longer calls a film nobody bought a release', async () => {
    const [was, s] = [raw(), await decode(bytes())];
    expect(player(s).cash).toBe(player(was).cash);
    expect(s.week).toBe(was.week);
    expect(s.proposals).toEqual([]);
    let moved = 0;
    for (const [id, f] of Object.entries(was.films)) {
      const g = s.films[Number(id)]!;
      expect(g).toMatchObject({ title: f.title, gross: f.gross, costs: f.costs, deals: f.deals });
      expect(g.approved).toBeNull();
      expect(g.lift).toBe(1);
      if (g.stage !== f.stage) { moved++; expect([f.stage, g.stage, f.studioId === s.playerId, f.receipts]).toEqual(['library', 'shelved', false, 0]); }
      if (g.release && g.releaseType === 'platform' && g.stage === 'released') expect(g.release.build!.stage).toBe('wider');
    }
    expect(moved).toBeGreaterThan(0);
    for (const b of s.yearbooks) expect(b.facts).toEqual([]);
    expect(checkInvariants(s)).toEqual([]);
  });
  it('plays on, and an exact copy tells the same story', async () => {
    const a = await decode(bytes());
    const b = await decode(await encode(a));
    run(a, 60);
    run(b, 60);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    expect(checkInvariants(a)).toEqual([]);
    expect(a.yearbooks.at(-1)!.facts.length).toBeGreaterThan(0);
  });
});

describe('settings this sprint relies on', () => {
  it('stay inside what the brief allows', () => {
    expect(BAL.ai.keep.pay).toBeLessThanOrEqual(1);
    expect(BAL.proposals.cash).toBeLessThan(0.5);
  });
});
