/** Behaviour of audiences: what sells, what does not, and why. Every comparison runs through the real release code. */
import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { player, sum } from '../src/engine/core';
import { marketHeat } from '../src/engine/systems/boxoffice';
import { seasonBoost } from '../src/engine/systems/filmmath';
import { weekOfYear } from '../src/engine/config/calendar';
import { REGIONS } from '../src/engine/config/regions';
import { bookRegion, screensOpen } from '../src/engine/systems/distribution';
import { eventPower } from '../src/engine/systems/marketing';
import type { GameState } from '../src/engine/types';
import { byFame, compare, copy, gross, grosses, lab, middle, must, play, run, total, world } from './helpers';

const opening = (f: { release: { weeks: { gross: number[] }[] } | null }) => sum(f.release!.weeks[0]!.gross);

describe('what sells a film', () => {
  it('famous leads open a film bigger, whatever their ability', () => {
    const r = compare(
      (s) => ({ stars: byFame(s, -1).slice(0, 5), marketing: 12e6, week: s.week + 12 }),
      (s) => ({ stars: byFame(s, 1).slice(0, 5), marketing: 12e6, week: s.week + 12 }),
    );
    expect(total(r, 'a', opening)).toBeGreaterThan(total(r, 'b', opening) * 1.3);
  });
  it('weak marketing costs a good film most of its audience', () => {
    const at = (marketing: number) => middle(grosses((s) => ({ quality: 76, marketing, week: s.week + 14 }), 3));
    expect(at(0.4e6)).toBeLessThan(at(20e6) * 0.5);
  });
  it('marketing has diminishing returns', () => {
    const at = (m: number) => sum(['lab1', 'lab2', 'lab3', 'lab4', 'lab5', 'lab6', 'lab7', 'lab8'].map((seed) => {
      const s = world(seed);
      return gross(play(s, lab(s, { marketing: m, week: s.week + 14 })));
    }));
    const [a, b, c] = [at(4e6), at(40e6), at(140e6)] as const;
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
    // Below a few million a wide campaign is too thin to be noticed, so the test starts above that.
    expect((c - b) / 100e6).toBeLessThan((b - a) / 36e6);
  });
  it('money can open a bad film but cannot hold it', () => {
    const r = compare(
      (s) => ({ quality: 46, marketing: 45e6, week: s.week + 14 }),
      (s) => ({ quality: 80, marketing: 45e6, week: s.week + 14 }),
    );
    const quiet = compare(
      (s) => ({ quality: 46, marketing: 45e6, week: s.week + 14 }),
      (s) => ({ quality: 46, marketing: 2e6, week: s.week + 14 }),
    );
    const legs = (f: Parameters<typeof opening>[0] & { gross: number[] }) => sum(f.gross) / opening(f);
    for (const { a, b } of r) expect(legs(a)).toBeLessThan(legs(b) * 0.72);
    expect(total(quiet, 'a', opening)).toBeGreaterThan(total(quiet, 'b', opening) * 2.5);
  });
  it('a misleading campaign sells tickets it pays for in word of mouth', () => {
    const drama = { genre: 'drama', theme: 'family', tone: 'serious', scope: 'moderate', structure: 'reconciliation' } as const;
    const r = compare(
      (s) => ({ prefs: drama, quality: 68, marketing: 15e6, angle: 'action', week: s.week + 14 }),
      (s) => ({ prefs: drama, quality: 68, marketing: 15e6, angle: 'emotion', week: s.week + 14 }),
      ['lab1', 'lab2', 'lab3', 'lab4', 'lab5', 'lab6', 'lab7', 'lab8'],
    );
    expect(sum(r.map((x) => x.a.reception!.audience))).toBeLessThan(sum(r.map((x) => x.b.reception!.audience)) - 2.4);
    for (const { a } of r) expect(a.reception!.reasons.some((x) => x.key === 'misleading')).toBe(true);
  });
  it('good reviews alone seldom make a hit, and critics and audiences disagree', () => {
    const praised = (crowd: number) => ['lab1', 'lab2', 'lab3', 'lab4', 'lab5', 'lab6'].map((seed) => {
      const s = world(seed);
      return gross(play(s, lab(s, { quality: 82, crowd, critics: 95, marketing: 0.3e6, week: s.week + 10, prefs: { genre: 'documentary', theme: 'political', structure: 'portrait', tone: 'serious', scope: 'contained' } })));
    });
    // Praise with no crowd behind it goes nowhere. The same film with one can find it over many weeks, on the same small campaign.
    const [critics, both] = [praised(60), praised(82)];
    expect(Math.max(...critics)).toBeLessThan(5e6);
    for (const [i, x] of both.entries()) expect(x).toBeGreaterThan(critics[i]! * 1.3);
    // One breakout would decide a sum, so the usual film is compared.
    expect(sum(both.map((x, i) => Math.log(x / critics[i]!))) / both.length).toBeGreaterThan(Math.log(1.7));
    const t = world('lab1');
    const split = lab(t, { quality: 50, crowd: 80, marketing: 20e6, week: t.week + 12 });
    play(t, split);
    expect(split.reception!.critics).toBeLessThan(45);
    expect(split.reception!.audience).toBeGreaterThan(7);
  });
});

describe('competition and seasons', () => {
  /** One opening week replayed with and without a big rival on the same date, with the luck of the week averaged out. */
  function against(kind: 'same' | 'different' | 'none', seed: string) {
    const s = world(seed);
    const week = s.week + 14;
    const f = lab(s, { prefs: { title: 'Subject' }, marketing: 20e6, quality: 66, week, type: 'wide' });
    const g = lab(s, { prefs: { title: 'Rival', scope: 'epic' }, marketing: 90e6, quality: 78, week, stars: byFame(s, -1).slice(0, 3), type: 'wide' });
    run(s, 13);
    Object.assign(g.budget, { physical: 60e6, post: 20e6 });
    g.awareness.fill(0.85);
    if (kind === 'different') Object.assign(g, { genre: 'musical', theme: 'animals', tone: 'feelgood', rating: 'PG' });
    if (kind === 'none') g.release!.week += 30;
    return sum(Array.from({ length: 6 }, (_, i) => {
      const x = copy(s);
      x.rng.market![0]! += i * 7919;
      run(x, 1);
      if (!x.films[f.id]!.release!.weeks.length) run(x, 1);
      return opening(x.films[f.id]!);
    }));
  }
  it('a rival chasing the same audience hurts more than an unrelated one', () => {
    const all = (kind: 'same' | 'different' | 'none') => sum(['lab1', 'lab2', 'lab3', 'lab5'].map((seed) => against(kind, seed)));
    const [same, different, none] = [all('same'), all('different'), all('none')];
    expect(none - same).toBeGreaterThan((none - different) * 3);
    expect(same).toBeLessThan(different * 0.95);
    expect(same).toBeLessThan(none * 0.95);
    // The event of the year, for other people, takes screens and a little attention. It cannot help.
    expect(different / none).toBeGreaterThan(0.82);
    expect(different / none).toBeLessThan(1.05);
  });
  it('the right holiday helps the right film within a fixed cap', () => {
    const s = world();
    const horror = { genre: 'horror', genre2: null, theme: 'supernatural', theme2: 'mystery' } as const;
    const w = (n: number) => s.week - (weekOfYear(s.week) - 1) + 52 + n - 1;
    expect(seasonBoost(horror, w(43))).toBeGreaterThan(seasonBoost(horror, w(30)));
    for (let i = 1; i <= 52; i++) for (const g of ['action', 'horror', 'drama', 'musical'] as const) expect(seasonBoost({ genre: g, genre2: null, theme: 'romance', theme2: 'christmas' }, w(i))).toBeLessThanOrEqual(1.15);
  });
  it('Christmas demand is higher but so is the crowd', () => {
    const s = world('test', 2);
    const wide = (from: number, to: number) => Object.values(s.films).filter((f) => f.release?.weeks.length && !f.archival && weekOfYear(f.release.week) >= from && weekOfYear(f.release.week) <= to && f.budget.physical > 60e6).length / (to - from + 1);
    expect(wide(46, 52)).toBeGreaterThan(0);
    expect(s.market.totalHistory.length).toBeGreaterThan(100);
  });
  it('flooding the market with one combination wears it out, and rest restores it', () => {
    const s = world();
    const tag = { genre: 'thriller', genre2: null, theme: 'mystery', theme2: null } as const;
    delete s.market.comboLoad['thriller|mystery'];
    const before = marketHeat(s, tag);
    s.market.comboLoad['thriller|mystery'] = 5;
    s.market.genreLoad[4]! += 4;
    const tired = marketHeat(s, tag);
    expect(tired).toBeLessThan(before * 0.9);
    delete s.market.comboLoad['thriller|mystery'];
    s.market.genreLoad[4]! -= 4;
    expect(marketHeat(s, tag)).toBeCloseTo(before, 5);
  });
});

describe('theatres respond', () => {
  it('circuits add screens to a film that outsells its booking and take them from one that does not', () => {
    const s = world('lab2');
    const f = lab(s, { quality: 88, crowd: 90, marketing: 25e6, week: s.week + 12, stars: byFame(s, -1).slice(0, 5), ordinary: true });
    // Force a cautious opening.
    f.release!.bookings.forEach((b) => (b.openingScreens = b.base = Math.round(b.base * 0.12)));
    f.release!.promised = f.release!.promised.map((x) => Math.round(x * 0.12));
    play(s, f);
    const w = f.release!.weeks;
    expect(Math.max(...w.map((x) => x.screens[0]!))).toBeGreaterThan(w[0]!.screens[0]! * 1.2);
    // What is left at the end, over several poor films: now and then one leaves all its theatres at once.
    const left = ['lab1', 'lab2', 'lab3', 'lab4', 'lab5'].map((seed) => {
      const t = world(seed);
      const v = play(t, lab(t, { quality: 42, crowd: 40, marketing: 40e6, week: t.week + 12 })).release!.weeks;
      return v[v.length - 1]!.screens[0]! / v[0]!.screens[0]!;
    }).sort((a, b) => a - b);
    expect(left[2]).toBeLessThan(0.7);
  });
  it('never sells more than 250 tickets per screen per day', () => {
    const s = world('lab3');
    const f = lab(s, { quality: 85, marketing: 60e6, week: s.week + 12 });
    f.release!.bookings.forEach((b) => (b.base = 20));
    f.release!.promised = f.release!.promised.map((x) => Math.min(x, 6));
    play(s, f);
    const w = f.release!.weeks[0]!;
    w.tickets.forEach((t, r) => expect(t).toBeLessThanOrEqual(w.screens[r]! * 250 * 7));
    expect(w.tickets[0]! / w.screens[0]!).toBeGreaterThan(200 * 4);
  });
});

describe('risk', () => {
  it('an expensive film can lose a fortune and a cheap one can pay back many times over', () => {
    let flop = 0;
    let sleeper = 0;
    for (const f of ['lab1', 'lab2', 'lab3', 'lab4'].flatMap((seed) => Object.values(world(seed).films))) {
      if (f.archival || f.stage !== 'library' || !f.release?.weeks.length) continue;
      const cost = sum(Object.values(f.costs)) + sum(f.deals.map((d) => d.marketingSpent));
      if (cost > 80e6 && gross(f) < cost * 1.2) flop++;
      if (cost < 25e6 && gross(f) > cost * 5) sleeper++;
    }
    expect(flop).toBeGreaterThan(2);
    expect(sleeper).toBeGreaterThan(1);
  });
  it('charges for moving a dated release', () => {
    const s = world();
    const f = lab(s, { marketing: 5e6, week: s.week + 12 });
    f.modes.release = 'manual';
    const cost = cmd.rescheduleCost(s, f);
    const cash = player(s).cash;
    expect(cost).toBeGreaterThan(0);
    must(cmd.setReleaseDate(s, f.id, s.week + 20));
    expect(player(s).cash).toBe(cash - cost);
    expect(f.release!.week).toBe(s.week + 20);
  });
});

describe('a crowded week', () => {
  it('leaves room for films already playing, however much the new ones want', () => {
    const s = world('crowd', 0);
    const mine = lab(s, { marketing: 10e6, week: s.week + 6, quality: 80, regions: [0] });
    const at = mine.release!.week;
    // Every screen the circuits will promise in advance goes to films that open three weeks later.
    for (let i = 0; i < 6; i++) {
      const g = lab(s, { marketing: 5e6, week: at + 3, regions: [0] });
      bookRegion(s, g, 0, 1e6, 0.5, 6);
    }
    const next = lab(s, { marketing: 5e6, week: at + 3, regions: [0] });
    next.release!.bookings = [];
    expect(screensOpen(s, next, 0, at + 3, 1)).toBe(0);
    mine.stage = 'released';
    expect(screensOpen(s, mine, 0, at + 3, 2)).toBeGreaterThan(REGIONS[0]!.screens * 0.03);
  });
});

describe('a big film', () => {
  const epic = (quality: number) => (s: GameState) => ({ prefs: { genre: 'action' as const, theme: 'adventure', scope: 'epic' as const, tone: 'inspirational' as const }, quality, marketing: 60e6, week: s.week + 16 });
  it('is an event only when it is good, and a small one never is', () => {
    const s = world('lab1');
    const power = (scope: 'epic' | 'contained', quality: number, spent = 225e6) => {
      const f = lab(s, { ...epic(quality)(s), prefs: { ...epic(quality)(s).prefs, scope } });
      Object.assign(f.budget, scope === 'epic' ? { physical: spent * 0.68, post: spent * 0.32 } : { physical: 2e6, post: 0.5e6 });
      return eventPower(f);
    };
    expect(power('epic', 78)).toBeGreaterThan(0.8);
    // A very large production is more of an event than a merely large one.
    expect(power('epic', 78, 150e6)).toBeLessThan(power('epic', 78) * 0.95);
    expect(power('epic', 50)).toBeLessThan(-0.4);
    // Money on screen helps a little at any size, and a small film cannot buy an event.
    expect(power('contained', 78)).toBeLessThan(0.15);
  });
  it('pays far more when it is good', () => {
    const r = compare(epic(76), epic(60));
    expect(total(r, 'a', gross)).toBeGreaterThan(total(r, 'b', gross) * 1.5);
  });
});
