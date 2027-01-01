import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { advanceTo } from '../src/engine/advance';
import * as cmd from '../src/engine/commands';
import { DIRECTIONS } from '../src/engine/config/direction';
import { FIRST_FILMS } from '../src/engine/config/presets';
import { filmProfit, player, rngFor, sum } from '../src/engine/core';
import { advanceWeek, newGame } from '../src/engine/game';
import { distinctions } from '../src/engine/insight/distinctions';
import { FIT_BANDS, fitBand, fitLabel, fitRank } from '../src/engine/insight/fit';
import { frontPage, subject } from '../src/engine/insight/frontpage';
import { ANY, filmography, inOrder, only } from '../src/engine/insight/library';
import { comparables, liveOffers, strategy, tagsFor } from '../src/engine/insight/offers';
import { closeToHome, pastWeeks, pieces } from '../src/engine/insight/paper';
import { earliestOpening } from '../src/engine/insight/ready';
import { received } from '../src/engine/insight/received';
import { HORIZONS, wall } from '../src/engine/insight/wall';
import { allModes, hands, JOBS, modeOf } from '../src/engine/systems/authority';
import { roleFit } from '../src/engine/systems/casting';
import { bidsFor } from '../src/engine/systems/distribution';
import { stepFeats } from '../src/engine/systems/feats';
import { stepLegacy } from '../src/engine/systems/legacy';
import { creditRun, NOTICED, studioResult } from '../src/engine/systems/results';
import { belief, directorReads, hearReading, writerReads } from '../src/engine/systems/vision';
import { heartOf, HEARTS, heartsFor, keyParts, partWeights } from '../src/engine/systems/weights';
import type { Decision, Film, GameState, Mode } from '../src/engine/types';
import { decode, encode } from '../src/persistence/codec';
import { upgrade } from '../src/persistence/migrations';
import { checkInvariants } from '../src/sim/invariants';
import { rowsFor, sortRows } from '../src/ui/talentTools';
import { actors, copy, lab, must, play, run, world, wayOut } from './helpers';

/** Reads something and proves that reading left no mark, on the luck still to come as much as on anything else. */
const frozen = <T,>(s: GameState, read: () => T): T => { const was = JSON.stringify(s); const out = read(); expect(JSON.stringify(s)).toBe(was); return out; };
const clean = (s: GameState) => { expect(checkInvariants(s)).toEqual([]); expect(JSON.parse(JSON.stringify(s))).toEqual(s); };
const begin = (s: GameState, mode: Mode, i = 0): Film => {
  const f = must(cmd.createProject(s, cmd.draftConcept(s, { ...FIRST_FILMS[i]!.pick, source: 'generated' }), FIRST_FILMS[i]!.total));
  must(cmd.setDelegation(s, f.id, allModes(mode), { brief: { ...f.brief, budget: 1.5e6 } }));
  return f;
};
const plans = (s: GameState, f: Film) => s.decisions.filter((d) => d.kind === 'plan' && d.filmId === f.id);
/** Weeks until the team puts a plan on the desk. Everything else is settled the way it would settle itself. */
const nextPlan = (s: GameState, f: Film, weeks = 60): Decision | undefined => {
  for (let i = 0; i < weeks && !plans(s, f).length; i++) { advanceWeek(s); for (const d of s.decisions.slice()) if (d.kind !== 'plan') must(cmd.decide(s, d.id, wayOut(d) ?? d.fallback)); }
  return plans(s, f)[0];
};
const spent = (s: GameState, f: Film) => s.ledger.filter((e) => e.filmId === f.id && e.amount < 0).length;
/** Six years of everybody, and of a studio that released films of its own, made once. */
let long: string | null = null;
const years = (): GameState => {
  if (!long) {
    const s = world('years', 4);
    for (const [i, q] of [84, 58, 72, 40].entries()) play(s, lab(s, { prefs: { title: `Reel ${i + 1}` }, quality: q, critics: q, marketing: 8e6, week: s.week + 9 }));
    run(s, 30);
    long = JSON.stringify(s);
  }
  return JSON.parse(long) as GameState;
};

describe('how somebody suits a part', () => {
  it('is one of five words with no gaps, and says nothing for somebody who cannot play it', () => {
    expect(FIT_BANDS).toHaveLength(5);
    expect(fitBand(null)).toBeNull();
    expect(fitBand(0)).toBeNull();
    expect(fitLabel(0)).not.toMatch(/fit/i);
    for (const b of FIT_BANDS) {
      expect(fitBand(Math.max(b.from, 0.01))).toBe(b.id);
      if (b.from > 0) expect(fitBand(b.from - 0.01)).not.toBe(b.id);
    }
    for (let x = 1; x <= 100; x++) expect(fitRank(x)).toBeLessThanOrEqual(fitRank(x - 1 || 0.5));
  });
  it('puts people with one word in order of what they ask, so the list never gives away who is ahead', () => {
    const s = world('fit');
    const f = begin(s, 'manual');
    const role = f.characters[0]!;
    const rows = frozen(s, () => sortRows(rowsFor(s, 'actor', { film: f, kind: 'actor', role }), 'fit', ''));
    let hidden = 0;
    rows.forEach((r, i) => {
      const was = rows[i - 1];
      if (!was) return;
      expect(fitRank(was.fit!)).toBeLessThanOrEqual(fitRank(r.fit!));
      if (fitRank(was.fit!) === fitRank(r.fit!) && was.fit! < r.fit!) hidden++;
    });
    expect(hidden).toBeGreaterThan(20);
    // The figure behind the word is the one the film is made from, as it always was.
    for (const r of rows.slice(0, 20)) expect(r.fit).toBe(roleFit(s, r.t, role, f));
  });
});

describe('who decides', () => {
  it('starts by hand, asks once there is somebody to ask, and lets one film differ', () => {
    const s = world('who');
    const f = must(cmd.createProject(s, cmd.draftConcept(s, {}), 2e6));
    for (const j of JOBS) expect(modeOf(s, f, j)).toBe('manual');
    s.departments.casting.level = 2;
    expect(modeOf(s, f, 'casting')).toBe('recommend');
    expect(modeOf(s, f, 'writing')).toBe('manual');
    must(cmd.setDelegation(s, f.id, { casting: 'delegate' }));
    const g = must(cmd.createProject(s, cmd.draftConcept(s, {}), 2e6));
    expect([modeOf(s, f, 'casting'), modeOf(s, g, 'casting')]).toEqual(['delegate', 'recommend']);
    must(cmd.setDelegation(s, f.id, { casting: null }));
    expect(modeOf(s, f, 'casting')).toBe('recommend');
    // Rivals run themselves whatever the player chose.
    const r = Object.values(s.films).find((x) => x.studioId !== s.playerId && x.stage === 'packaging')!;
    expect(hands(s, r, 'casting')).toBe(true);
  });
  it('brings one plan with names and prices, commits nothing before a yes, and pays what the page said once', () => {
    for (const seed of ['plan1', 'plan2']) {
      const s = world(seed);
      const f = begin(s, 'recommend');
      const d = nextPlan(s, f)!;
      expect(d, seed).toBeTruthy();
      expect(d.terms!.length).toBeGreaterThan(1);
      expect(f.script.writerId).toBeNull();
      expect(spent(s, f)).toBe(0);
      expect(plans(s, f)).toHaveLength(1);
      const no = copy(s);
      must(cmd.decide(no, d.id, 'keep'));
      expect(no.films[f.id]!.script.writerId).toBeNull();
      expect(modeOf(no, no.films[f.id]!, 'writing')).toBe('manual');
      const cash = player(s).cash;
      must(cmd.decide(s, d.id, 'go'));
      expect(f.script.writerId).toBe(d.data.t0);
      expect(cash - player(s).cash).toBe(d.data.f0);
      expect(cmd.decide(s, d.id, 'go').ok).toBe(false);
      expect(cash - player(s).cash).toBe(d.data.f0);
      clean(s);
    }
  });
  it('takes a film to theatres on approvals alone, and keeps what was signed when a job is taken back', () => {
    // In the first of these, somebody signed is busy in the first week the cameras could roll.
    for (const seed of ['w3', 'w2']) {
    const s = world(seed);
    player(s).cash = 30e6;
    const f = begin(s, 'recommend');
    let asked = 0;
    for (let i = 0; i < 140 && f.stage !== 'released'; i++) {
      const d = nextPlan(s, f, 1);
      if (!d) continue;
      asked++;
      const was = f.script.writerId;
      if (asked === 2) { const c = copy(s); must(cmd.setDelegation(c, f.id, allModes('manual'))); expect(c.films[f.id]!.script.writerId).toBe(was); expect(plans(c, c.films[f.id]!)).toEqual([]); }
      must(cmd.decide(s, d.id, 'go'));
    }
    expect(f.stage, seed).toBe('released');
    expect(asked).toBeGreaterThanOrEqual(4);
    clean(s);
    }
  });
  it('never asks for a routine yes on a film it was given, and still stops at what it may not do', () => {
    const s = world('w2');
    player(s).cash = 30e6;
    const f = begin(s, 'delegate');
    for (let i = 0; i < 140 && f.stage !== 'released' && f.stage !== 'library'; i++) { advanceWeek(s); expect(plans(s, f), `week ${i}`).toEqual([]); for (const d of s.decisions.slice()) must(cmd.decide(s, d.id, wayOut(d) ?? d.fallback)); }
    expect(f.stage === 'released' || f.digitalOnly).toBeTruthy();
    const poor = world('poor');
    const g = begin(poor, 'delegate');
    for (let i = 0; i < 60 && g.stage !== 'packaging'; i++) advanceWeek(poor);
    player(poor).cash = 10_000;
    run(poor, 20);
    expect(['packaging', 'writing', 'concept']).toContain(g.stage);
    expect(player(poor).cash).toBeGreaterThanOrEqual(0);
  });
  it('reads older saves by what really happened in them', async () => {
    const old = (o: object) => ({ schema: 13, playerId: 1, settings: { signoff: true, autoEvents: false, delegate: { writing: true, casting: false, greenlight: false, production: false, marketing: true, release: true }, ...o }, films: { 5: { id: 5, studioId: 1, stage: 'packaging', brief: { budget: null }, delegate: { writing: true, casting: true, greenlight: false, production: false, marketing: true, release: true } } } });
    const up = (o: object) => { const x = old(o); upgrade(x as unknown as Parameters<typeof upgrade>[0]); return x as unknown as GameState; };
    const a = up({});
    expect(a.settings.modes).toEqual({ writing: 'delegate', casting: 'manual', greenlight: 'manual', production: 'manual', marketing: 'recommend', release: 'recommend' });
    expect(a.films[5]!.modes).toEqual({ casting: 'delegate' });
    const b = up({ signoff: false, autoEvents: true });
    expect([b.settings.modes.release, b.settings.modes.production]).toEqual(['delegate', 'delegate']);
    expect(JSON.stringify(b)).not.toMatch(/signoff|autoEvents|"delegate":/);
  });
});

describe('an offer to release a film', () => {
  it('names its week, its theatres and its terms, and signing makes exactly those true', () => {
    let signed = 0;
    for (const seed of ['off1', 'off2', 'off3']) {
      const s = world(seed);
      const f = lab(s, { quality: 78, critics: 82, marketing: 0, week: s.week + 20, regions: [] });
      f.stage = 'finished'; f.release = null; f.campaign = null;
      s.distributionOffers = bidsFor(s, f, rngFor(s, 'offers'));
      const all = frozen(s, () => liveOffers(s, f));
      if (!all.length) continue;
      for (const o of all) frozen(s, () => { expect(o.terms.week).toBeGreaterThan(s.week); expect(strategy(o, all).length).toBeGreaterThan(5); tagsFor(s, f, o, all); for (const c of comparables(s, o.distributorId, f).list) expect(s.films[c.film.id]!.release!.weeks.length).toBeGreaterThan(0); });
      const o = all[0]!;
      const cash = player(s).cash;
      must(cmd.takeDistribution(s, o.id));
      signed++;
      expect(f.deals).toHaveLength(1);
      expect(f.deals[0]!.regions).toEqual(o.terms.regions);
      if (f.deals[0]!.timing === 'distributor') expect(f.release!.week).toBe(o.terms.week);
      expect(player(s).cash - cash).toBeLessThanOrEqual(o.terms.minimumGuarantee);
      expect(cmd.takeDistribution(s, o.id).ok).toBe(false);
      for (const x of liveOffers(s, f)) expect(x.terms.regions.some((r) => o.terms.regions.includes(r))).toBe(false);
      clean(s);
    }
    expect(signed).toBeGreaterThan(0);
  });
});

describe('guidance', () => {
  it('opens the same studio in the same world whatever was asked for', () => {
    const open = () => newGame({ seed: 'guide', studioName: 'Same', color: '#2f43c4', mark: 0, difficulty: 'normal' });
    const [a, b, c] = [open(), open(), open()];
    a.settings.tour.state = 'on'; b.settings.tour.state = 'off'; c.settings.tour.state = 'off';
    c.settings.hints = false;
    for (const s of [a, b, c]) run(s, 12);
    const bare = (s: GameState) => { const x = copy(s) as Partial<GameState>; delete x.settings; return x; };
    expect(bare(b)).toEqual(bare(a));
    expect(bare(c)).toEqual(bare(a));
  });
});

describe('what a film rests on', () => {
  it('shares one film out among its parts, so more parts or one big name are not a better film', () => {
    const s = world('heart');
    let kinds = new Set<string>();
    for (const f of Object.values(s.films).filter((x) => x.characters.length > 2).slice(0, 400)) {
      const w = partWeights(f);
      expect([...w.values()].every((x) => x > 0)).toBe(true);
      kinds = kinds.add(heartOf(f));
      const main = f.characters.filter((c) => c.importance !== 'minor');
      // An extra lead past the third takes its share from the others.
      const crowd = { ...f, characters: [...f.characters, ...Array.from({ length: 6 }, (_, i) => ({ ...main[0]!, id: 900 + i, importance: 'minor' as const }))] };
      const cw = partWeights(crowd);
      expect(sum(crowd.characters.filter((c) => c.importance === 'minor').map((c) => cw.get(c.id)!))).toBeLessThan(sum([...cw.values()]) * 0.5);
      for (const h of heartsFor(f)) expect(HEARTS[h].label.length).toBeGreaterThan(5);
    }
    expect(kinds.size).toBeGreaterThanOrEqual(3);
  });
  it('can be changed by agreement, and what was agreed goes when its parts do', () => {
    const s = world('heart');
    const f = Object.values(s.films).find((x) => heartsFor(x).includes('group') && heartOf(x) !== 'group')!;
    f.heart = 'group';
    expect(heartOf(f)).toBe('group');
    expect(keyParts(f).length).toBeGreaterThanOrEqual(5);
    f.characters = f.characters.slice(0, 3);
    expect(heartOf(f)).not.toBe('group');
  });
});

describe('a writer or a director with their own idea', () => {
  const found = (seed: string) => {
    const s = world(seed);
    player(s).cash = 50e6;
    for (let i = 0; i < 4; i++) {
      const f = begin(s, 'manual', i % FIRST_FILMS.length);
      const t = Object.values(s.talent).find((x) => x.kind === 'director' && x.retired === null && directorReads(s, x, f));
      if (t) return { s, f, t };
    }
    throw new Error('Nobody had an idea');
  };
  it('comes from some people on some films, the same every time it is asked', () => {
    const s = world('ideas');
    const f = begin(s, 'manual');
    const who = (k: 'director' | 'writer') => Object.values(s.talent).filter((t) => t.kind === k && t.retired === null);
    const d = frozen(s, () => who('director').map((t) => directorReads(s, t, f)));
    const w = frozen(s, () => who('writer').map((t) => writerReads(s, t, f)));
    expect(who('director').map((t) => directorReads(s, t, f))).toEqual(d);
    for (const list of [d, w]) { const n = list.filter(Boolean).length / list.length; expect(n).toBeGreaterThan(0.02); expect(n).toBeLessThan(0.5); }
  });
  it('asks once, changes the film only when told to, and is worth what the person is', () => {
    const { s, f, t } = found('ideas');
    f.directorId = t.id;
    const was = f.direction;
    hearReading(s, f, t); hearReading(s, f, t);
    const asked = s.decisions.filter((d) => d.kind === 'vision');
    expect(asked).toHaveLength(1);
    expect(f.direction).toBe(was);
    expect(asked[0]!.body).not.toMatch(/\d%|score|better|worse/i);
    const no = copy(s);
    must(cmd.decide(no, asked[0]!.id, 'brief'));
    expect(no.films[f.id]!.direction).toBe(was);
    expect(no.films[f.id]!.readings![0]!.answer).toBe('brief');
    must(cmd.decide(s, asked[0]!.id, 'trust'));
    expect(f.direction).toBe(f.readings![0]!.take);
    expect(DIRECTIONS[f.direction]).toBeTruthy();
    const b = belief(s, f).direction;
    if (Math.abs(t.skills[1] - 58) > 1) expect(b > 0).toBe(t.skills[1] > 58);
    expect(Math.abs(belief(s, f).direction)).toBeLessThanOrEqual(1.2);
    clean(s);
  });
  it('does not reach the player on a film the team runs', () => {
    const { s, f, t } = found('ideas');
    must(cmd.setDelegation(s, f.id, allModes('delegate')));
    f.directorId = t.id;
    hearReading(s, f, t);
    expect(s.decisions.filter((d) => d.kind === 'vision')).toEqual([]);
    expect(f.readings![0]!.answer).not.toBe('open');
  });
});

describe('how a film was received', () => {
  it('is told from what is settled, never before it is seen, and never as a figure or a lesson', () => {
    const s = years();
    const out = Object.values(s.films).filter((f) => f.release?.weeks.length && !f.archival);
    const lines = frozen(s, () => out.map((f) => received(s, f)));
    expect(lines.every((x) => x.length <= 4)).toBe(true);
    expect(lines.filter((x) => x.length).length).toBeGreaterThan(out.length * 0.4);
    expect(lines.filter((x) => !x.length).length).toBeGreaterThan(0);
    for (const x of lines.flat()) expect(x.text).not.toMatch(/\d+%|score|should have|next time|undefined|null/i);
    for (const f of Object.values(s.films).filter((x) => x.reception === null)) expect(received(s, f)).toEqual([]);
  });
});

describe('what a film became', () => {
  it('comes after its run, once, with the week and the figures it was given for, and most films get nothing', async () => {
    const s = years();
    const out = Object.values(s.films).filter((f) => f.release?.weeks.length && !f.archival && f.stage === 'library');
    const given = out.filter((f) => f.legacy?.length);
    expect(given.length).toBeGreaterThan(0);
    expect(given.length).toBeLessThan(out.length * 0.1);
    for (const f of given) {
      expect(new Set(f.legacy!.map((x) => x.kind)).size).toBe(f.legacy!.length);
      for (const x of f.legacy!) { expect(x.week).toBeGreaterThan(f.release!.week); expect(x.week).toBeLessThanOrEqual(s.week); if (x.kind === 'breakthrough') expect(x.a).toBeGreaterThan(x.b * 2.9); }
    }
    // Nothing is claimed about films from before anybody was counting.
    expect(Object.values(s.films).filter((f) => f.release && f.release.week < 1 && f.legacy).length).toBe(0);
    const again = await decode(await encode(s));
    while (again.week % 4 !== 2) again.week++;
    stepLegacy(again);
    const once = JSON.stringify(again);
    stepLegacy(again);
    expect(JSON.stringify(again)).toBe(once);
    expect(stepFeats(again)).toEqual(stepFeats(copy(again)));
    expect(stepFeats(again)).toEqual([]);
  });
  it('remembers a record as a record of its day', () => {
    const s = years();
    const mine = Object.values(s.films).filter((f) => f.studioId === s.playerId);
    const all = frozen(s, () => mine.flatMap((f) => distinctions(s, f)));
    const standing = all.filter((x) => !x.past && /highest-grossing/i.test(x.label));
    expect(standing.length).toBeLessThanOrEqual(1);
    for (const x of all) { expect(x.week).toBeLessThanOrEqual(s.week); expect(x.why).not.toMatch(/undefined|NaN|null/); }
  });
});

describe('a studio’s name while its film is playing', () => {
  it('moves from the fourth week and comes to the same total as if it had waited', () => {
    const s = world('name');
    const f = lab(s, { quality: 82, critics: 86, marketing: 30e6, week: s.week + 10 });
    while (f.stage !== 'released') advanceWeek(s);
    const keys = ['commercial', 'prestige', 'recognition'] as const;
    while (f.release!.weeks.length < NOTICED - 1) advanceWeek(s);
    expect(f.credited).toBeUndefined();
    while (f.release!.weeks.length < NOTICED + 1) advanceWeek(s);
    expect(f.credited!.some((x) => x > 0)).toBe(true);
    const st = player(s);
    // The same studio as it would be if nobody had said a word until the end.
    const waited = copy(s);
    keys.forEach((k, i) => { player(waited)[k] -= f.credited![i]!; });
    delete waited.films[f.id]!.credited;
    creditRun(s, f); creditRun(s, f);
    studioResult(s, f);
    studioResult(waited, waited.films[f.id]!);
    keys.forEach((k) => expect(st[k]).toBeCloseTo(player(waited)[k], 6));
    expect(f.credited).toBeUndefined();
  });
  it('never gives for a run what the end of it takes away', () => {
    const s = world('name');
    const f = lab(s, { quality: 30, critics: 20, marketing: 1e6, week: s.week + 10 });
    const before = { ...player(s) };
    while (f.stage !== 'library') { advanceWeek(s); for (const x of f.credited ?? []) expect(x).toBeGreaterThanOrEqual(0); }
    expect(player(s).commercial).toBeLessThan(before.commercial + 8);
  });
});

describe('the library', () => {
  it('lists every film once with the figures on its own page, and puts what is unknown last either way', () => {
    const s = years();
    const rows = frozen(s, () => filmography(s));
    expect(new Set(rows.map((r) => r.f.id)).size).toBe(rows.length);
    for (const r of rows) { expect(r.profit).toBe(Math.round(filmProfit(r.f))); if (r.gross !== null) expect(r.gross).toBe(sum(r.f.gross)); }
    const fake = { ...rows[0]!, f: { ...rows[0]!.f, id: 9e6, title: 'Nobody Saw It' }, gross: null, audience: null, critics: null, week: null };
    for (const by of ['week', 'gross', 'audience', 'critics'] as const) for (const up of [true, false]) {
      const list = inOrder([fake, ...rows], by, up);
      expect(list.at(-1)!.f.id).toBe(9e6);
      const v = list.slice(0, -1).map((r) => r[by] as number);
      expect(v.every((x, i) => !i || (up ? v[i - 1]! <= x : v[i - 1]! >= x))).toBe(true);
    }
  });
  it('searches and filters hundreds of films at once', () => {
    const s = years();
    const few = filmography(s);
    const many = Array.from({ length: 800 }, (_, i) => ({ ...few[i % few.length]!, f: { ...few[i % few.length]!.f, id: 1e6 + i }, week: (i * 37) % 2000, gross: i % 7 ? i * 1e5 : null }));
    const year = (w: number) => 2000 + Math.floor(w / 52);
    const t = performance.now();
    const out = inOrder(only(s, many, { ...ANY, q: 'reel', from: 2005, to: 2010 }, year), 'gross', false);
    expect(performance.now() - t).toBeLessThan(250);
    expect(out.length).toBeGreaterThan(50);
    expect(out.every((r) => year(r.week!) >= 2005 && year(r.week!) <= 2010)).toBe(true);
    expect(only(s, few, { ...ANY, q: 'no such film anywhere' }, year)).toEqual([]);
    expect(only(s, few, { ...ANY, director: few[0]!.f.directorId ?? 0 }, year).length).toBeGreaterThan(0);
  });
});

describe('planning a date', () => {
  it('is the studio’s own note: no theatre, no money, no news, and a real date replaces it', () => {
    const s = world('pencil');
    const f = begin(s, 'manual');
    const was = copy(s);
    const first = earliestOpening(s, f);
    expect(cmd.setAim(s, f.id, first - 1).ok).toBe(false);
    must(cmd.setAim(s, f.id, first + 5));
    expect(f.release).toBeNull();
    expect({ ...copy(s), films: { ...copy(s).films, [f.id]: was.films[f.id] } }).toEqual(was);
    expect(wall(s).films.find((x) => x.f === f)!.bars.find((b) => b.kind === 'pencil')).toMatchObject({ from: first + 5, est: true });
    must(cmd.setAim(s, f.id, null));
    expect(s).toEqual(was);
    const g = lab(s, { marketing: 1e6, week: s.week + 12 });
    expect(cmd.setAim(s, g.id, s.week + 40).ok).toBe(false);
  });
  it('can look at any stretch, across the end of a year, without changing anything', () => {
    const s = world('pencil');
    for (const h of HORIZONS) for (const at of [0, 20, 45, 90]) {
      const w = frozen(s, () => wall(s, at, 'all', h.weeks));
      expect(w.to - w.from).toBe(h.weeks);
      for (const x of w.seasons) { expect(x.from).toBeGreaterThanOrEqual(w.from); expect(x.to).toBeLessThanOrEqual(w.to); expect(x.to).toBeGreaterThan(x.from); }
      for (const r of w.rivals) { expect(r.film.release!.week).toBe(r.week); expect(r.film.studioId).not.toBe(s.playerId); }
    }
  });
});

describe('the paper', () => {
  it('prints what touches the studio once each, from what happened, and the same on every reading', async () => {
    const s = world('paper');
    lab(s, { quality: 80, critics: 84, marketing: 20e6, week: s.week + 8 });
    let near = 0;
    let special = 0;
    for (let i = 0; i < 52; i++) {
      advanceWeek(s);
      const page = frozen(s, () => frontPage(s));
      const close = frozen(s, () => closeToHome(s, page));
      const list = frozen(s, () => pieces(s));
      near += close.length;
      special += list.length;
      const subjects = close.map((x) => subject(x.item));
      expect(new Set(subjects).size).toBe(subjects.length);
      for (const x of [page.lead, ...page.seconds]) if (x) expect(subjects).not.toContain(subject(x));
      for (const x of close) expect(s.news).toContain(x.item);
      for (const l of list.flatMap((x) => x.lines)) { expect(l.text).not.toMatch(/undefined|NaN/); if (l.film) expect(s.films[l.film.id]).toBe(l.film); }
    }
    expect(near).toBeGreaterThan(0);
    expect(special).toBeGreaterThan(3);
    const back = await decode(await encode(s));
    expect(closeToHome(back, frontPage(back))).toEqual(closeToHome(s, frontPage(s)));
  });
  it('dates every past week by its own tickets, however fast the weeks went by', () => {
    const slow = world('fast');
    const quick = copy(slow);
    run(slow, 8);
    for (let to = quick.week + 8, i = 0; quick.week < to && i < 20; i++) { advanceTo(quick, { kind: 'weeks', n: to - quick.week }); for (const d of quick.decisions.slice()) must(cmd.decide(quick, d.id, d.fallback)); }
    const [a, b] = [pastWeeks(slow), pastWeeks(quick)];
    expect(b.map((x) => [x.week, x.film.id, x.gross])).toEqual(a.map((x) => [x.week, x.film.id, x.gross]));
    for (const x of a) expect(x.film.release!.weeks.some((w) => w.week === x.week && w.gross[0] === x.gross)).toBe(true);
  });
});

describe('a game saved by 0.12', () => {
  it('opens with its money, films and people, keeps who decided what, and plays on', async () => {
    const bytes = new Uint8Array(readFileSync('tests/fixtures/save-v12.atl'));
    const s = await decode(bytes);
    clean(s);
    expect(Object.keys(s.settings.modes).length).toBeGreaterThan(0);
    for (const f of Object.values(s.films)) expect(f.modes).toBeTruthy();
    expect(actors(s).length).toBeGreaterThan(50);
    const cash = player(s).cash;
    const again = await decode(await encode(s));
    expect(again).toEqual(s);
    expect(player(again).cash).toBe(cash);
    run(s, 30);
    clean(s);
  });
});
