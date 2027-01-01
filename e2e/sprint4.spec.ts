import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { lab, play, run, world } from '../tests/helpers';
import { Game } from './game';

test('the start screen leads with the last game and never shows a seed or an amount to choose', async ({ page }) => {
  const g = new Game(page);
  await page.goto('/');
  await expect(g.button('New studio')).toBeVisible();
  await expect(g.button(/^Continue/)).toHaveCount(0);
  await g.fits();
  await g.button('New studio').click();
  await expect(page.getByLabel(/seed|capital|cash/i)).toHaveCount(0);
  await expect(page.getByRole('radio', { name: /^(Easy|Normal|Hard)/ })).toHaveCount(3);
  await g.found('begin');
  await page.waitForTimeout(4500);
  await page.reload();
  await expect(g.button(/^Continue/).first()).toBeVisible();
  await g.fits();
  await g.button(/^Continue/).first().click();
  await expect(page.getByRole('heading', { name: 'Low Tide Pictures', level: 1 })).toBeVisible();
  expect(g.errors).toEqual([]);
});

test('the tutorial follows a real film, survives a reload, and can be stopped and resumed', async ({ page }) => {
  const g = new Game(page);
  await g.found('guide', { tour: true });
  const coach = page.getByRole('region', { name: 'Tutorial' });
  await expect(coach).toContainText('Pick a story');
  await g.fits();
  await g.concept('Horror', 'The Quiet Tenant');
  await g.button('Add to the slate').click();
  await expect(coach).toContainText('Get it written');
  // It points at the control itself, and offers the way back only to somebody who has gone elsewhere.
  await expect(page.locator('.coached').filter({ visible: true }).first()).toBeVisible();
  await g.open('library');
  await coach.getByRole('button', { name: 'Take me there' }).click();
  await expect(page.locator('.coached').filter({ visible: true }).first()).toBeVisible();
  await g.sign(g.button('Find a writer').first());
  await expect(coach).toContainText('Let time pass');
  await page.waitForTimeout(4500);
  await page.reload();
  await g.button(/^Continue/).first().click();
  await expect(coach).toContainText('Let time pass');
  await coach.getByRole('button', { name: 'Stop the tutorial' }).click();
  await expect(coach).toHaveCount(0);
  await g.open('settings');
  await g.button('Resume').click();
  await expect(coach).toContainText('Let time pass');
  expect(g.errors).toEqual([]);
});

test('direction and a private test screening are choices made on the film', async ({ page }) => {
  const s = world('room');
  const f = lab(s, { prefs: { title: 'Night Ferry', genre: 'thriller', theme: 'crime' }, quality: 60, crowd: 58, marketing: 1, week: s.week + 40 });
  Object.assign(f, { stage: 'post', release: null, campaign: null, weeksLeft: 14, weeksTotal: 16, test: null });
  f.delegate.production = false;
  s.studios[s.playerId]!.cash = 40e6;
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}/budget`);
  const book = g.button(/^Book one, \$/);
  await expect(book).toBeVisible();
  await book.click();
  await expect(book).toHaveCount(0);
  let asked = '';
  for (let i = 0; i < 12 && !asked; i++) {
    await g.button('Next week').first().click();
    await g.settled();
    asked = (await g.clear()).find((x) => /audience|screening/i.test(x)) ?? '';
  }
  expect(asked).not.toBe('');
  // It reports what people said. It never forecasts money.
  await g.open(`film/${f.id}/budget`);
  const said = await g.main.locator('[data-tour=test]').innerText();
  expect(said.length).toBeGreaterThan(20);
  expect(said).not.toMatch(/box office|gross|%/i);
  await g.fits();
  expect(g.errors).toEqual([]);
});

test('an opening weekend is shown once, matches the chart, and stays on the film', async ({ page }) => {
  // The figure counts up for a moment. This reads it once it has settled.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const s = world('event');
  const f = lab(s, { prefs: { title: 'Salt and Iron', genre: 'horror', theme: 'survival' }, quality: 80, crowd: 84, marketing: 20e6, week: s.week + 3 });
  f.delegate.release = false;
  s.openings = [];
  const g = new Game(page);
  await g.import(s);
  let sheet = '';
  for (let i = 0; i < 6 && !sheet; i++) {
    await g.button('Next week').first().click();
    await g.settled();
    for (let k = 0; k < 6 && (await page.getByRole('dialog').count()); k++) {
      const t = await g.dialog.innerText();
      if (/Opening weekend/.test(t)) {
        sheet = t;
        await g.fits();
      }
      const pick = g.dialog.locator('.pick');
      if (await pick.count()) await pick.first().click();
      else await g.dialog.getByRole('button', { name: /^(Continue|Done|Close|See (the decision|\d+ decisions))/ }).first().click();
      await g.settled();
    }
  }
  expect(sheet).toContain('Salt and Iron');
  const weekend = /\$[\d.]+[KMB]/.exec(sheet)![0];
  await page.waitForTimeout(11_000);
  await page.reload();
  await g.button(/^Continue/).first().click();
  await expect(g.button('Next week').first()).toBeVisible();
  await expect(page.getByText('Opening weekend', { exact: true })).toHaveCount(0);
  await g.open(`film/${f.id}/results`);
  await expect(g.main).toContainText(weekend);
  await g.open('studio');
  await expect(g.main).toContainText('Salt and Iron');
  await g.fits();
  expect(g.errors).toEqual([]);
});

test('a film can go straight to a digital service, once, for one price', async ({ page }) => {
  const s = world('straight');
  const f = lab(s, { prefs: { title: 'Paper Boats', genre: 'drama', theme: 'family' }, quality: 80, crowd: 80, marketing: 1, week: s.week + 20 });
  Object.assign(f, { stage: 'finished', release: null, campaign: null });
  f.delegate.release = false;
  s.distributionOffers = [];
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}/release`);
  const way = g.main.locator('.way').filter({ hasText: 'Streaming only' });
  await expect(way).toContainText('No theatres, so no opening weekend.');
  await way.getByRole('button', { name: 'See the deal' }).click();
  await expect(g.dialog).toContainText('Skip theatres?');
  await g.dialog.getByRole('button', { name: /^Take \$/ }).click();
  await g.settled();
  await g.clear();
  await g.until('the film to be out', async () => !(await page.getByRole('dialog').count()) && (await page.getByRole('tab', { name: 'Release' }).count()) === 0, 20);
  await g.open(`film/${f.id}/money`);
  await expect(g.main).toContainText('Streaming, licensing and other income');
  await g.fits();
  expect(g.errors).toEqual([]);
});

test('films in work are listed with where they are and what they need', async ({ page }) => {
  const s = world('pipe');
  const f = lab(s, { prefs: { title: 'Glass Orchard', genre: 'drama', theme: 'family' }, quality: 70, marketing: 1, week: s.week + 20 });
  Object.assign(f, { stage: 'finished', release: null, campaign: null });
  f.delegate.release = false;
  const g = new Game(page);
  await g.import(s);
  const row = g.main.getByRole('link', { name: /Glass Orchard/ }).first();
  await expect(row).toContainText('Ready to release');
  await row.click();
  await expect(page).toHaveURL(new RegExp(`film/${f.id}`));
  await expect(g.main.getByRole('region', { name: 'Next' })).toBeVisible();
  await g.button('My team').click();
  await expect(g.main.getByRole('region', { name: 'Next' })).toContainText('What they aim for');
  await g.fits();
  expect(g.errors).toEqual([]);
});

test('a studio from the last version opens with its films and is not sent to school', async ({ page }) => {
  const g = new Game(page);
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({ name: 'old.studio', mimeType: 'application/octet-stream', buffer: readFileSync('tests/fixtures/save-v5.atl') });
  await expect(g.button('Next week').first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('region', { name: 'Tutorial' })).toHaveCount(0);
  for (const x of ['studio', 'projects', 'library', 'library/series', 'library/awards', 'industry/boxoffice/share', 'industry/studios', 'settings']) {
    await g.open(x);
    await g.fits();
  }
  await g.button('Next week').first().click();
  await g.clear();
  expect(g.errors).toEqual([]);
});

test('awards show the race, and the industry says who made and who released', async ({ page }) => {
  const s = world('credit');
  play(s, lab(s, { quality: 78, crowd: 82, marketing: 20e6, week: s.week + 6 }));
  run(s, 20);
  const g = new Game(page);
  await g.import(s);
  await g.open('industry/boxoffice/share');
  await g.button('Who made it').or(page.getByRole('radio', { name: 'Who made it' })).or(page.getByText('Who made it', { exact: true })).first().click();
  await expect(g.main).toContainText('Crownlight');
  await g.open('industry/studios');
  await expect(g.main).toContainText('Known as');
  await g.open('industry/awards');
  await expect(g.main.getByRole('heading').first()).toBeVisible();
  await g.fits();
  expect(g.errors).toEqual([]);
});
