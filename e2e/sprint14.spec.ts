import { expect, test } from '@playwright/test';
import * as cmd from '../src/engine/commands';
import { player, rngFor } from '../src/engine/core';
import { allModes } from '../src/engine/systems/authority';
import { raise } from '../src/engine/systems/impasse';
import { makeProperty, offerProperty } from '../src/engine/systems/properties';
import type { Film, GameState, Property } from '../src/engine/types';
import { copy, lab, must, run, world } from '../tests/helpers';
import { Game } from './game';

const studio = (seed = 'fourteen', cash = 12e6, years = 1): GameState => { const s = copy(world(seed, years)); player(s).name = 'Low Tide Pictures'; player(s).cash = cash; return s; };
/** Pictures for the record, only when somebody asks for them. */
const shot = async (g: Game, name: string) => { if (process.env.SHOTS) await g.page.screenshot({ path: `${process.env.SHOTS}/${g.page.viewportSize()!.width}-${name}.png`, fullPage: true }); };
function forSale(s: GameState, want: Partial<Property>): { id: number; p: Property } {
  const rng = rngFor(s, 'offers');
  const p = Object.assign(makeProperty(s, rng, { kind: 'screenplay', scope: want.scope ?? 'contained' }), want);
  return { id: offerProperty(s, rng, p).id, p };
}

test('A. a large script says what it costs before and after, and the budget comes before the director', async ({ page }) => {
  const s = studio('bought', 9e6);
  const { id } = forSale(s, { title: 'Gale Warning', scope: 'moderate', format: 'live', ask: 90_000 });
  const g = new Game(page);
  await g.import(s);
  await g.open('projects/incoming');
  const row = g.main.locator('.rows > *, tr, li').filter({ hasText: 'Gale Warning' }).first();
  await expect(row).toBeVisible();
  const range = /\$[\d.]+(?:K|M)? to \$[\d.]+(?:K|M)/;
  const before = (await row.innerText()).match(range)![0];
  await shot(g, 'a1-offer');
  const f = must(cmd.buyProperty(s, id)) as Film;
  await g.import(s);
  await g.open(`film/${f.id}`);
  const plan = g.main.locator('.plan-review');
  await expect(plan).toContainText('What you bought');
  expect(await plan.innerText()).toContain(before);
  await expect(page.locator('.hero')).not.toContainText('Hire a director');
  await g.fits();
  await shot(g, 'a2-review');
  await plan.getByRole('button', { name: 'Change the size of the story' }).click();
  await g.fits();
  await shot(g, 'a3-adapt');
  await page.keyboard.press('Escape');
  await g.money('Budget to make it', '4,000,000', plan);
  await plan.getByRole('button', { name: /^Approve/ }).click();
  await g.settled();
  await expect(plan).toHaveCount(0);
  await shot(g, 'a4-approved');
  expect(g.errors).toEqual([]);
});

test('B. an original is written from nothing, and every suggestion can be changed', async ({ page }) => {
  const g = new Game(page);
  await g.import(studio('own'));
  await g.open('new');
  await g.button('Drama').click();
  await g.button('Write my own').click();
  await page.getByLabel('Title', { exact: true }).fill('The Far Field');
  await page.getByLabel('Premise', { exact: true }).fill('Two sisters inherit a field neither of them can find.');
  await g.button('New names').click().catch(() => undefined);
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('The Far Field');
  await expect(page.getByLabel('Premise', { exact: true })).toHaveValue('Two sisters inherit a field neither of them can find.');
  await g.fits();
  await shot(g, 'b1-own');
  await g.open('studio');
  await g.open('new');
  await g.button('Thriller').click();
  await g.button('Generate a concept').click();
  await expect(page.getByLabel('Premise', { exact: true })).not.toHaveValue('');
  await g.fits();
  await shot(g, 'b2-suggested');
  expect(g.errors).toEqual([]);
});

test('C. one star follows somebody from any list, and they are all in one place afterwards', async ({ page }) => {
  const g = new Game(page);
  await g.import(studio('stars', 30e6));
  await g.open('talent');
  const star = g.main.getByRole('button', { name: /^Follow / }).first();
  const name = (await star.getAttribute('aria-label'))!.replace(/^Follow /, '');
  const box = (await star.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(40);
  await star.focus();
  await page.keyboard.press('Enter');
  await shot(g, 'c1-talent');
  await g.open('talent/following');
  await expect(g.main).toContainText(name);
  await g.fits();
  await shot(g, 'c2-following');
  expect(g.errors).toEqual([]);
});

test('D. advertising nobody has decided never looks like an approved nothing', async ({ page }) => {
  const s = studio('ads14', 30e6);
  const f = lab(s, { marketing: 0, week: s.week + 16, quality: 78, prefs: { title: 'Quiet Launch', genre: 'drama', theme: 'family', scope: 'contained' } });
  Object.assign(f, { campaign: null, modes: allModes('manual') });
  f.brief.budget = null;
  player(s).cash = 30e6;
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}/release`);
  const box = page.getByLabel('Approved for advertising', { exact: true });
  await expect(box).toHaveValue('');
  await expect(box).toHaveAttribute('placeholder', 'Not decided');
  await shot(g, 'd1-undecided');
  await g.button('No paid advertising').click();
  await g.settled();
  await expect(g.main).toContainText('$0 approved');
  await g.fits();
  await shot(g, 'd2-zero');
  await g.money('Approved for advertising', '3,000,000');
  await g.fits();
  await shot(g, 'd3-positive');
  expect(g.errors).toEqual([]);
});

test('E. a film on hold can be shown round again, and then not for a while', async ({ page }) => {
  const s = studio('held14', 20e6);
  const f = lab(s, { marketing: 0, week: s.week + 40, quality: 58, prefs: { title: 'No Vacancy', genre: 'drama', theme: 'family', scope: 'contained' } });
  Object.assign(f, { stage: 'finished', release: null, campaign: null, screened: s.week, modes: allModes('manual') });
  f.brief.budget = null;
  player(s).cash = 20e6;
  raise(s, f, 'unwanted');
  must(cmd.decide(s, s.decisions.find((d) => d.kind === 'impasse')!.id, 'hold'));
  run(s, 8);
  s.decisions = [];
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}`);
  const ask = g.button('Ask everybody again');
  await expect(ask).toBeVisible();
  await shot(g, 'e1-held');
  await ask.click();
  await g.settled();
  for (let i = 0; i < 3 && (await page.getByRole('dialog').count()); i++) await page.keyboard.press('Escape');
  await expect(ask).toHaveCount(0);
  await g.fits();
  await shot(g, 'e2-asked');
  expect(g.errors).toEqual([]);
});

test('F. several weeks are told as one stretch of time, with its dates and its money', async ({ page }) => {
  const s = studio('weeks', 40e6);
  const out: Film = lab(s, { marketing: 8e6, week: s.week + 2, quality: 74, crowd: 80, prefs: { title: 'Small Hours', genre: 'comedy', theme: 'romance' } });
  player(s).cash = 40e6;
  s.decisions = [];
  const g = new Game(page);
  await g.import(s);
  for (let i = 0; i < 2; i++) { await g.button('Next week').first().click(); await g.settled(); await g.clear(); }
  await shot(g, 'f1-week');
  await g.open(`film/${out.id}`);
  await g.open('studio');
  await g.button('How many weeks').first().click();
  await page.getByRole('menu', { name: 'How many weeks' }).getByRole('menuitem', { name: /^4 weeks/ }).click();
  await g.settled();
  await g.clear();
  // What is said covers the time that passed, whether it was all four weeks or a question ended it early.
  await expect(g.main).toContainText(/\d+ weeks?( of the 4 you asked for)?/);
  await shot(g, 'f2-later');
  await g.open('industry');
  await g.fits();
  await shot(g, 'f3-paper');
  await g.open(`film/${out.id}/release`);
  await g.fits();
  await shot(g, 'f4-campaign');
  expect(g.errors).toEqual([]);
});

test('G. the new pieces hold together at 320 pixels', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'Sets its own size.');
  await page.setViewportSize({ width: 320, height: 640 });
  const s = studio('narrow', 9e6);
  const { id } = forSale(s, { title: 'The Extraordinarily Long Journey of Bartholomew Featherstonehaugh', scope: 'moderate', format: 'live', ask: 90_000 });
  const f = must(cmd.buyProperty(s, id)) as Film;
  const g = new Game(page);
  await g.import(s);
  for (const x of [`film/${f.id}`, 'talent', 'talent/following', 'industry', 'projects/incoming', 'new']) { await g.open(x); await g.fits(); await shot(g, `g-${x.replace(/\W/g, '-')}`); }
  expect(g.errors).toEqual([]);
});
