/** Bugs found when the whole sprint was reviewed. Each of these failed before its fix. */
import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { DEPARTMENTS } from '../src/engine/config/departments';
import { isDocStructure } from '../src/engine/config/story';
import { player, rngFor } from '../src/engine/core';
import { outlook } from '../src/engine/insight/finance';
import { mention } from '../src/engine/gen/synopsis';
import { autoRelease } from '../src/engine/systems/ai';
import { setLevel } from '../src/engine/systems/departments';
import { applyDecision } from '../src/engine/systems/decisions';
import { ask } from '../src/engine/systems/production';
import { developProperty } from '../src/engine/systems/properties';
import { castingCall } from '../src/ui/castingCall';
import { actors, byFame, lab, must, world } from './helpers';

describe('a new concept', () => {
  it('keeps the people a written premise is about', () => {
    const s = world('review', 0);
    for (let i = 0; i < 12; i++) {
      const c = cmd.draftConcept(s, {});
      const lead = c.characters[0]!;
      const mine = cmd.editDraft(s, c, { synopsis: `${mention(lead.id)} wants out.` });
      const next = cmd.redraftConcept(s, mine);
      expect(next.synopsis).toBe(mine.synopsis);
      expect(next.characters.some((x) => x.id === lead.id)).toBe(true);
      expect(isDocStructure(next.structure)).toBe(next.genre === 'documentary');
    }
  });
  it('never puts a fiction shape on a documentary or the other way around', () => {
    const s = world('review', 0);
    for (let i = 0; i < 40; i++) {
      const c = cmd.draftConcept(s, i % 2 ? { genre: 'documentary' } : {});
      const free = { ...c, own: [] as string[] };
      const next = cmd.redraftConcept(s, cmd.reshapeDraft(s, free, c.genre === 'documentary' ? 'investigation' : 'romance'));
      expect(isDocStructure(next.structure)).toBe(next.genre === 'documentary');
    }
  });
  it('fills in a title and premise that were left empty', () => {
    const s = world('review', 0);
    const c = cmd.draftConcept(s, { genre: 'comedy' });
    const next = cmd.redraftConcept(s, { ...c, title: '', synopsis: ' ', own: ['genre', 'title', 'synopsis'] });
    expect(next.title).not.toBe('');
    expect(next.synopsis.trim()).not.toBe('');
    expect(next.genre).toBe('comedy');
  });
  it('from rights that were bought keeps the name that was paid for', () => {
    const s = world('review', 0);
    player(s).cash = 50e6;
    const p = Object.values(s.properties).find((x) => ['book', 'comic', 'remake', 'pitch'].includes(x.kind) && !x.franchiseId)!;
    p.ownerId = null;
    p.characters = [];
    const f = developProperty(s, rngFor(s, 'names'), p, s.playerId, 1e5);
    expect(f.stage).toBe('concept');
    must(cmd.editProject(s, f.id, { theme: f.theme === 'heist' ? 'mystery' : 'heist' }));
    must(cmd.rewritePremise(s, f.id));
    expect(f.title).toBe(p.title);
  });
});

describe('selling to digital', () => {
  const asked = () => {
    const s = world('review', 0);
    const f = lab(s, { marketing: 5e6, week: s.week + 20 });
    Object.assign(f, { stage: 'finished', deals: [], release: null, campaign: null });
    ask(s, { kind: 'digital', film: f, title: 'Sell?', body: '', options: [{ id: 'keep', label: 'Keep', detail: '' }, { id: 'sell', label: 'Sell', detail: '' }], fallback: 'keep', weeks: 3, data: {} });
    return { s, f, id: s.decisions.find((d) => d.kind === 'digital')!.id };
  };
  it('is off the table once a distributor has the film', () => {
    const { s, f, id } = asked();
    s.distributionOffers.push({ id: 9e6, filmId: f.id, distributorId: Object.values(s.distributors)[0]!.id, status: 'open', expires: s.week + 4, note: '', countered: false, terms: { regions: [0], feePct: 0.3, marketing: 1e6, minimumGuarantee: 3e6, format: 'wide', timing: 'producer', ancillaryPct: 0 } } as never);
    must(cmd.takeDistribution(s, 9e6));
    expect(s.decisions.some((d) => d.id === id)).toBe(false);
  });
  it('pays nothing if the question is somehow still open', () => {
    const { s, f, id } = asked();
    f.deals.push({ regions: [0] } as never);
    const cash = player(s).cash;
    applyDecision(s, id, 'sell');
    expect(player(s).cash).toBe(cash);
    expect(f.stage).toBe('finished');
  });
});

describe('money', () => {
  it('spent on readings does not raise what a project sells for', () => {
    const s = world('review', 0);
    player(s).cash = 200e6;
    Object.assign(player(s), { prestige: 60, commercial: 60, talentStanding: 60 });
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'action', theme: 'heist' })));
    Object.assign(f, { stage: 'packaging', script: { quality: 92, originality: 60, drafts: 1, writerId: null, writerFee: 0, log: [] } });
    f.costs.development = 400e3;
    const before = cmd.projectValue(s, f);
    const role = f.characters[0]!;
    Object.assign(role, { gender: 'any', ageMin: 16, ageMax: 90 });
    let held = 0;
    for (const t of byFame(s, 1)) if (held < 5 && cmd.holdAudition(s, f.id, t.id, role.id).ok) held++;
    expect(held).toBeGreaterThan(2);
    expect(f.costs.development).toBeGreaterThan(400e3);
    expect(cmd.projectValue(s, f)).toBe(before);
  });
  it('a bigger team already paid for is in the forecast from the day it opens', () => {
    const s = world('review', 0);
    player(s).cash = 200e6;
    setLevel(s, 'production', 3);
    const before = outlook(s).payroll;
    must(cmd.expandDepartment(s, 'production'));
    const p = s.departments.production.plan!;
    const extra = ((DEPARTMENTS.production.yearly[4] - DEPARTMENTS.production.yearly[3]) / 52) * (s.week + 52 - p.ready);
    expect(outlook(s).payroll - before).toBeCloseTo(extra, -2);
  });
  it('an advertising limit shapes the plan of your own releasing team', () => {
    const plan = (budget: number | null) => {
      const s = world('review', 0);
      setLevel(s, 'distribution', 3);
      const f = lab(s, { marketing: 5e6, week: s.week + 20, quality: 82, critics: 90, prefs: { genre: 'musical', theme: 'dance', scope: 'moderate' } });
      Object.assign(f, { stage: 'finished', deals: [], release: null, campaign: null, releaseType: 'wide' });
      f.brief.budget = budget;
      // With the release and the campaign both in its hands, the team has nothing left to ask.
      f.modes = { ...f.modes, release: 'delegate', marketing: 'delegate' };
      return { how: autoRelease(s, player(s), f, rngFor(s, 'ai')), f, s };
    };
    const free = plan(null);
    const tight = plan(300e3);
    // The money for a proper limited run is not there, so the team fills a few nights with the people who want it most.
    // With no figure approved it lays out a plan and waits. With one it gets on with it.
    expect(free.how).toBe('waiting');
    expect(free.s.decisions.find((d) => d.kind === 'plan')!.data.spend).toBeGreaterThan(300e3);
    expect([tight.how, tight.f.releaseType]).toEqual(['dated', 'event']);
    expect(tight.f.campaign!.budget).toBeLessThan(300e3 + 1);
  });
});

describe('a casting department', () => {
  it('puts more names forward as it improves', () => {
    const s = world('review', 0);
    player(s).cash = 100e6;
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama' })));
    f.stage = 'packaging';
    const role = f.characters[0]!;
    Object.assign(role, { gender: 'any', ageMin: 16, ageMax: 90 });
    const size = (level: number) => {
      setLevel(s, 'casting', level);
      return castingCall(s, { film: f, kind: 'actor', role }).filter((x) => !x.stretch).length;
    };
    expect(actors(s).length).toBeGreaterThan(100);
    // People who could be signed today. Until 0.17 a top department brought nine, which was a list to search and not a shortlist.
    expect([0, 2, 5].map(size)).toEqual([4, 5, 7]);
  });
});
