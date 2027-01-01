import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import * as cmd from '../src/engine/commands';
import { filmCost, player } from '../src/engine/core';
import { advanceWeek } from '../src/engine/game';
import { liveProposals, stepProposals } from '../src/engine/systems/proposals';
import type { Film, GameState, Proposal } from '../src/engine/types';
import { decode } from '../src/persistence/codec';
import { byFame, lab, must, run, world } from '../tests/helpers';
import { Game } from './game';

const shot = async (g: Game, name: string) => {
  await g.fits();
  if (process.env.SHOTS) await g.page.screenshot({ path: `${process.env.SHOTS}/${g.page.viewportSize()!.width}-${name}.png`, fullPage: !(await g.page.getByRole('dialog').count()) });
};
/** A studio with three films behind it and somebody at the door. */
function courted(): { s: GameState; p: Proposal } {
  const s = world('lab1');
  Object.assign(player(s), { cash: 400e6, prestige: 80, commercial: 80 });
  for (let i = 0; i < 3; i++) {
    const f = lab(s, { marketing: 1e6, week: s.week + 8, quality: 78, crowd: 80 });
    s.active = s.active.filter((id) => id !== f.id);
    f.stage = 'library';
    f.release!.week = s.week - 60 - i;
    f.release!.weeks = [{} as never];
    f.reception!.audience = 8;
    f.receipts = filmCost(f) * 2;
  }
  player(s).cash = 400e6;
  let p: Proposal | null = null;
  for (let i = 0; i < 600 && !p; i++) { s.week = s.week - (s.week % 4) + 2; p = stepProposals(s); if (!p) s.week += 4; }
  // The invented films have served their purpose. A screen should only ever see a run that really happened.
  for (const f of Object.values(s.films)) if (f.studioId === s.playerId) f.release!.weeks = [];
  return { s, p: p! };
}

test.describe('somebody with a plan', () => {
  for (const what of ['sign', 'counter', 'pass'] as const) test(`${what === 'sign' ? 'signs on the terms shown' : what === 'counter' ? 'answers one counteroffer' : 'takes no for an answer'}`, async ({ page }) => {
    const g = new Game(page);
    const { s, p } = courted();
    const who = s.talent[p.talentId]!.name;
    expect(liveProposals(s)).toHaveLength(1);
    await g.import(s);
    await g.open('projects/incoming');
    await expect(g.main).toContainText('Wants to work with you');
    await g.main.getByRole('button', { name: new RegExp(who) }).first().click();
    await expect(g.dialog).toContainText('Cost if you make none of them');
    await expect(g.dialog).toContainText('Cost if you make them all');
    await expect(g.dialog).toContainText('For each film never made');
    expect(await g.dialog.innerText()).not.toMatch(/undefined|NaN/);
    await shot(g, `proposal-${what}`);
    if (what === 'sign') {
      await g.dialog.getByRole('button', { name: /^Sign, / }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await g.open('projects/incoming');
      await expect(g.main).not.toContainText('Wants to work with you');
      // What was promised is listed with the money.
      await g.open('studio/cash');
      await expect(g.main).toContainText(who);
    } else if (what === 'counter') {
      await g.dialog.getByRole('button', { name: 'Make a counteroffer' }).click();
      await g.dialog.getByRole('button', { name: /^Offer / }).click();
      await g.settled();
      await expect(g.dialog.getByRole('button', { name: 'Make a counteroffer' })).toHaveCount(0);
    } else {
      await g.dialog.getByRole('button', { name: 'Pass' }).click();
      await g.dialog.getByRole('button', { name: 'Pass' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(g.main).not.toContainText('Wants to work with you');
    }
    expect(g.errors).toEqual([]);
  });
});

test('a slow release asks before it goes wider, with everything it costs on the page', async ({ page }) => {
  const g = new Game(page);
  let s!: GameState;
  let f!: Film;
  for (const seed of ['lab1', 'lab2', 'lab3', 'lab4']) {
    s = world(seed);
    f = lab(s, { type: 'platform', marketing: 6e6, week: s.week + 9, regions: [0], quality: 88, crowd: 88, critics: 95, prefs: { genre: 'drama', theme: 'family', tone: 'serious', scope: 'moderate' } });
    f.delegate.release = false;
    for (let i = 0; i < 24 && !s.decisions.some((d) => d.kind === 'platform'); i++) advanceWeek(s);
    if (s.decisions.some((d) => d.kind === 'platform')) break;
  }
  await g.import(s);
  const before = f.release!.build!.stage;
  expect(before).not.toBe('wider');
  if (!(await page.getByRole('dialog').count())) await g.main.getByRole('button', { name: /decision/i }).or(g.button(/decision/i)).first().click();
  if (await g.dialog.getByRole('button', { name: /^See/ }).count()) await g.dialog.getByRole('button', { name: /^See/ }).first().click();
  await expect(g.dialog).toContainText(f.title);
  await expect(g.dialog).toContainText('$');
  await expect(g.dialog.locator('.pick')).not.toHaveCount(0);
  expect(await g.dialog.innerText()).not.toMatch(/undefined|NaN|will gross|expected gross/i);
  await shot(g, 'platform');
  await g.dialog.locator('.pick').first().click();
  await g.clear();
  await g.open(`film/${f.id}/results`);
  expect(await g.text()).not.toMatch(/undefined|NaN/);
  await shot(g, 'platform-after');
  expect(g.errors).toEqual([]);
});

test('a career from version 0.8 opens every new page', async ({ page }) => {
  const g = new Game(page);
  const s = await decode(new Uint8Array(readFileSync('tests/fixtures/save-v9.atl')));
  await g.import(s);
  for (const path of ['studio', 'projects', 'industry/news', 'industry/calendar/anticipated', 'industry/market', 'industry/rankings', 'industry/yearbook', 'library', 'talent']) {
    await g.open(path);
    expect(await g.text(), path).not.toMatch(/undefined|NaN|\[object/);
    await shot(g, `old-${path.replaceAll('/', '-')}`);
  }
  expect(g.errors).toEqual([]);
});

test('films people look forward to are listed from what is public, and nothing says how they will do', async ({ page }) => {
  const g = new Game(page);
  const s = world('lab2', 0);
  s.settings.tour.state = 'off';
  run(s, 30);
  await g.import(s);
  await g.open('industry/calendar/anticipated');
  await expect(g.main).toContainText('Much anticipated');
  await shot(g, 'trades');
  expect(await g.text()).not.toMatch(/will (gross|make|earn)|forecast|chance of/i);
  expect(g.errors).toEqual([]);
});

test('a very large commitment is spelled out before it is made', async ({ page }) => {
  const g = new Game(page);
  const s = world('lab3');
  Object.assign(player(s), { cash: 260e6, prestige: 70, commercial: 70 });
  const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'scifi', scope: 'epic' }), 170e6));
  // Everything is in place except the owner's word.
  f.script = { quality: 74, originality: 60, drafts: 1, writerId: null, writerFee: 0, log: [] };
  f.stage = 'packaging';
  f.directorId = Object.values(s.talent).find((t) => t.kind === 'director' && t.retired === null)!.id;
  f.characters.forEach((c, i) => { c.actorId = byFame(s, 1)[100 + i]!.id; });
  f.plan.start = s.week + f.plan.preWeeks + 4;
  expect(cmd.greenlightProblems(s, f)).toEqual([]);
  await g.import(s);
  await g.open(`film/${f.id}/budget`);
  const move = g.button(/^Move it to/);
  if (await move.count()) await move.click();
  await g.button('Greenlight').click();
  await expect(g.dialog).toContainText('of everything you can reach');
  expect(await g.dialog.innerText()).not.toMatch(/likely|expected gross|forecast/i);
  await shot(g, 'stakes');
  expect(g.errors).toEqual([]);
});
