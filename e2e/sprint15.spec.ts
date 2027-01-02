import { expect, test } from '@playwright/test';
import * as cmd from '../src/engine/commands';
import { player } from '../src/engine/core';
import { openingReport } from '../src/engine/insight/weekly';
import { availableFor, mostFor } from '../src/engine/systems/funding';
import type { GameState } from '../src/engine/types';
import { usd } from '../src/engine/usd';
import { actors, copy, lab, must, run, world } from '../tests/helpers';
import { onOffer } from '../tests/offers';
import { Game } from './game';

const studio = (seed = 'fifteen', cash = 12e6, years = 1): GameState => { const s = copy(world(seed, years)); player(s).name = 'Low Tide Pictures'; player(s).cash = cash; return s; };
const shot = async (g: Game, name: string) => { if (process.env.SHOTS) await g.page.screenshot({ path: `${process.env.SHOTS}/${g.page.viewportSize()!.width}-${name}.png`, fullPage: true }); };
/** Every size a player may hold, in the light and in the dark. */
const SIZES = [[320, 700], [390, 844], [820, 1180], [1280, 860]] as const;
async function everywhere(g: Game, name: string) {
  const was = g.page.viewportSize()!;
  for (const [width, height] of SIZES) {
    await g.page.setViewportSize({ width, height });
    for (const theme of ['light', 'dark'] as const) {
      await g.page.emulateMedia({ colorScheme: theme });
      await g.settled();
      await g.fits();
      await shot(g, `${name}-${theme}`);
    }
  }
  await g.page.emulateMedia({ colorScheme: 'light' });
  await g.page.setViewportSize(was);
  await g.settled();
}

test('1. a script too large to pay for cannot be approved, staffed or started until the figure is one the studio can fund', async ({ page }) => {
  const s = studio('gale', 10e6);
  onOffer(s, { title: 'Gale Warning', scope: 'moderate', genre: 'scifi', genre2: null, theme: 'space', theme2: null, format: 'live', runtime: 125, ask: 33_000 });
  const g = new Game(page);
  await g.import(s);
  await g.open('projects/incoming');
  await g.main.getByRole('button').filter({ hasText: 'Gale Warning' }).first().click();
  await g.dialog.getByRole('button', { name: /^Buy for/ }).click();
  await g.settled();
  const plan = g.main.locator('.plan-review');
  await expect(plan).toContainText('What you bought');
  const approve = plan.getByRole('button', { name: /^Approve/ });
  const figure = plan.getByLabel('Budget to make it', { exact: true });
  for (const x of ['80,000,000', '200,000,000']) {
    await g.money('Budget to make it', x, plan);
    await expect(approve).toBeDisabled();
    await expect(plan.locator('#short')).toBeVisible();
  }
  await expect(g.main).not.toContainText('Hire a director');
  await everywhere(g, '1-short');
  // Leaving and coming back does not let it through.
  await g.open('studio');
  await expect(g.main).toContainText('Gale Warning');
  await page.goBack();
  await g.settled();
  await g.money('Budget to make it', '3,500,000', plan);
  await expect(approve).toBeEnabled();
  await expect(figure).toHaveValue(/3,500,000/);
  await approve.click();
  await g.settled();
  await expect(plan).toHaveCount(0);
  await expect(g.main).toContainText('Hire a director');
  await g.reopen();
  await expect(g.main.locator('.plan-review')).toHaveCount(0);
  expect(g.errors).toEqual([]);
});

test('2. a budget set later stops at the last dollar there is', async ({ page }) => {
  const s = studio('gale', 10e6);
  const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained' }), 2e6));
  const most = mostFor(s, f, f);
  expect(most).toBeGreaterThan(availableFor(s, f) / 2);
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}/budget`);
  const box = g.main.getByLabel('Approved budget', { exact: true });
  await box.fill(String(Math.round(most * 3)));
  await box.press('Enter');
  await expect(page.locator('body')).toContainText(`you can put ${usd(availableFor(s, f))} into it. Set a lower figure`);
  await expect(box).toHaveValue('2,000,000');
  await everywhere(g, '2-budget');
  expect(g.errors).toEqual([]);
});

test('3. a few people answer a call, each with a reason, and everybody else is one press away', async ({ page, viewport }) => {
  const s = studio('calls', 30e6);
  const f = must(cmd.buyProperty(s, onOffer(s, { scope: 'contained', genre: 'drama', genre2: null, format: 'live', ask: 40_000 }).id));
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}`);
  await g.tab('Cast');
  await g.directorSeat.first().click();
  const list = await g.candidates();
  const rows = list.locator('.hirelist button.item');
  const n = await rows.count();
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThanOrEqual(8);
  for (const t of await rows.allInnerTexts()) expect(t.length).toBeGreaterThan(40);
  // Nobody is said to be certain, and nobody is given a score.
  expect(await list.innerText()).not.toMatch(/\d+%|best choice|recommended/i);
  await shot(g, '3-call');
  await list.getByRole('button', { name: 'Everyone', exact: true }).click();
  await g.settled();
  expect(await list.locator('button.item').count()).toBeGreaterThan(n);
  // The list is where it was after reading about somebody.
  await expect(list.getByRole('button', { name: 'Everyone', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await g.fits();
  await shot(g, '3-everyone');
  if (viewport!.width > 900) await everywhere(g, '3-hire');
  expect(g.errors).toEqual([]);
});

test('4. the studio opens on its films, with what cannot wait first and offers apart', async ({ page }) => {
  const s = studio('desk', 20e6);
  const a = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', scope: 'contained' }), 3e6));
  cmd.createProject(s, cmd.draftConcept(s, { genre: 'horror', scope: 'contained' }), 3e6);
  onOffer(s, { title: 'A Quiet Offer' });
  const g = new Game(page);
  await g.import(s);
  await g.open('studio');
  const heads = await g.main.getByRole('heading', { level: 2 }).allInnerTexts();
  expect(heads[0]).toMatch(/^Needs you now/);
  expect(heads[1]).toMatch(/^Films in work/);
  await expect(g.main).toContainText(a.title);
  // An offer that ends by itself is never said to need an answer.
  await expect(g.main.locator('.needed').filter({ hasText: 'A Quiet Offer' })).toHaveCount(0);
  await everywhere(g, '4-desk');
  expect(g.errors).toEqual([]);
});

test('5. an opening says what happened, where and over which days, and never why', async ({ page }) => {
  const s = studio('open', 40e6);
  const f = lab(s, { quality: 76, marketing: 20e6, week: s.week });
  run(s, 1);
  for (let i = 0; i < 2 && !f.release?.opening; i++) run(s, 1);
  const g = new Game(page);
  await g.import(s);
  await g.open('studio');
  const card = g.main.getByRole('article', { name: `${f.title}, opening` });
  await expect(card).toBeVisible();
  await expect(card).toContainText('in North America, Friday to Sunday');
  await expect(card).toContainText('worldwide in its first seven days');
  await expect(card).toContainText(usd(openingReport(s, f)!.weekend));
  expect(await card.innerText()).not.toMatch(/because|thanks to|next time|should/i);
  await everywhere(g, '5-opening');
  await card.getByRole('link', { name: f.title }).click();
  await g.button('Opening weekend').click();
  await expect(g.dialog).toContainText('North American weekend, all films');
  await g.fits();
  await shot(g, '5-sheet');
  expect(g.errors).toEqual([]);
});

test('6. the year and the career are read from the films that were made', async ({ page }) => {
  const s = studio('years', 60e6);
  // The same lead three times over, so that there is something to read.
  const star = actors(s).sort((a, b) => b.fame - a.fame)[20]!;
  for (const [i, quality] of [70, 58, 82].entries()) lab(s, { quality, marketing: 8e6, week: s.week + i * 6, stars: [star] });
  run(s, 60);
  const g = new Game(page);
  await g.import(s);
  await g.open('studio/history');
  await expect(g.main).toContainText('Year in review');
  await expect(g.main).toContainText('Your own best');
  await everywhere(g, '6-history');
  await g.open(`person/${star.id}`);
  await expect(g.main).toContainText('On screen so far');
  await expect(g.main).not.toContainText(/potential|versatility \d/i);
  await everywhere(g, '6-person');
  expect(g.errors).toEqual([]);
});

test('7. a story is about one thing, and its people belong to it', async ({ page }) => {
  const g = new Game(page);
  await g.import(studio('words'));
  for (const genre of ['Drama', 'Horror', 'Documentary']) {
    await g.open('studio');
    await g.open('new');
    await g.button(genre).click();
    await g.button('Generate a concept').click();
    const premise = await page.getByLabel('Premise', { exact: true }).inputValue();
    expect(premise.length).toBeGreaterThan(40);
    expect(premise).not.toMatch(/undefined|\{|\}|null/);
  }
  await everywhere(g, '7-story');
  expect(g.errors).toEqual([]);
});

test('8. a distributor says what it is good at, and advertising says what was promised', async ({ page }) => {
  const s = studio('sell', 30e6);
  const f = lab(s, { quality: 68, marketing: 0, week: s.week + 16 });
  f.campaign = null;
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}/release`);
  await g.money('Approved for advertising', '5,000,000', g.main);
  await g.button(/^Who, where and how it is sold/).click();
  await expect(g.main).toContainText('What it is sold on');
  await expect(g.main).toContainText('Who it is for');
  await expect(g.main).not.toContainText(/best strategy|expected gross|\d+% likely/i);
  await everywhere(g, '8-campaign');
  await g.open('industry/studios');
  await g.fits();
  expect(g.errors).toEqual([]);
});
