import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { CALIBRATION_VERSION, CROSSWALK, publicMix, PUBLIC_GENRES } from '../src/engine/config/calibration';
import { DIGITAL_BUYERS } from '../src/engine/config/digital';
import { GENRES } from '../src/engine/config/genres';
import { FOCUS_IDS, REVISIONS } from '../src/engine/config/revisions';
import { calendarYear, filmProfit, isOut, outWeek, player, rngFor, sum } from '../src/engine/core';
import { advanceTo } from '../src/engine/advance';
import { CROWDS, crowdTier, past, readMarket, TIERS, tierWord } from '../src/engine/insight/intel';
import { discoveries } from '../src/engine/insight/partnerships';
import { ownWeek, recap, standings } from '../src/engine/insight/trades';
import { makeProperty, offerProperty } from '../src/engine/systems/properties';
import { honour, shortOf, standing } from '../src/engine/systems/attached';
import { ANSWER, priceToWin, stepBidding } from '../src/engine/systems/bidding';
import { isFree } from '../src/engine/systems/casting';
import { noteBuy, premiereOffers, serviceMood, used } from '../src/engine/systems/digital';
import { segmentAppeal } from '../src/engine/systems/filmmath';
import { revisionCost } from '../src/engine/systems/production';
import { refreshInterest } from '../src/engine/systems/marketing';
import { fatigueFrom, foundFranchise } from '../src/engine/systems/franchise';
import { survey, truth } from '../src/engine/systems/research';
import { roomFor } from '../src/engine/systems/room';
import { appetite, promise, season } from '../src/engine/systems/slate';
import { writeYearbook } from '../src/engine/systems/yearbook';
import type { Film, GameState, Property, PropertyOffer } from '../src/engine/types';
import { decode, encode, encodeGently } from '../src/persistence/codec';
import { checkInvariants } from '../src/sim/invariants';
import { interruptions, lessons } from '../src/ui/tour';
import { byFame, compare, copy, grosses, lab, middle, must, play, run, total, world } from './helpers';

const rich = (s: GameState) => {
  player(s).cash = 300e6;
  Object.assign(player(s), { prestige: 65, commercial: 65, talentStanding: 65 });
  return s;
};
/** A film whose first draft has just been handed in by a real writer. */
function drafted(s: GameState, prefs = {}): Film {
  rich(s);
  const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', theme: 'family', scope: 'moderate', ...prefs })));
  const w = Object.values(s.talent).filter((t) => t.kind === 'writer' && t.retired === null).sort((a, b) => b.skills[0]! - a.skills[0]!)[4]!;
  f.stage = 'packaging';
  f.script = { quality: 58, originality: 55, drafts: 1, writerId: w.id, writerFee: 400_000, log: [] };
  return f;
}
const rewrite = (s: GameState, f: Film) => {
  for (let i = 0; i < 30 && f.stage === 'writing'; i++) run(s, 1);
  expect(f.stage).toBe('packaging');
};
/** A script on offer that nobody has asked for yet. */
function offered(s: GameState, change: (p: Property) => void = () => undefined): { o: PropertyOffer; p: Property } {
  rich(s);
  for (let i = 0; i < 80; i++) {
    const p = makeProperty(s, rngFor(s, 'offers'), { genre: 'thriller' });
    if (p.kind !== 'screenplay') continue;
    change(p);
    return { o: offerProperty(s, rngFor(s, 'offers'), p), p };
  }
  throw new Error('No script was offered.');
}

describe('the starting market', () => {
  it('is worked out from public figures through one crosswalk, and every genre has a place', () => {
    const mix = publicMix();
    expect(Object.keys(mix).sort()).toEqual([...GENRES].sort());
    expect(sum(Object.values(mix))).toBeCloseTo(1, 2);
    expect(CALIBRATION_VERSION).toBeGreaterThan(0);
    for (const k of Object.keys(CROSSWALK)) {
      expect(PUBLIC_GENRES[k], k).toBeDefined();
      expect(sum(Object.values(CROSSWALK[k]!))).toBeCloseTo(1, 2);
    }
    expect(mix.documentary).toBeLessThan(0.02);
    expect(mix.action).toBeGreaterThan(mix.thriller);
  });
  it('is a start and nothing more: seeds drift apart and nothing pulls them back', () => {
    const share = (seed: string) => {
      const s = world(seed, 0);
      run(s, 104);
      return s.market.genre.slice();
    };
    const [a, b] = [share('drift1'), share('drift2')];
    expect(Math.max(...a.map((x, i) => Math.abs(x - b[i]!)))).toBeGreaterThan(0.05);
    // Nothing outside the starting files may read the published figures while a career runs.
    const engine = readdirSync(new URL('../src/engine/systems/', import.meta.url)).map((x) => readFileSync(new URL(`../src/engine/systems/${x}`, import.meta.url), 'utf8')).join('\n');
    expect(engine).not.toMatch(/PUBLIC_|publicMix/);
  });
});

describe('demand that has gone unmet', () => {
  it('is an amount of tickets, so a rare kind of film with a small following stays small', () => {
    const s = world('room', 1);
    const make = (genre: 'documentary' | 'action') => lab(s, { prefs: { genre, theme: 'war' }, marketing: 5e6, week: s.week + 8 });
    const [doc, act] = [make('documentary'), make('action')];
    for (const f of [doc, act]) for (let r = 0; r < 6; r++) {
      const x = roomFor(s, f, r);
      expect(x).toBeGreaterThanOrEqual(1);
      expect(x).toBeLessThan(1.6);
      // The more people it already reaches, the less of the queue is left to add.
      expect(roomFor(s, f, r, undefined, 1e9)).toBeLessThanOrEqual(roomFor(s, f, r, undefined, 1e5));
    }
    expect(appetite(s, { genre: 'action', theme: 'war' })).toBeGreaterThan(appetite(s, { genre: 'documentary', theme: 'war' }) * 1.4);
  });
  it('lets a documentary people love outgrow an ordinary one without turning it into a blockbuster', () => {
    const kind = { genre: 'documentary', theme: 'animals', scope: 'contained' } as const;
    // As good as the best documentaries anybody makes in the long runs.
    const loved = grosses((s) => ({ prefs: kind, type: 'limited', marketing: 2e6, week: s.week + 9, quality: 77, crowd: 80, critics: 88 }), 3);
    const plain = grosses((s) => ({ prefs: kind, type: 'limited', marketing: 2e6, week: s.week + 9, quality: 52, crowd: 50, critics: 50 }), 3);
    expect(middle(loved)).toBeGreaterThan(middle(plain) * 1.5);
    expect(middle(loved)).toBeLessThan(60e6);
    expect(loved[loved.length - 1]!).toBeLessThan(400e6);
  });
});

describe('rival slates', () => {
  it('plan a year within their means and read the market only as it stands', () => {
    const s = world('slate', 1);
    for (const st of Object.values(s.studios).filter((x) => x.ai && x.closed === null)) {
      const y = season(s, st)!;
      expect(y.films).toBeGreaterThan(0);
      expect(y.money).toBeGreaterThan(0);
      expect(season(s, st)).toBe(y);
    }
    const k = { genre: 'horror', theme: 'supernatural', scope: 'contained', total: 6e6 } as const;
    const before = promise(s, k);
    // A finished film nobody has seen or heard of changes no other company's sums.
    const f = lab(s, { prefs: { genre: 'horror', theme: 'supernatural' }, marketing: 5e6, week: s.week + 12, quality: 95, crowd: 95 });
    expect(promise(s, k)).toBe(before);
    expect(f.stage).toBe('scheduled');
    // A market that has gone off horror does.
    s.market.genre[GENRES.indexOf('horror')]! *= 0.5;
    expect(promise(s, k)).toBeLessThan(before);
  });
});

describe('digital services', () => {
  it('have places and money for one year, spend them, and start again in January', () => {
    const s = world('digital', 1);
    const f = lab(s, { marketing: 2e6, week: s.week + 20, quality: 80, crowd: 84 });
    const best = premiereOffers(s, f)[0]!;
    expect(used(s, best.buyer)).toBeLessThan(1);
    for (let i = 0; i < DIGITAL_BUYERS[best.buyer]!.slots; i++) noteBuy(s, best.buyer, 100_000, 'premiere', 'drama');
    expect(used(s, best.buyer)).toBe(1);
    expect(serviceMood(s, best.buyer)).toMatch(/all it can/);
    expect(premiereOffers(s, f).some((o) => o.buyer === best.buyer)).toBe(false);
    const year = calendarYear(s);
    while (calendarYear(s) === year) s.week++;
    expect(used(s, best.buyer)).toBe(0);
  });
  it('never buy more than their year allows in a running industry', () => {
    const s = world('digital2', 0);
    for (let w = 0; w < 104; w++) {
      run(s, 1);
      DIGITAL_BUYERS.forEach((b, i) => expect(s.services.films[i]!).toBeLessThanOrEqual(b.slots));
    }
    expect(sum(s.services.films)).toBeGreaterThan(0);
  });
});

describe('two readings, never one', () => {
  it('uses its own scale for competition and says Unknown without a survey', () => {
    expect(new Set([...TIERS, ...CROWDS]).size).toBe(10);
    expect(tierWord(null)).toBe('Unknown');
    expect(crowdTier(null)).toBe('Unknown');
    const s = world('read', 1);
    s.departments.marketing = { level: 0, plan: null, pay: null };
    // Everybody hears what the public seems to like. How crowded one country is takes somebody to look.
    expect(readMarket(s, 'comedy', null, 1).crowd).toBeNull();
    s.departments.marketing = { level: 5, plan: null, pay: null };
    const r = readMarket(s, 'comedy', null);
    expect(r.tier).not.toBeNull();
    expect(r.crowd).not.toBeNull();
    expect(Object.keys(r).sort()).toEqual(['crowd', 'genre', 'theme', 'tier']);
  });
  it('counts what rivals have announced and not what they are keeping quiet', () => {
    const s = world('read2', 1);
    const was = JSON.stringify(truth(s).crowd);
    const hidden = Object.values(s.films).filter((f) => f.studioId !== s.playerId && ['concept', 'writing', 'packaging'].includes(f.stage));
    expect(hidden.length).toBeGreaterThan(0);
    for (const f of hidden) f.genre = 'musical';
    expect(JSON.stringify(truth(s).crowd)).toBe(was);
  });
  it('keeps what it said at the time, and old years without a competition reading stay unknown', () => {
    const s = world('read3', 1);
    s.departments.marketing = { level: 5, plan: null, pay: null };
    s.research = survey(s);
    expect(past(s, 1, 'drama', null)).toEqual({ tier: null, crowd: null });
  });
});

describe('asking for another draft', () => {
  it('costs money and weeks, does what was asked, and is written down', () => {
    const s = world('rev', 1);
    const f = drafted(s);
    const [cash, seg] = [player(s).cash, segmentAppeal(f)];
    const cost = revisionCost(f, 'broaden');
    must(cmd.commissionRevision(s, f.id, 'broaden'));
    expect(player(s).cash).toBe(cash - cost);
    expect(f.stage).toBe('writing');
    rewrite(s, f);
    expect(f.aim).toBe('broad');
    expect(f.script.drafts).toBe(2);
    expect(f.script.log.at(-1)).toBeDefined();
    const now = segmentAppeal({ ...f, id: undefined });
    const spread = (x: number[]) => Math.max(...x) - Math.min(...x);
    expect(spread(now)).toBeLessThan(spread(seg));
    expect(cmd.commissionRevision(s, f.id, 'broaden').ok).toBe(false);
    expect(FOCUS_IDS.every((k) => REVISIONS[k].takes.length > 0 && REVISIONS[k].gives.length > 0)).toBe(true);
  });
  it('gives less every time, and cannot be drawn again by looking, saving or shelving', async () => {
    const gains: number[][] = [];
    // One rewrite is mostly luck, so it takes a couple of dozen scripts to see the trend.
    for (const seed of Array.from({ length: 24 }, (_, i) => `g${i + 1}`)) {
      const s = world(seed, 0);
      const f = drafted(s);
      const row = [f.script.quality];
      for (let i = 0; i < 5; i++) {
        must(cmd.commissionRevision(s, f.id, 'polish'));
        rewrite(s, f);
        row.push(f.script.quality);
      }
      gains.push(row);
    }
    const step = (i: number) => sum(gains.map((r) => r[i + 1]! - r[i]!)) / gains.length;
    expect(step(0)).toBeGreaterThan(step(3) + step(4) - 1);
    const s = world('same', 0);
    const f = drafted(s);
    must(cmd.commissionRevision(s, f.id, 'tighten'));
    const t = await decode(await encode(s));
    run(s, 12);
    run(t, 12);
    expect(t.films[f.id]!.script).toEqual(f.script);
  });
});

describe('putting a project away', () => {
  it('keeps the script and the bill, frees the people, and comes back as it was', () => {
    const s = world('hold', 1);
    const f = drafted(s);
    const d = Object.values(s.talent).find((t) => t.kind === 'director' && t.retired === null && isFree(t, s.week, s.week + 80))!;
    f.directorId = d.id;
    f.directorFee = 1_000_000;
    const [script, spent] = [JSON.stringify(f.script), f.costs.development];
    const cash = player(s).cash;
    const fee = cmd.holdCost(s, f);
    must(cmd.holdProject(s, f.id));
    expect(player(s).cash).toBe(cash - fee);
    expect(f).toMatchObject({ stage: 'held', directorId: null });
    expect(s.active).not.toContain(f.id);
    run(s, 20);
    expect(JSON.stringify(f.script)).toBe(script);
    expect(checkInvariants(s)).toEqual([]);
    must(cmd.resumeProject(s, f.id));
    expect(f.stage).toBe('packaging');
    expect(JSON.stringify(f.script)).toBe(script);
    expect(f.costs.development).toBe(spent);
    expect(f.plan.start).toBeGreaterThan(s.week);
    expect(s.active.filter((x) => x === f.id)).toHaveLength(1);
    expect(cmd.resumeProject(s, f.id).ok).toBe(false);
    run(s, 2);
    expect(checkInvariants(s)).toEqual([]);
  });
  it('is refused once a film has been greenlit', () => {
    const s = world('hold2', 0);
    const f = lab(s, { marketing: 1e6, week: s.week + 9 });
    expect(cmd.holdProject(s, f.id).ok).toBe(false);
  });
});

describe('scripts other studios want', () => {
  it('go to a real company with the money, or to the player who pays more in time', () => {
    const s = world('bid', 1);
    const { o, p } = offered(s);
    const st = Object.values(s.studios).filter((x) => x.ai && x.closed === null).sort((a, b) => b.cash - a.cash)[0]!;
    o.rival = { studioId: st.id, price: Math.round(o.ask * 1.2), by: s.week + ANSWER };
    o.expires = s.week + ANSWER;
    const a = copy(s);
    // Paying what it takes ends it, once.
    const cash = player(a).cash;
    const price = priceToWin(a.propertyOffers.find((x) => x.id === o.id)!);
    expect(price).toBeGreaterThan(o.rival.price);
    must(cmd.buyProperty(a, o.id));
    expect(player(a).cash).toBeLessThanOrEqual(cash - price);
    expect(cmd.buyProperty(a, o.id).ok).toBe(false);
    // Waiting loses it, and the rival pays and makes the film.
    const money = st.cash;
    s.week += ANSWER;
    stepBidding(s);
    expect(o.status).toBe('withdrawn');
    expect(st.cash).toBeLessThan(money);
    expect(p.ownerId).toBe(st.id);
    expect(Object.values(s.films).some((f) => f.studioId === st.id && f.title === p.title)).toBe(true);
    expect(cmd.buyProperty(s, o.id).ok).toBe(false);
    expect(checkInvariants(s)).toEqual([]);
  });
  it('are left to the player when the other studio can no longer pay', () => {
    const s = world('bid2', 1);
    const { o } = offered(s);
    const st = Object.values(s.studios).find((x) => x.ai && x.closed === null)!;
    o.rival = { studioId: st.id, price: o.ask * 1.2, by: s.week };
    st.cash = 0;
    stepBidding(s);
    expect(o.rival).toBeNull();
    expect(o.status).not.toBe('withdrawn');
  });
});

describe('people who come with a script', () => {
  it('are only signed when a contract says so', () => {
    const s = world('att', 1);
    const free = byFame(s, -1).filter((t) => isFree(t, s.week, s.week + 90));
    const director = Object.values(s.talent).find((t) => t.kind === 'director' && t.retired === null && isFree(t, s.week, s.week + 90))!;
    const { o, p } = offered(s, (x) => { x.attached = [
      { talentId: director.id, role: 'director', status: 'signed', budget: null, fee: 900_000, until: s.week + 30 },
      { talentId: free[30]!.id, role: 'lead', status: 'conditional', budget: 900e6, fee: 0, until: s.week + 30 },
    ]; });
    expect(standing(s, p.attached[0]!)).toBe('in');
    const film = must(cmd.buyProperty(s, o.id)) as Film;
    expect(film.directorId).toBe(director.id);
    expect(film.directorFee).toBe(900_000);
    expect(film.characters.some((c) => c.actorId === free[30]!.id)).toBe(false);
    expect(film.attached.map((a) => a.status)).toEqual(['conditional']);
    expect(shortOf(film, film.attached[0]!)).toBeGreaterThan(0);
    expect(checkInvariants(s)).toEqual([]);
  });
  it('are never booked twice: someone who is busy is not on the film and is not paid', () => {
    const s = world('att2', 1);
    const { p } = offered(s);
    const f = drafted(s);
    const busy = Object.values(s.talent).find((t) => t.kind === 'director' && t.retired === null)!;
    busy.bookings = [{ start: s.week, end: s.week + 300, filmId: f.id + 1 }];
    p.attached = [{ talentId: busy.id, role: 'director', status: 'signed', budget: null, fee: 500_000, until: s.week + 50 }];
    f.directorId = null;
    expect(honour(s, f, p)).toEqual([busy]);
    expect(f.directorId).toBeNull();
    expect(standing(s, { ...p.attached[0]!, until: s.week - 1 })).toBe('gone');
  });
});

describe('ways to open', () => {
  it('can hold one territory back, and never all of them', () => {
    const s = world('wait', 1);
    const f = lab(s, { marketing: 6e6, week: s.week + 12 });
    f.stage = 'finished';
    must(cmd.setTerritoryWait(s, f.id, 2, 4));
    expect(f.release!.wait[2]).toBe(4);
    expect(f.release!.bookings.some((b) => b.region === 2)).toBe(false);
    expect(cmd.setTerritoryWait(s, f.id, 1, 13).ok).toBe(false);
    for (const r of [0, 1, 3, 4]) must(cmd.setTerritoryWait(s, f.id, r, 2));
    expect(cmd.setTerritoryWait(s, f.id, 5, 2).ok).toBe(false);
    for (const r of [0, 1, 3, 4]) must(cmd.setTerritoryWait(s, f.id, r, 0));
    f.stage = 'scheduled';
    const first = f.release!.week;
    play(s, f);
    const opened = (r: number) => f.release!.weeks.find((w) => w.gross[r]! > 0)?.week;
    expect(opened(0)).toBe(first);
    expect(opened(2) ?? first + 4).toBeGreaterThanOrEqual(first + 4);
  });
});

describe('a long series', () => {
  it('tires of the same evening again, less when the film is really different', () => {
    const fifth = (fresh: number, long: number) => fatigueFrom(2.4, 7.2, 7.2, 'sequel', 0, 20, fresh, long);
    // Even a film people like adds to it by then.
    expect(fifth(0, 3)).toBeGreaterThan(20);
    expect(fifth(0, 3)).toBeGreaterThan(fifth(0, 1));
    expect(fifth(1, 3)).toBeLessThan(fifth(0, 3) * 0.5);
    expect(fifth(0, 0)).toBeLessThan(0);
    // And it stops growing: a long series is worn, not doomed.
    expect(fifth(0, 12)).toBe(fifth(0, 6));
  });
  it('can sink a very expensive chapter that a healthy series would have carried', () => {
    const chapter = (state: { hunger: number; fatigue: number; loyalty: number; run: number; hype: number }) => ['fa', 'fb', 'fc'].map((seed) => {
      const s = world(seed, 1);
      const first = play(s, lab(s, { prefs: { genre: 'action', theme: 'heist', scope: 'epic' }, marketing: 60e6, week: s.week + 8, quality: 72, type: 'wide' }));
      const fr = foundFranchise(s, first);
      const f = lab(s, { prefs: { genre: 'action', theme: 'heist', scope: 'epic' }, marketing: 120e6, week: s.week + 14, quality: 60, type: 'wide' });
      Object.assign(f, { franchiseId: fr.id, mode: 'sequel' });
      Object.assign(f.costs, { physical: 170e6, post: 50e6, talent: 40e6 });
      Object.assign(fr, { popularity: 80, awareness: 95 }, state);
      refreshInterest(s, f);
      return filmProfit(play(s, f));
    });
    const healthy = chapter({ hunger: 78, fatigue: 5, loyalty: 80, run: 0.8, hype: 70 });
    const worn = chapter({ hunger: 15, fatigue: 92, loyalty: 35, run: 0, hype: 10 });
    healthy.forEach((x, i) => expect(x).toBeGreaterThan(worn[i]!));
    expect(Math.min(...worn)).toBeLessThan(-150e6);
  }, 240_000);
});

describe('quality', () => {
  it('moves results by degrees: a tenth of a point is small, two points are not', () => {
    const at = (crowd: number) => compare((s) => ({ marketing: 12e6, week: s.week + 9, quality: 66, crowd }), (s) => ({ marketing: 12e6, week: s.week + 9, quality: 66, crowd: 66 }));
    const small = at(67.4);
    const large = at(88);
    expect(total(small, 'a') / total(small, 'b')).toBeLessThan(1.2);
    expect(total(small, 'a') / total(small, 'b')).toBeGreaterThan(0.9);
    expect(total(large, 'a') / total(large, 'b')).toBeGreaterThan(1.35);
  });
});

describe('the week in the trades', () => {
  it('counts every ticket once, whoever is credited', () => {
    const s = world('trade', 0);
    run(s, 30);
    const all = sum(Object.values(s.films).flatMap((f) => f.release?.weeks.filter((w) => w.week === s.week - 1).map((w) => sum(w.gross)) ?? []));
    for (const by of ['made', 'released'] as const) {
      const rows = standings(s, by);
      expect(sum(rows.map((x) => x.worldwide))).toBeCloseTo(all, -1);
      expect(rows.map((x) => x.rank)).toEqual(rows.map((_, i) => i + 1));
      const before = standings(s, by, s.week - 2);
      for (const x of rows) {
        const was = before.find((y) => y.key === x.key);
        expect(x.moved).toBe(was ? was.rank - x.rank : null);
        expect(x.domestic).toBeLessThanOrEqual(x.worldwide);
      }
    }
  });
  it("follows the player's films from the record, and says nothing before there is one", () => {
    const s = world('trade2', 0);
    expect(ownWeek(s)).toEqual([]);
    expect(standings(s, 'made')).toEqual([]);
    const f = lab(s, { marketing: 9e6, week: s.week + 8 });
    while (!f.release!.weeks.length) run(s, 1);
    expect(ownWeek(s)[0]).toMatchObject({ no: 1, change: null, added: null, moved: null });
    run(s, 1);
    const [a, b] = f.release!.weeks.slice(-2);
    const row = ownWeek(s)[0]!;
    expect(row.change).toBeCloseTo(sum(b!.gross) / sum(a!.gross) - 1, 8);
    expect(row.added).toBe(sum(b!.screens) - sum(a!.screens));
    expect(row.weekend!).toBeLessThan(b!.gross[0]);
    const r = recap(s)!;
    for (const l of r.lines) if (l.film) expect(s.films[l.film.id]).toBe(l.film);
  });
  it('remembers whom a studio put on screen first', () => {
    const s = world('found', 1);
    const f = lab(s, { marketing: 9e6, week: s.week + 8 });
    while (!isOut(f)) run(s, 1);
    const t = s.talent[f.characters[0]!.actorId!]!;
    t.films = [f.id];
    t.fame = 70;
    expect(discoveries(s, s.playerId).map((x) => x.t.id)).toContain(t.id);
    t.films = [Object.values(s.films).find((x) => x.studioId !== s.playerId && isOut(x))!.id, f.id];
    expect(discoveries(s, s.playerId).map((x) => x.t.id)).not.toContain(t.id);
  });
});

describe('the yearbook', () => {
  it('writes down what the year came to on its last day and never again', () => {
    const s = world('book', 0);
    const year = calendarYear(s);
    while (calendarYear(s) === year) run(s, 1);
    const b = s.yearbooks.at(-1)!;
    expect(b.year).toBe(year);
    expect(b.took).toHaveLength(b.top.length);
    expect(b.took).toEqual([...b.took].sort((x, y) => y - x));
    expect(b.over).toEqual([...b.over].sort((x, y) => y - x));
    const was = JSON.stringify(b);
    run(s, 20);
    writeYearbook(s);
    expect(s.yearbooks.filter((x) => x.year === year)).toHaveLength(1);
    expect(JSON.stringify(s.yearbooks.find((x) => x.year === year))).toBe(was);
    // Films from the end of the year went on selling, and the book did not.
    expect(b.top.some((id, i) => sum(s.films[id]!.gross) > b.took[i]!)).toBe(true);
  });
});

describe('the first-film tutorial', () => {
  it('always has something to press or read until the first film is out', () => {
    const s = world('tour', 0);
    const next = () => lessons(s).find((l) => !l.done);
    expect(next()?.id).toBeDefined();
    for (const l of lessons(s)) expect(l.at.length, l.id).toBeGreaterThan(0);
    const f = drafted(s);
    s.settings.tour.filmId = f.id;
    expect(next()!.at.length).toBeGreaterThan(0);
    expect(interruptions(s).every((c) => c.mark.length > 0)).toBe(true);
    const was = JSON.stringify(s);
    lessons(s);
    interruptions(s);
    expect(JSON.stringify(s)).toBe(was);
  });
});

describe('saving a little at a time', () => {
  it('writes the same bytes as saving at once', async () => {
    const s = world('gentle', 1);
    let rests = 0;
    const slow = await encodeGently(s, () => false, async () => { rests++; });
    expect(rests).toBeGreaterThan(20);
    expect(slow).toEqual(await encode(s));
  });
  it('gives up as soon as the game has moved on', async () => {
    const s = world('gentle', 1);
    let n = 0;
    expect(await encodeGently(s, () => ++n > 5, async () => undefined)).toBeNull();
    expect(n).toBe(6);
  });
});

describe('a career from version 0.7', () => {
  const load = async () => decode(new Uint8Array(readFileSync(new URL('./fixtures/save-v8.atl', import.meta.url))));
  const raw = async () => {
    const { inflateSync, strFromU8 } = await import('fflate');
    return JSON.parse(strFromU8(inflateSync(new Uint8Array(readFileSync(new URL('./fixtures/save-v8.atl', import.meta.url))).slice(8)))) as GameState;
  };
  it('keeps every fact it had and makes nothing up', async () => {
    const [was, s] = [await raw(), await load()];
    expect(player(s).cash).toBe(player(was).cash);
    expect(s.week).toBe(was.week);
    expect(s.market.genre).toEqual(was.market.genre);
    expect(Object.keys(s.films)).toEqual(Object.keys(was.films));
    for (const [id, f] of Object.entries(was.films)) {
      const g = s.films[Number(id)]!;
      expect(g).toMatchObject({ title: f.title, stage: f.stage, gross: f.gross, deals: f.deals, directorId: f.directorId });
      expect(g.script.quality).toBe(f.script.quality);
      expect(g.script.log).toEqual([]);
      expect(g.attached).toEqual([]);
      expect(g.held).toBeNull();
      if (f.release) expect(g.release!.weeks).toEqual(f.release.weeks);
    }
    expect(s.distributionOffers.map((o) => o.id)).toEqual(was.distributionOffers.map((o) => o.id));
    expect(s.propertyOffers.every((o) => o.rival === null)).toBe(true);
    for (const b of s.yearbooks) expect([b.took, b.over, b.miss]).toEqual([[], [], null]);
    expect(Object.values(s.franchises).map((x) => x.fatigue)).toEqual(Object.values(was.franchises).map((x) => x.fatigue));
    expect(checkInvariants(s)).toEqual([]);
  });
  it('plays on through two years, and an exact copy tells the same story', async () => {
    const a = await load();
    const b = await decode(await encode(a));
    run(a, 60);
    run(b, 60);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    run(a, 50);
    expect(checkInvariants(a)).toEqual([]);
    expect(a.yearbooks.at(-1)!.took.length).toBeGreaterThan(0);
  });
});

describe('a long skip', () => {
  it('stops on the opening week and keeps its figures', () => {
    const s = world('skip', 0);
    const f = lab(s, { marketing: 9e6, week: s.week + 9 });
    for (let i = 0; i < 40 && !f.release!.weeks.length; i++) advanceTo(s, { kind: 'decision' });
    expect(f.release!.weeks).toHaveLength(1);
    expect(outWeek(f)).toBe(s.week - 1);
    const opening = JSON.stringify(f.release!.weeks[0]);
    play(s, f);
    expect(JSON.stringify(f.release!.weeks[0])).toBe(opening);
  });
});
