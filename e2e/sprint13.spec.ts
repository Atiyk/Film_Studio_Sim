import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { draftConcept, createProject } from '../src/engine/commands';
import { player } from '../src/engine/core';
import { advanceWeek } from '../src/engine/game';
import { allModes } from '../src/engine/systems/authority';
import { raise } from '../src/engine/systems/impasse';
import type { Film, GameState } from '../src/engine/types';
import { copy, lab, must, world } from '../tests/helpers';
import { Game } from './game';

const studio = (seed = 'thirteen', years = 1): GameState => { const s = copy(world(seed, years)); player(s).name = 'Low Tide Pictures'; player(s).cash = 60e6; return s; };
/** A finished film with reviews and nowhere to go yet. */
function finished(s: GameState, title: string, quality = 74): Film {
  const f = lab(s, { marketing: 0, week: s.week + 40, quality, prefs: { title, genre: 'drama', theme: 'family', scope: 'contained' } });
  Object.assign(f, { stage: 'finished', release: null, campaign: null, screened: s.week });
  f.brief.budget = null;
  f.modes = allModes('manual');
  player(s).cash = 60e6;
  return f;
}

test('A. a studio opens without touching the logo, and the logo can still be made and changed', async ({ page }) => {
  const g = new Game(page);
  await page.goto('/');
  await g.button('New studio').click();
  await expect(page.getByRole('radiogroup', { name: 'Logo' })).toHaveCount(0);
  await page.getByLabel('Studio name').fill('Paper Moon Films');
  const custom = g.button('Customize');
  await expect(custom).toHaveAttribute('aria-expanded', 'false');
  await custom.press('Enter');
  const marks = page.getByRole('radiogroup', { name: 'Logo' });
  await expect(marks).toBeVisible();
  await g.fits();
  const second = marks.getByRole('radio').nth(1);
  const label = await second.getAttribute('aria-label');
  await second.click();
  await g.button('Close').click();
  await expect(marks).toHaveCount(0);
  await page.getByRole('radio', { name: /^Skip/ }).click();
  await g.button('Open the studio').click();
  await expect(page.getByRole('heading', { name: 'Paper Moon Films', level: 1 })).toBeVisible({ timeout: 40_000 });
  await g.open('studio/identity');
  await g.button('Change the logo').click();
  await expect(g.dialog.getByRole('radio', { name: label!, exact: true }).first()).toHaveAttribute('aria-checked', 'true');
  await g.dialog.getByRole('button', { name: 'Cancel' }).click();
  expect(g.errors).toEqual([]);
});

test('B. an idea is given new words, put on the slate, and scrapped without trace on the active list', async ({ page }) => {
  const s = studio('slate');
  for (const title of ['Old Ropes', 'Cold Tea']) must(createProject(s, draftConcept(s, { title, genre: 'comedy' })));
  const g = new Game(page);
  await g.import(s);
  await g.open('new');
  await g.button('Comedy').click();
  await g.button('Generate a concept').click();
  const title = page.getByLabel('Title', { exact: true });
  const first = await title.inputValue();
  await g.button('New title').click();
  await expect(title).not.toHaveValue(first);
  await g.button('New premise').click();
  await g.fits();
  await g.open('projects/development');
  await expect(g.main).toContainText('Development (2)');
  await g.main.getByRole('link', { name: /Old Ropes/ }).first().click();
  await g.button('Scrap project').click();
  await expect(g.dialog).toContainText('cannot be undone');
  await g.dialog.getByRole('button', { name: 'Scrap it for good' }).click();
  await g.settled();
  await expect(g.main).toContainText('Cold Tea');
  await g.open('projects');
  await expect(g.main).not.toContainText('Old Ropes');
  await g.open('studio');
  await expect(g.main).not.toContainText('Old Ropes');
  await g.open('projects/development');
  await g.button(/^Projects you gave up on/).click();
  await expect(g.main).toContainText('Old Ropes');
  await g.fits();
  expect(g.errors).toEqual([]);
});

test('C. a film nobody will open asks once, with real ways out, and waiting means waiting', async ({ page }) => {
  const s = studio('stuck');
  const f = finished(s, 'No Vacancy', 58);
  raise(s, f, 'unwanted');
  const g = new Game(page);
  await g.import(s);
  const row = g.main.locator('.rows').filter({ hasText: 'Action required' }).first();
  await expect(row).toContainText('No Vacancy');
  await row.getByRole('button').first().click();
  await expect(await g.question()).toContainText('Time waits for your answer');
  const ways = await (await g.question()).locator('.pick').allInnerTexts();
  expect(ways.length).toBeGreaterThan(1);
  await g.fits();
  await (await g.question()).locator('.pick').last().click();
  await g.settled();
  if (await page.getByRole('dialog').count()) await g.dialog.getByRole('button', { name: 'Done' }).click();
  // Several weeks pass and nobody is asked the same thing again.
  for (let i = 0; i < 4; i++) { await g.button('Next week').first().click(); await g.settled(); await expect(g.news.filter({ hasText: 'No Vacancy has nowhere' })).toHaveCount(0); await g.clear(); }
  await g.open(`film/${f.id}`);
  await expect(page.locator('.hero')).toContainText('No Vacancy');
  expect(g.errors).toEqual([]);
});

test('D. no advertising means none, and a figure is split until it adds up', async ({ page }) => {
  const s = studio('ads');
  const f = lab(s, { marketing: 0, week: s.week + 16, quality: 78, prefs: { title: 'Quiet Launch', genre: 'drama', theme: 'family', scope: 'contained' } });
  f.campaign = null;
  f.brief.budget = null;
  f.modes = allModes('manual');
  player(s).cash = 60e6;
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}/release`);
  await expect(g.main).toContainText('Nothing is spent until you approve a figure');
  await g.money('Approved for advertising', '3,000,000');
  const shares = g.main.locator('[data-part=shares] input[type=range]');
  await expect(shares).toHaveCount(5);
  await shares.first().focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  expect((await shares.evaluateAll((list) => list.map((x) => Number((x as HTMLInputElement).value)))).reduce((a, b) => a + b, 0)).toBe(100);
  await g.fits();
  await g.money('Approved for advertising', '0');
  await expect(g.main).toContainText('No paid advertising');
  await expect(shares).toHaveCount(0);
  await expect(g.button('Open without advertising')).toBeVisible();
  expect(g.errors).toEqual([]);
});

test('E. an established studio finds its place, tracks a table, and reads each story once', async ({ page }) => {
  const s = studio('standing', 2);
  for (let i = 0; i < 60; i++) { s.decisions = []; advanceWeek(s); }
  const g = new Game(page);
  await g.import(s);
  await g.open('industry/rankings/studios');
  await page.getByLabel('Ranked by').selectOption('audience');
  await page.getByLabel('Companies').selectOption('small');
  await g.fits();
  await g.button('Track this table').click();
  await expect(g.button('Tracking')).toHaveAttribute('aria-pressed', 'true');
  await g.open('studio/identity');
  await expect(g.main).toContainText('Audience score. Past three years, outside the majors');
  await g.fits();
  await g.open('industry/news');
  await expect(g.main).toContainText('The Friday Ledger');
  const wire = await g.main.locator('.newswire .story').allInnerTexts();
  expect(new Set(wire.map((x) => x.replace(/^.*\d\n/, ''))).size).toBe(wire.length);
  await g.button(/^Following/).click();
  await expect(g.main).toContainText('You are not following anyone');
  await page.getByLabel('Follow a genre').selectOption({ label: 'Horror' });
  await expect(g.main).toContainText('Nothing printed about them yet');
  await g.button('Everything').click();
  await expect(g.main.locator('.newswire .story').first()).toBeVisible();
  await g.fits();
  expect(g.errors).toEqual([]);
});

test('E2. what came home is a chart of its own, and never a box office figure', async ({ page }) => {
  const s = studio('home', 2);
  for (let i = 0; i < 40; i++) { s.decisions = []; advanceWeek(s); }
  const g = new Game(page);
  await g.import(s);
  await g.open('industry/boxoffice/home');
  await expect(g.main).toContainText('Most voted on at home');
  await expect(g.main).toContainText('Digital services do not say how many people watched');
  expect(await g.main.locator('.tablewrap').innerText()).not.toMatch(/\$/);
  await g.fits();
  expect(g.errors).toEqual([]);
});

test('F. a career from the last version opens with everything it had, once', async ({ page }) => {
  const g = new Game(page);
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({ name: 'old.studio', mimeType: 'application/octet-stream', buffer: readFileSync('tests/fixtures/save-v14.atl') });
  await expect(g.button('Next week').first()).toBeVisible({ timeout: 30_000 });
  for (const x of ['studio', 'studio/identity', 'studio/cash', 'projects', 'projects/development', 'projects/incoming', 'library', 'industry/news', 'industry/rankings/studios', 'industry/boxoffice/home']) { await g.open(x); await g.fits(); }
  await g.button('Next week').first().click();
  await g.settled();
  await g.clear();
  await g.reopen();
  expect(g.errors).toEqual([]);
});

test('the date and the cash are each in one place at the top, and the studio page does not repeat them', async ({ page }) => {
  const g = new Game(page);
  await g.import(studio('head'));
  const cash = '$60,000,000';
  const wide = page.viewportSize()!.width > 900;
  if (wide) { await expect(page.getByText(cash, { exact: true }).filter({ visible: true })).toHaveCount(1); }
  await expect(page.locator('.when:visible').filter({ hasText: 'Year' })).toHaveCount(1);
  expect(await g.text()).not.toMatch(/^\$60M$/m);
  expect(g.errors).toEqual([]);
});
