import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { player, spendable } from '../src/engine/core';
import { planCheck } from '../src/engine/insight/readiness';
import { making } from '../src/engine/insight/money';
import { allocate, budgetTotal, fullBudget } from '../src/engine/systems/budget';
import { availableFor, fundingProblem, mostFor, ownPart } from '../src/engine/systems/funding';
import type { Film, GameState } from '../src/engine/types';
import { nextStep } from '../src/ui/steps';
import { copy, must, run, world } from './helpers';
import { onOffer } from './offers';

const buy = (s: GameState, want: Parameters<typeof onOffer>[1], kind?: Parameters<typeof onOffer>[2]) => must(cmd.buyProperty(s, onOffer(s, want, kind).id)) as Film;
/** A script far too large for a studio with ten million dollars, at a price it can easily pay. */
const big = (s: GameState) => { player(s).cash = 10e6; return buy(s, { scope: 'moderate', genre: 'scifi', genre2: null, theme: 'space', theme2: null, format: 'live', runtime: 125, ask: 33_000 }); };
const small = (s: GameState, total: number) => cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained' }), total);

describe('a production budget the studio cannot fund', () => {
  it('cannot be approved by any command, and nothing changes when it is tried', () => {
    const s = world('gale');
    const f = big(s);
    const plan = f.authorized!;
    expect(plan).toBeGreaterThan(availableFor(s, f));
    expect(planCheck(s, f)).toMatchObject({ kind: 'beyond', plan });
    const before = JSON.stringify(s);
    for (const r of [cmd.keepBudget(s, f.id), cmd.setBudgetTotal(s, f.id, plan), cmd.setBudgetTotal(s, f.id, plan, 'names'), cmd.setBudget(s, f.id, fullBudget(f)), cmd.greenlight(s, f.id)]) expect(r.ok).toBe(false);
    expect(JSON.stringify(s)).toBe(before);
    expect(nextStep(s, f)).toMatchObject({ tab: 'plan', mine: true });
    expect(making(f).approved).toBeNull();
  });
  it('lets nobody be signed to direct or act, by the player or the team', () => {
    const s = world('gale');
    for (const job of ['writing', 'casting', 'greenlight'] as const) s.settings.modes[job] = 'delegate';
    const f = big(s);
    const d = Object.values(s.talent).find((t) => t.kind === 'director' && t.retired === null && (() => { const a = cmd.approach(s, f.id, t.id, null); return a.ok && a.value.willing; })())!;
    expect(cmd.offer(s, f.id, d.id, null, 9e6)).toMatchObject({ ok: false });
    run(s, 8);
    expect(f.directorId).toBeNull();
    expect(f.stage).toBe('packaging');
    expect(nextStep(s, f).tab).toBe('plan');
  });
  it('can be approved to the last dollar there is and not one further', () => {
    const s = world('gale');
    const f = big(s);
    const most = mostFor(s, f, f);
    expect(cmd.setBudgetTotal(s, f.id, most + 2).ok).toBe(false);
    must(cmd.setBudgetTotal(s, f.id, most));
    expect(budgetTotal(f)).toBe(most);
    expect(ownPart(f, fullBudget(f))).toBeLessThanOrEqual(availableFor(s, f));
    expect(planCheck(s, f)).toBeNull();
    for (const x of [0, -5e6, NaN, Infinity, 5_000, 500e6]) expect(cmd.setBudgetTotal(s, f.id, x).ok, String(x)).toBe(false);
  });
  it('can be poor and still be approved, because that is the player’s to decide', () => {
    const s = world('gale');
    const f = big(s);
    must(cmd.setBudgetTotal(s, f.id, 2e6));
    expect(nextStep(s, f).tab).toBe('cast');
  });
});

describe('what counts as money', () => {
  it('counts credit the studio has and investors who have agreed, and nobody who might', () => {
    const s = world('gale');
    const f = big(s);
    expect(availableFor(s, f)).toBe(Math.floor(spendable(s, player(s))));
    expect(availableFor(s, f)).toBeGreaterThan(player(s).cash);
    const most = mostFor(s, f, f);
    const share = cmd.investorTerms(s, f).maxShare;
    expect(share).toBeGreaterThan(0.1);
    expect(cmd.setBudgetTotal(s, f.id, Math.round(most * 1.1)).ok).toBe(false);
    must(cmd.setInvestors(s, f.id, share));
    must(cmd.setBudgetTotal(s, f.id, Math.round(most * 1.1)));
    // Their money is what the approval rests on now.
    expect(cmd.setInvestors(s, f.id, 0).ok).toBe(false);
    must(cmd.setBudgetTotal(s, f.id, 5e6));
    must(cmd.setInvestors(s, f.id, 0));
  });
  it('counts a dollar once across everything already approved', () => {
    const s = world('gale');
    player(s).cash = 10e6;
    const a = must(small(s, 7e6));
    expect(small(s, 7e6).ok).toBe(false);
    const b = must(small(s, 3e6));
    expect(availableFor(s, a) + 0).toBeLessThan(10e6);
    // Putting one aside frees what it was going to use.
    must(cmd.holdProject(s, a.id));
    must(cmd.setBudgetTotal(s, b.id, 9e6));
    must(cmd.resumeProject(s, a.id));
    expect(a.unset).toBe('proposed');
    expect(planCheck(s, a)?.kind).toBe('beyond');
    must(cmd.abandon(s, b.id));
    expect(planCheck(s, a)).toBeNull();
    must(cmd.keepBudget(s, a.id));
  });
  it('does not ask twice for what a script has already cost', () => {
    const s = world('gale');
    player(s).cash = 10e6;
    const f = must(small(s, 5e6));
    const need = ownPart(f, fullBudget(f));
    player(s).cash -= 40_000;
    f.costs.development += 40_000;
    expect(ownPart(f, fullBudget(f))).toBe(need - 40_000);
  });
  it('does not count ticket sales that have not happened', () => {
    const s = world('gale');
    const f = big(s);
    const most = availableFor(s, f);
    const old = must(small(s, 1e6));
    old.stage = 'library';
    old.library = { total: 40e6, paid: 0 } as unknown as Film['library'];
    // The bank lends a little against a library. It never counts as all of it.
    expect(availableFor(s, f)).toBeLessThan(most + 40e6 * 0.9);
  });
});

describe('ways on from a plan out of reach', () => {
  it('can be bought, held and picked up again with the same script and the same rights', () => {
    const s = world('gale');
    const f = big(s);
    const was = [f.title, f.scope, f.format, f.runtime, f.costs.rights, f.authorized];
    must(cmd.holdProject(s, f.id));
    expect(cmd.keepBudget(s, f.id).ok).toBe(false);
    run(s, 4);
    must(cmd.resumeProject(s, f.id));
    expect([f.title, f.scope, f.format, f.runtime, f.costs.rights, f.authorized]).toEqual(was);
    expect(planCheck(s, f)?.kind).toBe('beyond');
  });
  it('starts an idea of any size without approving its budget', () => {
    const s = world('gale');
    player(s).cash = 10e6;
    const c = cmd.draftConcept(s, { genre: 'scifi', theme: 'space', scope: 'epic' });
    expect(cmd.createProject(s, c, 120e6).ok).toBe(false);
    const f = must(cmd.createProject(s, c, 120e6, 'balanced', false));
    expect(f.unset).toBe('proposed');
    expect(f.authorized).toBe(120e6);
    expect(nextStep(s, f).tab).toBe('plan');
    expect(cmd.keepBudget(s, f.id).ok).toBe(false);
  });
  it('is approved as it stands once the money is really there', () => {
    const s = world('gale');
    const f = big(s);
    player(s).cash = 90e6;
    expect(planCheck(s, f)).toBeNull();
    must(cmd.keepBudget(s, f.id));
  });
});

describe('a budget approved earlier', () => {
  it('has to be paid for on the day the film is greenlit', () => {
    const s = world('gale');
    player(s).cash = 10e6;
    const f = must(small(s, 8e6));
    player(s).cash = 1e6;
    expect(planCheck(s, f)?.kind).toBe('beyond');
    f.stage = 'packaging';
    expect(cmd.greenlightProblems(s, f).some((x) => x.startsWith('You need'))).toBe(true);
    expect(f.unset).toBeUndefined();
  });
  it('signs nobody else once the money for it has gone, and picks up again when a figure is set', () => {
    const s = world('gale');
    player(s).cash = 10e6;
    const f = must(small(s, 8e6));
    f.stage = 'packaging';
    const d = Object.values(s.talent).find((t) => t.kind === 'director' && t.retired === null && (() => { const a = cmd.approach(s, f.id, t.id, null); return a.ok && a.value.willing; })())!;
    player(s).cash = 3e6;
    expect(cmd.offer(s, f.id, d.id, null, 50_000)).toMatchObject({ ok: false });
    expect(f.authorized).toBe(8e6);
    must(cmd.setBudgetTotal(s, f.id, 2e6));
    const again = cmd.offer(s, f.id, d.id, null, 50_000);
    expect(again.ok || !/Settle the budget/.test(again.error)).toBe(true);
  });
  it('is not stopped once cameras roll, and cannot be raised past what there is', () => {
    const s = world('gale');
    player(s).cash = 10e6;
    const f = must(small(s, 5e6));
    f.stage = 'shooting';
    player(s).cash = 1e6;
    const x = copy(s);
    expect(planCheck(s, f)).toBeNull();
    expect(cmd.raiseBudget(s, f.id, 20e6).ok).toBe(false);
    expect(JSON.stringify(s)).toBe(JSON.stringify(x));
  });
  it('agrees with what a screen says before the button is pressed', () => {
    const s = world('gale');
    const f = big(s);
    for (const x of [1e6, 6e6, 11e6, 12e6, 33e6]) expect(cmd.setBudgetTotal(copy(s), f.id, x).ok).toBe(fundingProblem(s, f, allocate(x, f)) === null);
  });
});
