import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BAL } from '../src/engine/config/balance';
import { DIGITAL_BUYERS } from '../src/engine/config/digital';
import { GENRES } from '../src/engine/config/genres';
import { REGIONS } from '../src/engine/config/regions';
import * as cmd from '../src/engine/commands';
import { player, rngFor, sum } from '../src/engine/core';
import { newGame } from '../src/engine/game';
import { generateConcept } from '../src/engine/gen/concept';
import { personName } from '../src/engine/gen/names';
import { franchiseTitle } from '../src/engine/gen/titles';
import { SCHEMA } from '../src/engine/gen/world';
import { awardRecords, honoursOf } from '../src/engine/insight/records';
import { predictions } from '../src/engine/insight/trades';
import { openingReport, results, studioWeek } from '../src/engine/insight/weekly';
import { dealFor } from '../src/engine/systems/marketing';
import { directionLean } from '../src/engine/systems/direction';
import { offerWindow, premiereOffers } from '../src/engine/systems/digital';
import { foundFranchise, modesFor, rebootBlock } from '../src/engine/systems/franchise';
import { lateBids, unsold } from '../src/engine/systems/late';
import { carry, resonance, solidity, turnout } from '../src/engine/systems/response';
import { runScreening } from '../src/engine/systems/screening';
import { seriesStatus } from '../src/engine/systems/series';
import type { Film, GameState } from '../src/engine/types';
import { decode, encode } from '../src/persistence/codec';
import { checkInvariants } from '../src/sim/invariants';
import { lessons } from '../src/ui/tour';
import { byFame, compare, copy, gross, lab, must, play, run, total, world } from './helpers';

const clean = (s: GameState) => expect(checkInvariants(s)).toEqual([]);
/** The nth-from-top share of a list. */
const at = (list: number[], p: number) => list.slice().sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * p))]!;

describe('how the public takes to a film', () => {
  it('is decided by the film and its weeks, never by a roll on the final gross', () => {
    const s = world('r4');
    const f = lab(s, { quality: 70, marketing: 20e6, week: s.week + 6 });
    // The same film asked twice gives the same answer, and asking changes nothing.
    const was = JSON.stringify(s);
    expect([resonance(s, f), turnout(s, f, 0), carry(s, f)]).toEqual([resonance(s, f), turnout(s, f, 0), carry(s, f)]);
    expect(JSON.stringify(s)).toBe(was);
    play(s, f);
    for (const w of f.release!.weeks) for (let r = 0; r < REGIONS.length; r++) {
      expect(w.gross[r]!).toBeCloseTo(w.tickets[r]! * REGIONS[r]!.ticketPrice, -1);
      expect(w.tickets[r]!).toBeLessThanOrEqual(w.screens[r]! * 7 * BAL.exhibition.maxTicketsPerDay + 1);
    }
    expect(sum(f.release!.weeks.map((w) => sum(w.gross)))).toBeCloseTo(gross(f), -2);
  });
  it('protects good work from the worst draws and takes nothing off the best ones', () => {
    const s = world('r4');
    const f = lab(s, { quality: 50, marketing: 20e6, week: s.week + 6 });
    const good = { ...f, craft: { ...f.craft!, total: 84, crowd: 84 } } as Film;
    expect(solidity(good)).toBeGreaterThan(solidity(f));
    let [worse, better] = [0, 0];
    for (let id = 1; id < 400; id++) {
      const [a, b] = [resonance(s, { ...f, id }), resonance(s, { ...good, id })];
      if (a < -0.01) { expect(b).toBeGreaterThan(a); worse++; } else if (a > 0.01) { expect(b).toBeCloseTo(a, 9); better++; }
    }
    expect(worse).toBeGreaterThan(100);
    expect(better).toBeGreaterThan(100);
  });
  it('gives nothing to carry to a film people did not like', () => {
    const s = world('r4');
    const f = lab(s, { quality: 40, marketing: 20e6, week: s.week + 6 });
    f.reception!.audience = 4.4;
    expect(carry(s, f)).toBe(0);
  });
  it('holds a loved film up and lets a disliked one fall', () => {
    const pairs = compare((s) => ({ quality: 82, marketing: 8e6, week: s.week + 8 }), (s) => ({ quality: 42, marketing: 8e6, week: s.week + 8 }));
    const multiple = (f: Film) => gross(f) / sum(f.release!.weeks[0]!.gross);
    expect(total(pairs, 'a', multiple)).toBeGreaterThan(total(pairs, 'b', multiple) * 1.4);
    expect(total(pairs, 'a', (f) => f.release!.weeks.length)).toBeGreaterThan(total(pairs, 'b', (f) => f.release!.weeks.length));
  });
  it('comes out the same after saving and loading halfway through a run', async () => {
    const s = world('r5');
    const f = lab(s, { quality: 78, marketing: 12e6, week: s.week + 4 });
    run(s, 7);
    const back = await decode(await encode(s));
    run(s, 8);
    run(back, 8);
    expect(JSON.stringify(back.films[f.id])).toBe(JSON.stringify(s.films[f.id]));
  });
  it('spreads outcomes widely at every level of craft, with a better floor for better work', () => {
    const run1 = (q: number) => {
      const out: number[] = [];
      for (const seed of ['lab1', 'lab2']) {
        const s = world(seed);
        const films = Array.from({ length: 14 }, (_, i) => lab(s, { quality: q, marketing: 9e6, week: s.week + 5 + i, prefs: { genre: GENRES[i % 7]!, scope: 'contained' } }));
        run(s, 50);
        for (const f of films) out.push(gross(f));
      }
      return out;
    };
    const [weak, strong] = [run1(52), run1(80)];
    expect(at(strong, 0.9) / at(strong, 0.1)).toBeGreaterThan(4);
    expect(at(strong, 0.1)).toBeGreaterThan(at(weak, 0.1));
    expect(at(strong, 0.5)).toBeGreaterThan(at(weak, 0.5) * 1.5);
    // Being good is not a promise.
    expect(at(strong, 0.1)).toBeLessThan(9e6);
  }, 60_000);
});

describe('distributors after opening', () => {
  const partly = (seed: string) => {
    const s = world(seed);
    const f = lab(s, { quality: 88, critics: 95, marketing: 9e6, week: s.week + 2, regions: [0] });
    f.modes.release = 'manual';
    return { s, f };
  };
  it('ask for places a hit has not opened, sell each place once, and open it there', () => {
    let found = false;
    for (const seed of ['late1', 'late2', 'late3', 'late4']) {
      const { s, f } = partly(seed);
      for (let i = 0; i < 12 && !s.distributionOffers.some((o) => o.filmId === f.id); i++) run(s, 1);
      const offers = s.distributionOffers.filter((o) => o.filmId === f.id && o.status === 'open');
      if (!offers.length) continue;
      found = true;
      for (const o of offers) for (const r of o.terms.regions) expect(unsold(f)).toContain(r);
      const o = offers[0]!;
      must(cmd.takeDistribution(s, o.id));
      for (const r of o.terms.regions) {
        expect(dealFor(f, r)?.distributorId).toBe(o.distributorId);
        expect(unsold(f)).not.toContain(r);
      }
      const was = f.gross.slice();
      run(s, 4);
      expect(sum(o.terms.regions.map((r) => f.gross[r]! - was[r]!))).toBeGreaterThan(0);
      clean(s);
    }
    expect(found).toBe(true);
  });
  it('do not chase a film nobody is going to', () => {
    const s = world('late1');
    const f = lab(s, { quality: 38, critics: 20, marketing: 5e6, week: s.week + 2, regions: [0] });
    for (let i = 0; i < 10; i++) {
      run(s, 1);
      expect(f.release!.late).toBe(0);
      if (f.stage === 'released') expect(lateBids(copy(s), f)).toEqual([]);
    }
  });
});

describe('digital services', () => {
  it('want different films and pay different prices', () => {
    const s = world('dig');
    const horror = lab(s, { quality: 66, marketing: 1e6, week: s.week + 20, prefs: { genre: 'horror', theme: 'supernatural' } });
    const best = premiereOffers(s, horror);
    expect(new Set(best.map((o) => o.price)).size).toBe(best.length);
    // Which services still have room this year differs from world to world.
    const tops = new Set(['dig', 'dig2', 'dig3'].flatMap((seed) => { const w = world(seed); const h = lab(w, { quality: 66, marketing: 1e6, week: w.week + 20, prefs: { genre: 'horror', theme: 'supernatural' } }); return GENRES.map((genre) => premiereOffers(w, { ...h, genre })[0]?.buyer); }));
    expect(tops.size).toBeGreaterThan(1);
  });
  it('buy one window after a run, out of the library rather than on top of it', () => {
    const s = world('dig');
    // Services buy films that did well in theatres. One loved film can fall short of that, so it plays them until one has.
    let f = play(s, lab(s, { quality: 84, critics: 90, marketing: 25e6, week: s.week + 6 }));
    for (let i = 0; i < 15 && gross(f) < BAL.ancillary.window.gross; i++) f = play(s, lab(s, { quality: 84, critics: 90, marketing: 25e6, week: s.week + 6 }));
    let offers = s.digitalOffers.filter((o) => o.filmId === f.id);
    if (!offers.length) { offerWindow(s, f); offers = s.digitalOffers.filter((o) => o.filmId === f.id); }
    expect(offers.length).toBeGreaterThan(0);
    const o = offers[0]!;
    const [lib, cash] = [f.library!.total, player(s).cash];
    const price = must(cmd.takeWindow(s, o.id));
    expect(f.library!.total).toBeLessThan(lib);
    expect(player(s).cash).toBeGreaterThan(cash);
    expect(f.window).toMatchObject({ buyer: o.buyer, price });
    expect(s.digitalOffers.some((x) => x.filmId === f.id)).toBe(false);
    offerWindow(s, f);
    expect(s.digitalOffers.some((x) => x.filmId === f.id)).toBe(false);
    expect(cmd.takeWindow(s, o.id).ok).toBe(false);
    clean(s);
  });
  it('pay about what the window replaces', () => {
    // Two keen services can push one price well past the middle, so one world says little.
    const ratio = Array.from({ length: 16 }, (_, k) => {
      const s = world(`dig${k}`, 1);
      let f = play(s, lab(s, { quality: 84, critics: 90, marketing: 25e6, week: s.week + 6 }));
      for (let i = 0; i < 15 && gross(f) < BAL.ancillary.window.gross; i++) f = play(s, lab(s, { quality: 84, critics: 90, marketing: 25e6, week: s.week + 6 }));
      if (!s.digitalOffers.some((o) => o.filmId === f.id)) offerWindow(s, f);
      const lib = f.library!.total;
      const price = must(cmd.takeWindow(s, s.digitalOffers.find((o) => o.filmId === f.id)!.id));
      return price / (lib - f.library!.total);
    }).sort((a, b) => a - b);
    expect(ratio[8]).toBeGreaterThan(0.6);
    expect(ratio[8]).toBeLessThan(1.4);
  });
  it('are nobody\'s idea of a hit: a bad film gets no window', () => {
    const s = world('dig');
    const f = play(s, lab(s, { quality: 34, critics: 12, marketing: 1e6, week: s.week + 6 }));
    expect(s.digitalOffers.filter((o) => o.filmId === f.id)).toEqual([]);
    expect(DIGITAL_BUYERS.length).toBeGreaterThan(3);
  });
});

describe('opening weekend', () => {
  it('is handed over once, with the same numbers as the books', async () => {
    const s = world('open');
    const f = lab(s, { quality: 72, marketing: 14e6, week: s.week + 2 });
    run(s, 2);
    const told = (x: typeof s) => results(x, 0, x.week - 1).filter((y) => y.kind === 'opening').map((y) => y.filmId);
    expect(told(s)).toEqual([]);
    run(s, 1);
    expect(told(s)).toEqual([f.id]);
    const r = openingReport(s, f)!;
    expect(sum(r.days!)).toBeCloseTo(r.weekend, 0);
    expect(r.worldwide).toBeCloseTo(gross(f), 0);
    expect(sum(r.places.map((p) => p.gross))).toBeCloseTo(r.worldwide, 0);
    expect(r.marks).toContain('Your first film in theatres.');
    const back = await decode(await encode(s));
    expect(told(back)).toEqual([f.id]);
    run(back, 5);
    expect(told(back)).toEqual([f.id]);
    expect(openingReport(back, back.films[f.id]!)!.worldwide).toBeCloseTo(r.worldwide, 0);
  });
  it('adds the studio\'s week up from its films', () => {
    const s = world('open');
    const a = lab(s, { quality: 72, marketing: 14e6, week: s.week + 2 });
    const b = lab(s, { quality: 60, marketing: 6e6, week: s.week + 2 });
    run(s, 4);
    const w = studioWeek(s);
    expect(w.gross).toBeCloseTo(sum([a, b].map((f) => sum(f.release!.weeks.find((x) => x.week === s.week - 1)!.gross))), 0);
  });
});

describe('creative choices', () => {
  const shoot = (s: GameState) => {
    const f = lab(s, { quality: 58, marketing: 1e6, week: s.week + 40 });
    f.stage = 'post';
    f.weeksLeft = 4;
    f.screened = null;
    f.release = null;
    f.campaign = null;
    return f;
  };
  it('directions pull in different ways, and none is better at everything', () => {
    const s = world('dir');
    const f = lab(s, { quality: 60, marketing: 1e6, week: s.week + 40 });
    const lean = (d: Film['direction']) => directionLean(s, { ...f, direction: d });
    const [plain, art, sale] = [lean('balanced'), lean('artistic'), lean('commercial')];
    expect(art).not.toEqual(sale);
    expect(Object.values(plain).filter((x) => typeof x === 'number' && x !== 0 && x !== 1)).toEqual([]);
    f.stage = 'shooting';
    expect(cmd.setDirection(s, f.id, 'artistic').ok).toBe(false);
  });
  it('a test screening is private, costs what it says, and cannot be repeated', () => {
    const s = world('dir');
    const f = shoot(s);
    f.modes.production = 'manual';
    const cash = player(s).cash;
    must(cmd.bookTest(s, f.id));
    expect(cash - player(s).cash).toBe(f.test!.cost);
    expect(cmd.bookTest(s, f.id).ok).toBe(false);
    const [buzz, news] = [f.awareness.slice(), s.news.length];
    runScreening(s, f);
    expect(f.awareness).toEqual(buzz);
    expect(s.news.length).toBe(news);
    const d = s.decisions.find((x) => x.filmId === f.id && x.kind === 'test')!;
    expect(d.options.map((o) => o.id)).toEqual(['keep', 'recut', 'reshoot']);
    // Words, not a forecast.
    for (const n of f.test!.notes) expect(n.text).not.toMatch(/[\d$%]/);
    const left = f.weeksLeft;
    must(cmd.decide(s, d.id, 'reshoot'));
    expect(f.weeksLeft).toBe(left + 3);
    expect(f.test!.fix).toBe('reshoot');
  });
});

describe('franchises', () => {
  it('want more after a wait and less right after a film, for everyone', () => {
    const s = world('fr');
    const f = play(s, lab(s, { quality: 82, marketing: 40e6, week: s.week + 6, prefs: { genre: 'action', theme: 'heist' } }));
    const fr = foundFranchise(s, f);
    const start = fr.hunger;
    run(s, 104);
    expect(fr.hunger).toBeGreaterThan(start);
    const w = seriesStatus(s, fr);
    expect(`${w.word} ${w.note}`).not.toMatch(/\d/);
    expect(modesFor(s, fr)).toContain('sequel');
    expect(modesFor(s, fr)).not.toContain('reboot');
    fr.lastRelease = s.week - BAL.franchise.rebootYears * 52;
    expect(rebootBlock(s, fr)).toBeNull();
    expect(modesFor(s, fr)).toContain('reboot');
  });
});

describe('awards', () => {
  it('add up between the ceremony, the film, the person and the record book', () => {
    const s = world('aw', 3);
    const wins = s.awards.flatMap((r) => r.categories.filter((c) => c.winner >= 0).map((c) => ({ r, c, n: c.nominees[c.winner]! })));
    expect(wins.length).toBeGreaterThan(10);
    for (const { r, c, n } of wins) {
      const same = (h: { show: string; year: number; category: string; won: boolean }) => h.won && h.show === r.show && h.year === r.year && h.category === c.name;
      expect(honoursOf(s, { filmId: n.filmId }).filter(same).length).toBeGreaterThanOrEqual(1);
      if (n.talentId !== null) expect(honoursOf(s, { talentId: n.talentId }).filter(same)).toHaveLength(1);
    }
    for (const x of awardRecords(s)) expect(x.filmId !== undefined || x.talentId !== undefined || x.studioId !== undefined).toBe(true);
  });
  it('are guessed at only from films that have opened', () => {
    const s = world('aw', 3);
    run(s, 30);
    const p = predictions(s)!;
    for (const r of p.races) for (const x of r.picks) expect(['released', 'library']).toContain(x.film.stage);
  });
});

describe('the first film', () => {
  const start = () => {
    const s = newGame({ seed: 'tour', studioName: 'T', color: '#2f43c4', mark: 0, difficulty: 'normal' });
    must(cmd.setSettings(s, { tour: { state: 'on', filmId: null, seen: [] } }));
    return s;
  };
  const now = (s: GameState) => lessons(s).find((l) => !l.done)?.id;
  it('is guided only when the founder asked for it, and nothing else about the start differs', () => {
    // Since 0.10 the choice is made on the page where a studio is founded, so there is no offer to answer inside the game.
    const found = (guided: boolean) => newGame({ seed: 'tour', studioName: 'T', color: '#2f43c4', mark: 0, difficulty: 'normal', guided });
    const [a, b] = [found(true), found(false)];
    expect([a.settings.tour.state, b.settings.tour.state]).toEqual(['on', 'off']);
    a.settings.tour = b.settings.tour;
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
  it('moves on when the thing has happened, not when a button was pressed', () => {
    const s = start();
    expect(now(s)).toBe('idea');
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'horror', scope: 'contained' }), 1.5e6));
    expect(now(s)).toBe('writer');
    f.stage = 'writing';
    expect(now(s)).toBe('clock');
    f.stage = 'packaging';
    expect(now(s)).toBe('draft');
    // Hiring first is another way of having read it.
    f.directorId = Object.values(s.talent).find((t) => t.kind === 'director')!.id;
    expect(now(s)).toBe('cast');
  });
  it('picks another film up when the first is given up, and starts over when there is none', () => {
    const s = start();
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'horror', scope: 'contained' }), 1.5e6));
    must(cmd.setSettings(s, { tour: { state: 'on', filmId: f.id, seen: [] } }));
    must(cmd.abandon(s, f.id));
    expect(now(s)).toBe('idea');
    must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained' }), 1.5e6));
    expect(now(s)).toBe('writer');
  });
  it('ends for a film that never plays in a theatre', () => {
    const s = start();
    const f = lab(s, { quality: 66, marketing: 1e6, week: s.week + 20 });
    f.stage = 'finished';
    f.release = null;
    f.campaign = null;
    f.screened = s.week;
    s.settings.tour.seen = ['draft', 'test'];
    must(cmd.sellDigital(s, f.id));
    expect(now(s)).toBe('money');
  });
});

describe('names and titles', () => {
  it('stay distinct over thousands of films, and are built the way each genre builds them', () => {
    const s = world('names', 0);
    s.usedTitles = {};
    const rng = rngFor(s, 'names');
    const by: Record<string, string[]> = {};
    for (let i = 0; i < 5000; i++) {
      const c = generateConcept(s, rng, { genre: GENRES[i % 8]!, blend: true });
      (by[c.genre] ??= []).push(c.title);
      expect(c.title).not.toMatch(/\{|\}|undefined|\ba [AEIO]|[Tt]he [Tt]he /);
      expect(c.title.length).toBeLessThanOrEqual(40);
    }
    const all = Object.values(by).flat();
    expect(new Set(all).size).toBe(all.length);
    expect(all.filter((t) => / \d+$/.test(t)).length / all.length).toBeLessThan(0.02);
    const share = (g: string, re: RegExp) => by[g]!.filter((t) => re.test(t)).length / by[g]!.length;
    expect(share('documentary', /Story$|History$|Tapes$|Files$|^Inside|^Finding|^Searching|Truth/)).toBeGreaterThan(share('action', /Story$|History$|Tapes$|Files$|^Inside|^Finding|^Searching|Truth/) * 5);
    expect(share('comedy', /[?]$|Trouble|Club|How to|Meet the/)).toBeGreaterThan(share('drama', /[?]$|Trouble|Club|How to|Meet the/) * 3);
  }, 30_000);
  it('come from where people come from', () => {
    const s = world('names', 0);
    const names = (region: string) => new Set(Array.from({ length: 300 }, () => personName(rngFor(s, 'names'), 'f', {}, region).split(' ')[1]!));
    const [east, latin] = [names('ea'), names('la')];
    expect([...east].filter((x) => latin.has(x)).length).toBeLessThan(east.size * 0.4);
  });
  it('do not put a figure after a figure', () => {
    const s = world('names', 0);
    for (let i = 0; i < 60; i++) expect(franchiseTitle(rngFor(s, 'names'), 'Two Nights in Apartment 4C', 'sequel', 1, 'Gabe', {}, 'scifi')).not.toMatch(/4C (\d|[IVX]+$)/);
  });
});

describe('saves from the last version', () => {
  const file = readFileSync('tests/fixtures/save-v5.atl');
  const open = () => decode(new Uint8Array(file));
  it('open with everything they had', async () => {
    const s = await open();
    expect(s.schema).toBe(SCHEMA);
    expect([player(s).name, s.week, player(s).cash]).toEqual(['Paper Lantern', 252, 7918797]);
    expect(Object.values(s.films).filter((f) => f.studioId === s.playerId)).toHaveLength(20);
    expect(Object.values(s.franchises).filter((f) => f.ownerId === s.playerId)).toHaveLength(1);
    // Nobody who has already made films is given lessons, and nothing old is announced as new.
    expect(s.settings.tour.state).toBe('off');
    expect(s.settings).not.toHaveProperty('guide');
    expect(s.inbox).toEqual([]);
    expect(s).not.toHaveProperty('openings');
    clean(s);
  });
  it('open the same way twice and play on', async () => {
    const [a, b] = [await open(), await open()];
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    run(a, 40);
    run(b, 40);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    clean(a);
    expect(byFame(a, 1).length).toBeGreaterThan(50);
  });
});
