import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { player } from '../src/engine/core';
import { DIGITAL_BUYERS } from '../src/engine/config/digital';
import { allModes } from '../src/engine/systems/authority';
import { goDigital } from '../src/engine/systems/ai';
import { bond, HOME, noteTie, premiereOffers, watchers } from '../src/engine/systems/digital';
import { askAgainFrom, prospects, raise, RECHECK, standsStill, stepStuck } from '../src/engine/systems/impasse';
import { decode, encode } from '../src/persistence/codec';
import type { Film, GameState } from '../src/engine/types';
import { byFame, copy, lab, must, run, world } from './helpers';

/** A finished film critics have seen, with no plan for its release. */
function unsold(s: GameState, o: Partial<Parameters<typeof lab>[1]> = {}): Film {
  const f = lab(s, { marketing: 0, week: s.week + 30, ...o });
  f.stage = 'finished';
  f.release = null;
  f.campaign = null;
  f.modes = allModes('manual');
  s.exhibitionOffers = [];
  player(s).cash = 20e6;
  return f;
}
const asked = (s: GameState, f: Film) => s.decisions.filter((d) => d.kind === 'impasse' && d.filmId === f.id);
/** On hold, after one question answered with "hold". */
function onHold(s: GameState, o: Partial<Parameters<typeof lab>[1]> = { quality: 62, crowd: 66 }): Film {
  const f = unsold(s, o);
  raise(s, f, 'unwanted');
  must(cmd.decide(s, asked(s, f)[0]!.id, 'hold'));
  return f;
}

describe('asking again about a film on hold', () => {
  it('is possible once in six weeks, through a save, a change of hands and a new question', async () => {
    let s = world('again14', 0);
    let f = onHold(s);
    const cash = player(s).cash;
    must(cmd.lookAgain(s, f.id));
    expect(asked(s, f)).toHaveLength(1);
    expect(cmd.lookAgain(s, f.id).ok).toBe(false);
    must(cmd.decide(s, asked(s, f)[0]!.id, 'hold'));
    expect(cmd.lookAgain(s, f.id)).toMatchObject({ ok: false });
    s = await decode(await encode(s));
    f = s.films[f.id]!;
    f.modes = allModes('delegate');
    expect(cmd.lookAgain(s, f.id).ok).toBe(false);
    f.modes = allModes('manual');
    run(s, RECHECK - 1);
    expect(askAgainFrom(s, f)).toBe(s.week + 1);
    expect(cmd.lookAgain(s, f.id).ok).toBe(false);
    run(s, 1);
    expect(askAgainFrom(s, f)).toBeNull();
    expect(cmd.lookAgain(s, f.id).ok).toBe(true);
    expect(f.adsPaid).toBe(0);
    expect(player(s).cash).toBeLessThanOrEqual(cash);
  });
  it('says so when nobody wants it, stops nothing, and the wait still starts', () => {
    const s = world('again14', 0);
    const f = onHold(s, { quality: 20, crowd: 20, critics: 8 });
    expect(Object.keys(prospects(s, f))).toEqual([]);
    expect(must(cmd.lookAgain(s, f.id))).toMatch(/Nobody/);
    expect(asked(s, f)).toEqual([]);
    expect(f.stuck).toBeDefined();
    expect(askAgainFrom(s, f)).toBe(s.week + RECHECK);
  });
  it('puts the choice to the player even when the team runs the release', () => {
    const s = world('again14', 0);
    const f = onHold(s);
    f.modes = allModes('delegate');
    must(cmd.lookAgain(s, f.id));
    expect(asked(s, f)).toHaveLength(1);
    expect([f.stage, f.digitalOnly ?? false]).toEqual(['finished', false]);
  });
});

describe('the same buyer coming back', () => {
  const hold = () => { const s = world('better14', 0); const f = onHold(s); return { s, f, key: `d${premiereOffers(s, f)[0]!.buyer}` }; };
  it('is news when the offer is far better, once', () => {
    const { s, f, key } = hold();
    f.stuck!.best![key] = Math.round(prospects(s, f)[key]! / 1.6);
    expect(standsStill(s, f)).toBe(false);
    expect(stepStuck(s, f)).toMatch(/now offers .* up from/);
    expect(f.stuck!.fresh).toBe(true);
    expect(stepStuck(s, f)).toBeNull();
    // Looked at and turned down again: the better price is now the one to beat.
    raise(s, f, 'unwanted');
    must(cmd.decide(s, asked(s, f)[0]!.id, 'hold'));
    expect(standsStill(s, f)).toBe(true);
  });
  it('is not when it is the same, or nearly', () => {
    const { s, f, key } = hold();
    f.stuck!.best![key] = Math.round(prospects(s, f)[key]! / 1.1);
    expect(standsStill(s, f)).toBe(true);
    expect(stepStuck(s, f)).toBeNull();
  });
  it('reaches a team that runs the release, and does not wait for the player’s own wait', () => {
    const { s, f, key } = hold();
    f.modes = allModes('delegate');
    f.brief.budget = 0;
    f.askedAgain = s.week;
    f.stuck!.best![key] = Math.round(prospects(s, f)[key]! / 1.6);
    run(s, 1);
    expect(asked(s, f).length + Number(f.stage === 'scheduled')).toBe(1);
  });
  it('knows an older save has no prices to compare with', () => {
    const { s, f } = hold();
    delete f.stuck!.best;
    expect(stepStuck(s, f)).toBeNull();
    expect(Object.keys(f.stuck!.best!).length).toBeGreaterThan(0);
  });
  it('never sells to somebody who was not chosen', () => {
    const { s, f } = hold();
    const gone = DIGITAL_BUYERS.findIndex((_, i) => !premiereOffers(s, f).some((o) => o.buyer === i));
    if (gone >= 0) { expect(cmd.sellDigital(s, f.id, gone).ok).toBe(false); expect(goDigital(s, f, 'chosen', gone)).toBe(false); }
    expect(goDigital(s, f, 'chosen', 99)).toBe(false);
    expect(f.digitalOnly ?? false).toBe(false);
  });
});

describe('who turns up at home', () => {
  const s = world('turnout', 0);
  it('depends far more on the film than on the price', () => {
    const f = unsold(s, { quality: 66, crowd: 70 });
    f.reception!.audience = 7;
    const [low, high] = [watchers(s, f, 0, 200_000), watchers(s, f, 0, 4e6)];
    expect(high / low).toBeGreaterThan(1);
    expect(high / low).toBeLessThan(2);
    f.reception!.audience = 5;
    expect(watchers(s, f, 0, 4e6)).toBeLessThan(low);
  });
  it('differs by service, and the right one differs by film', () => {
    const on = (genre: 'horror' | 'documentary' | 'comedy', critics: number, stars = byFame(s, 1).slice(100, 106)) => { const f = unsold(s, { stars, prefs: { genre }, quality: 66, crowd: 68, critics }); f.reception!.audience = 6.9; return DIGITAL_BUYERS.map((b, i) => { let sum = 0; for (let k = 0; k < 60; k++) sum += watchers(s, { ...f, id: 90_000 + k } as Film, i, 1e6); return sum / 60 / b.reach; }); };
    const [horror, doc, comedy] = [on('horror', 60), on('documentary', 86), on('comedy', 55, byFame(s, -1).slice(0, 6))];
    const best = (x: number[]) => x.indexOf(Math.max(...x));
    expect([best(horror), best(doc), best(comedy)]).toEqual([2, 1, 0]);
  });
  it('can surprise in both directions, within reason', () => {
    const f = unsold(s, { quality: 60, crowd: 64 });
    f.reception!.audience = 6.5;
    const all = Array.from({ length: 200 }, (_, k) => watchers(s, { ...f, id: 70_000 + k } as Film, 3, 800_000)).sort((a, b) => a - b);
    expect(all[190]! / all[10]!).toBeGreaterThan(2.5);
    expect(all[199]! / all[0]!).toBeLessThan(40);
  });
});

describe('what a service remembers', () => {
  const sold = (o: Parameters<typeof unsold>[1]) => { const s = world('ties', 0); const f = unsold(s, o); const b = premiereOffers(s, f)[0]!; must(cmd.sellDigital(s, f.id, b.buyer)); return { s, f, b }; };
  it('is settled from what happened, once, and not on the day of the sale', async () => {
    const { s, f, b } = sold({ quality: 68, crowd: 74, critics: 75 });
    const tie = (x: GameState) => player(x).ties?.[b.buyer] ?? 0;
    expect(tie(s)).toBe(0);
    const price = f.window!.price;
    run(s, HOME.judged);
    expect(tie(s)).toBe(0);
    const t = await decode(await encode(s));
    run(s, 1);
    run(t, 1);
    const then = tie(s);
    expect(then).not.toBe(0);
    expect(tie(t)).toBe(then);
    run(s, 12);
    expect(tie(s)).toBe(then);
    expect(f.home).toBeUndefined();
    expect(f.window!.price).toBe(price);
  });
  it('follows who came, not what was paid', () => {
    const s = world('ties', 0);
    const f = unsold(s, {});
    f.reception!.audience = 6.4;
    noteTie(s, f, 0, 3);
    const good = bond(s, s.playerId, 0);
    player(s).ties = [0, 0, 0, 0];
    noteTie(s, f, 0, 0.3);
    expect(good).toBeGreaterThan(1);
    expect(bond(s, s.playerId, 0)).toBeLessThan(1);
  });
  it('leaves films already at home in an older save alone', () => {
    const { s, f, b } = sold({ quality: 64, crowd: 68 });
    delete f.home!.due;
    const g = copy(s);
    run(g, 20);
    expect(player(g).ties?.[b.buyer] ?? 0).toBe(0);
  });
});
