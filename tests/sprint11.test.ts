import { fitRank } from '../src/engine/insight/fit';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { advanceTo, waitingFor } from '../src/engine/advance';
import * as cmd from '../src/engine/commands';
import { FIRST_FILMS } from '../src/engine/config/presets';
import { player, rngFor, spendable, sum } from '../src/engine/core';
import { advanceWeek } from '../src/engine/game';
import { attention, blockers, blocks, inbox, ownNews } from '../src/engine/insight/inbox';
import { lastTogether, pairsOf, seen } from '../src/engine/insight/performances';
import { routes } from '../src/engine/insight/routes';
import { wall } from '../src/engine/insight/wall';
import { received, results, studioWeek } from '../src/engine/insight/weekly';
import { SCHEMA } from '../src/engine/gen/world';
import { SPLITS } from '../src/engine/config/marketing';
import { planBrief } from '../src/engine/systems/brief';
import { bidsFor, isTentpole } from '../src/engine/systems/distribution';
import { castStep } from '../src/engine/systems/ai';
import { hold } from '../src/engine/systems/inbox';
import { askDispute } from '../src/engine/systems/production';
import { nextStep } from '../src/ui/steps';
import { heardOf, lookout, roleFit } from '../src/engine/systems/casting';
import { allModes, modeOf } from '../src/engine/systems/authority';
import { teamSkill } from '../src/engine/systems/departments';
import type { Film, GameState, Modes } from '../src/engine/types';
import { decode, encode } from '../src/persistence/codec';
import { checkInvariants } from '../src/sim/invariants';
import { ensemble, reading, planFor, rowsFor, sortRows, withinReach } from '../src/ui/talentTools';
import { castingCall } from '../src/ui/castingCall';
import { copy, lab, must, play, run, world, wayOut } from './helpers';

const ALL = allModes('delegate');
const NONE = allModes('manual');
/** Reads something and proves that reading left no mark. */
const frozen = <T,>(s: GameState, read: () => T): T => { const was = JSON.stringify(s); const out = read(); expect(JSON.stringify(s)).toBe(was); return out; };
const begin = (s: GameState, hands: Modes, i = 0): Film => {
  const f = must(cmd.createProject(s, cmd.draftConcept(s, { ...FIRST_FILMS[i]!.pick, source: 'generated' }), FIRST_FILMS[i]!.total));
  must(cmd.setDelegation(s, f.id, { ...NONE, ...hands }, { brief: { ...f.brief, budget: 1.5e6 } }));
  return f;
};
const answer = (s: GameState) => { for (const d of s.decisions.slice()) must(cmd.decide(s, d.id, wayOut(d) ?? (d.kind === 'plan' ? 'go' : d.fallback))); };
const until = (s: GameState, done: () => boolean, weeks = 150) => { for (let i = 0; i < weeks && !done(); i++) { advanceWeek(s); answer(s); } return done(); };
/** A real bid, for a film of its own. */
const offer = (from: GameState) => { const s = copy(from); const f = lab(s, { week: s.week + 20, marketing: 0 }); f.studioId = s.playerId; return bidsFor(s, f, rngFor(s, 'offers'))[0]!; };
const clean = (s: GameState) => { expect(checkInvariants(s)).toEqual([]); expect(JSON.parse(JSON.stringify(s))).toEqual(s); };
/** The studio's money for one film, entry by entry. */
const paid = (s: GameState, f: Film) => s.ledger.filter((e) => e.filmId === f.id && e.amount < 0);

describe('moving time', () => {
  it('leaves the same world after one jump of eight weeks as after eight of one, or four of two', () => {
    const a = world('jump');
    begin(a, { writing: 'delegate', casting: 'delegate' });
    const [b, c] = [copy(a), copy(a)];
    advanceTo(a, { kind: 'weeks', n: 8 });
    for (let i = 0; i < 8; i++) advanceTo(b, { kind: 'weeks', n: 1 });
    for (let i = 0; i < 4; i++) advanceTo(c, { kind: 'weeks', n: 2 });
    expect(a).toEqual(b);
    expect(a).toEqual(c);
  });
  it('passes over openings, offers and ordinary news, and files all of it', () => {
    const s = world('passes');
    const f = lab(s, { week: s.week + 2, marketing: 1e6, prefs: { scope: 'contained' } });
    f.studioId = s.playerId;
    const from = s.week;
    advanceTo(s, { kind: 'weeks', n: 8 });
    expect(s.week).toBe(from + 8);
    expect(results(s, from, s.week - 1).filter((x) => x.kind === 'opening').map((x) => x.filmId)).toEqual([f.id]);
    // Told once, with the figure, and not a second time as a bare fact.
    expect(inbox(s).filter((m) => m.filmId === f.id && m.week === f.release!.week)).toHaveLength(1);
  });
  it('never starts or goes on past a question that time waits for', () => {
    const s = world('blocked');
    const f = begin(s, {});
    const ask = (kind: 'dispute' | 'extension') => s.decisions.push({ id: 9_000 + s.decisions.length, kind, filmId: f.id, week: s.week, expires: s.week + 4, title: 'A question', body: '', options: [], fallback: 'x', data: {} } as unknown as GameState['decisions'][number]);
    ask('extension');
    expect(blockers(s)).toEqual([]);
    ask('dispute');
    expect(blockers(s)).toHaveLength(1);
    const at = s.week;
    expect(advanceTo(s, { kind: 'weeks', n: 8 })).toEqual([]);
    expect(s.week).toBe(at);
  });
});

describe('one inbox', () => {
  const played = () => { const s = world('inbox'); begin(s, { ...ALL, greenlight: 'manual' }); for (let i = 0; i < 60; i++) { advanceWeek(s); answer(s); } return s; };
  it('lists everything once, newest first, without changing the game', () => {
    const s = played();
    const list = frozen(s, () => inbox(s));
    // A team with the whole film no longer asks for a routine yes, so there is less to list than there was.
    expect(list.length).toBeGreaterThan(5);
    expect(new Set(list.map((m) => m.key)).size).toBe(list.length);
    expect(new Set(list.map((m) => `${m.week}/${m.text}`)).size).toBe(list.length);
    expect(list.every((m, i) => !i || list[i - 1]!.week >= m.week)).toBe(true);
    expect(ownNews(s).every((n) => list.some((m) => m.text === n.text))).toBe(true);
  });
  it('reads what is still open from the thing itself, so an answered question stops asking', () => {
    const s = world('open');
    const f = begin(s, {});
    for (let i = 0; i < 120 && !s.decisions.length; i++) { if (f.stage === 'concept' && f.modes.writing !== 'delegate') must(cmd.setDelegation(s, f.id, { ...ALL, production: 'manual', release: 'recommend' })); advanceWeek(s); }
    const d = s.decisions[0]!;
    const m = inbox(s).filter((x) => x.decisionId === d.id);
    expect(m).toHaveLength(1);
    expect(m[0]!.level).toBe(blocks(d) ? 'action' : 'important');
    expect(attention(s).some((x) => x.decisionId === d.id)).toBe(true);
    must(cmd.decide(s, d.id, d.fallback));
    expect(attention(s).some((x) => x.decisionId === d.id)).toBe(false);
    expect(inbox(s).filter((x) => x.text === d.title && x.week === m[0]!.week).map((x) => x.end)).toEqual(['Answered']);
  });
  it('keeps an offer open for a film already in theatres, and leads to where it is read', () => {
    const s = world('late');
    const f = lab(s, { week: s.week + 1, marketing: 5e6 });
    f.studioId = s.playerId;
    if (!s.active.includes(f.id)) s.active.push(f.id);
    run(s, 3);
    expect(f.stage).toBe('released');
    const o = { ...offer(s), filmId: f.id, status: 'open' as const, expires: s.week + 3 };
    s.distributionOffers = [o];
    s.inbox.push({ id: `${s.week}.99`, week: s.week, kind: 'offer', text: 'A distributor wants it for places it has not opened.', filmId: f.id, ref: `o${f.id}` });
    const m = inbox(s).find((x) => x.filmId === f.id && x.by !== null)!;
    expect([m.level, m.end, m.to]).toEqual(['important', null, ['film', f.id, 'results']]);
  });
  it('says when something settled itself', () => {
    const s = world('lapse');
    const f = begin(s, ALL);
    until(s, () => f.stage === 'shooting');
    must(cmd.setDelegation(s, f.id, { ...NONE }));
    // A question of its own, so that the story does not wait for a shoot that happens to have trouble.
    const [a, b] = f.characters.filter((c) => c.actorId !== null).map((c) => s.talent[c.actorId!]!);
    s.decisions = [];
    askDispute(s, f, a!, b!);
    advanceWeek(s);
    const d = s.decisions.find((x) => x.kind === 'onset')!;
    d.expires = s.week;
    advanceWeek(s);
    expect(s.decisions.some((x) => x.id === d.id)).toBe(false);
    expect(inbox(s).find((x) => x.text === d.title)!.end).toBe('Settled itself');
  });
  it('keeps its history through a save', async () => {
    const s = played();
    const back = await decode(await encode(s));
    expect(inbox(back)).toEqual(inbox(s));
  });
});

describe('the recap', () => {
  it('adds up to the same results and money however the weeks are cut', () => {
    const s = world('recap');
    const films = [2, 2, 5].map((n) => { const f = lab(s, { week: s.week + n, marketing: 1e6, prefs: { scope: 'contained' } }); f.studioId = s.playerId; return f; });
    const from = s.week;
    run(s, 40);
    const to = s.week - 1;
    const whole = results(s, from, to);
    const weeks = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    expect(weeks.flatMap((w) => results(s, w, w)).length).toBe(whole.length);
    // Two films on one Friday are two results.
    expect(whole.filter((x) => x.kind === 'opening').map((x) => x.filmId).sort()).toEqual(films.map((f) => f.id).sort());
    expect(results(s, films[0]!.release!.week, films[0]!.release!.week).filter((x) => x.kind === 'opening')).toHaveLength(2);
    expect(new Set(whole.map((x) => x.key)).size).toBe(whole.length);
    expect(sum(weeks.map((w) => received(s, w, w)))).toBeCloseTo(received(s, from, to), 2);
    // Tickets sold are not money received.
    const w = studioWeek(s, from, to);
    expect(w.gross).toBeCloseTo(sum(films.map((f) => sum(f.gross))), -1);
    // A small film can earn more at home than in theatres, so this looks at the weeks when only theatres have paid.
    const early = films[0]!.release!.week + 1;
    expect(received(s, from, early)).toBeLessThan(studioWeek(s, from, early).gross!);
  });
  it('tells the end of a run and the first week in profit once each', () => {
    const s = world('ends');
    const f = lab(s, { week: s.week + 1, marketing: 3e6, quality: 82, prefs: { scope: 'contained' } });
    f.studioId = s.playerId;
    const from = s.week;
    play(s, f);
    run(s, 20);
    const r = results(s, from, s.week - 1).filter((x) => x.filmId === f.id);
    expect(r.filter((x) => x.kind === 'end')).toHaveLength(1);
    expect(r.filter((x) => x.kind === 'paid').length).toBe(f.paidOff === undefined ? 0 : 1);
  });
  it('has nothing to say about a quiet week', () => {
    const s = world('calm');
    const at = s.week;
    run(s, 1);
    expect([results(s, at, at), received(s, at, at)]).toEqual([[], 0]);
  });
});

describe('a team with the whole film', () => {
  it('takes a film from an idea to theatres inside the money it was given', () => {
    const s = world('whole');
    const f = begin(s, ALL);
    const total = f.authorized!;
    expect(until(s, () => f.stage === 'released' || f.stage === 'library' || f.digitalOnly)).toBe(true);
    expect(f.costs.development + f.costs.talent + f.costs.physical + f.costs.post).toBeLessThan(total * 1.35);
    // Everybody on the film was told about, and nobody was paid for twice.
    expect(s.inbox.some((n) => n.filmId === f.id && /greenlit/.test(n.text))).toBe(true);
    expect(-sum(paid(s, f).map((e) => e.amount))).toBeCloseTo(sum(Object.values(f.costs)), 0);
    clean(s);
  });
  it('does nothing at all with a film nobody handed over', () => {
    const s = world('manual');
    const f = begin(s, {});
    run(s, 20);
    expect([f.stage, f.script.writerId, f.directorId, paid(s, f).length]).toEqual(['concept', null, null, 0]);
    expect(waitingFor(s, f)).toBe('writer');
  });
  it('stops at a job it was not given, and the player can finish it', () => {
    const s = world('stage');
    const f = begin(s, { writing: 'delegate', casting: 'delegate' });
    expect(until(s, () => waitingFor(s, f) === 'greenlight')).toBe(true);
    const spent = f.costs.physical;
    run(s, 6);
    expect([f.stage, f.costs.physical]).toEqual(['packaging', spent]);
    // The dates have gone by while it waited, so the first week that suits everybody is taken.
    for (let i = 0; i < 70 && cmd.greenlightProblems(s, f).length; i++) cmd.setShootDate(s, f.id, s.week + f.plan.preWeeks + i);
    must(cmd.greenlight(s, f.id));
    expect(f.stage).toBe('preproduction');
    clean(s);
  });
  it('never starts a shoot the studio would have to borrow for, says so once, and goes on when the money is there', () => {
    const s = world('borrow');
    const f = begin(s, ALL);
    until(s, () => f.stage === 'writing');
    player(s).cash = 1000;
    for (let i = 0; i < 80 && !s.inbox.some((n) => n.ref?.startsWith(`h${f.id}/`)); i++) { player(s).cash = 1000; advanceWeek(s); answer(s); }
    const told = () => s.inbox.filter((n) => n.ref?.startsWith(`h${f.id}/`));
    expect(f.stage).not.toBe('preproduction');
    expect(told().length).toBeGreaterThan(0);
    const count = told().length;
    for (let i = 0; i < 4; i++) { player(s).cash = 1000; advanceWeek(s); }
    expect(told().length).toBeLessThanOrEqual(count + 1);
    expect(inbox(s).some((m) => m.filmId === f.id && m.level === 'important')).toBe(true);
    player(s).cash = 1e8;
    expect(until(s, () => !['concept', 'writing', 'packaging'].includes(f.stage), 80)).toBe(true);
    expect(attention(s).some((m) => m.filmId === f.id && m.text.includes('cannot start'))).toBe(false);
  });
  it('says a figure that moves every week once, and forgets a problem that was solved', () => {
    const s = world('solved');
    const f = begin(s, { writing: 'delegate', casting: 'delegate' });
    hold(s, f, 'start', `Your team cannot start ${f.title}. You need $12M and can reach $7.9M, credit included.`);
    hold(s, f, 'start', `Your team cannot start ${f.title}. You need $12M and can reach $810K, credit included.`);
    expect(s.inbox.filter((n) => n.ref === `h${f.id}/start`)).toHaveLength(1);
    hold(s, f, 'writer', `Your team cannot find a writer for ${f.title} inside $40K.`);
    const open = () => attention(s).some((m) => m.text.includes('cannot find a writer'));
    expect(open()).toBe(true);
    f.stage = 'packaging';
    expect(open()).toBe(false);
  });
  it('is a job for the player when the team may not start the shoot', () => {
    const s = world('stage');
    const f = begin(s, { writing: 'delegate', casting: 'delegate' });
    expect(until(s, () => waitingFor(s, f) === 'greenlight')).toBe(true);
    for (let i = 0; i < 70 && cmd.greenlightProblems(s, f).length; i++) cmd.setShootDate(s, f.id, s.week + f.plan.preWeeks + i);
    must(cmd.setDelegation(s, f.id, { greenlight: 'delegate' }));
    expect(waitingFor(s, f)).toBeNull();
    player(s).cash = cmd.greenlightCost(f) - 1000;
    expect(cmd.greenlightProblems(s, f)).toEqual([]);
    expect(waitingFor(s, f)).toBe('greenlight');
    expect(nextStep(s, f)).toMatchObject({ mine: true, run: null });
  });
  it('asks the player’s director first, without giving them the cast’s money, and never trips over somebody who has left', () => {
    const s = world('asked');
    const f = begin(s, { casting: 'delegate' });
    until(s, () => false, 1);
    f.stage = 'packaging';
    f.script = { ...f.script, drafts: 1, quality: 65 };
    f.attached = [{ talentId: 999999, role: 'director', status: 'interested', budget: null, fee: 0, until: s.week + 50, asked: true }];
    expect(() => castStep(s, f, f.purse, 0.9)).not.toThrow();
    for (const t of Object.values(s.talent).filter((x) => x.kind === 'director' && x.retired === null)) {
      const w = copy(s);
      const g = w.films[f.id]!;
      g.directorId = null;
      g.directorFee = 0;
      for (const c of g.characters) { c.actorId = null; c.salary = 0; }
      g.attached = [{ talentId: t.id, role: 'director', status: 'interested', budget: null, fee: 0, until: w.week + 50, asked: true }];
      castStep(w, g, g.purse, 0.9);
      expect(g.directorFee).toBeLessThan(g.purse * 0.8);
      if (t.id % 9 === 0) break;
    }
  });
  it('keeps money back for a film that starts small', () => {
    const s = world('small');
    const f = lab(s, { week: s.week + 12, marketing: 5e6 });
    f.studioId = s.playerId;
    f.campaign!.spent = 0;
    const plain = planBrief(s, f, 2e6, SPLITS.reach.split).holdback;
    f.releaseType = 'platform';
    expect(planBrief(s, f, 2e6, SPLITS.reach.split).holdback).toBeGreaterThan(plain);
    expect(must(cmd.briefCampaign(s, f.id, 2e6, SPLITS.reach.split)).holdback).toBe(0.5);
  });
  it('gives a job back at once and keeps what it has done', () => {
    const s = world('back');
    const f = begin(s, ALL);
    expect(until(s, () => f.directorId !== null)).toBe(true);
    const [director, signed, was] = [f.directorId, f.characters.filter((c) => c.actorId !== null).length, paid(s, f).length];
    must(cmd.setDelegation(s, f.id, NONE));
    expect(paid(s, f).length).toBe(was);
    run(s, 8);
    expect([f.directorId, f.characters.filter((c) => c.actorId !== null).length]).toEqual([director, signed]);
    expect(['packaging', 'writing']).toContain(f.stage);
  });
  it('keeps to a clash the player can see: nobody works on two films at once', () => {
    const s = world('clash');
    const [a, b] = [begin(s, { writing: 'delegate', casting: 'delegate' }), begin(s, { writing: 'delegate', casting: 'delegate' }, 1)];
    until(s, () => [a, b].every((f) => waitingFor(s, f) === 'greenlight'), 110);
    for (const t of Object.values(s.talent)) for (const x of t.bookings) for (const y of t.bookings) if (x !== y) expect(x.start < y.end && y.start < x.end).toBe(false);
    clean(s);
  });
  it('follows the studio default on new films and leaves the others alone', () => {
    const s = world('default');
    const old = begin(s, {});
    must(cmd.setSettings(s, { modes: ALL }));
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { ...FIRST_FILMS[1]!.pick, source: 'generated' }), FIRST_FILMS[1]!.total));
    expect(f.modes).toEqual({});
    expect(modeOf(s, f, 'release')).toBe('delegate');
    expect(modeOf(s, old, 'release')).toBe('manual');
    must(cmd.setDelegation(s, f.id, { casting: 'manual' }));
    expect([s.settings.modes.casting, modeOf(s, f, 'casting')]).toEqual(['delegate', 'manual']);
  });
  it('survives a save in the middle of its work', async () => {
    const s = world('paused');
    const f = begin(s, ALL);
    until(s, () => f.directorId !== null);
    const back = await decode(await encode(s));
    run(s, 12);
    run(back, 12);
    expect(back).toEqual(s);
  });
});

describe('how good the studio’s people are', () => {
  it('lets stronger casting people know more of the field', () => {
    const s = world('reach');
    const f = begin(s, {});
    const known = (level: number) => { s.departments.casting.level = level; const r = lookout(teamSkill(s, 'casting')); return Object.values(s.talent).filter((t) => t.kind === 'actor' && t.retired === null && heardOf(s, f, t, r)).length; };
    const n = [0, 1, 2, 3, 4, 5].map(known);
    expect(n.every((x, i) => !i || x >= n[i - 1]!)).toBe(true);
    expect(n[5]! / n[0]!).toBeGreaterThan(1.3);
    // Somebody the player follows is brought up when they suit the part. The team's own hiring is no better for it.
    s.departments.casting.level = 0;
    const r = lookout(teamSkill(s, 'casting'));
    const t = Object.values(s.talent).find((x) => x.kind === 'actor' && x.retired === null && !heardOf(s, f, x, r))!;
    s.follows.push({ kind: 'talent', id: t.id, since: s.week });
    expect(heardOf(s, f, t, r)).toBe(false);
  });
  it('leaves somebody better for the job in the full list, which is in order of the five words', () => {
    let missed = 0;
    for (const seed of ['find1', 'find2', 'find3', 'find4']) {
      const s = world(seed);
      const f = begin(s, {});
      const job = { film: f, kind: 'actor' as const, role: f.characters[0]! };
      const rows = rowsFor(s, 'actor', job);
      const fits = sortRows(rows, 'fit', '').map((r) => fitRank(r.fit!));
      expect(fits.every((x, i) => !i || fits[i - 1]! <= x)).toBe(true);
      const first = frozen(s, () => castingCall(s, job));
      const best = Math.max(...first.map((x) => (x.row.ask <= planFor(job) ? x.row.fit! : 0)));
      if (rows.some((r) => withinReach(r, job) && r.fit! > best)) missed++;
    }
    expect(missed).toBeGreaterThan(0);
  });
});

describe('what is known before and after a film', () => {
  it('never says how two people will get on, and says how they did once the film is out', () => {
    const s = world('pairs');
    const f = begin(s, ALL);
    until(s, () => f.craft !== null);
    expect(f.chem!.length).toBeGreaterThan(0);
    f.screened = null;
    f.stage = 'post';
    expect([seen(s, f), pairsOf(s, f)]).toEqual([false, null]);
    for (const p of ensemble(s, f).pairs) expect(p.word).toMatch(/Not cast yet|Not seen together yet|ogether in | in /);
    f.screened = s.week;
    f.stage = 'library';
    const told = pairsOf(s, f)!;
    expect(told.length).toBe(f.chem!.length);
    const { a, b } = told[0]!;
    for (const id of [a, b]) if (!s.talent[id]!.films.includes(f.id)) s.talent[id]!.films.push(f.id);
    expect(lastTogether(s, a, b)!.word).toBe(told[0]!.word);
    // Written down once: later changes between them do not rewrite it.
    s.relations = {};
    expect(pairsOf(s, f)).toEqual(told);
    delete f.chem;
    expect(pairsOf(s, f)).toBeNull();
    expect(lastTogether(s, a, b)!.word).toBeNull();
  });
  it('makes a reading an impression that can be wrong', () => {
    const s = world('readings');
    const f = begin(s, {});
    const role = f.characters[0]!;
    const read = { well: [] as number[], fair: [] as number[], badly: [] as number[] };
    for (const t of Object.values(s.talent).filter((x) => x.kind === 'actor' && x.retired === null)) {
      f.auditions.push({ talentId: t.id, characterId: role.id, ready: s.week, cost: 0 });
      const said = reading(s, f, t, role)[0]!.good;
      read[said === true ? 'well' : said === false ? 'badly' : 'fair'].push(roleFit(s, t, role, f));
    }
    const mid = (x: number[]) => sum(x) / x.length;
    expect(mid(read.well)).toBeGreaterThan(mid(read.fair));
    expect(mid(read.fair)).toBeGreaterThan(mid(read.badly));
    // Some of those who read well are weaker in the part than some who did not.
    expect(Math.min(...read.well)).toBeLessThan(mid(read.fair));
    expect(Math.max(...read.badly)).toBeGreaterThan(mid(read.fair));
  });
  it('can start from a director, who may say no', () => {
    const s = world('director');
    const f = begin(s, {});
    const directors = Object.values(s.talent).filter((t) => t.kind === 'director' && t.retired === null).sort((a, b) => a.fame - b.fame);
    const said = directors.filter((_, i) => i % 12 === 0).map((d) => { const r = cmd.courtDirector(s, f.id, d.id); return r.ok ? r.value : null; }).filter((x) => x !== null);
    expect(said.some((x) => x.keen)).toBe(true);
    expect(said.some((x) => !x.keen && x.reasons.length > 0)).toBe(true);
    expect(f.attached.filter((a) => a.role === 'director').length).toBeLessThanOrEqual(1);
    expect([f.directorId, f.directorFee]).toEqual([null, 0]);
    clean(s);
  });
});

describe('the marketing brief', () => {
  const ready = () => { const s = world('brief'); const f = lab(s, { week: s.week + 12, marketing: 5e6 }); f.studioId = s.playerId; f.campaign!.spent = 0; return { s, f }; };
  it('spends where and on whom it was told to, and takes nothing extra', () => {
    const { s, f } = ready();
    const cash = player(s).cash;
    const c = must(cmd.briefCampaign(s, f.id, 5e6, SPLITS.reach.split, { audience: [0], regions: [0, 1] }));
    expect(c.budget).toBe(5e6);
    expect(sum(c.regions.slice(2))).toBe(0);
    expect(sum(c.regions)).toBeCloseTo(1, 6);
    expect(player(s).cash).toBe(cash);
    expect(f.brief).toMatchObject({ audience: [0], regions: [0, 1] });
    const wide = planBrief(s, f, 5e6, SPLITS.reach.split);
    expect(planBrief(s, f, 5e6, SPLITS.reach.split, { audience: [0] }).mix).not.toEqual(wide.mix);
  });
  it('is not the studio’s to write when a distributor runs the campaign', () => {
    const { s, f } = ready();
    f.release!.selfReleased = [];
    expect(cmd.briefCampaign(s, f.id, 5e6, SPLITS.reach.split)).toEqual({ ok: false, error: 'Your distributor is running this campaign.' });
  });
});

describe('the schedule', () => {
  it('looks back a year and ahead two, and shows the rivals it is asked for', () => {
    const s = world('wall', 3);
    begin(s, {});
    frozen(s, () => { for (const show of ['none', 'near', 'big', 'all'] as const) wall(s, 0, show); });
    expect([wall(s, -500).from, wall(s, 500).from]).toEqual([s.week - 52, s.week + 104]);
    const count = (x: 'none' | 'near' | 'big' | 'all') => wall(s, 0, x).rivals.length;
    expect(count('none')).toBe(0);
    expect(count('near')).toBeLessThanOrEqual(6);
    expect(count('all')).toBeGreaterThan(count('near'));
    expect(wall(s, 0, 'big').rivals.every((r) => isTentpole(s, r.film))).toBe(true);
    expect(wall(s, 0, 'all').rivals.every((r) => r.film.stage === 'scheduled' && r.film.studioId !== s.playerId)).toBe(true);
  });
});

describe('a game saved by 0.11', () => {
  const open = () => decode(new Uint8Array(readFileSync(new URL('./fixtures/save-v12.atl', import.meta.url))));
  it('opens with its film, its money and nothing it never knew', async () => {
    const s = await open();
    expect(s.schema).toBe(SCHEMA);
    expect(s).not.toHaveProperty('openings');
    expect(s.settings.modes.greenlight).toBe('manual');
    const films = Object.values(s.films).filter((f) => f.studioId === s.playerId);
    expect(films.map((f) => f.stage).sort()).toEqual(['packaging', 'released']);
    expect(films.every((f) => modeOf(s, f, 'greenlight') === 'manual' && !('delegate' in f) && !('asked' in f))).toBe(true);
    const out = films.find((f) => f.stage === 'released')!;
    expect(pairsOf(s, out)).toBeNull();
    expect(results(s, s.week - 1, s.week - 1).some((r) => r.kind === 'opening' && r.filmId === out.id)).toBe(true);
    clean(s);
  });
  it('plays on, and a team that could not greenlight still cannot', async () => {
    const s = await open();
    const f = Object.values(s.films).find((x) => x.studioId === s.playerId && x.stage === 'packaging')!;
    for (let i = 0; i < 40; i++) { advanceWeek(s); answer(s); }
    expect(f.stage).toBe('packaging');
    expect(spendable(s, player(s))).toBeGreaterThan(0);
    clean(s);
  });
});

describe('the three routes', () => {
  it('gives a way out only when it is really there', () => {
    const s = world('ways');
    const f = begin(s, {});
    expect(routes(s, f)).toBeNull();
  });
});
