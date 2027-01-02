import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { player, rngFor, sum } from '../src/engine/core';
import { newGame } from '../src/engine/game';
import { SCHEMA } from '../src/engine/gen/world';
import { marketList, pastTier, pastYears, readMarket } from '../src/engine/insight/intel';
import { characterWord, eras, partContext, partnersFor, returning, sharedWith } from '../src/engine/insight/lineage';
import { comparables, leftAfter, liveOffers, tagsFor, waterfall } from '../src/engine/insight/offers';
import { collaborations } from '../src/engine/insight/partnerships';
import { recordBook } from '../src/engine/insight/records';
import { commitments, slateWatch } from '../src/engine/insight/slate';
import { castStep } from '../src/engine/systems/ai';
import { averageLiked } from '../src/engine/systems/audience';
import { audienceCeiling, formatCap } from '../src/engine/systems/boxoffice';
import { bidsFor } from '../src/engine/systems/distribution';
import { stepFeats } from '../src/engine/systems/feats';
import { publicHits } from '../src/engine/systems/follow';
import { productionNeeds, reachOf } from '../src/engine/systems/filmmath';
import { foundFranchise, franchiseResult, modesFor } from '../src/engine/systems/franchise';
import { provenAt } from '../src/engine/systems/houses';
import { missingRoles } from '../src/engine/systems/production';
import { recordNotices, stepRecords } from '../src/engine/systems/records';
import { KINDS, keepView } from '../src/engine/systems/research';
import { blend, crossBlock, novelty } from '../src/engine/systems/series';
import { studioYear } from '../src/engine/systems/yearbook';
import type { CastStrategy, Film, GameState } from '../src/engine/types';
import { decode, encode } from '../src/persistence/codec';
import { checkInvariants } from '../src/sim/invariants';
import { primaryStep } from '../src/ui/steps';
import { actors, copy, gross, lab, must, play, run, world } from './helpers';

const clean = (s: GameState) => expect(checkInvariants(s).join("\n")).toBe("");
/** A film that has had its run, with given scores and takings, without waiting for one. */
function past(s: GameState, o: { gross?: number; audience?: number; critics?: number; cast?: number[]; genre?: Film['genre']; studioId?: number; week?: number } = {}): Film {
  const f = lab(s, { marketing: 5e6, week: s.week + 12, prefs: { genre: o.genre ?? 'action', theme: 'survival', structure: 'hero' } });
  f.stage = 'library';
  s.active = s.active.filter((id) => id !== f.id);
  f.release!.week = o.week ?? s.week - 20;
  f.release!.openingWeekend = (o.gross ?? 80e6) * 0.2;
  f.gross = f.gross.map((_, r) => (r ? (o.gross ?? 80e6) * 0.1 : (o.gross ?? 80e6) * 0.5)) as Film['gross'];
  f.tickets = Math.round((o.gross ?? 80e6) / 9);
  f.costs.physical = f.budget.physical;
  Object.assign(f.reception!, { audience: o.audience ?? 7.4, critics: o.critics ?? 70, votes: 9000, reviews: 200, crowd: null });
  if (o.studioId !== undefined) f.studioId = o.studioId;
  o.cast?.forEach((id, i) => { if (f.characters[i]) f.characters[i]!.actorId = id; });
  for (const c of f.characters) if (c.actorId !== null) s.talent[c.actorId]!.films.push(f.id);
  return f;
}

describe('a save from version 0.6', () => {
  it('opens with nothing invented, and plays on', async () => {
    const s = await decode(new Uint8Array(readFileSync('tests/fixtures/save-v7.atl')));
    expect(s.schema).toBe(SCHEMA);
    expect(player(s).name).toBe('Pier Nine');
    clean(s);
    // What nobody wrote down stays unknown.
    expect(s.views).toEqual([]);
    expect(s.records).toBeNull();
    expect(s.yearbooks.every((y) => y.studio === null)).toBe(true);
    const fr = s.franchises[3874]!;
    expect(fr.characters.every((c) => c.faces.every((x) => x.actorId === c.actorId || x.love === null))).toBe(true);
    const by = (title: string) => Object.values(s.films).find((f) => f.title === title && f.studioId === s.playerId)!;
    expect(liveOffers(s, by('Two Rooms'))).toHaveLength(3);
    must(cmd.takeDistribution(s, liveOffers(s, by('Two Rooms'))[0]!.id));
    const saltwater = by('Saltwater');
    run(s, 9);
    expect(saltwater.release!.weeks.length).toBeGreaterThan(0);
    expect(s.records!.length).toBeGreaterThan(0);
    run(s, 50);
    clean(s);
    expect(s.yearbooks.at(-1)!.studio).not.toBeNull();
    const again = await decode(await encode(s));
    expect(JSON.stringify(again)).toBe(JSON.stringify(s));
  });
});

describe('who came and what they thought', () => {
  it('counts every ticket once, and scores the film by the people who bought them', () => {
    const s = world('test');
    const f = play(s, lab(s, { marketing: 20e6, week: s.week + 12, quality: 70 }));
    const c = f.reception!.crowd!;
    expect(sum(c.saw)).toBe(f.tickets);
    expect(Math.abs(averageLiked(c)! - f.reception!.audience)).toBeLessThan(1.2);
    clean(s);
  });
  it('lets a film for a few be loved, and small', () => {
    const s = world('test');
    const f = play(s, lab(s, { marketing: 0.4e6, week: s.week + 12, quality: 86, crowd: 88, critics: 92, regions: [0], type: 'limited', prefs: { genre: 'documentary', theme: 'music', structure: 'portrait', scope: 'contained' } }));
    expect(f.reception!.audience).toBeGreaterThan(7.6);
    expect(gross(f)).toBeLessThan(150e6);
  });
});

describe('characters and the people who play them', () => {
  const setup = () => {
    const s = world('test');
    const [a, b] = actors(s).filter((t) => t.gender === 'f').slice(0, 2);
    const f = past(s, { audience: 8.2 });
    for (const c of f.characters) c.gender = 'any';
    f.characters[0]!.actorId = a!.id;
    f.characters[0]!.perf = 88;
    const fr = foundFranchise(s, f);
    return { s, f, fr, a: a!, b: b!, hero: fr.characters.find((c) => c.id === f.characters[0]!.originId)! };
  };
  it('remembers a loved version after someone else takes the part, and forgives a better one', () => {
    const { s, fr, a, b, hero } = setup();
    const loved = hero.faces[0]!.love!;
    const go = (perf: number) => {
      const g = copy(s);
      const h = must(cmd.createProject(g, must(cmd.draftFranchiseFilm(g, fr.id, 'sequel'))));
      const part = h.characters.find((c) => c.originId === hero.id)!;
      part.actorId = b.id;
      part.perf = perf;
      h.stage = 'library';
      h.release = { ...past(copy(g)).release!, week: g.week - 2 };
      h.gross = [60e6, 10e6, 10e6, 5e6, 5e6, 5e6];
      h.reception = { ...g.films[fr.films[0]!]!.reception!, audience: 7.6 };
      franchiseResult(g, h);
      return { g, h, o: g.franchises[fr.id]!.characters.find((c) => c.id === hero.id)!, fr: g.franchises[fr.id]! };
    };
    const [weak, great] = [go(45), go(92)];
    for (const x of [weak, great]) {
      expect(x.o.faces.map((p) => p.actorId)).toEqual([a.id, b.id]);
      expect(x.o.faces[0]!.love).toBe(loved);
      expect(x.fr.films).toHaveLength(2);
    }
    expect(great.o.faces[1]!.love!).toBeGreaterThan(weak.o.faces[1]!.love!);
    expect(great.fr.loyalty).toBeGreaterThanOrEqual(weak.fr.loyalty);
    // The casting desk hears about the past in words, with nothing to solve.
    const next = must(cmd.createProject(weak.g, must(cmd.draftFranchiseFilm(weak.g, fr.id, 'sequel'))));
    const part = next.characters.find((c) => c.originId === hero.id)!;
    const x = partContext(weak.g, next, part)!;
    expect(x.known?.id).toBe(a.id);
    expect(returning(weak.g, next, part, weak.g.talent[a.id]!)).toMatch(/Has played .+ once/);
    expect(returning(weak.g, next, part, weak.g.talent[b.id]!)).toMatch(/Audiences think of/);
    for (const w of [characterWord(hero).word, returning(weak.g, next, part, weak.g.talent[a.id]!)!]) expect(w).not.toMatch(/\d/);
  });
  it('makes a small part a favorite for how it was played, not for how famous the actor is', () => {
    const love = (fame: number, perf: number) => {
      const s = world('test');
      const f = past(s, { audience: 8 });
      const c = f.characters.find((x) => x.importance === 'supporting')!;
      s.talent[c.actorId!]!.fame = fame;
      c.perf = perf;
      const fr = foundFranchise(s, f);
      return fr.characters.find((x) => x.id === c.originId)!.popularity;
    };
    expect(love(95, 60)).toBe(love(5, 60));
    expect(love(5, 92)).toBeGreaterThan(love(95, 50));
  });
  it('hands a story to new people, and tells that apart from more of the same', () => {
    const { s, f, fr } = setup();
    fr.lastRelease = s.week - 52 * 5;
    expect(modesFor(s, fr)).toContain('generation');
    const next = must(cmd.draftFranchiseFilm(s, fr.id, 'generation'));
    expect(next.characters.filter((c) => c.importance === 'lead').every((c) => c.originId === null)).toBe(true);
    expect(next.characters.some((c) => c.originId !== null)).toBe(true);
    const more = must(cmd.draftFranchiseFilm(s, fr.id, 'sequel'));
    const of = (c: typeof next) => novelty(s, { id: -1, ...c } as unknown as Film, fr);
    expect(of(next)).toBeGreaterThan(of(more));
    // The label alone is worth nothing: the same film called something else is exactly as new.
    expect(of({ ...more, mode: 'generation' })).toBe(of(more));
    const g = must(cmd.createProject(s, next));
    Object.assign(g, { stage: 'library', release: { ...f.release!, week: s.week - 1 }, gross: f.gross, reception: f.reception });
    franchiseResult(s, g);
    expect(eras(s, fr).map((e) => e.films.length)).toEqual([1, 1]);
  });
});

describe('two franchises in one film', () => {
  const setup = () => {
    const s = world('test');
    const [a, b] = [past(s), past(s, { genre: 'action', cast: actors(s).slice(40, 46).map((t) => t.id) })];
    return { s, x: foundFranchise(s, a), y: foundFranchise(s, b) };
  };
  it('needs both sets of rights and a real part for each', () => {
    const { s, x, y } = setup();
    const c = must(cmd.draftFranchiseFilm(s, x.id, 'crossover', y.id));
    expect(crossBlock(s, c as never, s.playerId)).toBeNull();
    expect(cmd.createProject(copy(s), { ...c, characters: c.characters.filter((p) => !y.characters.some((o) => o.id === p.originId)) }).ok).toBe(false);
    const lost = copy(s);
    lost.franchises[y.id]!.ownerId = Object.values(lost.studios).find((st) => !st.isPlayer)!.id;
    expect(cmd.createProject(lost, c).ok).toBe(false);
    expect(partnersFor(s, x).map((p) => p.fr.id)).toEqual([y.id]);
  });
  it('is one film in both histories, once in the studio’s own, and draws nobody twice', () => {
    const { s, x, y } = setup();
    const c = must(cmd.draftFranchiseFilm(s, x.id, 'crossover', y.id));
    const f = must(cmd.createProject(s, c));
    const old = past(copy(s));
    Object.assign(f, { stage: 'library', release: { ...old.release!, week: s.week - 1 }, gross: old.gross, tickets: old.tickets, reception: old.reception, costs: old.costs, script: old.script });
    s.active = s.active.filter((id) => id !== f.id);
    franchiseResult(s, f);
    franchiseResult(s, f);
    expect(x.films.filter((id) => id === f.id)).toHaveLength(1);
    expect(y.films.filter((id) => id === f.id)).toHaveLength(1);
    expect(sharedWith(s, f, x)).toBe(y);
    expect(sharedWith(s, f, y)).toBe(x);
    // Nobody from one series becomes a character of the other.
    expect(x.characters.some((p) => y.characters.some((q) => q.id === p.id))).toBe(false);
    clean(s);
  });
  it('fits better when the two belong together', () => {
    const { s, x, y } = setup();
    const c = must(cmd.draftFranchiseFilm(s, x.id, 'crossover', y.id));
    const shape = { ...c, genre2: null, theme2: null, franchiseId: x.id, crossId: y.id } as never;
    const near = blend(s, shape);
    y.genre = 'musical';
    y.genre2 = null;
    y.theme = 'romance';
    expect(blend(s, shape)).toBeLessThan(near);
  });
});

describe('distributors', () => {
  const offered = () => {
    const s = world('test');
    const f = lab(s, { marketing: 1e6, week: s.week + 12, quality: 74, critics: 84 });
    Object.assign(f, { stage: 'finished', release: null, campaign: null });
    for (let i = 0; i < 12 && s.distributionOffers.length < 3; i++) s.distributionOffers.push(...bidsFor(s, f, rngFor(s, 'offers')));
    return { s, f, offers: liveOffers(s, f) };
  };
  it('describe themselves only in ways the contract bears out', () => {
    const { s, f, offers } = offered();
    expect(offers.length).toBeGreaterThan(1);
    for (const o of offers) {
      const tags = tagsFor(s, f, o, offers);
      expect(tags.length).toBeLessThanOrEqual(3);
      const same = offers.filter((x) => x !== o && x.terms.regions.some((r) => o.terms.regions.includes(r)));
      if (tags.includes('Lowest fee')) expect(same.every((x) => x.terms.feePct > o.terms.feePct)).toBe(true);
      if (tags.includes('Greater reach')) expect(same.every((x) => sum(x.terms.reach) < sum(o.terms.reach))).toBe(true);
      if (tags.includes('Regional focus')) expect(o.terms.regions).not.toContain(0);
      expect(tags.join(' ')).not.toMatch(/best|\$|profit/i);
      // A guarantee that can grow is one more line.
      expect(waterfall(o)).toHaveLength(o.terms.raise ? 5 : 4);
      expect(leftAfter(f, o).some((r) => o.terms.regions.includes(r))).toBe(false);
    }
    clean(s);
  });
  it('earn a record from real releases, counted once', () => {
    const { s, f, offers } = offered();
    const o = offers[0]!;
    expect(provenAt(s, { id: o.distributorId }, 'thriller').films).toBe(comparables(s, o.distributorId, f).of);
    const before = provenAt(s, { id: o.distributorId }, 'thriller').films;
    must(cmd.takeDistribution(s, o.id));
    // A signature proves nothing. The finished run does.
    expect(provenAt(s, { id: o.distributorId }, 'thriller').films).toBe(before);
    f.stage = 'library';
    f.release = past(copy(s)).release;
    f.gross = [30e6, 0, 0, 0, 0, 0];
    expect(provenAt(s, { id: o.distributorId }, 'thriller').films).toBe(before + 1);
  });
});

describe('a team with something to look for', () => {
  it('brings back different people for the same film', () => {
    const base = world('test');
    const hire = (strategy: CastStrategy) => {
      const out = { fame: 0, fees: 0, n: 0 };
      for (let k = 0; k < 6; k++) {
        const s = copy(base);
        run(s, k);
        player(s).cash = 80e6;
        const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'thriller', scope: 'moderate' }), 30e6));
        f.stage = 'packaging';
        f.script = { quality: 66, originality: 55, drafts: 1, writerId: null, writerFee: 0, log: [] };
        must(cmd.setDelegation(s, f.id, { casting: 'delegate' }, { strategy }));
        for (let i = 0; i < 6 && (missingRoles(f).length || f.directorId === null); i++) castStep(s, f, f.people.cast + f.people.director, 0.7);
        for (const c of f.characters) if (c.actorId !== null && c.importance !== 'minor') { out.fame += s.talent[c.actorId]!.fame; out.fees += c.salary; out.n++; }
      }
      return { fame: out.fame / out.n, fees: out.fees / out.n };
    };
    const [stars, craft, fresh, thrift] = [hire('stars'), hire('craft'), hire('discovery'), hire('thrift')];
    expect(stars.fame).toBeGreaterThan(craft.fame);
    expect(craft.fame).toBeGreaterThan(fresh.fame);
    expect(thrift.fees).toBeLessThan(stars.fees);
  });
  it('starts a new film from the studio’s choice, and leaves older films as they were', () => {
    const s = newGame({ seed: 'prio', studioName: 'Test Pictures', color: '#2f43c4', mark: 0, difficulty: 'normal' });
    const a = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama' })));
    must(cmd.setSettings(s, { strategy: 'discovery' }));
    const b = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama' })));
    expect([a.castStrategy, b.castStrategy]).toEqual(['balanced', 'discovery']);
    must(cmd.setDelegation(s, b.id, {}, { strategy: 'craft' }));
    expect(s.settings.strategy).toBe('discovery');
  });
});

describe('the slate', () => {
  it('names one thing to do for a film, and a waiting decision comes first', () => {
    const s = world('test');
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama' })));
    expect(primaryStep(s, f)).toMatchObject({ mine: true, does: 'tab', tab: 'script' });
    s.decisions.push({ id: 1, kind: 'dispute', week: s.week, expires: s.week + 2, filmId: f.id, title: 'A question', body: '', options: [], fallback: '', data: {} } as never);
    expect(primaryStep(s, f)).toMatchObject({ does: 'decide', title: 'A question' });
    s.decisions = [];
    const g = past(s, { audience: 5 });
    expect(primaryStep(s, g)).toMatchObject({ cta: 'View final result', tab: 'money' });
    g.reception!.audience = 8;
    g.release!.weeks = [{ ...({} as Film['release'] & object), week: s.week - 5 } as never];
    expect(primaryStep(s, g).does).toBe('new');
  });
  it('sees two of its own films opening into each other, and says nothing when there is nothing', () => {
    const s = world('test');
    const [a, b] = [lab(s, { marketing: 5e6, week: s.week + 14 }), lab(s, { marketing: 5e6, week: s.week + 15 })];
    const before = JSON.stringify(s);
    expect(slateWatch(s).get(a.id)!.map((w) => w.key)).toContain('clash');
    expect(JSON.stringify(s)).toBe(before);
    b.release!.week = s.week + 24;
    expect(slateWatch(s).get(a.id)!.map((w) => w.key)).not.toContain('clash');
    expect(commitments(s)).toEqual([]);
  });
});

describe('the record book', () => {
  it('passes from one film to the next, keeps the old figure, and never writes the same thing twice', () => {
    const s = world('test');
    s.records = [];
    const rival = Object.values(s.studios).find((x) => !x.isPlayer)!.id;
    const a = past(s, { gross: 5e9, studioId: rival });
    stepRecords(s, [a], []);
    a.gross = a.gross.map((x) => x * 1.1) as Film['gross'];
    stepRecords(s, [a], []);
    const held = () => s.records!.filter((r) => r.key === 'world');
    expect(held()).toHaveLength(1);
    expect(held()[0]!.value).toBe(gross(a));
    const was = held()[0]!.value;
    s.week += 100;
    const b = past(s, { gross: 8e9 });
    const taken = stepRecords(s, [b], []);
    expect(taken.get(b.id)).toContain('world');
    a.gross = a.gross.map((x) => x * 1.01) as Film['gross'];
    stepRecords(s, [a, b], []);
    expect(held().map((r) => r.value)).toEqual([was, gross(b)]);
    const n = s.news.length;
    recordNotices(s, taken);
    recordNotices(s, new Map());
    expect(s.news.length).toBeLessThanOrEqual(n + 1);
    const row = recordBook(s, null).find((r) => r.key === 'world')!;
    expect(row.industry!.film.id).toBe(b.id);
    expect(row.own!.film.id).toBe(b.id);
    expect(row.before.map((x) => x.filmId)).toEqual([a.id]);
    clean(s);
  });
  it('leaves scores out until enough people have judged a finished run', () => {
    const s = world('test');
    s.records = [];
    const f = past(s, { audience: 9.6, critics: 99, gross: 4e6 });
    stepRecords(s, [], [f]);
    expect(s.records.some((r) => r.key === 'critics' || r.key === 'audience')).toBe(false);
  });
});

describe('one year of the studio', () => {
  it('adds up from the year’s own records, and is honest about an empty one', () => {
    const s = world('test');
    const f = lab(s, { marketing: 15e6, week: s.week + 12, quality: 72 });
    run(s, 104);
    const mine = s.yearbooks.filter((y) => y.studio);
    expect(mine.length).toBeGreaterThan(0);
    for (const b of mine) {
      const y = s.years.find((x) => x.year === b.year)!;
      expect(b.studio!.gross).toBe(Math.round(y.studioGross[s.playerId] ?? 0));
      expect(b.studio!.share).toBeLessThanOrEqual(1);
      if (!b.studio!.opened.length) expect([b.studio!.breakout, b.studio!.letdown].filter((x) => x !== null).length).toBeLessThanOrEqual(1);
    }
    expect(mine.flatMap((b) => b.studio!.opened).filter((id) => id === f.id)).toHaveLength(1);
    // The takings of a run that crosses New Year are split between the years they were taken in.
    expect(Math.abs(sum(mine.map((b) => b.studio!.gross)) - gross(f))).toBeLessThan(5);
    const empty = studioYear(world('test'), 9999);
    expect(empty).toMatchObject({ opened: [], digital: [], gross: 0, rank: null, breakout: null, wins: [] });
  });
});

describe('people who keep working together', () => {
  it('are read from released credits and nothing else', () => {
    const s = world('test');
    const [a, b] = actors(s).slice(60, 62);
    const one = past(s, { cast: [a!.id, b!.id], gross: 50e6 });
    expect(collaborations(s, a!).some((x) => x.other === b)).toBe(false);
    const two = past(s, { cast: [a!.id, b!.id], gross: 70e6 });
    const x = collaborations(s, a!).find((p) => p.other === b)!;
    expect(x.films.map((f) => f.film.id).sort()).toEqual([one.id, two.id].sort());
    expect(x.gross).toBe(gross(one) + gross(two));
    expect(collaborations(s, b!).find((p) => p.other === a)!.gross).toBe(x.gross);
    const coming = lab(s, { marketing: 5e6, week: s.week + 12, stars: [a!, b!] });
    a!.films.push(coming.id);
    b!.films.push(coming.id);
    expect(collaborations(s, a!).find((p) => p.other === b)!.films).toHaveLength(2);
  });
});

describe('what research said before', () => {
  it('is kept as it stood, by kind and place, and is never made up', () => {
    const s = world('test');
    s.departments.marketing.level = 5;
    s.research = null;
    s.trade = null;
    keepView(s);
    const year = pastYears(s)[0]!;
    for (const r of [...marketList(s, 'genre', null), ...marketList(s, 'theme', 2)]) {
      const at = r.theme ? 2 : null;
      expect(pastTier(s, year, r.genre, r.theme, at)).toBe(readMarket(s, r.genre, r.theme, at).tier);
    }
    const before = JSON.stringify(s.views);
    s.market.genre = s.market.genre.map((x) => x * 1.6);
    run(s, 10);
    expect(JSON.stringify(s.views)).toBe(before);
    expect(pastTier(s, year - 1, 'drama', null)).toBeNull();
    s.views[0]!.tiers[0] = s.views[0]!.tiers[0]!.slice(1);
    expect(pastTier(s, year, 'drama', null)).toBeNull();
    expect(new Set(KINDS.map((k) => k.join())).size).toBe(KINDS.length);
  });
  it('says nothing about a year when the studio knew nothing', () => {
    const s = world('test');
    s.departments.marketing.level = 0;
    s.research = null;
    s.trade = null;
    keepView(s);
    expect(s.views).toEqual([]);
  });
});

describe('rivals', () => {
  it('react to hits the public has seen, differently, and not to private results', () => {
    const s = world('test');
    const f = past(s, { gross: 900e6, genre: 'horror' });
    const seen = publicHits(s);
    expect(seen.some((h) => h.film === f)).toBe(true);
    const flop = past(s, { gross: 3e6, genre: 'horror' });
    expect(publicHits(s).some((h) => h.film === flop)).toBe(false);
  });
});

describe('milestones of a series', () => {
  it('are told once, together, and never twice', () => {
    const s = world('test');
    s.feats = [];
    const a = past(s, { gross: 60e6 });
    const fr = foundFranchise(s, a);
    const b = past(s, { gross: 400e6, audience: 8.4, week: s.week - 2 });
    b.franchiseId = fr.id;
    fr.films.push(b.id);
    const told = stepFeats(s).filter((x) => x.filmId === b.id);
    expect(told).toHaveLength(1);
    expect(s.feats.some((x) => x.key.startsWith(`entry:${fr.id}`))).toBe(true);
    expect(stepFeats(s)).toEqual([]);
  });
  it('are not announced years later, when an older save is opened or an old film becomes a series', () => {
    const s = world('test');
    s.feats = [];
    const a = past(s, { gross: 300e6, week: s.week - 200 });
    const fr = foundFranchise(s, a);
    const b = past(s, { gross: 400e6, week: s.week - 100 });
    b.franchiseId = fr.id;
    fr.films.push(b.id);
    const told = stepFeats(s);
    expect(told.some((x) => x.text.includes(`first ${fr.name} film`))).toBe(false);
    expect(s.feats.filter((x) => x.key.startsWith(`entry:${fr.id}`)).every((x) => x.old)).toBe(true);
  });
  it('and its record starts with whoever is ahead, and is never taken from itself', () => {
    const s = world('test');
    s.records = null;
    const series = (gross: number, studioId: number) => {
      const a = past(s, { gross, studioId });
      const fr = foundFranchise(s, a);
      const b = past(s, { gross, studioId });
      b.franchiseId = fr.id;
      fr.films.push(b.id);
      return { fr, b };
    };
    const rival = Object.values(s.studios).find((x) => !x.isPlayer)!.id;
    const small = series(6e9, s.playerId);
    const big = series(9e9, rival);
    const n = s.news.length;
    s.week = Math.max(s.week, 200);
    recordNotices(s, stepRecords(s, [small.b, big.b], []));
    expect(s.records!.filter((x) => x.key === 'series').map((x) => x.franchiseId)).toEqual([big.fr.id]);
    expect(s.news.slice(n).some((x) => x.text.includes('films hold'))).toBe(false);
  });
});

describe('money on a mid-size film', () => {
  const film = (scope: 'contained' | 'moderate' | 'epic', times: number) => {
    const s = world('lab1');
    const f = lab(s, { marketing: 2e6, week: s.week + 9, quality: 74, prefs: { scope } });
    const need = productionNeeds(f);
    f.budget.physical = need.physical * times;
    f.budget.post = need.post * times;
    return { f, reach: reachOf(f), people: sum(audienceCeiling(s, f, 1)) };
  };
  it('reaches more people when a story can use it, most of all in the middle, and not without limit', () => {
    const [small, middle, big] = (['contained', 'moderate', 'epic'] as const).map((x) => film(x, 1.6).reach);
    expect(middle).toBeGreaterThan(small!);
    expect(middle).toBeGreaterThan(big!);
    expect(film('moderate', 1).reach).toBe(0);
    expect(film('moderate', 1.6).people).toBeGreaterThan(film('moderate', 1).people * 1.05);
    expect(film('moderate', 40).reach).toBe(film('moderate', 80).reach);
  });
  it('is worth less when it does not show on the screen', () => {
    const { f, reach } = film('moderate', 1.6);
    f.craft!.production = 50;
    expect(reachOf(f)).toBeLessThan(reach * 0.2);
  });
  it('gives a specialized release of a mid-size film more theatres than one of a small film, and fewer than a wide one', () => {
    const cap = (scope: 'contained' | 'moderate', releaseType: 'limited' | 'wide') => formatCap({ scope, releaseType }, 0);
    expect(cap('moderate', 'limited')).toBeGreaterThan(cap('contained', 'limited'));
    expect(cap('moderate', 'limited')).toBeLessThan(cap('moderate', 'wide'));
  });
});
