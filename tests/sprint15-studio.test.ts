import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { BAL } from '../src/engine/config/balance';
import { GENRES } from '../src/engine/config/genres';
import { outWeek, player } from '../src/engine/core';
import { classify, consensus, divergence } from '../src/engine/insight/intel';
import { partAsks, patternsOf, standout } from '../src/engine/insight/performances';
import { offered, required } from '../src/engine/insight/required';
import { headlineOf, laterOpenings, openingReport } from '../src/engine/insight/weekly';
import { regardOf, recordPull } from '../src/engine/systems/access';
import { carried, carries, demandOf, suited } from '../src/engine/systems/demands';
import { setLevel } from '../src/engine/systems/departments';
import { planOf, PLANS } from '../src/engine/systems/playbook';
import { clout, partnerEdge } from '../src/engine/systems/specialty';
import type { Film, GameState } from '../src/engine/types';
import { actors, copy, lab, play, run, world } from './helpers';

/** Films the studio has already shown, with the reviews and returns a test needs. */
function past(s: GameState, n: number, o: { critics: number; genre?: Film['genre']; ago?: number }): Film[] {
  return Array.from({ length: n }, (_, i) => {
    const f = lab(s, { prefs: { genre: o.genre ?? 'drama', theme: 'family' }, marketing: 1e6, week: s.week });
    Object.assign(f, { stage: 'library', reception: { ...f.reception!, critics: o.critics, reviews: 80 } });
    f.release!.week = s.week - (o.ago ?? 30) - i * 20;
    return f;
  });
}

describe('what a studio has earned', () => {
  it('comes from its films, for the kind they were, and fades', () => {
    const s = world('regard', 0);
    expect(regardOf(s, s.playerId).proof).toBe(0);
    past(s, 3, { critics: 86 });
    const now = regardOf(s, s.playerId, 'drama').proof;
    expect(now).toBeGreaterThan(0.4);
    expect(regardOf(s, s.playerId, 'action').proof).toBeLessThan(now);
    const poor = world('regard', 0);
    past(poor, 3, { critics: 45 });
    expect(regardOf(poor, poor.playerId, 'drama').proof).toBe(0);
    const old = world('regard', 0);
    old.week += 400;
    past(old, 3, { critics: 86, ago: 330 });
    expect(regardOf(old, old.playerId, 'drama').proof).toBeLessThan(now);
  });
  it('is not bought: money and years in business open nothing', () => {
    const s = world('rich', 0);
    const t = actors(s).find((x) => x.reputation > 70)!;
    const before = recordPull(s, player(s), t, { genre: 'drama' }).x;
    player(s).cash = 5e9;
    s.week += 200;
    expect(recordPull(s, player(s), t, { genre: 'drama' }).x).toBe(before);
  });
  it('speaks to people who choose their work through the reviews', () => {
    const s = world('craft', 0);
    past(s, 3, { critics: 88 });
    const list = actors(s);
    const artist = { ...list[0]!, reputation: 85, fame: 40, traits: ['creative'] } as (typeof list)[number];
    const hired = { ...list[0]!, reputation: 40, fame: 85, traits: ['mercenary'] } as (typeof list)[number];
    expect(recordPull(s, player(s), artist, { genre: 'drama' }).x).toBeGreaterThan(recordPull(s, player(s), hired, { genre: 'drama' }).x);
  });
});

describe('difficulty and rivals', () => {
  it('scales what is already wrong with a film, and nothing that is sound', () => {
    expect(BAL.consequence.easy).toBeLessThan(BAL.consequence.normal);
    expect(BAL.consequence.normal).toBeLessThan(BAL.consequence.hard);
    const made = (difficulty: GameState['difficulty'], quality: number) => { const s = world('hard', 0); s.difficulty = difficulty; const f = lab(s, { quality, crowd: quality, marketing: 1e6, week: s.week + 2 }); return f.craft!.total; };
    expect(made('easy', 70)).toBe(made('hard', 70));
  });
  it('has companies with ways of working that differ, and says so in a sentence', () => {
    const s = world('plans', 0);
    const rivals = Object.values(s.studios).filter((x) => x.ai);
    const plans = rivals.map((x) => planOf(x)!);
    expect(new Set(plans).size).toBeGreaterThan(4);
    for (const p of plans) expect(PLANS[p].note).toMatch(/\.$/);
    expect(planOf(player(s))).toBeNull();
    expect(planOf(rivals[0]!)).toBe(planOf(rivals[0]!));
  });
});

describe('who is right for what', () => {
  it('asks different things of different parts, so nobody is the answer to all of them', () => {
    const s = world('parts', 0);
    const c = cmd.draftConcept(s, { genre: 'comedy', theme: 'romance', tone: 'feelgood', structure: 'romance' });
    const d = cmd.draftConcept(s, { genre: 'drama', theme: 'family', tone: 'dark', structure: 'revenge' });
    const light = demandOf(c.characters[0]!, c);
    const grave = demandOf(d.characters[0]!, d);
    expect(light.charisma / light.acting).toBeGreaterThan(grave.charisma / grave.acting);
    const [charmer, actor] = [[58, 84, 60], [84, 56, 60]];
    expect(suited(light, charmer, 50)).toBeGreaterThan(suited(light, actor, 50));
    expect(suited(grave, actor, 50)).toBeGreaterThan(suited(grave, charmer, 50));
  });
  it('notices a story without the people it is about, and leaves every unusual mixture alone', () => {
    const s = world('carry', 0);
    const c = cmd.draftConcept(s, { genre: 'comedy', theme: 'romance', structure: 'romance' });
    expect(carried(c).missing).toBeNull();
    expect(carried({ ...c, relations: c.relations.filter((r) => !['romanticInterest', 'romanticPartner', 'exPartner'].includes(r.type)) }).missing).toBe('romance');
    // Three people in love with the same one is still a romance.
    const more = { ...c, relations: [...c.relations, { a: c.characters[2]!.id, b: c.characters[0]!.id, type: 'romanticInterest' as const }] };
    expect(carries(more, 70)).toBeGreaterThanOrEqual(0);
    for (const genre of GENRES) for (const theme of ['western', 'christmas', 'space']) { const x = cmd.draftConcept(s, { genre, theme }); expect(carries(x, 60), `${genre} ${theme}`).toBeGreaterThanOrEqual(0); }
    // A very good writer gets further with less.
    const bare = { ...c, relations: [] };
    expect(carries(bare, 95)).toBeGreaterThan(carries(bare, 40));
    expect(carries(bare, 40)).toBeGreaterThanOrEqual(-4.8);
  });
});

describe('distributors that are good at different things', () => {
  it('puts a specialist ahead on its own kind of film and a major ahead on an event', () => {
    const s = world('houses', 0);
    const small = lab(s, { prefs: { genre: 'horror', theme: 'supernatural', scope: 'contained' }, marketing: 1e6, week: s.week + 20 });
    const event = lab(s, { prefs: { genre: 'action', theme: 'superhero', scope: 'epic' }, marketing: 1e6, week: s.week + 20 });
    const all = Object.values(s.distributors).filter((d) => d.regions.includes(0) && d.studioId === null);
    const majors = all.filter((d) => d.kind === 'major');
    const house = all.filter((d) => d.kind !== 'major').sort((a, b) => b.genreBias[GENRES.indexOf('horror')]! - a.genreBias[GENRES.indexOf('horror')]!)[0]!;
    if (!majors.length) majors.push(...Object.values(s.distributors).filter((d) => d.kind === 'major'));
    const best = (f: Film, get: typeof clout) => Math.max(...majors.map((d) => get(s, d, f, 0)));
    expect(partnerEdge(s, house, small, 0)).toBeGreaterThan(best(small, partnerEdge));
    expect(best(event, clout)).toBeGreaterThan(clout(s, house, event, 0));
    // A major spends less of its weight on a small film than on a large one.
    expect(best(event, clout)).toBeGreaterThan(best(small, clout));
  });
});

describe('what the trade believes', () => {
  it('is kept beside the team’s own answer, is older, and changes nothing by being read', () => {
    const s = world('trade', 1);
    expect(s.trade).not.toBeNull();
    const before = copy(s);
    for (const g of GENRES) { classify(consensus(s), g, null, null, 0); expect(divergence(s, g, null)).toBeNull(); }
    expect(s).toEqual(before);
    player(s).cash = 1e9;
    setLevel(s, 'marketing', 3);
    run(s, 30);
    expect(s.research!.level).toBeGreaterThan(0);
    expect(s.trade!.level).toBe(0);
    expect(GENRES.some((g) => divergence(s, g, null) !== null)).toBe(true);
  });
});

describe('the front page', () => {
  it('asks only for what cannot wait, and never an offer that ends by itself', () => {
    const s = world('desk', 1);
    expect(required(s).every((m) => m.go.length > 3)).toBe(true);
    const before = copy(s);
    const needs = required(s);
    const rest = offered(s, needs);
    expect(s).toEqual(before);
    for (const m of rest) expect(needs.some((n) => n.key === m.key)).toBe(false);
    player(s).cash = -1e6;
    expect(required(s).some((m) => m.key === 'cash')).toBe(true);
  });
});

describe('how a film opened', () => {
  it('is said once, from films that opened before it, and stays as it was said', () => {
    const s = world('open', 1);
    const f = lab(s, { quality: 70, marketing: 20e6, week: s.week });
    run(s, 2);
    const said = f.release!.opening!.headline!;
    expect(said).toMatch(/^[A-Z]/);
    // It says how it went, never why.
    expect(said).not.toMatch(/because|thanks to|campaign|reviews/i);
    run(s, 30);
    expect(openingReport(s, f)!.headline).toBe(said);
  });
  it('compares a small release with small releases', () => {
    const s = world('open', 1);
    const f = lab(s, { quality: 70, marketing: 20e6, week: s.week });
    run(s, 2);
    f.release!.weeks[0]!.screens[0] = 120;
    expect(headlineOf(s, f, openingReport(s, f)!)).toMatch(/small number of theatres/);
  });
  it('lists places that joined later with what they took, and no place twice', () => {
    const s = world('later', 0);
    const f = play(s, lab(s, { quality: 72, marketing: 20e6, week: s.week + 1 }));
    const first = f.release!.weeks[0]!;
    for (const x of laterOpenings(f)) { expect(first.screens[x.region]).toBe(0); expect(x.week).toBeGreaterThan(outWeek(f)); }
  });
});

describe('a career, read from its films', () => {
  it('shows patterns only from films that were seen and written down', () => {
    const s = world('career', 1);
    const t = actors(s)[120]!;
    const films = [1, 2, 3].map((i) => {
      const f = lab(s, { prefs: { genre: 'drama', theme: 'crime', structure: 'mystery' }, stars: [t], marketing: 1e6, week: s.week });
      f.stage = 'library';
      f.characters[0]!.perf = [84, 71, 50][i - 1]!;
      t.films.push(f.id);
      return f;
    });
    const was = new Set(patternsOf(s, t).parts.map((p) => p.key));
    expect(was.has('protagonist')).toBe(true);
    const p = patternsOf(s, t).parts.find((x) => x.key === 'protagonist')!;
    expect([p.best.film.id, p.best.as, p.best.word]).toEqual([films[0]!.id, films[0]!.characters[0]!.name, 'Superb']);
    expect(p.strong).toBeLessThan(p.films);
    for (const f of films) delete f.characters[0]!.perf;
    const left = patternsOf(s, t).parts.find((x) => x.key === 'protagonist');
    expect(left?.films ?? 0).toBe(p.films - 3 > 1 ? p.films - 3 : 0);
    expect(standout(s, films)?.talentId).not.toBe(t.id);
  });
  it('tells nobody how somebody will do in a film that has not been seen', () => {
    const s = world('unseen', 0);
    const f = lab(s, { marketing: 1e6, week: s.week + 30 });
    Object.assign(f, { stage: 'post', screened: null, release: null });
    f.characters[0]!.perf = 95;
    expect(standout(s, [f])).toBeNull();
    // What a part asks is about the part, and is the same whoever has it.
    const asks = partAsks(f.characters[0]!, f);
    f.characters[0]!.actorId = actors(s)[3]!.id;
    f.characters[0]!.perf = 20;
    expect(partAsks(f.characters[0]!, f)).toBe(asks);
  });
});
