import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { Game } from './game';

const SCREENS = ['studio', 'projects', 'projects/desk', 'new', 'talent', 'industry', 'industry/boxoffice', 'industry/boxoffice/daily', 'industry/boxoffice/openings', 'industry/boxoffice/years', 'industry/boxoffice/alltime', 'industry/boxoffice/share', 'industry/boxoffice/series', 'industry/boxoffice/rated', 'industry/calendar', 'industry/market', 'industry/studios', 'industry/awards', 'library', 'library/all', 'library/series', 'finances', 'settings', 'help', 'nowhere'];

test('every screen opens, fits, and names its controls', async ({ page }) => {
  const g = new Game(page);
  await g.found('bravo');
  for (const x of SCREENS) {
    await g.open(x);
    await expect(g.main.getByRole('heading').first(), x).toBeVisible();
    await g.fits();
    const bare = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea')].filter((e) => e.offsetParent && !(e.innerText?.trim() || e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || (e as HTMLInputElement).labels?.length)).map((e) => e.outerHTML.slice(0, 120)));
    expect(bare, x).toEqual([]);
  }
  // People, rivals, other studios' films and series all have pages of their own.
  for (const [from, link] of [['talent', '.item'], ['industry/studios', 'a[href^="#/rival/"]'], ['library/all', 'a[href^="#/film/"]'], ['library/series', 'a[href^="#/series/"]']] as const) {
    await g.open(from);
    await g.main.locator(link).first().click();
    await expect(g.main.getByRole('heading').first()).toBeVisible();
    await g.fits();
  }
  expect(g.errors).toEqual([]);
});

test('export, delete and import bring back the same studio', async ({ page }) => {
  const g = new Game(page);
  await g.found('charlie', { name: 'Paper Moon Street' });
  await g.button('Next week').first().click();
  await g.clear();
  await g.open('settings');
  const [file] = await Promise.all([page.waitForEvent('download'), g.button('Export to a file').click()]);
  const path = await file.path();
  expect(readFileSync(path).length).toBeGreaterThan(50_000);
  await g.button('Leave this game').click();
  for (let i = 0; i < 4 && (await page.getByRole('dialog').count()); i++) await g.dialog.getByRole('button').last().click();
  const bin = page.getByRole('button', { name: /^Delete/ });
  while (await bin.count()) {
    await bin.first().click();
    await g.dialog.getByRole('button', { name: /Delete/ }).last().click();
    await g.settled();
  }
  await page.reload();
  await expect(g.button(/^Continue/)).toHaveCount(0);
  await page.locator('input[type=file]').setInputFiles(path);
  await expect(g.button('Next week').first()).toBeVisible();
  await g.open('studio');
  await expect(page.getByRole('heading', { name: 'Paper Moon Street', level: 1 })).toBeVisible();
  await expect(page.locator('.when:visible').first()).toContainText('Jan 10, 2026');
  expect(g.errors).toEqual([]);
});

test('a broken file is refused without touching anything', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({ name: 'nope.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await expect(page.getByRole('status')).not.toBeEmpty();
  await expect(page.getByRole('button', { name: 'New studio' })).toBeVisible();
});

test('plays offline after the first visit', async ({ browser }) => {
  const ctx = await browser.newContext({ serviceWorkers: 'allow' });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4173/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).length))).some((n) => n > 4));
  await page.reload();
  await ctx.setOffline(true);
  await page.reload();
  const g = new Game(page);
  await g.button('New studio').click();
  await page.getByLabel('Studio name').fill('No Signal');
  await g.button('Open the studio').click();
  await expect(g.button('Next week').first()).toBeVisible({ timeout: 40_000 });
  await ctx.close();
});
