import { inbox } from '../src/engine/insight/inbox';
import { readdirSync, readFileSync } from 'node:fs';
import { inflateSync, strFromU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { BAL } from '../src/engine/config/balance';
import { FESTIVAL, FESTIVALS } from '../src/engine/config/festivals';
import { GENRES } from '../src/engine/config/genres';
import { THEME_IDS } from '../src/engine/config/themes';
import { filmCost, isOut, isPublic, outWeek, player, rngFor, sum } from '../src/engine/core';
import { advanceWeek, newGame } from '../src/engine/game';
import { adviseDates } from '../src/engine/insight/dates';
import { followedIn, followingNews, frontPage, topOfWeek } from '../src/engine/insight/frontpage';
import { careerHistory } from '../src/engine/insight/histories';
import { readMarket } from '../src/engine/insight/intel';
import { byGround, raiseText } from '../src/engine/insight/offers';
import { openingFacts, openingReport, weekendOf } from '../src/engine/insight/weekly';
import { acceptDistribution, bidsFor } from '../src/engine/systems/distribution';
import { festivalBids } from '../src/engine/systems/late';
import { festivalBlock, nextHeld, roomWord, stepFestivals } from '../src/engine/systems/festivals';
import { showToPlayer } from '../src/engine/systems/filmMarket';
import { payProducer } from '../src/engine/systems/boxoffice';
import { coolPartners, isPartnership } from '../src/engine/systems/partners';
import { confidence, visible } from '../src/engine/systems/rivals';
import { fadeRivalries, meet, rivalriesOf, RIVALRY } from '../src/engine/systems/rivalries';
import { followings, trustIn } from '../src/engine/systems/trust';
import type { Film, GameState, Follow } from '../src/engine/types';
import { decode, encode } from '../src/persistence/codec';
import { checkInvariants } from '../src/sim/invariants';
import { copy, lab, must, play, run, world } from './helpers';

const rivals = (s: GameState) => Object.values(s.studios).filter((x) => !x.isPlayer && x.closed === null);
/** A finished film of the player's that nobody has bought, on the day its first reviews are in. */
function finished(s: GameState, o: Partial<Parameters<typeof lab>[1]> = {}): Film {
  const f = lab(s, { marketing: 1e6, week: s.week + 12, quality: 74, critics: 84, prefs: { genre: 'drama', theme: 'family', scope: 'contained' }, ...o });
  Object.assign(f, { stage: 'finished', release: null, campaign: null, screened: s.week });
  f.modes.release = 'manual';
  return f;
}
/** Every rule about money, seats and rights that a finished week has to satisfy. */
const sound = (s: GameState) => expect(checkInvariants(s)).toEqual([]);

describe('what a studio is known for', () => {
  const known = (s: GameState, pair: Record<string, number>) => { player(s).identity.pair = pair; return player(s); };
  it('carries to films like the ones people enjoyed, counts the nearest once, and costs a new direction nothing', () => {
    const s = world('lab1');
    const f = finished(s, { prefs: { genre: 'horror', genre2: null, theme: 'supernatural', theme2: null } });
    const one = trustIn(known(s, { 'horror|supernatural': 0.5 }), f);
    expect(one).toBeCloseTo(0.5, 5);
    // Four more reputations do not add up to a bigger one.
    expect(trustIn(known(s, { 'horror|supernatural': 0.5, 'horror|survival': 0.5, 'thriller|mystery': 0.5, 'comedy|family': 0.5, 'drama|family': 0.5 }), f)).toBeCloseTo(one, 5);
    // The same kind told about something else is trusted less than half as much, and a film of another kind is neither helped nor punished.
    const near = trustIn(known(s, { 'horror|survival': 0.5 }), f);
    expect(near).toBeGreaterThan(0.02);
    expect(near).toBeLessThan(one / 2);
    expect(trustIn(known(s, { 'musical|music': 0.9 }), f)).toBeLessThan(0.1);
    expect(trustIn(known(s, {}), f)).toBe(0);
  });
  it('is described only once it has been earned', () => {
    const s = world('lab1');
    known(s, { 'horror|supernatural': 0.1 });
    expect(followings(player(s))).toEqual([]);
    known(s, { 'horror|supernatural': 0.45, 'drama|family': 0.2 });
    expect(followings(player(s))).toEqual([{ genre: 'horror', theme: 'supernatural', strong: true }, { genre: 'drama', theme: 'family', strong: false }]);
  });
});

describe('festivals', () => {
  const away = (s: GameState) => { while (nextHeld(s, FESTIVAL.kingfisher!) - s.week > 20) s.week += 4; };
  it('take a film once, are paid once, and cannot be asked again for another answer', () => {
    const s = world('lab1');
    away(s);
    const f = finished(s);
    const cash = player(s).cash;
    const sent = must(cmd.sendToFestival(s, f.id, 'kingfisher'));
    expect(cash - player(s).cash).toBe(FESTIVAL.kingfisher!.fee);
    for (const x of FESTIVALS) expect(cmd.sendToFestival(s, f.id, x.id).ok).toBe(false);
    expect(cash - player(s).cash).toBe(FESTIVAL.kingfisher!.fee);
    const other = copy(s);
    for (const g of [s, other]) { while (g.week < sent.answer) g.week++; stepFestivals(g); stepFestivals(g); }
    // The same film gets the same answer after a reload, and hearing it twice is not possible.
    expect(other.films[f.id]!.festivals).toEqual(s.films[f.id]!.festivals);
    expect(['chosen', 'passed']).toContain(f.festivals[0]!.status);
    const paid = FESTIVAL.kingfisher!.fee + (f.festivals[0]!.status === 'chosen' ? FESTIVAL.kingfisher!.travel : 0);
    expect(cash - player(s).cash).toBe(paid);
    expect(f.festivals[0]!.paid).toBe(paid);
  });
  it('promise nothing: some films are turned down, some rooms are cool, and only a warm one brings bids', () => {
    const seen = new Set<string>();
    for (const seed of ['lab1', 'lab2', 'lab3', 'lab4']) for (const critics of [52, 74, 92]) for (const crowd of [44, 82]) {
      const s = world(seed);
      away(s);
      const f = finished(s, { critics, crowd });
      const run = must(cmd.sendToFestival(s, f.id, 'kingfisher'));
      while (s.week < run.week) { s.week++; stepFestivals(s); }
      const x = f.festivals[0]!;
      seen.add(x.status === 'shown' ? roomWord(x.room!) : x.status);
      const bids = festivalBids(s, f, rngFor(s, 'offers'));
      if (x.status !== 'shown' || x.room! < 0.4) expect(bids).toEqual([]);
      if (x.status === 'shown') expect(festivalBlock(s, f, FESTIVAL.elise!)).toMatch(/first showing/);
    }
    expect(seen).toContain('passed');
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });
  it('lose the film when it opens first, and keep the fee', () => {
    const s = world('lab2');
    away(s);
    const f = finished(s);
    const run = must(cmd.sendToFestival(s, f.id, 'kingfisher'));
    f.stage = 'scheduled';
    f.release = { ...lab(copy(s), { marketing: 1e6, week: run.week - 1 }).release!, week: run.week - 1 };
    while (s.week < run.answer) s.week++;
    const cash = player(s).cash;
    stepFestivals(s);
    expect(f.festivals[0]!.status).toBe('withdrawn');
    expect(player(s).cash).toBe(cash);
  });
});

describe('selling a film in parts', () => {
  it('never sells a place twice, whatever order the contracts are signed in', () => {
    let split = 0;
    for (const seed of ['lab1', 'lab2', 'lab3', 'lab4']) {
      const s = world(seed);
      const f = finished(s, { quality: 78, critics: 88, prefs: { genre: 'action', theme: 'adventure', scope: 'moderate' } });
      s.distributionOffers.push(...bidsFor(s, f, rngFor(s, 'offers')));
      const groups = byGround(f, s.distributionOffers.filter((o) => o.filmId === f.id));
      expect(sum(groups.map((g) => g.list.length))).toBe(s.distributionOffers.filter((o) => o.filmId === f.id).length);
      const home = groups.find((g) => g.ground === 'home')?.list[0];
      if (!home) continue;
      must(cmd.takeDistribution(s, home.id));
      // Whatever is still on the table covers only what is still unsold.
      for (const o of s.distributionOffers.filter((x) => x.filmId === f.id && x.status === 'open')) for (const r of o.terms.regions) expect(home.terms.regions).not.toContain(r);
      const next = s.distributionOffers.find((x) => x.filmId === f.id && x.status === 'open');
      if (next) { must(cmd.takeDistribution(s, next.id)); split++; }
      expect(cmd.takeDistribution(s, home.id).ok).toBe(false);
      const sold = f.deals.flatMap((d) => d.regions);
      expect(new Set(sold).size).toBe(sold.length);
    }
    expect(split).toBeGreaterThan(0);
  });
  it('pays a larger guarantee once, when the film has earned it, and says so beforehand', () => {
    // Whether anybody wants one film for the whole world is partly luck, so this looks until somebody does.
    const sale = () => {
      for (const seed of ['lab1', 'lab2', 'lab3', 'lab4', 'lab5', 'lab6']) {
        const s = world(seed);
        const f = lab(s, { marketing: 4e6, week: s.week + 6, regions: [], quality: 74, crowd: 74, critics: 74 });
        for (let i = 0; i < 6; i++) s.distributionOffers.push(...bidsFor(s, f, rngFor(s, 'offers')));
        const o = s.distributionOffers.find((x) => x.filmId === f.id && x.terms.regions.length === 6);
        if (o) return { s, f, o };
      }
      throw new Error('nobody wanted the whole world');
    };
    const { s, f, o } = sale();
    Object.assign(o.terms, { minimumGuarantee: 1e6, raise: { gross: 20e6, to: 3e6 }, timing: 'mutual' });
    expect(raiseText(o.terms.raise!, o.terms.minimumGuarantee)).toBe('$2M more, once it has taken $20M at the box office there');
    const cash = player(s).cash;
    acceptDistribution(s, o);
    const d = f.deals[0]!;
    expect(player(s).cash - cash).toBe(1e6);
    f.gross = [19e6, 0, 0, 0, 0, 0];
    payProducer(s, f, d);
    expect(d.paidToProducer).toBe(1e6);
    f.gross = [21e6, 0, 0, 0, 0, 0];
    for (let i = 0; i < 3; i++) payProducer(s, f, d);
    expect(d.paidToProducer).toBe(3e6);
    expect(player(s).cash - cash).toBe(3e6);
  });
});

describe('a team that asks before it signs', () => {
  const ready = (seed: string) => { const s = world(seed); const f = finished(s, { quality: 78, critics: 86, ordinary: true }); f.modes = { release: 'recommend', marketing: 'recommend' }; return { s, f }; };
  const plan = (s: GameState, f: Film) => { for (let i = 0; i < 6 && !s.decisions.some((d) => d.kind === 'plan' && d.filmId === f.id); i++) { s.decisions = s.decisions.filter((d) => d.filmId === f.id); advanceWeek(s); } return s.decisions.find((d) => d.kind === 'plan' && d.filmId === f.id); };
  it('commits nothing until it is answered', () => {
    // A team brings a plan when somebody wants the film, which not every world does in six weeks.
    const asked = ['lab1', 'lab2', 'lab3', 'lab4', 'lab5', 'lab6'].map((seed) => { const x = ready(seed); return { ...x, d: plan(x.s, x.f)! }; }).filter((x) => x.d).slice(0, 2);
    expect(asked).toHaveLength(2);
    for (const { s, f, d } of asked) {
      expect([f.stage, f.deals, f.campaign, f.release]).toEqual(['finished', [], null, null]);
      const no = copy(s);
      must(cmd.decide(no, no.decisions.find((x) => x.id === d.id)!.id, 'keep'));
      expect(no.films[f.id]!.stage).toBe('finished');
      expect(no.films[f.id]!.modes.release).toBe('manual');
      expect(player(no).cash).toBe(player(s).cash);
      must(cmd.decide(s, d.id, 'go'));
      expect(f.stage).toBe('scheduled');
      // An answer is given once.
      const cash = player(s).cash;
      expect(cmd.decide(s, d.id, 'go').ok).toBe(false);
      expect(player(s).cash).toBe(cash);
      sound(s);
    }
  });
  it('keeps to a figure it was given without asking again, and never passes it', () => {
    const { s, f } = ready('lab1');
    f.modes = { release: 'manual', marketing: 'delegate' };
    must(cmd.setReleaseDate(s, f.id, s.week + 14));
    must(cmd.setSelfRelease(s, f.id, [0]));
    f.brief.budget = 900_000;
    for (let i = 0; i < 3 && !f.campaign; i++) { s.decisions = []; advanceWeek(s); }
    expect(f.campaign!.budget).toBeLessThanOrEqual(900_000);
    expect(s.decisions.some((d) => d.kind === 'plan')).toBe(false);
  });
});

describe('what the code review found', () => {
  const plan = (s: GameState, f: Film) => { for (let i = 0; i < 6 && !s.decisions.some((d) => d.kind === 'plan' && d.filmId === f.id); i++) { s.decisions = s.decisions.filter((d) => d.filmId === f.id); advanceWeek(s); } return s.decisions.find((d) => d.kind === 'plan' && d.filmId === f.id)!; };
  it('leaves every bid on the desk when the owner wants to choose', () => {
    const s = world('lab1');
    const f = finished(s, { quality: 82, critics: 90 });
    f.modes = { release: 'recommend', marketing: 'recommend' };
    const d = plan(s, f);
    const open = () => s.distributionOffers.filter((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final'));
    const signed = Object.keys(d.data).filter((k) => /^o\d$/.test(k)).length;
    expect(open().length).toBeGreaterThan(signed);
    // No plan outlives the contracts in it.
    for (const o of open()) if (Object.values(d.data).includes(o.id)) expect(d.expires).toBeLessThanOrEqual(o.expires);
    must(cmd.decide(s, d.id, 'keep'));
    expect(open().length).toBeGreaterThan(signed);
  });
  it('says so when a contract in an approved plan has gone', () => {
    const s = world('lab1');
    const f = finished(s, { quality: 82, critics: 90 });
    f.modes = { release: 'recommend', marketing: 'recommend' };
    const d = plan(s, f);
    expect(d.data.o0).toBeDefined();
    s.distributionOffers.find((o) => o.id === d.data.o0)!.status = 'withdrawn';
    must(cmd.decide(s, d.id, 'go'));
    expect(f.deals).toEqual([]);
    expect(s.news.at(-1)!.text).toContain('has lapsed');
  });
  it('asks before signing even when a digital sale has just been turned down for theatres', () => {
    const s = world('lab2');
    const f = finished(s, { quality: 80, critics: 84 });
    f.modes = { release: 'recommend', marketing: 'recommend' };
    s.decisions = [{ id: s.nextId++, kind: 'digital', week: s.week, expires: s.week + 2, filmId: f.id, title: '', body: '', options: [{ id: 'theatres', label: '', detail: '' }], fallback: 'theatres', data: {} }];
    must(cmd.decide(s, s.decisions[0]!.id, 'theatres'));
    expect(f.deals).toEqual([]);
    expect(f.campaign).toBeNull();
    expect(s.decisions.some((d) => d.kind === 'plan' && d.filmId === f.id)).toBe(true);
  });
  it('never offers a bonus smaller than what has just been agreed', () => {
    const s = world('lab1');
    const f = finished(s, { quality: 84, critics: 92 });
    const bid = bidsFor(s, f, rngFor(s, 'offers')).find((o) => o.limitMg > 3e5)!;
    let agreed = 0;
    for (let i = 0; i < 12; i++) {
      const o = { ...structuredClone(bid), id: s.nextId++ };
      o.terms.minimumGuarantee = Math.round(o.limitMg * 0.4);
      o.terms.raise = { gross: 2e7, to: Math.round(o.limitMg * 0.9) };
      s.distributionOffers = [o];
      must(cmd.haggleDistribution(s, o.id, { feePct: o.terms.feePct, marketing: o.terms.marketing, minimumGuarantee: o.limitMg * (i % 2 ? 1 : 1.2) }));
      if (o.terms.minimumGuarantee > o.limitMg * 0.82) agreed++;
      if (o.terms.raise) expect(o.terms.raise.to).toBeGreaterThan(o.terms.minimumGuarantee * 1.1);
    }
    expect(agreed).toBeGreaterThan(0);
  });
  it('lets a studio on credit go to a festival, and never shows a film at one that is over', () => {
    const s = world('lab1');
    const x = FESTIVAL.kingfisher!;
    while (nextHeld(s, x) - s.week > 14) s.week += 4;
    const f = finished(s, { quality: 88, critics: 97 });
    f.script.originality = 90;
    const run = must(cmd.sendToFestival(s, f.id, x.id));
    const poor = copy(s);
    player(poor).cash = -1e5;
    player(poor).commercial = 80;
    const shelf = copy(s);
    while (poor.week < run.answer) poor.week++;
    stepFestivals(poor);
    expect(poor.films[f.id]!.festivals[0]!.status).toBe('chosen');
    must(cmd.shelve(shelf, f.id));
    expect(shelf.films[f.id]!.festivals[0]!.status).toBe('withdrawn');
    // And one that slipped past the date some other way is not shown a year late.
    s.week = run.week + 40;
    stepFestivals(s);
    expect(f.festivals[0]!.status).toBe('withdrawn');
  });
  it('shows a producer’s film to the player after its festival as it would have before', () => {
    const s = world('lab1');
    player(s).distributorId = Number(Object.keys(s.distributors)[0]);
    const st = rivals(s).find((x) => x.distributorId === null)!;
    const f = finished(s);
    f.studioId = st.id;
    f.screened = s.week - 9;
    expect(showToPlayer(s, st, f)).toBe(false);
    f.festivals = [{ id: 'kingfisher', answer: s.week - 4, week: s.week, paid: 0, travel: 0, status: 'shown', room: 0.8, critics: 90 }];
    expect(showToPlayer(s, st, f)).toBe(true);
    expect(s.filmMarket.some((m) => m.filmId === f.id)).toBe(true);
  });
});

describe('the opening weekend', () => {
  it('ranks real films by what they took from Friday to Sunday, the player’s own among them wherever it came', () => {
    let outside = 0;
    for (const seed of ['lab1', 'lab2', 'lab3']) {
      const s = world(seed);
      const small = lab(s, { marketing: 4e5, week: s.week + 2, quality: 60, regions: [0], type: 'limited' });
      const big = lab(s, { marketing: 60e6, week: s.week + 2, quality: 80, regions: [0], prefs: { genre: 'action', theme: 'superhero', scope: 'epic' } });
      while (!small.release!.weeks.length) { s.decisions = []; advanceWeek(s); }
      for (const f of [small, big]) {
        const c = openingReport(s, f)!.chart!;
        const field = Object.values(s.films).filter((x) => x.release?.weeks.at(-1)?.week === f.release!.weeks[0]!.week && (weekendOf(x) ?? 0) > 0).sort((a, b) => weekendOf(b)! - weekendOf(a)!);
        expect(c.field).toBe(field.length);
        expect(c.top.map((x) => x.gross)).toEqual(field.slice(0, 3).map((x) => Math.round(weekendOf(x)!)));
        expect(c.rank).toBe(field.filter((x) => Math.round(weekendOf(x)!) > Math.round(f.release!.openingWeekend)).length + 1);
        if (c.rank > 3) { outside++; expect(c.top.some((x) => x.filmId === f.id)).toBe(false); }
      }
      // The first look and every later look are the same page, and looking changes nothing.
      const before = JSON.stringify(s);
      const first = JSON.stringify(openingReport(s, small));
      expect(JSON.stringify(s)).toBe(before);
      run(s, 5);
      const then = openingReport(s, small)!;
      expect(JSON.stringify(then.chart)).toBe(JSON.stringify((JSON.parse(first) as typeof then).chart));
      expect([then.critics, then.audience, then.weekend, then.marks]).toEqual([(JSON.parse(first) as typeof then).critics, (JSON.parse(first) as typeof then).audience, (JSON.parse(first) as typeof then).weekend, (JSON.parse(first) as typeof then).marks]);
    }
    expect(outside).toBeGreaterThan(0);
  });
  it('has no weekend at all for a film that went straight to a service, and none at home for one that opened elsewhere', () => {
    const s = world('lab1');
    const f = lab(s, { marketing: 9e6, week: s.week + 4, regions: [1], quality: 82, critics: 82, ordinary: true });
    while (!f.release!.weeks.length) { s.decisions = []; advanceWeek(s); }
    const r = openingReport(s, f)!;
    expect([r.days, r.chart, r.weekend, r.perScreen]).toEqual([null, null, 0, null]);
    expect(openingReport(s, { ...f, digitalOnly: true })).toBeNull();
  });
  it('says what happened and never why, there or anywhere else', () => {
    const s = world('lab2');
    const f = lab(s, { marketing: 9e6, week: s.week + 2, quality: 30, critics: 22 });
    play(s, f);
    const words = [...openingFacts(s, f, openingReport(s, f)!), ...s.news.filter((n) => n.filmId === f.id).map((n) => n.text)].join(' ');
    expect(words).not.toMatch(/because|due to|script quality|targeting|awareness|multiplier|should have|next time/i);
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? files(`${dir}/${x.name}`) : /\.tsx?$/.test(x.name) ? [`${dir}/${x.name}`] : []));
    for (const p of files('src')) expect(readFileSync(p, 'utf8'), p).not.toMatch(/post-?mortem|why it (flopped|failed|worked|succeeded)|what went wrong|lessons learned/i);
  });
});

describe('the trades', () => {
  const years = world('press', 4);
  it('lead with one story each about different things, all of them already printed', () => {
    for (let back = 0; back < 40; back += 4) {
      const s = { ...years, week: years.week - back, news: years.news.filter((n) => n.week <= years.week - back) };
      const p = frontPage(s);
      const all = [p.lead, ...p.seconds].filter((x) => x !== null);
      expect(all.length).toBeLessThanOrEqual(4);
      for (const n of all) { expect(s.news).toContain(n); expect(s.week - n.week).toBeLessThanOrEqual(8); }
      const films = all.flatMap((n) => (n.filmId !== undefined ? [n.filmId] : []));
      expect(new Set(films).size).toBe(films.length);
    }
    const quiet = { ...years, news: [] };
    expect(frontPage(quiet)).toEqual({ lead: null, also: [], seconds: [], week: null });
  });
  it('list the five films that took the most last week, and only films that played', () => {
    const list = topOfWeek(years);
    expect(list.length).toBe(5);
    expect([...list].sort((a, b) => b.gross - a.gross)).toEqual(list);
    for (const x of list) expect(x.film.release!.weeks.at(-1)!.week).toBe(years.week - 1);
  });
  it('mark what the player follows, from the day they began, without repeating themselves', () => {
    const s = copy(years);
    const star = Object.values(s.talent).filter((t) => t.kind === 'actor' && t.retired === null).sort((a, b) => b.fame - a.fame)[0]!;
    const house = rivals(s).sort((a, b) => b.commercial - a.commercial)[0]!;
    must(cmd.toggleFollow(s, 'talent', star.id));
    must(cmd.toggleFollow(s, 'studio', house.id));
    // Old stories are not news again because somebody has started to follow.
    expect(followingNews(s).filter((x) => x.item.week < s.week)).toEqual([]);
    run(s, 26);
    const news = followingNews(s);
    expect(news.length).toBeGreaterThan(3);
    expect(new Set(news.map((x) => x.item.id)).size).toBe(news.length);
    // They reach the inbox as ordinary news, once each.
    const told = inbox(s).filter((m) => m.news && news.some((x) => x.item.id === m.news!.id));
    expect(told.length).toBeGreaterThan(3);
    expect(new Set(told.map((m) => m.key)).size).toBe(told.length);
    expect(told.every((m) => m.level === 'info')).toBe(true);
    must(cmd.toggleFollow(s, 'talent', star.id));
    expect(s.news.every((n) => !followedIn(s, n).includes(star.name))).toBe(true);
  });
  it('are only sorted by it: the industry never hears of who is followed', () => {
    const [a, b] = [copy(years), copy(years)];
    for (const t of Object.values(b.talent).slice(0, 30)) cmd.toggleFollow(b, 'talent', t.id);
    for (const st of rivals(b)) cmd.toggleFollow(b, 'studio', st.id);
    run(a, 12);
    run(b, 12);
    b.follows = [];
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
  it('cannot be asked to follow nothing, the player, or everybody', () => {
    const s = copy(years);
    expect(cmd.toggleFollow(s, 'studio', s.playerId).ok).toBe(false);
    expect(cmd.toggleFollow(s, 'talent', 99999999).ok).toBe(false);
    let n = 0;
    for (const t of Object.values(s.talent)) if (cmd.toggleFollow(s, 'talent', t.id).ok) n++;
    expect(n).toBeLessThan(Object.keys(s.talent).length);
    expect(s.follows.length).toBe(n);
    expect(new Set(s.follows.map((x: Follow) => x.kind + x.id)).size).toBe(n);
  });
});

describe('a career, laid out', () => {
  it('counts each released film once and tells nobody about a film nobody has announced', () => {
    const s = world('press', 4);
    let chapters = 0;
    for (const t of Object.values(s.talent)) {
      const h = careerHistory(s, t);
      expect(h.done.every((f) => isOut(f))).toBe(true);
      expect(new Set(h.done.map((f) => f.id)).size).toBe(h.done.length);
      expect(sum(h.studios.map((x) => x.films))).toBe(h.done.length);
      expect(sum(h.genres.map((x) => x.films))).toBe(h.done.length);
      for (const x of h.ahead) expect(isPublic(x.film) || x.film.studioId === s.playerId).toBe(true);
      if (h.chapters.length) {
        chapters++;
        expect(h.chapters.flatMap((c) => c.films.map((f) => f.id))).toEqual(h.done.map((f) => f.id));
        for (const c of h.chapters) expect(c.from).toBe(outWeek(c.films[0]!));
      }
    }
    expect(chapters).toBeGreaterThan(20);
  });
  it('lets a partnership cool when the two stop working together, and not before', () => {
    const s = world('lab1');
    const [a, b] = Object.values(s.talent).slice(0, 2);
    const key = `${Math.min(a!.id, b!.id)}|${Math.max(a!.id, b!.id)}`;
    s.relations[key] = { v: 60, n: 3, w: s.week };
    coolPartners(s);
    expect(s.relations[key]!.v).toBe(60);
    s.relations[key]!.w = s.week - 200;
    for (let i = 0; i < 8; i++) coolPartners(s);
    expect(isPartnership(s, a!.id, b!.id)).toBe(false);
  });
});

describe('rivals', () => {
  it('keep a rivalry only on what really happened between them', () => {
    const s = world('lab1');
    s.rivalries = [];
    const [a, b] = rivals(s).map((x) => x.id) as [number, number];
    for (let i = 0; i < 9; i++) meet(s, a, b, 'award', null);
    // However often one evening is mentioned it is one evening.
    expect(s.rivalries[0]!.meetings.length).toBe(1);
    meet(s, a, a, 'award', null);
    expect(s.rivalries.length).toBe(1);
    for (let i = 0; i < RIVALRY.named; i++) { s.week += 8; meet(s, i % 2 ? a : b, i % 2 ? b : a, i % 2 ? 'date' : 'award', null); }
    expect(rivalriesOf(s, a).length).toBe(1);
    expect(s.news.filter((n) => / keep meeting: /.test(n.text)).length).toBe(1);
    s.week += RIVALRY.over + 1;
    fadeRivalries(s);
    expect(rivalriesOf(s)).toEqual([]);
  });
  it('cannot see how much money the player has', () => {
    const [a, b] = [world('lab3'), world('lab3')];
    player(b).cash += 400e6;
    run(a, 60);
    run(b, 60);
    const view = (s: GameState) => JSON.stringify([rivals(s), Object.values(s.films).filter((f) => f.studioId !== s.playerId).map((f) => [f.id, f.title, f.stage, f.release?.week, f.gross, f.budget]), s.rivalries]);
    expect(view(a)).toBe(view(b));
  });
  it('gain confidence from their own results, and none from the player’s', () => {
    const s = world('lab1');
    const st = rivals(s)[0]!;
    st.ai!.form = -0.5;
    expect(confidence(s, st)).toBe(0);
    st.ai!.form = 0.8;
    const sure = confidence(s, st);
    expect(sure).toBeGreaterThan(0);
    player(s).cash = 5e9;
    player(s).commercial = 99;
    expect(confidence(s, st)).toBe(sure);
    expect(confidence(s, player(s))).toBe(0);
    // What they do notice is what everybody can read in the charts.
    expect(visible(s, s.playerId)).toBe(0);
  });
  it('are bolder on Hard than on Easy, in the same world with the same films and the same public', () => {
    const [easy, normal, hard] = (['easy', 'normal', 'hard'] as const).map((difficulty) => newGame({ seed: 'levels', studioName: 'T', color: '#2f43c4', mark: 0, difficulty }));
    const strip = (s: GameState) => { const c = copy(s); c.difficulty = 'normal'; player(c).cash = 0; c.ledger = normal!.ledger; return JSON.stringify([c.films, c.talent, c.market, Object.values(c.studios).filter((x) => !x.isPlayer), c.franchises]); };
    expect(strip(easy!)).toBe(strip(normal!));
    expect(strip(hard!)).toBe(strip(normal!));
    expect([easy!, normal!, hard!].map((s) => player(s).cash)).toEqual([15e6, 10e6, 5e6]);
    const R = BAL.rivalry;
    for (const k of ['court', 'drive', 'hold', 'notice'] as const) { expect(R.easy[k]).toBeLessThan(R.normal[k]); expect(R.normal[k]).toBeLessThan(R.hard[k]); }
    // The same film in front of the same public takes the same money whatever the setting says.
    const took = (['easy', 'normal', 'hard'] as const).map((d) => { const s = world('lab2'); s.difficulty = d; for (const st of rivals(s)) st.ai!.slate = 0; const f = lab(s, { marketing: 5e6, week: s.week + 1 }); advanceWeek(s); advanceWeek(s); return sum(f.gross); });
    expect(new Set(took).size).toBe(1);
  });
});

describe('the calendar', () => {
  it('names the studio’s own film as competition like anybody else’s', () => {
    const s = world('lab1');
    const mine = lab(s, { marketing: 4e6, week: s.week + 14, prefs: { title: 'First Child', genre: 'thriller', theme: 'mystery' } });
    const f = finished(s, { prefs: { genre: 'thriller', theme: 'mystery', scope: 'moderate' } });
    const list = adviseDates(s, f, s.week + 6, 26);
    const at = (w: number) => list.find((x) => x.week === w)!.reasons.map((r) => r.text).join(' ');
    expect(at(mine.release!.week)).toContain('Your own First Child opens the same week. Both want the same audience.');
    expect(at(mine.release!.week + 1)).toContain('Your own First Child opens the week before.');
    expect(at(mine.release!.week + 5)).not.toContain('First Child');
  });
});

describe('research', () => {
  it('gives the same reading however often it is opened, copied or reloaded', async () => {
    const s = world('lab1');
    const read = (g: GameState) => JSON.stringify([...GENRES.map((x) => readMarket(g, x, null)), ...THEME_IDS.map((x) => readMarket(g, null, x))]);
    const one = read(s);
    for (let i = 0; i < 5; i++) expect(read(s)).toBe(one);
    expect(read(await decode(await encode(s)))).toBe(one);
  });
});

describe('a career from version 0.9', () => {
  const bytes = () => new Uint8Array(readFileSync(new URL('./fixtures/save-v10.atl', import.meta.url)));
  const raw = () => JSON.parse(strFromU8(inflateSync(bytes().slice(8)))) as GameState;
  it('keeps its money, films, contracts, talks and openings, and starts the new records empty', async () => {
    const [was, s] = [raw(), await decode(bytes())];
    expect(player(s).cash).toBe(player(was).cash);
    expect(s.week).toBe(was.week);
    expect(s.negotiations).toEqual(was.negotiations);
    expect(s.awards).toEqual(was.awards);
    expect([s.follows, s.rivalries]).toEqual([[], []]);
    let openings = 0;
    for (const [id, f] of Object.entries(was.films)) {
      const g = s.films[Number(id)]!;
      expect(g).toMatchObject({ title: f.title, stage: f.stage, gross: f.gross, costs: f.costs, receipts: f.receipts, reception: f.reception });
      expect(filmCost(g)).toBe(filmCost(f));
      expect(g.festivals).toEqual([]);
      expect(g.deals.map(({ raise, ...d }) => { expect(raise).toBeNull(); return d; })).toEqual(f.deals);
      if (g.release?.opening) { openings++; expect(g.release.opening).toEqual({ ...f.release!.opening, weekend: null }); }
      // That weekend's chart was never kept, and is not made up now.
      if (g.studioId === s.playerId && g.release?.weeks.length && !g.digitalOnly) expect(openingReport(s, g)!.chart).toBeNull();
    }
    expect(openings).toBeGreaterThan(5);
    // A question that was never answered is not asked again, and teams go on working the way they were told to.
    expect(s.settings).toMatchObject({ tour: { state: 'off' } });
    sound(s);
  });
  it('plays on, and an exact copy tells the same story', async () => {
    const s = await decode(bytes());
    const t = await decode(await encode(s));
    for (const g of [s, t]) for (let i = 0; i < 40; i++) { for (const d of [...g.decisions]) cmd.decide(g, d.id, d.options.at(-1)!.id); advanceWeek(g); }
    expect(JSON.stringify(t)).toBe(JSON.stringify(s));
    sound(s);
  });
});
