import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { player, rngFor } from '../src/engine/core';
import { roughCost } from '../src/engine/insight/scale';
import { planCheck } from '../src/engine/insight/readiness';
import { attention } from '../src/engine/insight/inbox';
import { budgetTotal } from '../src/engine/systems/budget';
import { asWritten, makeProperty, offerProperty } from '../src/engine/systems/properties';
import { usd } from '../src/engine/usd';
import type { Film, GameState, Property } from '../src/engine/types';
import { nextStep } from '../src/ui/steps';
import { copy, must, run, world } from './helpers';

/** A script at the player's door, made to order. */
export function onOffer(s: GameState, want: Partial<Property> = {}, kind: Property['kind'] = 'screenplay'): { id: number; p: Property } {
  const rng = rngFor(s, 'offers');
  const p = Object.assign(makeProperty(s, rng, { kind }), want);
  return { id: offerProperty(s, rng, p).id, p };
}
const buy = (s: GameState, id: number) => must(cmd.buyProperty(s, id)) as Film;

describe('a bought script is the script that was for sale', () => {
  it.each(['screenplay', 'pitch', 'book', 'graphic', 'turnaround'] as const)('keeps everything that says what it is: %s', (kind) => {
    const s = world('fourteen');
    for (const format of ['live', 'animation'] as const) for (const scope of ['contained', 'epic'] as const) {
      const { id, p } = onOffer(s, { format, scope, runtime: 128, rating: 'R' }, kind);
      const before = { ...asWritten(p), range: roughCost(asWritten(p)) };
      const cash = player(s).cash;
      const f = buy(s, id);
      expect([f.title, f.genre, f.genre2, f.theme, f.theme2, f.tone, f.structure, f.scope, f.format, f.runtime, f.rating]).toEqual([p.title, p.genre, p.genre2, p.theme, p.theme2, p.tone, p.structure, scope, format, 128, 'R']);
      expect(roughCost(f)).toEqual(before.range);
      expect(f.characters.map((c) => [c.name, c.archetype])).toEqual(before.characters.map((c) => [c.name, c.archetype]));
      // Buying the script spends its price and nothing else.
      expect(cash - player(s).cash).toBe(f.costs.rights);
    }
  });
  it('sends the same scripts to a rich studio and a poor one', () => {
    const a = world('fourteen');
    const b = copy(a);
    player(a).cash = 400_000;
    player(b).cash = 90e6;
    run(a, 12);
    run(b, 12);
    expect(a.propertyOffers.map((o) => a.properties[o.propertyId]!.title)).toEqual(b.propertyOffers.map((o) => b.properties[o.propertyId]!.title));
  });
});

describe('a budget nobody chose', () => {
  const big = (s: GameState) => { player(s).cash = 10e6; return buy(s, onOffer(s, { scope: 'epic', genre: 'scifi', theme: 'space', format: 'live' }).id); };
  it('is the first thing to look at when it is out of reach, and never changed for the player', () => {
    const s = world('fourteen');
    const f = big(s);
    const plan = f.authorized!;
    expect(planCheck(s, f)).toMatchObject({ kind: 'beyond', plan });
    expect(nextStep(s, f)).toMatchObject({ tab: 'plan', mine: true });
    run(s, 3);
    expect(f.authorized).toBe(plan);
  });
  it('stops the team from hiring, and says so once', () => {
    const s = world('fourteen');
    for (const job of ['writing', 'casting', 'greenlight'] as const) s.settings.modes[job] = 'delegate';
    const f = big(s);
    run(s, 6);
    expect(f.directorId).toBeNull();
    expect(s.inbox.filter((n) => n.ref === `h${f.id}/plan`)).toHaveLength(1);
    expect(attention(s).some((m) => m.filmId === f.id)).toBe(true);
    must(cmd.setBudgetTotal(s, f.id, f.authorized!));
    expect(planCheck(s, f)).toBeNull();
    expect(attention(s).some((m) => m.text.includes('needs a look'))).toBe(false);
  });
  it('recommends nobody either', () => {
    const s = world('fourteen');
    for (const job of ['writing', 'casting', 'greenlight'] as const) s.settings.modes[job] = 'recommend';
    const f = big(s);
    run(s, 4);
    expect(s.decisions.filter((d) => d.kind === 'plan' && d.filmId === f.id)).toHaveLength(0);
  });
  it('can be hired against by a player who means it', () => {
    const s = world('fourteen');
    const f = big(s);
    must(cmd.keepBudget(s, f.id));
    expect(nextStep(s, f).tab).toBe('cast');
    expect(cmd.keepBudget(s, f.id).ok).toBe(false);
  });
  it('asks for nothing when it fits', () => {
    const s = world('fourteen');
    player(s).cash = 60e6;
    const f = buy(s, onOffer(s, { scope: 'contained', genre: 'drama', theme: 'family', format: 'live', runtime: 95 }).id);
    expect(planCheck(s, f)).toBeNull();
    expect(nextStep(s, f).tab).toBe('cast');
  });
  it('counts investors, credit and what other films already take', () => {
    const s = world('fourteen');
    player(s).cash = 30e6;
    const f = buy(s, onOffer(s, { scope: 'moderate', genre: 'drama', format: 'live' }).id);
    f.authorized = 33e6;
    // More than the bank holds, and still possible with the people who would share it.
    expect(planCheck(s, f)).toBeNull();
    const other = must(cmd.createProject(s, cmd.draftConcept(s, {}), 28e6));
    other.stage = 'shooting';
    expect(planCheck(s, f)?.kind).toBe('beyond');
  });
  it('shows an old budget beside the new range after a smaller draft', () => {
    const s = world('fourteen');
    const f = big(s);
    must(cmd.keepBudget(s, f.id));
    const plan = f.authorized!;
    for (let i = 0; i < 2; i++) {
      must(cmd.commissionRevision(s, f.id, 'smaller'));
      for (let w = 0; w < 30 && f.stage === 'writing'; w++) run(s, 1);
    }
    expect(f.scope).toBe('contained');
    expect(f.authorized).toBe(plan);
    const c = planCheck(s, f)!;
    expect(c.kind).toBe('stale');
    expect([c.low, c.high]).toEqual(roughCost(f));
    expect(nextStep(s, f).detail).toContain(usd(plan));
    expect(c.suggest).toBeGreaterThanOrEqual(c.low * 0.79);
    must(cmd.setBudgetTotal(s, f.id, 5_123_000));
    expect(budgetTotal(f)).toBe(5_123_000);
    expect(planCheck(s, f)).toBeNull();
  });
  it('survives being held and picked up again', () => {
    const s = world('fourteen');
    const f = big(s);
    must(cmd.holdProject(s, f.id));
    must(cmd.resumeProject(s, f.id));
    expect(planCheck(s, f)?.kind).toBe('beyond');
  });
});
