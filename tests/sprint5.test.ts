import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { advanceTo, waitingFor } from '../src/engine/advance';
import * as cmd from '../src/engine/commands';
import { WINDOWS, weekOfYear } from '../src/engine/config/calendar';
import { FIRST_FILMS } from '../src/engine/config/presets';
import { player, rngFor, sum } from '../src/engine/core';
import { newGame } from '../src/engine/game';
import { SCHEMA } from '../src/engine/gen/world';
import { nextSeason } from '../src/engine/insight/market';
import { earliestNew, earliestOpening, readyWeek } from '../src/engine/insight/ready';
import { milestones } from '../src/engine/insight/studio';
import { autoRelease } from '../src/engine/systems/ai';
import { applyDecision } from '../src/engine/systems/decisions';
import { dealings, pitchOf } from '../src/engine/systems/distribution';
import { firstCredit, noteFirsts, stepFeats } from '../src/engine/systems/feats';
import { fatigueFrom, foundFranchise } from '../src/engine/systems/franchise';
import { devotion, holdOf, satisfaction } from '../src/engine/systems/response';
import type { Film, GameState } from '../src/engine/types';
import { decode, encode } from '../src/persistence/codec';
import { checkInvariants } from '../src/sim/invariants';
import { lessons } from '../src/ui/tour';
import { actors, copy, gross, grosses, lab, middle, must, play, run, success, world } from './helpers';

const clean = (s: GameState) => expect(checkInvariants(s)).toEqual([]);
const scored = (audience: number, genre: Film['genre'] = 'comedy') => ({ genre, reception: { audience } }) as Film;
const fresh = (difficulty: 'easy' | 'normal' | 'hard' = 'normal') => newGame({ seed: 'first', studioName: 'Test Pictures', color: '#2f43c4', mark: 0, difficulty });

describe('how much a score is worth', () => {
  it('moves smoothly, always up, and least at the very top', () => {
    const at = Array.from({ length: 81 }, (_, i) => satisfaction(scored(1.4 + i * 0.1)));
    for (let i = 1; i < at.length; i++) {
      expect(at[i]!).toBeGreaterThan(at[i - 1]!);
      // No tenth of a point is a cliff.
      expect(at[i]! - at[i - 1]!).toBeLessThan(0.07);
    }
    const gain = (a: number, b: number) => satisfaction(scored(b)) - satisfaction(scored(a));
    expect(gain(6.4, 7.4)).toBeGreaterThan(gain(8.4, 9.4) * 2);
    expect(devotion(scored(5))).toBe(0);
  });
  it('separates a good film from a poor one by a lot, and a great one from a good one by less', () => {
    const at = (crowd: number) => (s: GameState) => ({ marketing: 12e6, week: s.week + 12, quality: crowd, crowd, critics: 65 });
    const [poor, good, great] = [50, 72, 82].map((crowd) => middle(grosses(at(crowd), 5, ['lab1', 'lab2', 'lab3']))) as [number, number, number];
    const first = good / poor;
    const second = great / good;
    expect(first).toBeGreaterThan(1.3);
    expect(second).toBeGreaterThan(1);
    expect(first).toBeGreaterThan(second);
  });
  it('is what circuits read when they judge how a film will hold', () => {
    const f = (a: number) => ({ ...scored(a), release: { swell: [0], weeks: [] } }) as unknown as Film;
    expect(holdOf(f(8), 0)).toBeGreaterThan(holdOf(f(5), 0));
  });
});

describe('contracts for a series', () => {
  const setup = () => {
    const s = world('test');
    const f = play(s, lab(s, { marketing: 20e6, week: s.week + 8, quality: 78, critics: 80 }));
    const fr = foundFranchise(s, f);
    const part = fr.characters.find((c) => c.actorId !== null)!;
    const t = s.talent[part.actorId!]!;
    // The price of a promise is not what is being tested here, so they are glad to make one.
    player(s).prestige = 90;
    player(s).commercial = 90;
    return { s, fr, part, t };
  };
  it('hold for the part and the series named, at the price agreed, through a reload', async () => {
    const x = setup();
    must(cmd.signAgreement(x.s, x.t.id, 'multi', 2, 1.4, { franchiseId: x.fr.id, role: x.part.id, years: 6 }));
    const a = Object.values(x.s.agreements).find((k) => k.talentId === x.t.id)!;
    expect([a.role, a.franchiseId, a.films, a.end - a.start]).toEqual([x.part.id, x.fr.id, 2, 312]);
    const s = await decode(await encode(x.s));
    expect(s.agreements[a.id]).toEqual(a);
    x.fr = s.franchises[x.fr.id]!;
    const f = must(cmd.createProject(s, must(cmd.draftFranchiseFilm(s, x.fr.id, 'sequel')), 30e6));
    f.script = { ...f.script, drafts: 1, quality: 70 };
    f.stage = 'packaging';
    f.people = { ...f.people };
    const [p] = cmd.promisedTo(s, f);
    expect(p!.t.id).toBe(x.t.id);
    expect(f.characters.find((c) => c.id === p!.characterId)!.originId).toBe(x.part.id);
    if (!p!.problem) {
      must(cmd.callPromised(s, f.id, x.t.id));
      expect(f.characters.find((c) => c.actorId === x.t.id)!.salary).toBe(p!.fee);
      expect(s.agreements[a.id]!.used).toEqual([f.id]);
    }
    // A film outside the series is not what they agreed to.
    const other = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'comedy' }), 10e6));
    other.stage = 'packaging';
    expect(cmd.promisedTo(s, other)).toEqual([]);
  });
  it('are refused for a part the series does not have, or a series someone else owns', () => {
    const { s, fr, t } = setup();
    expect(cmd.pactTalks(s, t.id, 'multi', 2, 1, { franchiseId: fr.id, role: -5 }).ok).toBe(false);
    fr.ownerId = Object.values(s.studios).find((x) => !x.isPlayer)!.id;
    expect(cmd.pactTalks(s, t.id, 'multi', 2, 1, { franchiseId: fr.id }).ok).toBe(false);
  });
});

describe('a long series', () => {
  it('tires less when the films stay good and the wait is decent, and more when they do not', () => {
    const good = fatigueFrom(3, 8, 7.8, 'sequel', 0);
    const poor = fatigueFrom(3, 5.2, 7.8, 'sequel', 0);
    const rushed = fatigueFrom(0.7, 8, 7.8, 'sequel', 0);
    expect(good).toBeLessThan(poor);
    expect(good).toBeLessThan(rushed);
  });
  it('wins back people who had given up on it, when the next one is right', () => {
    expect(fatigueFrom(3, 8, 5.5, 'sequel', 0, 60)).toBeLessThan(fatigueFrom(3, 8, 5.5, 'sequel', 0, 0) - 10);
    // A good film after a good film has nothing to make up for.
    expect(fatigueFrom(3, 8, 8, 'sequel', 0, 60)).toBe(fatigueFrom(3, 8, 8, 'sequel', 0, 0));
  });
  it('loses something to a recast part, in proportion to how much of the series it was', () => {
    expect(fatigueFrom(3, 7, 7.2, 'sequel', 1)).toBeGreaterThan(fatigueFrom(3, 7, 7.2, 'sequel', 0.3));
    expect(fatigueFrom(3, 7, 7.2, 'sequel', 0.3)).toBeGreaterThan(fatigueFrom(3, 7, 7.2, 'sequel', 0));
  });
});

describe('advice about dates', () => {
  it('never offers a season an unwritten film cannot reach', () => {
    const s = fresh();
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { ...FIRST_FILMS[1]!.pick }), 2e6));
    expect(f.stage).toBe('concept');
    const first = earliestOpening(s, f);
    // Valentine's Day is five weeks off. A film nobody has written opens far later than that.
    expect(first - s.week).toBeGreaterThan(26);
    const x = nextSeason('drama', 'romance', s.week, first)!;
    expect(x.week).toBeGreaterThanOrEqual(first);
    const w = WINDOWS.find((k) => k.name === x.name)!;
    expect(weekOfYear(x.week)).toBeGreaterThanOrEqual(w.from);
    expect(weekOfYear(x.week)).toBeLessThanOrEqual(w.to);
  });
  it('moves as the film does, and does not change anything by being read', () => {
    const s = fresh();
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { ...FIRST_FILMS[0]!.pick }), 2.4e6));
    const before = JSON.stringify(s);
    const at = [readyWeek(s, f)];
    expect(JSON.stringify(s)).toBe(before);
    f.stage = 'shooting';
    f.weeksLeft = 3;
    at.push(readyWeek(s, f));
    f.weeksLeft = 9;
    at.push(readyWeek(s, f));
    f.stage = 'post';
    f.weeksLeft = 2;
    at.push(readyWeek(s, f));
    expect(at[1]!).toBeLessThan(at[0]!);
    expect(at[2]! - at[1]!).toBe(6);
    expect(at[3]!).toBe(s.week + 2);
  });
  it('allows a bigger film more time', () => {
    const s = fresh();
    const [a, b] = [cmd.draftConcept(s, { genre: 'comedy', scope: 'contained' }), cmd.draftConcept(s, { genre: 'scifi', scope: 'epic' })];
    const money = (x: number) => ({ development: x * 0.02, cast: x * 0.2, director: x * 0.05, physical: x * 0.5, post: x * 0.2, contingency: x * 0.03 });
    expect(earliestNew(s, b, money(120e6))).toBeGreaterThan(earliestNew(s, a, money(2e6)));
  });
});

describe('milestones', () => {
  it('are written down once each, from what happened, and survive a reload', async () => {
    let s = world('test');
    success(s);
    const keys = s.feats!.map((x) => x.key);
    expect(keys.length).toBeGreaterThan(0);
    expect(new Set(keys).size).toBe(keys.length);
    expect(stepFeats(s)).toEqual([]);
    s = await decode(await encode(s));
    expect(stepFeats(s)).toEqual([]);
    expect(s.feats!.map((x) => x.key)).toEqual(keys);
    expect(keys).toContain('profit');
    expect(milestones(s).filter((m) => m.text === s.feats!.find((x) => x.key === 'profit')!.text)).toHaveLength(1);
    clean(s);
  });
  it('are noted without a word for a studio that already had them', () => {
    const s = world('test');
    success(s);
    const had = s.feats!.map((x) => x.key);
    s.feats = null;
    const told = s.news.length;
    expect(stepFeats(s)).toEqual([]);
    // A record that has since been broken is not claimed again. Everything else that was written down still is.
    const now = s.feats!.map((x) => x.key);
    expect(had).toEqual(expect.arrayContaining(now));
    expect(now).toEqual(expect.arrayContaining(had.filter((k) => !k.includes(':') || k.startsWith('gross'))));
    expect(s.feats!.every((x) => x.old)).toBe(true);
    expect(s.news.length).toBe(told);
  });
  it('claim a discovery only for someone who really was unknown', () => {
    const s = world('test');
    const f = lab(s, { marketing: 5e6, week: s.week + 8 });
    const [a, b] = f.characters.filter((c) => c.importance !== 'minor').map((c) => s.talent[c.actorId!]!);
    a!.fame = 5;
    b!.fame = 70;
    noteFirsts(s, f);
    expect(firstCredit(s, a!)).toContain(f.title);
    expect(firstCredit(s, b!)).toBeNull();
    const stranger = actors(s).find((t) => !f.characters.some((c) => c.actorId === t.id))!;
    expect(firstCredit(s, stranger)).toBeNull();
    a!.fame = 80;
    const got = stepFeats(s).filter((x) => x.key.startsWith('star:'));
    expect(got.map((x) => x.talentId)).toEqual([a!.id]);
  });
});

describe('distributors', () => {
  it('remember how a studio\'s films did for them, from the contracts', () => {
    const s = world('test');
    const f = play(s, lab(s, { marketing: 5e6, week: s.week + 8 }));
    const d = Object.values(s.distributors).find((x) => x.kind === 'specialty')!;
    const next = { id: -1, genre: f.genre, theme: f.theme };
    expect(dealings(s, d, f.studioId, next).films).toBe(0);
    const deal = (left: number) => ({ distributorId: d.id, regions: [0], receipts: 5e6 + left, marketingSpent: 3e6, paidToProducer: 2e6, signedWeek: s.week - 30 }) as unknown as Film['deals'][number];
    f.deals = [deal(4e6)];
    const good = dealings(s, d, f.studioId, next);
    f.deals = [deal(-3e6)];
    const bad = dealings(s, d, f.studioId, next);
    expect([good.films, good.hits, bad.hits]).toEqual([1, 1, 0]);
    expect(good.trust).toBeGreaterThan(0);
    expect(bad.trust).toBeLessThan(good.trust);
    expect(good.trust).toBeLessThanOrEqual(1);
    expect(JSON.stringify(pitchOf(s, d, f, good))).not.toBe(JSON.stringify(pitchOf(s, d, f)));
  });
});

describe('a first film', () => {
  it('can start from small, varied ideas that every new studio can pay for', () => {
    expect(new Set(FIRST_FILMS.map((x) => x.pick.genre)).size).toBe(FIRST_FILMS.length);
    for (const x of FIRST_FILMS) {
      const s = fresh('hard');
      const c = cmd.draftConcept(s, { ...x.pick, source: 'generated' });
      expect(c.genre).toBe(x.pick.genre);
      const f = must(cmd.createProject(s, c, x.total));
      // Enough is left to release it, and nobody is signed or paid yet.
      expect(sum(Object.values(f.budget))).toBeLessThan(player(s).cash * 0.7);
      expect([f.directorId, f.script.writerId, f.characters.every((k) => k.actorId === null)]).toEqual([null, null, true]);
      expect(player(s).cash).toBe(5e6);
      clean(s);
    }
  });
  it('stops time when a film comes to a job only the player can do', () => {
    const s = fresh();
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { ...FIRST_FILMS[0]!.pick }), 2.4e6));
    must(cmd.setDelegation(s, f.id, { writing: 'delegate', casting: 'delegate' }));
    expect(waitingFor(s, f)).toBeNull();
    for (let i = 0; i < 12 && f.stage !== 'packaging'; i++) advanceTo(s, { kind: 'decision' });
    for (let i = 0; i < 12 && waitingFor(s, f) === null && !s.decisions.length; i++) advanceTo(s, { kind: 'decision' });
    expect(waitingFor(s, f)).toBe('greenlight');
    // It has been said once. Asking again runs on instead of standing still.
    const week = s.week;
    advanceTo(s, { kind: 'decision' });
    expect(s.week).toBeGreaterThan(week);
  });
  it('is taught by pointing at time when a team has the job', () => {
    const s = fresh();
    must(cmd.setSettings(s, { tour: { state: 'on', filmId: null, seen: [] } }));
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { ...FIRST_FILMS[0]!.pick }), 2.4e6));
    const at = () => lessons(s).find((l) => !l.done)!;
    expect([at().id, at().at.at(-1)!.mark]).toEqual(['writer', 'writer']);
    must(cmd.setDelegation(s, f.id, { writing: 'delegate' }));
    expect([at().id, at().at[0]!.mark]).toEqual(['writer', 'skip']);
  });
  it('can still open in theatres when the team would rather sell it', () => {
    const s = world('test');
    const f = lab(s, { marketing: 1e6, week: s.week + 20, quality: 45, crowd: 45, critics: 20 });
    f.stage = 'finished';
    f.release = null;
    f.campaign = null;
    f.deals = [];
    f.modes.release = 'delegate';
    s.decisions = [{ id: 1, kind: 'digital', filmId: f.id, title: '', body: '', options: [{ id: 'theatres', label: '', detail: '' }, { id: 'keep', label: '', detail: '' }], fallback: 'keep', expires: s.week + 3, data: {} }] as unknown as GameState['decisions'];
    const cash = player(s).cash;
    applyDecision(s, 1, 'theatres');
    // Either a real route was found and the film is dated, or nothing was sold behind the player's back.
    expect(f.digitalOnly ?? false).toBe(false);
    expect(player(s).cash).toBeGreaterThanOrEqual(cash - 1);
    // The plan for theatres waits for a yes like any other.
    const plan = s.decisions.find((d) => d.kind === 'plan' && d.filmId === f.id);
    if (plan) applyDecision(s, plan.id, 'go');
    expect(f.stage).toBe('scheduled');
    run(s, 40);
    expect(gross(f)).toBeGreaterThan(0);
    clean(s);
  });
  it('is never sold to a digital service by a team that was told to open it', () => {
    const s = world('test');
    const f = lab(s, { marketing: 1e6, week: s.week + 20, quality: 40, crowd: 40, critics: 10 });
    Object.assign(f, { stage: 'finished', release: null, campaign: null, deals: [] });
    expect(autoRelease(s, player(s), f, rngFor(s, 'ai'), true)).not.toBe('digital');
  });
});

describe('the starting world', () => {
  it('has a few skilled people nobody has heard of, at every price a small film can pay', () => {
    const s = fresh();
    const all = Object.values(s.talent).filter((t) => t.retired === null);
    for (const kind of ['actor', 'director', 'writer'] as const) {
      const of = all.filter((t) => t.kind === kind);
      const hidden = of.filter((t) => t.fame < 22 && t.skills[0] >= 70);
      expect(hidden.length).toBeGreaterThan(1);
      // Unusual, not ordinary. Few writers are ever famous, so for them it says nothing.
      if (kind !== 'writer') expect(hidden.length).toBeLessThan(of.length * 0.15);
    }
  });
});

describe('saves from version 0.5', () => {
  const file = readFileSync('tests/fixtures/save-v6.atl');
  const open = () => decode(new Uint8Array(file));
  it('open with everything they had, and claim nothing about the past', async () => {
    const s = await open();
    expect(s.schema).toBe(SCHEMA);
    expect([player(s).name, s.week, player(s).cash]).toEqual(['Harbour Row', 262, 18404565]);
    expect(Object.values(s.films).filter((f) => f.studioId === s.playerId)).toHaveLength(22);
    expect(Object.values(s.franchises).filter((f) => f.ownerId === s.playerId)).toHaveLength(2);
    // The contract signed under the old rules still holds for any part.
    const a = Object.values(s.agreements).filter((x) => x.studioId === s.playerId);
    expect(a.map((x) => [x.kind, x.films, x.base, x.role])).toEqual([['multi', 2, 155000, null], ['multi', 2, 31000, null], ['multi', 2, 78000, null]]);
    expect([s.feats, s.found]).toEqual([null, {}]);
    clean(s);
    const told = s.news.length;
    run(s, 1);
    expect(s.feats!.length).toBeGreaterThan(0);
    expect(s.feats!.every((x) => x.old)).toBe(true);
    expect(s.news.slice(told).some((n) => s.feats!.some((x) => x.text === n.text))).toBe(false);
  });
  it('open the same way twice and play on', async () => {
    const [a, b] = [await open(), copy(await open())];
    run(a, 40);
    run(b, 40);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    clean(a);
  });
});
