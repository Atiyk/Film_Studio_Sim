import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { act, POLICIES } from '../src/sim/bot';
import { run, world } from '../tests/helpers';
import { Game } from './game';

const SCREENS = ['studio', 'studio/cash', 'studio/identity', 'studio/relationships', 'studio/team', 'studio/history', 'projects', 'projects/development', 'projects/incoming', 'projects/schedule', 'projects/releases', 'new', 'new/comedy-romance', 'talent', 'talent/following', 'talent/shortlist', 'talent/agreements', 'talent/relationships', 'industry', 'industry/boxoffice', 'industry/boxoffice/recap', 'industry/boxoffice/trending', 'industry/boxoffice/daily', 'industry/boxoffice/year', 'industry/boxoffice/share', 'industry/calendar', 'industry/calendar/anticipated', 'industry/awards', 'industry/rankings', 'industry/rankings/people', 'industry/rankings/studios', 'industry/market', 'industry/market/comedy-romance', 'industry/studios', 'industry/yearbook', 'library', 'library/all', 'library/series', 'library/awards', 'settings', 'help', 'nowhere'];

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
  expect(g.errors).toEqual([]);
});

test('every screen holds up with years of films, awards and series in it', async ({ page }) => {
  const s = world('later');
  while (s.week < 125) {
    act(s, POLICIES.find((p) => p.name === 'Franchise builder')!);
    run(s, 1);
  }
  const mine = Object.values(s.films).filter((f) => f.studioId === s.playerId);
  const star = Object.values(s.talent).sort((a, b) => b.fame - a.fame)[0]!;
  const seen = Object.values(s.films).find((f) => f.awards.some((x) => x.won))!;
  const series = Object.values(s.franchises)[0]!;
  const pages = [`person/${star.id}`, `series/${series.id}`, ...Object.values(s.studios).filter((x) => !x.isPlayer).slice(0, 2).map((x) => `rival/${x.id}`), `film/${seen.id}`, ...mine.flatMap((f) => ['', '/script', '/cast', '/budget', '/release', '/ratings', '/results', '/analysis', '/money'].map((x) => `film/${f.id}${x}`)).slice(0, 60)];
  const g = new Game(page);
  await g.import(s);
  for (const x of [...SCREENS, 'library/all', 'industry/market/horror-supernatural', ...pages]) {
    await g.open(x);
    await expect(g.main.getByRole('heading').first(), x).toBeVisible();
    await g.fits();
  }
  // Records, awards and charts are full of real results by now.
  await g.open('industry/rankings');
  expect(await g.main.locator('tbody tr').count()).toBeGreaterThan(20);
  await g.open('library/awards');
  await expect(g.main).toContainText('Best');
  expect(g.errors).toEqual([]);
});

for (const [difficulty, cash] of [['Easy', '$15M'], ['Normal', '$10M'], ['Hard', '$5M']] as const) {
  test(`a new ${difficulty} studio starts with ${cash}, no history and nothing to prove`, async ({ page }) => {
    const g = new Game(page);
    await page.goto('/');
    await g.button('New studio').click();
    await expect(page.getByLabel('Seed')).toHaveCount(0);
    await g.found('start', { difficulty });
    await expect(page.locator('.folio .num:visible, .when .num:visible').first()).toHaveText(new RegExp(`^\\${cash.slice(0, -1)}(,000,000|M)(?![0-9])`));
    // Nothing is said about a name nobody has formed a view of.
    await expect(g.main).toContainText('A new name nobody knows yet');
    await g.open('studio/relationships');
    await expect(g.main).toContainText('Unestablished');
    await g.open('library/awards');
    await expect(g.main).not.toContainText('Before Year 1');
    await g.open('studio/cash');
    await g.fits();
    expect(g.errors).toEqual([]);
  });
}

test('five places on every screen, and old finance links still land on cash', async ({ page }) => {
  const g = new Game(page);
  await g.found('nav');
  const names = ['Studio', 'Projects', 'Talent', 'Industry', 'Library'];
  for (const n of names) {
    await page.getByRole('navigation', { name: 'Main' }).filter({ visible: true }).getByRole('link', { name: n, exact: true }).click();
    await expect(g.main.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(n.toLowerCase()));
    await expect(g.button('Next week').first()).toBeVisible();
  }
  await expect(page.getByRole('link', { name: 'Finances', exact: true })).toHaveCount(0);
  await g.open('finances/income');
  await expect(g.main).toContainText('Cash in the bank');
  await g.open('library/all');
  await page.goBack();
  await expect(page).toHaveURL(/finances/);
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
  await expect(page.locator('.when:visible').filter({ hasText: 'Year' })).toContainText('Jan 10, Year 1');
  expect(g.errors).toEqual([]);
});

test('a full disk never passes for a saved game, and leaving waits', async ({ page }) => {
  const g = new Game(page);
  await g.found('delta');
  await g.button('Next week').first().click();
  await g.clear();
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('No space left on this device.', 'QuotaExceededError');
    };
  });
  await g.open('settings');
  await g.button('Save game').click();
  await expect(page.getByText('Last save failed').first()).toBeVisible();
  await expect(page.getByText('Game saved.')).toHaveCount(0);
  // The message covers whatever is under it until it is read.
  await page.locator('.toast').click();
  await g.button('Leave this game').click();
  await g.dialog.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(page.getByText('it is still open').first()).toBeVisible();
  await expect(g.button('Save game')).toBeVisible();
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
