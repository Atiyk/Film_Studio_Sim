import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { TURNS } from '../src/engine/config/plots';
import { STORIES } from '../src/engine/config/stories';
import { GENRES } from '../src/engine/config/genres';
import { player, rngFor } from '../src/engine/core';
import { generateConcept } from '../src/engine/gen/concept';
import { synopsisText, TOKENS } from '../src/engine/gen/synopsis';
import { heldToSource } from '../src/engine/systems/adaptation';
import { makeProperty, offerProperty } from '../src/engine/systems/properties';
import type { Film } from '../src/engine/types';
import { angleFit, baseAwareness, bestAngle, effectiveSpend, knownPull } from '../src/engine/systems/marketing';
import { campaignFrom, planBrief, splitMoney } from '../src/engine/systems/brief';
import { SPLITS } from '../src/engine/config/marketing';
import { campaignPurse } from '../src/engine/systems/distribution';
import { byFame, lab, must, world } from './helpers';

describe('an idea says one thing', () => {
  it('has a turn for every one of the ideas that came first, and more than that to draw from', () => {
    for (const [theme, kit] of Object.entries(STORIES)) {
      const turns = TURNS[theme]!.trim().split('\n');
      expect(kit.ideas.length, theme).toBeGreaterThan(turns.length);
      for (const t of turns) expect(t, theme).toMatch(/[.?!]$/);
    }
  });
  it('names only people who are in the film, and leaves nothing unfilled', () => {
    const s = world('ideas');
    const rng = rngFor(s, 'names');
    const titles = new Set<string>();
    for (let i = 0; i < 240; i++) {
      const c = generateConcept(s, rng, { genre: GENRES[i % GENRES.length]!, blend: true });
      for (const [, id] of c.synopsis.matchAll(TOKENS)) expect(c.characters.some((x) => x.id === Number(id))).toBe(true);
      const text = synopsisText(c.synopsis, c.characters);
      expect(text).not.toMatch(/[{}]|undefined|\bnull\b|\s{2}/);
      expect(text.length).toBeLessThan(420);
      titles.add(c.title);
    }
    expect(titles.size).toBeGreaterThan(215);
  });
  it('never touches what the player wrote', () => {
    const s = world('ideas');
    let c = cmd.draftConcept(s, { genre: 'drama', theme: 'family' });
    c = cmd.editDraft(s, c, { title: 'My Own Title', synopsis: 'A sentence of my own, about nobody in particular.' });
    for (let i = 0; i < 6; i++) c = cmd.redraftConcept(s, c);
    expect([c.title, c.synopsis]).toEqual(['My Own Title', 'A sentence of my own, about nobody in particular.']);
    c = cmd.editDraft(s, c, { tone: 'dark' });
    c = cmd.editDraft(s, c, { scope: 'epic' });
    c = cmd.renameDraft(s, c);
    expect([c.title, c.synopsis]).toEqual(['My Own Title', 'A sentence of my own, about nobody in particular.']);
    const f = must(cmd.createProject(s, c));
    expect([f.title, synopsisText(f.synopsis, f.characters)]).toEqual(['My Own Title', 'A sentence of my own, about nobody in particular.']);
  });
});

describe('a campaign sells the film that was made', () => {
  const romance = (stars: boolean) => {
    const s = world('angles');
    const f = lab(s, { prefs: { genre: 'comedy', theme: 'romance', tone: 'feelgood', scope: 'moderate' }, quality: 66, crowd: 72, marketing: 12e6, week: s.week + 14, stars: stars ? byFame(s, -1).slice(0, 6) : byFame(s, 1).slice(100, 106) });
    return { s, f };
  };
  it('has a star to sell only when somebody famous is in a leading part', () => {
    const plain = romance(false);
    const starry = romance(true);
    expect(angleFit(starry.s, starry.f, 'star')).toBeGreaterThan(angleFit(plain.s, plain.f, 'star') + 0.4);
    expect(bestAngle(plain.s, plain.f)).not.toBe('star');
    // The love story is as true either way.
    expect(angleFit(starry.s, starry.f, 'romance')).toBe(angleFit(plain.s, plain.f, 'romance'));
    expect(angleFit(plain.s, plain.f, 'romance')).toBeGreaterThan(angleFit(plain.s, plain.f, 'action') + 0.4);
  });
  it('gets more out of its own crowd for a small film and more out of everybody for a large one, for the same money', () => {
    const reach = (prefs: Parameters<typeof lab>[1]['prefs'], money: number, way: keyof typeof SPLITS) => {
      const s = world('angles');
      const f = lab(s, { prefs: { ...prefs }, quality: 66, marketing: money, week: s.week + 14 });
      const c = campaignFrom(s, f, planBrief(s, f, money, SPLITS[way].split));
      expect(c.budget).toBeLessThanOrEqual(money + 1);
      return effectiveSpend(s, f, c.mix, money);
    };
    const small = { genre: 'horror', theme: 'supernatural', scope: 'contained' } as const;
    const large = { genre: 'action', theme: 'superhero', scope: 'epic' } as const;
    const gain = (x: typeof small | typeof large, money: number) => reach(x, money, 'core') / reach(x, money, 'reach');
    expect(gain(small, 2e6)).toBeGreaterThan(gain(large, 60e6));
  });
  it('divides what was approved and never adds to it', () => {
    for (const money of [0, 1, 99_999, 1_234_567, 88_000_001]) for (const x of Object.values(SPLITS)) expect(Object.values(splitMoney(money, x.split)).reduce((a, b) => a + b, 0)).toBe(money);
  });
});

describe('a book with readers', () => {
  const film = (following: number | undefined, crowd = 74) => {
    const s = world('angles');
    const f = lab(s, { prefs: { genre: 'drama', theme: 'family', scope: 'contained' }, quality: 72, crowd, marketing: 1e6, week: s.week + 14 });
    f.source = 'book';
    if (following !== undefined) f.following = following;
    return { s, f };
  };
  it('brings as many of them as the offer said, and a book nobody read brings nobody', () => {
    const at = (n: number | undefined) => { const { s, f } = film(n); return { pull: knownPull(s, f, 0), known: baseAwareness(s, f, 0) }; };
    const [none, some, many, old] = [at(0), at(40), at(90), at(undefined)];
    expect(some.pull).toBeGreaterThan(none.pull);
    expect(many.pull).toBeGreaterThan(some.pull);
    expect(many.known).toBeGreaterThan(some.known);
    // Enough to notice and never enough to carry a film.
    expect(many.pull - none.pull).toBeLessThan(0.2);
    // A film begun before this was kept goes on with what it had.
    expect(old.pull - none.pull).toBeCloseTo(0.12, 6);
  });
  it('is judged by them: a good film gains a little and a poor one loses more', () => {
    const verdict = (n: number, crowd: number) => heldToSource(film(n, crowd).f);
    expect(verdict(80, 85)).toBeGreaterThan(0);
    expect(verdict(80, 45)).toBeLessThan(-verdict(80, 85));
    expect(verdict(0, 45)).toBe(0);
  });
  it('keeps them when it is bought, and when the project is sold on', () => {
    const s = world('angles');
    player(s).cash = 50e6;
    const p = Object.assign(makeProperty(s, rngFor(s, 'offers'), { kind: 'book' }), { following: 63 });
    const f = must(cmd.buyProperty(s, offerProperty(s, rngFor(s, 'offers'), p).id)) as Film;
    expect(f.following).toBe(63);
    Object.assign(f, { stage: 'packaging' });
    Object.assign(f.script, { drafts: 1, quality: 66 });
    must(cmd.sellProject(s, f.id));
    expect(Object.values(s.properties).some((x) => x.title === f.title && x.kind === 'turnaround' && x.following === 63)).toBe(true);
  });
});

describe('a studio’s distribution arm', () => {
  it('has the studio’s money behind it, within the same ceiling as anybody, and less of it in a poor studio', () => {
    const s = world('arms');
    const arm = Object.values(s.distributors).find((d) => d.studioId !== null && d.kind === 'major')!;
    const owner = s.studios[arm.studioId!]!;
    owner.cash = 2e9;
    expect(campaignPurse(s, arm)).toBeGreaterThan(50e6);
    expect(campaignPurse(s, arm)).toBeLessThanOrEqual(arm.maxMarketing);
    owner.cash = 100e6;
    expect(campaignPurse(s, arm)).toBeLessThan(10e6);
    owner.cash = -50e6;
    expect(campaignPurse(s, arm)).toBeGreaterThan(0);
  });
});

describe('what a campaign convinces people of', () => {
  it('comes from the people it reached, so money poured into one small channel stops helping', () => {
    const s = world('persuade');
    const f = lab(s, { prefs: { genre: 'drama', theme: 'redemption', scope: 'moderate' }, quality: 70, crowd: 72, marketing: 60e6, week: s.week + 14 });
    const c = campaignFrom(s, f, planBrief(s, f, 60e6, SPLITS.usual.split));
    const pull = (previews: number, budget: number) => knownPull(s, f, 0, { ...c, budget, mix: { previews, tv: 100 - previews } });
    // For a film whose public listens to what others say. Since the fifteenth sprint an adventure's does not, and previews do little for one.
    // Previews convince best of anything, and reach few people. The same split is worth less once they have met everybody they can.
    expect(pull(40, 3e6) - pull(0, 3e6)).toBeGreaterThan(2 * (pull(40, 90e6) - pull(0, 90e6)));
    expect(pull(40, 90e6)).toBeGreaterThan(pull(0, 90e6));
  });
});
