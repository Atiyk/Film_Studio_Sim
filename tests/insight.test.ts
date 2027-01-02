import { describe, expect, it } from 'vitest';
import { GENRES } from '../src/engine/config/genres';
import * as cmd from '../src/engine/commands';
import { player, sum } from '../src/engine/core';
import { byCountry } from '../src/engine/insight/countries';
import { lookAt } from '../src/engine/insight/dates';
import { filmBooks, outlook, promised, worth } from '../src/engine/insight/finance';
import { marketList, past, readMarket, regionProfile } from '../src/engine/insight/intel';
import { careerPhase, highlights } from '../src/engine/insight/careers';
import { anticipated, predictions, recap, trending } from '../src/engine/insight/trades';
import { filmPnl } from '../src/engine/insight/pnl';
import { adviseDates } from '../src/engine/insight/dates';
import { castingCall } from '../src/ui/castingCall';
import { ensemble, lookFor, looksFor } from '../src/ui/talentTools';
import { campaignWord } from '../src/engine/insight/marketing';
import { studioWeek, openingFacts, openingReport, sinceOpening } from '../src/engine/insight/weekly';
import { awardRecords, honoursOf } from '../src/engine/insight/records';
import { seriesStatus } from '../src/engine/systems/series';
import { identityOf } from '../src/engine/systems/brand';
import { lessons } from '../src/ui/tour';
import { career, studioRecord } from '../src/engine/insight/people';
import { readerReport } from '../src/engine/insight/script';
import { search } from '../src/engine/insight/search';
import { openingAsk, seriesWorth } from '../src/engine/systems/casting';
import { bidsFor } from '../src/engine/systems/distribution';
import { interestFor, productionPull } from '../src/engine/systems/marketing';
import { usualBudget, suggestedTotal } from '../src/engine/systems/budget';
import { rngFor } from '../src/engine/core';
import { takeLoan } from '../src/engine/systems/loans';
import { parseMoney } from '../src/ui/components/ui';
import { byFame, copy, lab, must, play, run, world } from './helpers';

describe('everything the research and planning screens work out', () => {
  it('leaves the game exactly as it was', () => {
    const s = world('look');
    const done = play(s, lab(s, { marketing: 8e6, week: s.week + 8 }));
    const next = lab(s, { marketing: 8e6, week: s.week + 20 });
    const before = JSON.stringify(s);
    for (const g of [null, ...GENRES]) readMarket(s, g, 'romance');
    for (const g of GENRES) past(s, 1, g, null);
    for (const scope of ['genre', 'theme'] as const) marketList(s, scope, 2);
    regionProfile(s, 2);
    studioWeek(s);
    openingReport(s, done);
    sinceOpening(done);
    awardRecords(s);
    honoursOf(s, { filmId: done.id });
    campaignWord(s, next);
    for (const fr of Object.values(s.franchises)) seriesStatus(s, fr);
    for (const st of Object.values(s.studios)) identityOf(s, st);
    lessons(s);
    trending(s);
    anticipated(s);
    recap(s);
    predictions(s);
    filmPnl(s, done);
    adviseDates(s, next, s.week + 4, 40);
    ensemble(s, next);
    const role = { film: next, kind: 'actor' as const, role: next.characters[0]! };
    for (const l of looksFor(role)) lookFor(s, role, l.id);
    castingCall(s, role);
    for (let w = 5; w < 50; w += 5) lookAt(s, next, s.week + w);
    readerReport(s, next);
    openingFacts(s, done, openingReport(s, done)!);
    for (const t of Object.values(s.talent)) {
      career(s, t);
      careerPhase(s, t);
      highlights(s, t);
    }
    for (const st of Object.values(s.studios)) studioRecord(s, st);
    search(s, 'the');
    outlook(s);
    worth(s);
    filmBooks(s, next);
    expect(JSON.stringify(s) === before).toBe(true);
  });
  it('splits a regional gross between countries without losing any', () => {
    const f = { genre: 'horror', genre2: null, theme: 'supernatural', theme2: null } as const;
    const gross = [90e6, 30e6, 22e6, 7e6, 9e6, 4e6];
    const parts = byCountry(f, gross);
    for (let r = 0; r < 6; r++) expect(sum(parts.filter((x) => x.region === r).map((x) => x.value))).toBeCloseTo(gross[r]!, 0);
  });
});

describe('the cash projection', () => {
  it('costs a quiet studio nothing until it opens a department', () => {
    const s = world('quiet');
    expect(outlook(s, 26).points.at(-1)!.cash).toBe(player(s).cash);
    s.departments.marketing = { level: 2, plan: null, pay: null };
    const h = outlook(s, 26);
    expect(h.points[h.points.length - 1]!.cash).toBeCloseTo(player(s).cash - 1.5e6 / 2, -4);
    expect([h.production, h.marketing, h.theatrical]).toEqual([0, 0, 0]);
  });
  it('lands near what really happens to a film with everything arranged', () => {
    const s = world('plan');
    const f = lab(s, { marketing: 10e6, week: s.week + 8 });
    f.modes.release = 'manual';
    const st = player(s);
    const h = outlook(s, 40);
    const start = st.cash;
    run(s, 40);
    const swing = Math.max(10e6, sum(f.gross) * 0.5);
    expect(Math.abs(st.cash - start - (h.points[h.points.length - 1]!.cash - start))).toBeLessThan(swing);
  });
  it('counts what the studio has already promised, and nothing it hopes for', () => {
    const s = world('quiet');
    const before = promised(s);
    takeLoan(s, 'bank', 8e6, 0.002);
    expect(promised(s)).toBeGreaterThan(before);
    player(s).cash = 1e9;
    const rich = promised(s);
    player(s).cash = 1;
    expect(promised(s)).toBe(rich);
  });
});

describe('the price of success', () => {
  const series = () => {
    const s = world('sequel');
    const f = play(s, lab(s, { marketing: 40e6, quality: 78, crowd: 84, week: s.week + 8 }));
    const fr = must(cmd.startFranchise(s, f.id));
    const c = must(cmd.draftFranchiseFilm(s, fr.id, 'sequel'));
    return { s, fr, next: must(cmd.createProject(s, c)), c };
  };
  it('means the people a series depends on ask for a part of it', () => {
    const { s, fr, next, c } = series();
    const role = next.characters.find((x) => x.originId !== null && fr.characters.some((y) => y.id === x.originId && y.actorId !== null))!;
    const back = s.talent[fr.characters.find((y) => y.id === role.originId)!.actorId!]!;
    expect(seriesWorth(s, back, next, role)).toBeGreaterThan(0);
    const alone = copy(s);
    alone.films[next.id]!.franchiseId = null;
    expect(openingAsk(s, back, next, player(s), role).ask).toBeGreaterThanOrEqual(openingAsk(alone, back, alone.films[next.id]!, player(alone), role).ask * 0.9);
    const stranger = byFame(s, 1).find((t) => t.id !== back.id)!;
    expect(seriesWorth(s, stranger, next, role)).toBeLessThan(seriesWorth(s, back, next, role));
    expect(usualBudget(s, c)).toBeGreaterThanOrEqual(suggestedTotal(c));
  });
  it('does not make buyers advance many times what a film cost', () => {
    const s = world('cheap');
    const f = lab(s, { marketing: 0, quality: 90, crowd: 92, week: s.week + 20 });
    Object.assign(f, { stage: 'finished', release: null, campaign: null });
    Object.assign(f.costs, { development: 0, talent: 100_000, physical: 600_000, post: 200_000, overrun: 0 });
    for (let i = 0; i < 6; i++) for (const o of bidsFor(s, f, rngFor(s, 'offers'))) expect(o.limitMg).toBeLessThanOrEqual(900_000 * 1.6 + 1_500_000);
  });
  it('and a film that looks cheap is a harder sell, less so in horror', () => {
    const s = world('cheap');
    // Known faces, so that there is some interest for the look of it to take away.
    const f = lab(s, { marketing: 0, week: s.week + 20, prefs: { genre: 'drama' }, stars: byFame(s, -1).slice(0, 3) });
    const at = (physical: number, genre = f.genre) => { const x = { ...f, genre, budget: { ...f.budget, physical, post: physical / 4 } }; return { pull: productionPull(x), want: interestFor(s, x, 0) }; };
    expect(at(300_000).want).toBeLessThan(at(30e6).want);
    expect(at(300_000, 'horror').pull).toBeGreaterThan(at(300_000).pull);
    expect(at(300_000, 'documentary').pull).toBeCloseTo(0);
  });
});

describe('a writer who is not working out', () => {
  it('can be replaced before anyone else signs, and never after', () => {
    const s = world('writer');
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained', format: 'live' })));
    const w = Object.values(s.talent).find((t) => t.kind === 'writer' && t.retired === null)!;
    Object.assign(f, { stage: 'packaging', script: { ...f.script, quality: 48, originality: 50, drafts: 1, writerId: w.id, writerFee: 40_000 } });
    const signed = copy(s);
    signed.films[f.id]!.directorId = Object.values(s.talent).find((t) => t.kind === 'director')!.id;
    expect(cmd.replaceWriter(signed, f.id).ok).toBe(false);
    must(cmd.replaceWriter(s, f.id));
    expect([f.stage, f.script.writerId, f.script.drafts]).toEqual(['concept', null, 1]);
  });
});

describe('typing an amount', () => {
  it('takes exact figures and shorthand, and nothing else', () => {
    expect(['$27,750,000', '27.75m', '850k', ' 4500000 ', '1.2B'].map(parseMoney)).toEqual([27_750_000, 27_750_000, 850_000, 4_500_000, 1_200_000_000]);
    for (const x of ['', 'abc', '1.2.3', '5 films', '-5', '.']) expect(parseMoney(x)).toSatisfy((n: number) => Number.isNaN(n) || x === '');
  });
});
