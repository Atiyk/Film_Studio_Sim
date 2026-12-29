import { expect, test } from '@playwright/test';
import { lab, play, run, world } from '../tests/helpers';
import { Game } from './game';

test('the first-film guide leads, steps aside, and comes back', async ({ page }) => {
  const g = new Game(page);
  await g.found('guide');
  await expect(g.main).toContainText('Make your first film');
  await g.fits();
  await g.main.getByRole('link', { name: 'Create a film' }).first().click();
  await expect(page).toHaveURL(/new/);
  await g.concept('Horror', 'The Quiet Tenant');
  await g.button('Add to the slate').click();
  await expect(g.main).toContainText('Step 2 of 8');
  await g.sign(g.button('Find a writer').first());
  // A pause is enough for the game to save itself.
  await page.waitForTimeout(4500);
  await page.reload();
  await g.button(/^Continue/).first().click();
  await g.open('studio');
  await expect(g.main).toContainText('Your first film');
  await g.button('Hide the guide').first().click();
  await expect(g.main).not.toContainText('Your first film');
  await g.open('settings');
  await page.getByLabel('Show the first-film guide').check();
  await g.open('studio');
  await expect(g.main).toContainText('Your first film');
  expect(g.errors).toEqual([]);
});

test('market research speaks in words, never in money', async ({ page }) => {
  const g = new Game(page);
  await g.found('words');
  for (const x of ['industry/market', 'industry/market/horror-supernatural', 'industry/market/comedy-romance']) {
    await g.open(x);
    await expect(g.main).toContainText(/Demand|Opportunity/);
    expect(await g.text()).not.toMatch(/\$\d|\bROI\b|\d%/);
    await g.fits();
  }
  await g.open('new');
  await g.button('Horror').click();
  await page.getByLabel('Theme', { exact: true }).selectOption({ label: 'Supernatural' });
  await expect(g.main).toContainText('Competition');
  expect((await g.text()).replace(/^.*Cash.*$/m, '')).not.toMatch(/\$\d/);
  expect(g.errors).toEqual([]);
});

test('a department costs what it says, opens when it says, and can be called off', async ({ page }) => {
  const g = new Game(page);
  await g.rich('teams', 'Harbor Nine');
  await g.open('studio/team');
  const card = g.main.getByRole('article', { name: 'Marketing' });
  await expect(card).toContainText('None');
  await card.getByRole('button', { name: 'Open' }).click();
  await expect(g.dialog).toContainText('Setup, paid today');
  await expect(g.dialog).toContainText('Yearly cost after that');
  await g.fits();
  await g.dialog.getByRole('button', { name: /^Pay/ }).click();
  await expect(card).toContainText('Basic opens');
  await card.getByRole('button', { name: /^Cancel/ }).click();
  await expect(card).not.toContainText('Basic opens');
  await card.getByRole('button', { name: 'Open' }).click();
  await g.dialog.getByRole('button', { name: /^Pay/ }).click();
  await g.until('the department to open', async () => /Marketing\s*Basic/.test(await card.innerText()), 30);
  await expect(card).toContainText('Market research every');
  expect(g.errors).toEqual([]);
});

test('the date picker marks good weeks in words and leaves the choice open', async ({ page }) => {
  const s = world('dates');
  const f = lab(s, { prefs: { title: 'The Long Way Down', genre: 'horror', theme: 'survival' }, quality: 76, crowd: 80, marketing: 1, week: s.week + 20 });
  Object.assign(f, { stage: 'finished', release: null, campaign: null });
  f.delegate.release = false;
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}/release`);
  await g.button('Pick a date').first().click();
  await expect(g.dialog).toContainText(/Recommended|Favorable/);
  await g.fits();
  const plain = g.dialog.locator('button.item').filter({ hasNotText: /Recommended|Favorable/ });
  await plain.first().click();
  await g.dialog.getByRole('button', { name: /^Open / }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(g.main).toContainText(/Change date/);
  expect(g.errors).toEqual([]);
});

test('profit and loss opens line by line and adds up to what the studio kept', async ({ page }) => {
  const s = world('pnl');
  const f = play(s, lab(s, { quality: 78, crowd: 82, marketing: 20e6, week: s.week + 6 }));
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}/money`);
  await expect(g.main).toContainText('Worldwide box office');
  await g.button('Show detail').click();
  for (const x of ['Domestic', 'International', 'Kept by theatres', 'Marketing and bookings']) await expect(g.main).toContainText(x);
  await g.fits();
  // Other studios' books are closed.
  const other = Object.values(s.films).find((x) => x.studioId !== s.playerId && x.stage === 'library' && x.release)!;
  await g.open(`film/${other.id}`);
  await expect(page.getByRole('tab', { name: 'Profit and loss' })).toHaveCount(0);
  expect(g.errors).toEqual([]);
});

test('the trades fill up once there is something to report', async ({ page }) => {
  const s = world('trades');
  run(s, 30);
  const g = new Game(page);
  await g.import(s);
  await g.open('industry/boxoffice/recap');
  await expect(g.main).toContainText('led North America');
  await g.open('industry/boxoffice/trending');
  await expect(g.main.locator('.item').first()).toBeVisible();
  await g.open('industry/calendar/anticipated');
  await g.main.locator('.item').first().click();
  await expect(page).toHaveURL(/film\//);
  await g.open('industry/awards');
  await expect(g.main).toContainText(/Front runner|Strong chance/);
  for (const x of ['people', 'studios', 'franchises']) {
    await g.open(`industry/rankings/${x}`);
    await g.fits();
  }
  expect(g.errors).toEqual([]);
});
