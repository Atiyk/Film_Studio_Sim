/** Departments, adaptive rivals, market research, film P&L, concepts, casting tools, industry views and older saves. */
import { modeOf } from '../src/engine/systems/authority';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { DEPARTMENT_IDS, DEPARTMENTS, EFFECT, RESEARCH, SETUP_WEEKS } from '../src/engine/config/departments';
import { GENRES } from '../src/engine/config/genres';
import { LINES } from '../src/engine/config/lines';
import { FILM_PRESETS } from '../src/engine/config/presets';
import { REGIONS } from '../src/engine/config/regions';
import { STORIES } from '../src/engine/config/stories';
import { THEME_IDS } from '../src/engine/config/themes';
import { filmCost, player, rngFor, sum } from '../src/engine/core';
import { newGame } from '../src/engine/game';
import { generateConcept } from '../src/engine/gen/concept';
import { mention, TOKENS } from '../src/engine/gen/synopsis';
import { SCHEMA } from '../src/engine/gen/world';
import { careerPhase, highlights } from '../src/engine/insight/careers';
import { adviseDates } from '../src/engine/insight/dates';
import { TIERS, classify, marketList, quality, readMarket, research } from '../src/engine/insight/intel';
import { filmPnl } from '../src/engine/insight/pnl';
import { anticipated, predictions, recap, trending } from '../src/engine/insight/trades';
import { negotiationOf, openNegotiation, shootWindow } from '../src/engine/systems/casting';
import { signPact } from '../src/engine/systems/agreements';
import { stepCourtship, suitor } from '../src/engine/systems/courtship';
import { nextLevel } from '../src/engine/systems/departments';
import { announce } from '../src/engine/systems/distribution';
import { allocateScreens, forecast, learnFrom } from '../src/engine/systems/boxoffice';
import { survey, truth } from '../src/engine/systems/research';
import { adaptRivals } from '../src/engine/systems/rivals';
import { reviewCapacity, screensIn } from '../src/engine/systems/screens';
import type { Film, GameState } from '../src/engine/types';
import { decode, encode } from '../src/persistence/codec';
import { checkInvariants } from '../src/sim/invariants';
import { ensemble, lookFor, looksFor, planFor, reading } from '../src/ui/talentTools';
import { actors, byFame, copy, lab, must, play, run, world } from './helpers';

const casting = (s: GameState, prefs = {}): Film => {
  player(s).cash = 200e6;
  Object.assign(player(s), { prestige: 60, commercial: 60, talentStanding: 60 });
  const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'action', theme: 'heist', ...prefs })));
  f.stage = 'packaging';
  f.script = { quality: 78, originality: 60, drafts: 1, writerId: null, writerFee: 0, log: [] };
  return f;
};

describe('department levels', () => {
  it('start at none, cost nothing, and every step costs more than the last', () => {
    const s = newGame({ seed: 'start', studioName: 'T', color: '#2f43c4', mark: 0, difficulty: 'normal' });
    for (const d of DEPARTMENT_IDS) {
      expect(s.departments[d]).toEqual({ level: 0, plan: null, pay: null });
      const y = DEPARTMENTS[d].yearly;
      for (let i = 1; i < 6; i++) expect(y[i]! - y[i - 1]!).toBeGreaterThan(i > 1 ? y[i - 1]! - y[i - 2]! : 0);
    }
    for (const k of Object.values(EFFECT)) for (let i = 1; i < 6; i++) expect(k[i]!).toBeGreaterThan(k[i - 1]!);
  });
  it('keep the old help and the old cost while the next level is set up, through a reload', async () => {
    let s = world('dept', 0);
    player(s).cash = 80e6;
    s.departments.production = { level: 1, plan: null, pay: null };
    const next = nextLevel(s, 'production')!;
    must(cmd.expandDepartment(s, 'production'));
    run(s, 3);
    s = await decode(await encode(s));
    expect(s.departments.production).toMatchObject({ level: 1, plan: { to: 2, paid: next.fee } });
    const before = player(s).cash;
    run(s, 1);
    expect(before - player(s).cash).toBe(Math.round(DEPARTMENTS.production.yearly[1] / 52));
    run(s, SETUP_WEEKS[2]);
    expect(s.departments.production).toEqual({ level: 2, plan: null, pay: null });
    // The fee was charged once.
    expect(s.ledger.filter((e) => e.label.includes('setting up')).length).toBe(1);
  });
  it('cannot be turned into money by opening, cancelling and closing', () => {
    const s = world('dept', 0);
    player(s).cash = 80e6;
    let last = player(s).cash;
    for (let i = 0; i < 4; i++) {
      must(cmd.expandDepartment(s, 'marketing'));
      must(cmd.cancelExpansion(s, 'marketing'));
      expect(player(s).cash).toBeLessThan(last);
      last = player(s).cash;
    }
    s.departments.marketing = { level: 3, plan: null, pay: null };
    must(cmd.shrinkDepartment(s, 'marketing'));
    expect(player(s).cash).toBeLessThan(last);
  });
  it('are refused without the cash, never on credit', () => {
    const s = world('dept', 0);
    player(s).cash = 100_000;
    expect(cmd.expandDepartment(s, 'production').ok).toBe(false);
    expect(player(s).cash).toBe(100_000);
  });
});

describe('market research', () => {
  const words = (s: GameState) => [...GENRES.flatMap((g) => [null, ...THEME_IDS].map((t) => readMarket(s, g, t))), ...THEME_IDS.map((t) => readMarket(s, null, t))];
  it('is exactly right at the top level, for every kind of film', () => {
    for (const seed of ['r1', 'r2']) {
      const s = world(seed, 2);
      s.departments.marketing = { level: 5, plan: null, pay: null };
      const t = truth(s);
      for (const r of words(s)) {
        expect(r.tier).toBe(classify(t, r.genre, r.theme, null, 5));
        for (let place = 0; place < 6; place++) expect(readMarket(s, r.genre, r.theme, place).tier).toBe(classify(t, r.genre, r.theme, place, 5));
      }
      expect(quality(s)).toMatchObject({ exact: true, stale: false });
    }
  });
  it('gets better with every level and is never a matter of luck on a second look', () => {
    const hit = [0, 0, 0, 0, 0, 0];
    let n = 0;
    // Eight worlds, because eight genres in one world share the same surprises. scripts/research.ts measures many more.
    for (const seed of ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8']) {
      const s = world(seed, 1);
      n += GENRES.length;
      for (let level = 0; level <= 5; level++) {
        s.departments.marketing = { level, plan: null, pay: null };
        // Several survey dates, so one lucky draw does not decide it.
        for (let w = 0; w < 6; w++) {
          s.week += 1;
          s.research = survey(s);
          const t = truth(s);
          for (const g of GENRES) if (classify(s.research, g, null, null, 5) === classify(t, g, null, null, 5)) hit[level]!++;
          expect(survey(s)).toEqual(s.research);
        }
        s.week -= 6;
      }
    }
    const rate = hit.map((x) => x / (n * 6));
    expect(rate[5]).toBe(1);
    expect(rate[4]).toBeGreaterThan(rate[1]!);
    expect(rate[3]).toBeGreaterThan(rate[0]!);
    expect(rate[0]).toBeGreaterThan(0.4);
  });
  it('says so when nobody has looked, and when a reading is old', () => {
    const s = world('r1', 2);
    s.departments.marketing = { level: 0, plan: null, pay: null };
    // The public's general mood is no secret. One country's is.
    expect(readMarket(s, null, 'romance').tier).not.toBeNull();
    expect(readMarket(s, null, 'romance', 2).tier).toBeNull();
    expect(readMarket(s, 'drama', null, 2).tier).toBeNull();
    s.research = survey(s);
    s.week += 12;
    expect(readMarket(s, 'drama', null).tier).not.toBeNull();
    expect(quality(s).stale).toBe(true);
    expect(research(s).week).toBe(s.week - 12);
  });
  it('never speaks of money, returns or hidden scores', () => {
    const s = world('r1', 2);
    for (let level = 0; level <= 5; level++) {
      s.departments.marketing = { level, plan: null, pay: null };
      s.research = survey(s);
      for (const scope of ['genre', 'theme'] as const) for (const r of marketList(s, scope)) {
        expect(Object.keys(r).sort()).toEqual(['crowd', 'genre', 'theme', 'tier']);
        expect(r.tier === null || TIERS[r.tier - 1] !== undefined).toBe(true);
        expect(r.crowd === null || TIERS[r.crowd - 1] !== undefined).toBe(true);
      }
    }
  });
  it('is refreshed on the clock its level sets', () => {
    const s = world('r1', 0);
    s.departments.marketing = { level: 3, plan: null, pay: null };
    run(s, 1);
    const w = s.research!.week;
    run(s, RESEARCH.refresh[3]);
    expect(s.research!.week).toBe(w + RESEARCH.refresh[3]);
  });
});

describe('film profit and loss', () => {
  it('agrees with what was really paid and received', () => {
    const s = world('pnl');
    const f = play(s, lab(s, { marketing: 15e6, quality: 72, week: s.week + 8 }));
    const p = filmPnl(s, f);
    expect(p.worldwide).toBeCloseTo(sum(f.gross), 0);
    const parts = p.groups.filter((g) => g.kind === 'part');
    expect(sum(parts.map((g) => g.amount))).toBeCloseTo(p.net, 0);
    for (const g of parts) if (g.lines.length) expect(sum(g.lines.map((l) => l.amount))).toBeCloseTo(g.amount, -1);
    expect(-p.groups.find((g) => g.id === 'costs')!.amount).toBeCloseTo(filmCost(f), -1);
  });
  it('shows costs only, and no hoped-for income, before release', () => {
    const s = world('pnl');
    const f = casting(s);
    must(cmd.holdAudition(s, f.id, auditionee(s, f).id, f.characters.find((c) => c.importance === 'lead')!.id));
    const p = filmPnl(s, f);
    expect(p.groups.some((g) => g.id === 'gross' || g.id === 'home')).toBe(false);
    expect(p.net).toBeLessThan(0);
  });
  it('does not count a loan as income', () => {
    const s = world('pnl');
    const f = casting(s);
    const before = filmPnl(s, f).net;
    player(s).cash = 20e6;
    cmd.borrow(s, 1e6);
    expect(filmPnl(s, f).net).toBe(before);
  });
});

describe('rivals', () => {
  it('grow after years of success, shrink after years of failure, and stay inside their limits', () => {
    const s = world('riv', 2);
    const [up, down] = Object.values(s.studios).filter((x) => x.ai && x.closed === null) as [GameState['studios'][number], GameState['studios'][number]];
    const at = [up.ai!.budgetMu, down.ai!.budgetMu];
    for (let y = 0; y < 6; y++) {
      up.ai!.form = 1.4;
      down.ai!.form = -1.4;
      up.cash = 5e9;
      adaptRivals(s);
    }
    expect(up.ai!.budgetMu).toBeGreaterThan(at[0]!);
    expect(down.ai!.budgetMu).toBeLessThan(at[1]!);
    expect(up.ai!.budgetMu).toBeLessThan(up.ai!.base.budgetMu + 1);
    expect(down.ai!.slate).toBeGreaterThanOrEqual(1.5);
    down.ai!.form = 1;
    down.cash = 1e9;
    const low = down.ai!.budgetMu;
    adaptRivals(s);
    expect(down.ai!.budgetMu).toBeGreaterThan(low);
  });
});

describe('theatres', () => {
  it('add screens only after full years, a little at a time, up to a ceiling', () => {
    const fill = (k: number) => {
      const s = world('cap', 0);
      s.week = 52 * 12;
      s.market.totalHistory = Array.from({ length: 52 * 4 }, (_, i) => ({ week: s.week - i, gross: REGIONS.map((r) => r.screens * r.ticketPrice * 7 * k) as [number, number, number, number, number, number], tickets: 1, util: 0.8 }));
      for (let i = 0; i < 6; i++) {
        reviewCapacity(s);
        s.week += 52;
        for (const x of s.market.totalHistory) x.week += 52;
      }
      return s;
    };
    const quiet = fill(1);
    const busy = fill(400);
    for (let r = 0; r < 6; r++) {
      expect(screensIn(quiet, r)).toBe(REGIONS[r]!.screens);
      expect(screensIn(busy, r)).toBeGreaterThan(REGIONS[r]!.screens);
      expect(screensIn(busy, r)).toBeLessThanOrEqual(REGIONS[r]!.screens * 1.6);
    }
    expect(busy.market.building.every((b) => b.to > b.from && b.to < b.from * 1.25)).toBe(true);
  });
});

describe('what the trade expects', () => {
  it('leans toward how films have been opening, slowly and within limits, for every studio alike', () => {
    const s = world('hind');
    const f = lab(s, { marketing: 10e6, week: s.week + 8 });
    s.market.hindsight = 1;
    const before = sum(forecast(s, f, f.release!.week).opening);
    const flop = { ...f, expected: 50e6, releaseType: 'wide', release: { ...f.release!, weeks: [{ gross: [5e6, 0, 0, 0, 0, 0] }] } } as unknown as Film;
    learnFrom(s, flop);
    expect(s.market.hindsight).toBeGreaterThan(0.98);
    expect(s.market.hindsight).toBeLessThan(1);
    for (let i = 0; i < 500; i++) learnFrom(s, flop);
    expect(s.market.hindsight).toBeGreaterThan(0.5);
    expect(sum(forecast(s, f, f.release!.week).opening)).toBeLessThan(before);
    const hit = { ...flop, expected: 5e6, release: { ...flop.release!, weeks: [{ gross: [50e6, 0, 0, 0, 0, 0] }] } } as unknown as Film;
    for (let i = 0; i < 900; i++) learnFrom(s, hit);
    expect(s.market.hindsight).toBeLessThan(1.3);
  });
  it('gives screens nobody wants to films that are playing, and never more than there are', () => {
    const s = world('spread', 6);
    const films = Object.values(s.films).filter((f) => f.stage === 'released');
    const total = () => sum(films.map((f) => sum(f.release!.chainScreens)));
    allocateScreens(s, films);
    const shared = total();
    expect(shared).toBeLessThanOrEqual(sum(s.market.screens));
    expect(checkInvariants(s)).toEqual([]);
    // With every other film gone, the ones left spread out.
    const few = [...films].sort((a, b) => sum(b.release!.chainScreens) - sum(a.release!.chainScreens)).slice(0, 4);
    const before = films.map((f) => [...f.release!.chainScreens]);
    allocateScreens(s, films);
    const crowd = sum(few.map((f) => sum(f.release!.chainScreens)));
    films.forEach((f, i) => (f.release!.chainScreens = before[i]!));
    allocateScreens(s, few);
    expect(sum(few.map((f) => sum(f.release!.chainScreens)))).toBeGreaterThanOrEqual(crowd);
  });
});

describe('release dates', () => {
  it('are advised in words that differ by film, and nothing is moved', () => {
    const s = world('dates');
    const f = lab(s, { marketing: 8e6, week: s.week + 20 });
    const was = JSON.stringify(s);
    const a = adviseDates(s, f, s.week + 6, 48);
    expect(a.length).toBeGreaterThan(30);
    expect(new Set(a.map((x) => x.verdict)).size).toBeGreaterThan(1);
    expect(a.filter((x) => x.verdict === 'recommended').length).toBeLessThan(a.length / 2);
    for (const x of a) expect(x.reasons.map((r) => r.text).join(' ')).not.toMatch(/\$/);
    expect(JSON.stringify(s)).toBe(was);
  });
  it('that move near one of yours are reported once, without stopping time', () => {
    const s = world('dates');
    const f = lab(s, { marketing: 8e6, week: s.week + 20 });
    const g = Object.values(s.films).find((x) => x.studioId !== s.playerId && x.stage === 'scheduled' && x.release && Math.abs(x.release.week - f.release!.week) > 2)!;
    Object.assign(g, { genre: f.genre, theme: f.theme, genre2: null, theme2: null });
    g.budget.physical = 200e6;
    announce(s, g, f.release!.week + 30);
    const before = s.news.length;
    announce(s, g, f.release!.week);
    announce(s, g, f.release!.week + 1);
    const told = s.news.slice(before).filter((n) => n.kind === 'dates' && n.concernsId === f.id);
    expect(told).toHaveLength(1);
    expect(told[0]!.text).toContain(g.title);
  });
});

describe('a concept', () => {
  it('has only the genres and themes that were asked for', () => {
    const s = world();
    for (let i = 0; i < 60; i++) {
      const c = cmd.draftConcept(s, { genre: 'comedy', theme: 'workplace' });
      expect([c.genre, c.genre2, c.theme, c.theme2]).toEqual(['comedy', null, 'workplace', null]);
    }
  });
  it('keeps every choice and every written word when the rest is drawn again', () => {
    const s = world();
    let c = cmd.draftConcept(s, { genre: 'drama', theme: 'family' });
    c = cmd.editDraft(s, c, { title: 'My Own Title', synopsis: 'My own story.', genre: 'drama', theme: 'family' });
    for (let i = 0; i < 12; i++) {
      c = cmd.redraftConcept(s, c);
      expect([c.title, c.synopsis, c.genre, c.theme]).toEqual(['My Own Title', 'My own story.', 'drama', 'family']);
    }
    const f = must(cmd.createProject(s, c));
    must(cmd.restructure(s, f.id, 'hero'));
    expect([f.title, f.synopsis]).toEqual(['My Own Title', 'My own story.']);
  });
  it('tells one story: the premise names its own lead', () => {
    const s = world();
    const rng = rngFor(s, 'names');
    let [named, fiction] = [0, 0];
    for (let i = 0; i < 400; i++) {
      const c = generateConcept(s, rng, {});
      const read = c.synopsis.replace(TOKENS, (_, id: string) => c.characters.find((x) => x.id === Number(id))?.name ?? 'undefined');
      expect(read).not.toMatch(/undefined|\{|\}|\bnull\b/);
      expect(c.title.length).toBeGreaterThan(1);
      // An investigation is not about its narrator. Everything else says who it is about.
      if (c.structure === 'investigation') continue;
      fiction++;
      if (c.synopsis.includes(mention(c.characters[0]!.id))) named++;
    }
    expect(fiction).toBeGreaterThan(340);
    expect(named).toBe(fiction);
  });
  it('comes from a catalogue wide enough not to repeat itself', () => {
    const s = world();
    const rng = rngFor(s, 'names');
    const used: Record<string, 1> = {};
    const titles: string[] = [];
    for (let i = 0; i < 3000; i++) {
      const c = generateConcept(s, rng, {});
      titles.push(c.title);
      used[c.title] = 1;
    }
    expect(new Set(titles).size / titles.length).toBeGreaterThan(0.9);
    const start = new Map<string, number>();
    for (const t of titles) { const k = t.split(' ').slice(0, 2).join(' '); start.set(k, (start.get(k) ?? 0) + 1); }
    expect(Math.max(...start.values()) / titles.length).toBeLessThan(0.03);
    for (const bad of [/^The Other /, /^One Last /, / Situation$/, / Protocol$/]) expect(titles.filter((t) => bad.test(t)).length / titles.length).toBeLessThan(0.01);
  });
  it('has material for every theme', () => {
    for (const t of THEME_IDS) {
      expect(STORIES[t]!.ideas.length).toBeGreaterThanOrEqual(5);
      expect(STORIES[t]!.places.length).toBeGreaterThanOrEqual(5);
    }
    for (const list of Object.values(LINES)) expect(new Set(list).size).toBe(list.length);
  });
  it('can start from a preset, which sets choices and nothing else', () => {
    const s = world();
    expect(FILM_PRESETS).toHaveLength(10);
    for (const p of FILM_PRESETS) for (const pick of p.pick) {
      const c = cmd.draftConcept(s, pick);
      for (const [k, v] of Object.entries(pick)) expect(c[k as keyof typeof c]).toEqual(v);
      expect(c.genre2).toBe(pick.genre2 ?? null);
    }
  });
});

const auditionee = (s: GameState, f: Film) => {
  const role = f.characters.find((c) => c.importance === 'lead')!;
  const t = byFame(s, 1).find((x) => x.fame < 80 && cmd.approach(s, f.id, x.id, role.id).ok && (cmd.approach(s, f.id, x.id, role.id) as { value: cmd.Talks }).value.willing);
  if (!t) throw new Error('nobody is willing');
  return t;
};
describe('casting', () => {
  it('sells one reading per part, which arrives next week and shows only this cast', async () => {
    let s = world('cast');
    const f0 = casting(s);
    const [lead, second] = f0.characters.filter((c) => c.importance !== 'minor');
    const mate = byFame(s, 1).find((x) => x.gender === second!.gender || second!.gender === 'any')!;
    second!.actorId = mate.id;
    const t0 = auditionee(s, f0);
    const cash = player(s).cash;
    const cost = must(cmd.holdAudition(s, f0.id, t0.id, lead!.id));
    expect(player(s).cash).toBe(cash - cost);
    expect(cmd.holdAudition(s, f0.id, t0.id, lead!.id).ok).toBe(false);
    s = await decode(await encode(s));
    const f = s.films[f0.id]!;
    const t = s.talent[t0.id]!;
    expect(reading(s, f, t, f.characters.find((c) => c.id === lead!.id)!)).toEqual([]);
    s.week++;
    expect(reading(s, f, t, f.characters.find((c) => c.id === lead!.id)!).length).toBe(2);
    // A reading is an impression. It never turns into a figure or a promise about the pair.
    expect(ensemble(s, f).pairs.every((p) => !/chemistry|spark/i.test(p.word))).toBe(true);
    expect(ensemble(s, f).pairs.every((p) => p.word.length > 0)).toBe(true);
  });
  it('offers different people through different ways of looking', () => {
    const s = world('cast');
    const f = casting(s);
    const job = { film: f, kind: 'actor' as const, role: f.characters.find((c) => c.importance === 'lead')! };
    expect(looksFor(job).some((l) => l.id === 'director')).toBe(false);
    f.directorId = Object.values(s.talent).find((t) => t.kind === 'director' && t.retired === null)!.id;
    const seen = new Set<string>();
    for (const l of looksFor(job)) {
      const list = lookFor(s, job, l.id);
      if (l.id !== 'all') for (const x of list) expect(x.row.fit!).toBeGreaterThan(0);
      if (l.id === 'reach') expect(list.every((x) => x.row.free && x.row.willing && x.row.ask <= planFor(job))).toBe(true);
      if (l.id === 'stars') expect(list.map((x) => x.row.t.fame)).toEqual(list.map((x) => x.row.t.fame).sort((a, b) => b - a));
      seen.add(list.map((x) => x.row.t.id).join());
    }
    expect(seen.size).toBeGreaterThan(3);
  });
});

describe('competing offers', () => {
  /** Talks left open with someone a rival film can use. */
  const wanted = () => {
    const s = world('want');
    const f = casting(s);
    const [a, b] = shootWindow(f);
    const role = f.characters.find((c) => c.importance === 'lead')!;
    role.gender = 'any';
    role.ageMin = 18;
    role.ageMax = 80;
    const g = Object.values(s.films).find((x) => x.studioId !== s.playerId && s.studios[x.studioId]!.closed === null && x.stage === 'packaging') ?? Object.values(s.films).find((x) => x.studioId !== s.playerId && s.studios[x.studioId]!.closed === null && ['concept', 'writing'].includes(x.stage))!;
    g.stage = 'packaging';
    g.plan.start = a;
    g.plan.shootWeeks = b - a;
    g.purse = 90e6;
    g.budget.physical = 80e6;
    g.script.quality = 80;
    g.script.drafts = 1;
    for (const c of g.characters) Object.assign(c, { actorId: null, gender: 'any', ageMin: 18, ageMax: 80 });
    const t = byFame(s, 1).find((x) => suitor(s, f, x)?.film.id === g.id && cmd.approach(s, f.id, x.id, role.id).ok)!;
    const n = openNegotiation(s, f, t, role);
    n.attempts = 1;
    return { s, f, g, t, n };
  };
  it('come from a real rival film, once, and raise the price one bounded step', () => {
    const { s, f, t, n } = wanted();
    const ask = n.ask;
    const real = noiseWeek(s, n, f);
    if (real === null) return;
    s.week = real;
    const told = stepCourtship(s);
    expect(n.rival).not.toBeNull();
    expect(told).toHaveLength(1);
    // Asking prices are round thousands.
    expect(n.ask).toBeLessThanOrEqual(Math.ceil((ask * 1.34) / 1000) * 1000);
    expect(n.attempts).toBe(1);
    const x = s.films[n.rival!.filmId]!;
    expect(x.studioId).toBe(n.rival!.studioId);
    s.week = n.rival!.until;
    const raised = n.ask;
    stepCourtship(s);
    // They took it: booked there, paid by the rival, and unavailable here.
    expect(x.characters.some((c) => c.actorId === t.id)).toBe(true);
    expect(cmd.approach(s, f.id, t.id, n.characterId).ok).toBe(false);
    expect(n.rival).toBeNull();
    expect(n.ask).toBe(raised);
    expect(checkInvariants(s).filter((e) => /book/i.test(e))).toEqual([]);
  });
  /** The one week this negotiation can draw an offer, found by trying them on copies. Seeds differ, so the talks are re-dated until one can. */
  const noiseWeek = (s: GameState, n: ReturnType<typeof openNegotiation>, f: Film): number | null => {
    for (let seed = 0; seed < 40; seed++) {
      s.seedNum += 1;
      for (let w = 1; w <= 4; w++) {
        const c = copy(s);
        c.week += w;
        stepCourtship(c);
        if (negotiationOf(c, f.id, n.talentId)!.rival) return s.week + w;
      }
    }
    throw new Error('no rival ever made an offer');
  };
  it('survive a save in the middle, and lapse when the rival fills the part', async () => {
    const w = wanted();
    w.s.week = noiseWeek(w.s, w.n, w.f)!;
    stepCourtship(w.s);
    const s = await decode(await encode(w.s));
    const n = negotiationOf(s, w.f.id, w.t.id)!;
    expect(n.rival).toEqual(w.n.rival);
    const g = s.films[n.rival!.filmId]!;
    g.characters.forEach((c, i) => (c.actorId = actors(s).filter((a) => a.id !== w.t.id)[i]!.id));
    stepCourtship(s);
    expect(n.rival).toBeNull();
    expect(n.status).toBe('open');
  });
  const deal = { years: 3, films: 2, signing: 0, retainer: 0, rate: 1, penalty: 0, base: 2e6, raise: 0, backend: 0, franchiseId: null, role: null, floor: 0, full: 0 };
  it('lapse when you sign the person to an exclusive contract while they decide', () => {
    const { s, f, t, n } = wanted();
    s.week = noiseWeek(s, n, f)!;
    stepCourtship(s);
    signPact(s, player(s), t, { ...deal, kind: 'exclusive' });
    s.week = n.rival!.until;
    stepCourtship(s);
    expect(n.rival).toBeNull();
    expect(t.bookings.some((b) => s.films[b.filmId]!.studioId !== s.playerId && b.start > s.week)).toBe(false);
    expect(cmd.approach(s, f.id, t.id, n.characterId).ok).toBe(true);
  });
  it('never reopen a price your deal with the person already fixed', () => {
    const { s, f, t, n } = wanted();
    s.week = noiseWeek(s, n, f)!;
    signPact(s, player(s), t, { ...deal, kind: 'multi' });
    const ask = n.ask;
    expect(stepCourtship(s)).toEqual([]);
    expect(n.rival).toBeNull();
    expect(n.ask).toBe(ask);
  });
});

describe('careers', () => {
  it('are read from the record, and nobody has a history before there is one', () => {
    const fresh = newGame({ seed: 'start', studioName: 'T', color: '#2f43c4', mark: 0, difficulty: 'normal' });
    for (const t of Object.values(fresh.talent)) {
      expect(['emerging', 'established', 'veteran', 'working']).toContain(careerPhase(fresh, t).phase);
      expect(highlights(fresh, t)).toEqual([]);
    }
    const s = world('test', 4);
    const seen = new Set(Object.values(s.talent).map((t) => careerPhase(s, t).phase));
    expect(seen.size).toBeGreaterThan(5);
  });
});

describe('industry views', () => {
  it('are empty in Week 1 instead of invented, and full after two years', () => {
    const fresh = newGame({ seed: 'start', studioName: 'T', color: '#2f43c4', mark: 0, difficulty: 'normal' });
    expect(trending(fresh)).toEqual([]);
    expect(recap(fresh)).toBeNull();
    expect(predictions(fresh)?.races.flatMap((r) => r.picks) ?? []).toEqual([]);
    const s = world('test', 2);
    expect(trending(s).length).toBeGreaterThan(0);
    expect(anticipated(s).length).toBeGreaterThan(0);
    const r = recap(s)!;
    const top = s.market.totalHistory.at(-1)!;
    expect(r.total).toBeCloseTo(sum(top.gross), 0);
    for (const a of anticipated(s)) expect(a.film.release!.weeks).toHaveLength(0);
  });
});

describe('delegation without departments', () => {
  it('works from the first film and stays inside the approved money', () => {
    const s = world('del', 0);
    player(s).cash = 30e6;
    must(cmd.setSettings(s, { modes: { writing: 'delegate', casting: 'delegate', greenlight: 'manual', production: 'delegate', marketing: 'delegate', release: 'manual' } }));
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained' }), 3e6));
    expect([modeOf(s, f, 'writing'), modeOf(s, f, 'marketing'), modeOf(s, f, 'release')]).toEqual(['delegate', 'delegate', 'manual']);
    const plan = f.people.cast + f.people.director;
    run(s, 40);
    expect(f.script.drafts).toBeGreaterThan(0);
    expect(sum(f.characters.map((c) => c.salary)) + f.directorFee).toBeLessThanOrEqual(plan * 1.3);
  });
});

describe('a career begun in version 0.3', () => {
  const open = () => decode(new Uint8Array(readFileSync(new URL('./fixtures/save-v4.atl', import.meta.url))));
  it('keeps its money, films, people and history', async () => {
    const s = await open();
    expect(s.schema).toBe(SCHEMA);
    expect(player(s).name).toBe('Harbor Light');
    expect(s.week).toBe(280);
    expect(player(s).cash).toBe(121276787);
    expect(player(s).distributorId).toBe(12141);
    // Companies that had closed stay closed.
    expect(Object.values(s.studios).filter((x) => x.closed !== null).map((x) => x.name).sort()).toEqual(['Copperline Productions', 'Driftwood Pictures', 'Tamarind Studios']);
    expect(s).not.toHaveProperty('staff');
    // The people they had hired are teams at the pay already agreed, and the releasing arm is an Advanced department.
    expect(s.departments.distribution.level).toBe(3);
    expect(DEPARTMENT_IDS.filter((d) => s.departments[d].level > 0).length).toBeGreaterThan(1);
    for (const d of DEPARTMENT_IDS) if (s.departments[d].level > 0) expect(s.departments[d].pay).toBeGreaterThan(0);
    expect(s.market.screens).toEqual(REGIONS.map((r) => r.screens));
    expect(Object.values(s.negotiations).every((n) => n.rival === null)).toBe(true);
    expect(s.settings.tour.state).toBe('off');
    expect(checkInvariants(s)).toEqual([]);
  });
  it('opens the same way twice, plays on, and saves in the new format', async () => {
    const [a, b] = [await open(), await open()];
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    run(a, 60);
    run(b, 60);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(checkInvariants(a)).toEqual([]);
    expect((await decode(await encode(a))).week).toBe(340);
  });
});
