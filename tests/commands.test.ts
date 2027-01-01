import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { STRUCTURES } from '../src/engine/config/story';
import { CHANNEL_IDS } from '../src/engine/config/marketing';
import { rngFor, sum } from '../src/engine/core';
import { autoRelease } from '../src/engine/systems/ai';
import { bidsFor } from '../src/engine/systems/distribution';
import { movieTitle } from '../src/engine/gen/titles';
import { rollSeed } from '../src/engine/gen/synopsis';
import { Rng, seedState } from '../src/engine/rng';
import { lab, must, run, world } from './helpers';

describe('shaping a concept', () => {
  it('reshapes the cast when the structure changes, and only before writing starts', () => {
    const s = world();
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', structure: 'hero' })));
    must(cmd.restructure(s, f.id, 'triangle'));
    expect(f.structure).toBe('triangle');
    expect(f.characters.map((c) => c.archetype)).toEqual(STRUCTURES.triangle!.roles.map(([a]) => a));
    expect(f.characters.some((c) => c.importance === 'lead')).toBe(true);
    const ids = new Set(f.characters.map((c) => c.id));
    expect(ids.size).toBe(f.characters.length);
    expect(f.relations.every((r) => ids.has(r.a) && ids.has(r.b))).toBe(true);
    expect(cmd.restructure(s, f.id, 'portrait').ok).toBe(false);
    f.stage = 'packaging';
    expect(cmd.restructure(s, f.id, 'hero').ok).toBe(false);
  });
  it('keeps the poster it was drawn with in the editor', () => {
    const s = world();
    const c = cmd.draftConcept(s, { genre: 'horror' });
    expect(must(cmd.createProject(s, c)).art).toBe(c.characters[0]!.id);
  });
  it('leaves words that end in a double s alone', () => {
    const seen = new Set<string>();
    const rng = new Rng(seedState('titles'));
    for (let i = 0; i < 4000; i++) seen.add(movieTitle(rng, { genre: 'action', theme: ['ambition', 'summer'][i % 2]!, seed: rollSeed(rng, { genre: 'action', theme: ['ambition', 'summer'][i % 2]! }) }, {}));
    const all = [...seen].join(' ');
    expect(all).toMatch(/Ruthless|Endless/);
    expect(all).not.toMatch(/\b(Ruthles|Endles)\b/);
    expect(all).not.toMatch(/\ba [AEIO]/);
  });
});

describe('campaigns', () => {
  it('treats channel sliders as shares, so turning everything up buys nothing', () => {
    const s = world();
    const f = lab(s, { marketing: 5e6, week: s.week + 14, regions: [0] });
    const plan = { budget: 5e6, angle: f.campaign!.angle, holdback: 0.1 };
    must(cmd.setCampaign(s, f.id, { ...plan, mix: Object.fromEntries(CHANNEL_IDS.map((c) => [c, 100])) }));
    const loud = [...f.interest];
    expect(sum(Object.values(f.campaign!.mix))).toBeCloseTo(100);
    must(cmd.setCampaign(s, f.id, { ...plan, mix: Object.fromEntries(CHANNEL_IDS.map((c) => [c, 1])) }));
    expect(f.interest).toEqual(loud);
  });
});

describe('handing over the release', () => {
  it('works from the offers already on the desk', () => {
    const s = world('test', 4);
    const f = lab(s, { quality: 78, marketing: 0, week: s.week + 20 });
    Object.assign(f, { stage: 'finished', release: null, campaign: null, deals: [] });
    let tries = 0;
    while (!s.distributionOffers.some((o) => o.filmId === f.id) && tries++ < 20) s.distributionOffers.push(...bidsFor(s, f, rngFor(s, 'negotiation')));
    const desk = s.distributionOffers.filter((o) => o.filmId === f.id);
    expect(desk.length).toBeGreaterThan(0);
    // One offer that beats any digital licence, so the choice does not depend on how this seed's offers fell.
    desk[0]!.terms.minimumGuarantee = 40e6;
    f.brief.budget = 1e6;
    // A team that may only recommend puts its plan on the desk. One told to go ahead signs it.
    f.modes.release = 'recommend';
    expect(autoRelease(s, s.studios[s.playerId]!, f, rngFor(s, 'ai'))).toBe('waiting');
    expect(desk.some((o) => o.status === 'accepted')).toBe(false);
    s.decisions = [];
    f.modes.release = 'delegate';
    expect(autoRelease(s, s.studios[s.playerId]!, f, rngFor(s, 'ai'))).toBe('dated');
    expect(desk.filter((o) => o.status === 'accepted')).toEqual([desk[0]]);
    run(s, 1);
  });
});

describe('keeping a film in theatres', () => {
  const hit = (seed: string) => {
    const s = world(seed);
    const f = lab(s, { quality: 82, crowd: 84, marketing: 25e6, week: s.week + 14, regions: [0] });
    f.modes.release = 'manual';
    for (let i = 0; i < 30 && !s.decisions.some((d) => d.kind === 'extension'); i++) run(s, 1);
    const d = s.decisions.find((x) => x.kind === 'extension')!;
    expect(d, 'the circuits should ask').toBeTruthy();
    return { s, f, d, b: f.release!.bookings.find((x) => x.region === 0)! };
  };
  it('plays on when the player accepts', () => {
    const { s, f, d, b } = hit('hold');
    const weeks = f.release!.weeks.length;
    must(cmd.decide(s, d.id, 'accept'));
    run(s, 2);
    expect(b.closed).toBe(false);
    expect(f.release!.weeks.length).toBe(weeks + 2);
    expect(f.release!.weeks[weeks + 1]!.screens[0]!).toBeGreaterThan(0);
  });
  it('closes when the player ends the run', () => {
    const { s, f, d } = hit('hold');
    must(cmd.decide(s, d.id, 'end'));
    for (let i = 0; i < 4; i++) run(s, 1);
    expect(f.stage).toBe('library');
  });
});

describe('a film no circuit wants', () => {
  it('gets the same answer to the same plan, and a new one to a stronger plan', () => {
    const s = world();
    const f = lab(s, { prefs: { genre: 'documentary', theme: 'political', structure: 'portrait', tone: 'serious', scope: 'contained' }, quality: 30, critics: 5, marketing: 0, week: s.week + 12, regions: [0] });
    // A studio nobody has heard of, with unknown faces and too little on screen.
    Object.assign(s.studios[s.playerId]!, { recognition: 0, commercial: 0 });
    for (const c of f.characters) c.actorId = null;
    Object.assign(f.budget, { physical: 60_000, post: 20_000 });
    Object.assign(f, { stage: 'finished', awareness: f.awareness.map(() => 0.0001) });
    f.release!.bookings = [];
    const plan = (budget: number) => must(cmd.setCampaign(s, f.id, { budget, angle: 'suspense', mix: cmd.suggestedMix(s, f, budget), holdback: 0 }));
    const answer = () => {
      must(cmd.askCircuits(s, f.id));
      const all = s.exhibitionOffers.filter((o) => o.filmId === f.id);
      expect(all).toHaveLength(1);
      return all[0]!;
    };
    plan(100);
    expect(answer().status).toBe('withdrawn');
    expect(answer().status).toBe('withdrawn');
    plan(5e6);
    const offer = answer();
    expect(offer.status).toBe('open');
    // A real offer is not a refusal: asking again must not replace it.
    must(cmd.refuseExhibition(s, offer.id));
    expect(answer()).toBe(offer);
  });
});
