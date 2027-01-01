import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { MANNER, QUARREL } from '../src/engine/config/voices';
import { WINDOWS, weekOfYear } from '../src/engine/config/calendar';
import { IDEA_MOOD, STORIES } from '../src/engine/config/stories';
import { filmProfit, filmsOf, player, rngFor } from '../src/engine/core';
import { advanceWeek } from '../src/engine/game';
import { rollSeed } from '../src/engine/gen/synopsis';
import { adviseDates } from '../src/engine/insight/dates';
import { refusal, voices } from '../src/engine/insight/desk';
import { deadlines, homePage } from '../src/engine/insight/home';
import { bottomLine, netAfter, purse } from '../src/engine/insight/money';
import { routes } from '../src/engine/insight/routes';
import { stages, wall, YEAR } from '../src/engine/insight/wall';
import { entitlement } from '../src/engine/systems/boxoffice';
import { marketRate } from '../src/engine/systems/casting';
import { usd } from '../src/engine/usd';
import { decode } from '../src/persistence/codec';
import type { Film, GameState, Talent } from '../src/engine/types';
import { fitParts, unsung } from '../src/ui/talentTools';
import { actors, copy, lab, must, play, run, success, world } from './helpers';

const frozen = <T>(s: GameState, read: () => T): T => { const before = JSON.stringify(s); const x = read(); expect(JSON.stringify(s)).toBe(before); return x; };
/** A finished film that critics have seen and nobody has bought. */
function unsold(s: GameState): Film {
  const f = lab(s, { marketing: 2e6, week: s.week + 12, quality: 66, regions: [0] });
  f.stage = 'finished';
  f.release = null;
  f.campaign = null;
  f.delegate.release = false;
  player(s).cash = 9e6;
  return f;
}

describe('money, said one way everywhere', () => {
  it('rounds the same way on both sides of zero and never prints a stray decimal', () => {
    for (const [x, text] of [[0, '$0'], [950, '$950'], [1_200_000, '$1.2M'], [-1_200_000, '-$1.2M'], [9_960_000, '$9.96M'], [1_500_000_000, '$1.5B']] as const) expect(usd(x)).toBe(text);
  });
  it('counts what is promised and not yet paid out of the cash that is free', () => {
    const s = world();
    expect(purse(s)).toEqual({ cash: player(s).cash, committed: 0, free: player(s).cash });
    const f = lab(s, { marketing: 4e6, week: s.week + 10, regions: [0] });
    const p = frozen(s, () => purse(s));
    expect(p.committed).toBeGreaterThan(3e6);
    expect(p.committed).toBeLessThanOrEqual(f.campaign!.budget + 1);
    expect(p.free).toBe(p.cash - p.committed);
  });
  it('gives the same profit on the film page as the books do, before and after a sale of the rights', () => {
    const s = world('line');
    const f = play(s, lab(s, { marketing: 3e6, week: s.week + 6, quality: 74, regions: [0] }));
    const b = frozen(s, () => bottomLine(s, f));
    expect(b.net).toBe(Math.round(filmProfit(f)));
    expect(b.received - b.spent + f.equity.amount - f.investorPaid - f.backendPaid).toBeCloseTo(b.net, -2);
    if (b.rights) {
      const promised = netAfter(f, b.rights.price);
      must(cmd.sellHomeRights(s, f.id));
      expect(bottomLine(s, f).net).toBeCloseTo(promised, -1);
      expect(bottomLine(s, f).rights).toBeNull();
    }
  });
  it('says once that a film has paid for itself, in the week it happens', () => {
    const s = world('paid');
    const f = success(s);
    run(s, 1);
    expect(f.paidOff).toBeGreaterThanOrEqual(f.release!.week);
    const when = f.paidOff;
    run(s, 3);
    expect(f.paidOff).toBe(when);
    expect(filmProfit(f)).toBeGreaterThan(0);
  });
});

describe('the ways out for a finished film', () => {
  it('puts the break-even of a contract where the contract itself starts to pay the film back', () => {
    const s = world('routes');
    const f = unsold(s);
    for (let i = 0; i < 6 && !s.distributionOffers.some((o) => o.filmId === f.id); i++) { s.decisions = []; advanceWeek(s); }
    const r = frozen(s, () => routes(s, f))!;
    expect(r).not.toBeNull();
    expect(r.spent).toBe(-netAfter(f, 0));
    if (r.signed && r.signed.even) {
      const t = r.signed.offer.terms;
      const share = 0.5;
      const pays = (gross: number) => entitlement({ ...t, receipts: gross * share, marketingSpent: t.marketing } as never) * (1 - f.equity.share) + netAfter(f, 0);
      // Whatever the average share of a ticket is, the film is short well below the line and ahead well above it.
      expect(pays(r.signed.even * 0.6)).toBeLessThan(0);
      expect(pays(r.signed.even * 1.6)).toBeGreaterThan(0);
    }
    if (r.own) { expect(r.own.even!).toBeGreaterThan(r.own.campaign); expect(r.own.today).toBe(netAfter(f, 0) - r.own.campaign); }
  });
});

describe('people ask for what they are worth', () => {
  it('charges more for skill than fame alone would, and leaves writers as they were', () => {
    const s = world();
    const at = (t: Talent, skill: number) => { t.skills[0] = skill; return marketRate(t); };
    const actor = actors(s).filter((x) => x.fame > 10 && x.fame < 30)[0]!;
    expect(at(actor, 85)).toBeGreaterThan(at(actor, 45) * 1.8);
    const writer = Object.values(s.talent).find((x) => x.kind === 'writer' && x.retired === null)!;
    expect(at(writer, 85)).toBeLessThan(at(writer, 45) * 1.6);
  });
  it('names a find only when nobody has heard of somebody good', () => {
    const s = world();
    for (const t of actors(s)) if (unsung(t)) { expect(t.fame).toBeLessThan(18); expect(t.skills[0]).toBeGreaterThanOrEqual(76); }
  });
  it('gives reasons for a fit that can be read without changing anything', () => {
    const s = world();
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained' }), 3e6));
    const role = f.characters.find((c) => c.importance === 'lead')!;
    const parts = frozen(s, () => actors(s).slice(0, 20).map((t) => fitParts(s, t, { film: f, kind: 'actor', role })));
    for (const p of parts) { expect(p.length).toBeGreaterThan(0); for (const x of p) expect(x.text.length).toBeGreaterThan(3); }
  });
  it('turns an offer down in the same words when asked again, and never leaves a gap in them', () => {
    const s = world();
    for (const t of actors(s).slice(0, 40)) for (const n of [1, 2]) { const a = refusal(s, t, n, 4e5); expect(a).toBe(refusal(s, t, n, 4e5)); expect(a).not.toMatch(/[{}!]/); }
  });
});

describe('trouble on set', () => {
  /** A film the player is shooting, one week in. */
  const shooting = (seed: string) => {
    const s = world(seed);
    player(s).cash = 5e7;
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained' }), 3e6));
    must(cmd.setDelegation(s, f.id, { writing: true, casting: true }));
    for (let i = 0; i < 90 && f.stage !== 'shooting'; i++) {
      if (f.stage === 'packaging') { if (f.plan.start < s.week + f.plan.preWeeks) cmd.setShootDate(s, f.id, s.week + f.plan.preWeeks + 1); cmd.greenlight(s, f.id); }
      for (const d of [...s.decisions]) cmd.decide(s, d.id, d.fallback);
      advanceWeek(s);
    }
    expect(f.stage).toBe('shooting');
    return { s, f };
  };
  it('asks something on every shoot, and only once when nothing else came up', () => {
    for (const seed of ['set1', 'set2']) {
      const { s, f } = shooting(seed);
      let asked = 0;
      for (let i = 0; i < 40 && f.stage === 'shooting'; i++) {
        asked += s.decisions.filter((d) => d.filmId === f.id).length;
        for (const d of s.decisions.filter((x) => x.filmId === f.id)) { const v = frozen(s, () => voices(s, d)); for (const x of v) { expect(x.line.length).toBeGreaterThan(8); expect(x.line).not.toMatch(/[{}!]/); if (x.side) expect(d.options.some((o) => o.id === x.side)).toBe(true); } }
        for (const d of [...s.decisions]) cmd.decide(s, d.id, d.fallback);
        advanceWeek(s);
      }
      expect(asked).toBeGreaterThan(0);
    }
  });
  it('has enough to say that no line comes round again within ten films', () => {
    for (const sides of Object.values(QUARREL)) for (const lines of sides) expect(new Set(lines).size).toBe(lines.length);
    for (const lines of Object.values(MANNER)) expect(new Set(lines).size).toBe(3);
  });
});

describe('stories that suit their genre', () => {
  it('keeps light ideas out of horror and grave ones out of comedy, and never runs out', () => {
    for (const [theme, marks] of Object.entries(IDEA_MOOD)) expect(marks.length, theme).toBe(STORIES[theme]!.ideas.length);
    const rng = rngFor(world(), 'names');
    for (const theme of Object.keys(STORIES)) {
      for (const [genre, no] of [['horror', 'L'], ['comedy', 'G']] as const) {
        const got = new Set(Array.from({ length: 60 }, () => rollSeed(rng, { genre, theme }).idea));
        const marks = IDEA_MOOD[theme];
        const fits = STORIES[theme]!.ideas.filter((_, i) => marks?.[i] !== no).length;
        if (fits) for (const i of got) expect(marks?.[i] ?? '.', `${genre} ${theme}`).not.toBe(no);
        expect(got.size).toBeGreaterThan(0);
      }
    }
  });
  it('lets tone settle it for a drama', () => {
    const rng = rngFor(world(), 'names');
    for (let i = 0; i < 40; i++) expect(IDEA_MOOD.school![rollSeed(rng, { genre: 'drama', theme: 'school', tone: 'dark' }).idea]).not.toBe('L');
  });
});

describe('the front page of the studio', () => {
  it('leads with the studio\'s own news while it is fresh, with the sale beside it, and with the business when there is none', () => {
    const s = world('front');
    const quiet = frozen(s, () => homePage(s));
    expect(quiet.lead?.own ?? false).toBe(false);
    const f = play(s, lab(s, { marketing: 6e6, week: s.week + 6, quality: 72, regions: [0] }));
    const page = frozen(s, () => homePage(s));
    expect(page.lead).toMatchObject({ own: true, filmId: f.id });
    const sale = bottomLine(s, f).rights;
    if (sale && page.lead!.item?.talentId === undefined) expect(page.lead!.call).toEqual({ kind: 'rights', filmId: f.id, ...sale });
    const about = [page.lead!, ...page.seconds].map((x) => x.filmId ?? x.key);
    expect(new Set(about).size).toBe(about.length);
    s.decisions = [];
    s.news = s.news.filter((n) => n.filmId !== f.id && n.studioId !== s.playerId);
    s.week += 6;
    expect(homePage(s).lead?.own ?? false).toBe(false);
  });
  it('lists every deadline whether or not it made the paper, soonest first', () => {
    const s = world('front');
    const f = unsold(s);
    for (let i = 0; i < 8 && !s.distributionOffers.some((o) => o.filmId === f.id && o.status === 'open'); i++) { s.decisions = []; advanceWeek(s); }
    const live = s.distributionOffers.filter((o) => o.filmId === f.id && o.status === 'open');
    const rows = frozen(s, () => deadlines(s));
    if (live.length) expect(rows.find((r) => r.key === `o${f.id}`)?.week).toBe(Math.min(...live.map((o) => o.expires)));
    for (const d of s.decisions) expect(rows.some((r) => r.key === `d${d.id}`)).toBe(true);
    expect(rows.map((r) => r.week)).toEqual(rows.map((r) => r.week).sort((a, b) => a - b));
  });
});

describe('the year on one wall', () => {
  it('lays out one year for every film, slot, season and rival without touching the game', () => {
    const s = world('wall');
    const f = lab(s, { marketing: 3e6, week: s.week + 12, regions: [0] });
    const w = frozen(s, () => wall(s));
    expect(w.to - w.from).toBe(YEAR);
    expect(w.films.map((x) => x.f.id)).toContain(f.id);
    expect(stages(s, f).find((b) => b.kind === 'run')!.from).toBe(f.release!.week);
    for (const r of w.rivals) { expect(r.week).toBeGreaterThanOrEqual(s.week); expect(r.week).toBeLessThan(w.to); expect(r.film.studioId).not.toBe(s.playerId); }
    for (const a of w.seasons) { const d = WINDOWS.find((x) => x.name === a.name)!; for (let k = a.from; k < a.to; k++) { expect(weekOfYear(k)).toBeGreaterThanOrEqual(d.from); expect(weekOfYear(k)).toBeLessThanOrEqual(d.to); } }
    expect(w.cash[0]).toEqual({ week: s.week, cash: player(s).cash });
  });
  it('offers an empty slot for every film the studio could still look after', () => {
    const s = world('wall');
    const before = wall(s).empty;
    must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained' }), 3e6));
    expect(wall(s).empty).toBe(before - 1);
  });
  it('shows first a reason that agrees with the rating', () => {
    const s = world('wall');
    const f = lab(s, { marketing: 3e6, week: s.week + 12, regions: [0] });
    for (const d of adviseDates(s, f, s.week + 3, 45)) {
      expect(d.reasons.length).toBeGreaterThan(0);
      if (d.verdict === 'recommended' || d.verdict === 'favorable') expect(d.reasons[0]!.good, `${d.week}`).toBe(true);
      if (d.verdict === 'difficult') expect(d.reasons[0]!.good, `${d.week}`).toBe(false);
    }
  });
});

describe('older saves', () => {
  it('opens a career from 0.10 with a film on the floor and carries on, without announcing old profits as news', async () => {
    const s = await decode(new Uint8Array(readFileSync(new URL('./fixtures/save-v11.atl', import.meta.url))));
    expect(filmsOf(s, s.playerId).some((f) => f.stage === 'shooting')).toBe(true);
    const settled = Object.values(s.films).filter((f) => f.studioId === s.playerId && f.paidOff !== undefined).map((f) => f.id);
    const said = () => Object.values(s.films).filter((f) => f.studioId === s.playerId && f.paidOff === s.week).map((f) => f.id);
    expect(copy(s)).toEqual(s);
    homePage(s); deadlines(s); wall(s);
    run(s, 2);
    for (const id of said()) expect(settled).not.toContain(id);
  });
});
