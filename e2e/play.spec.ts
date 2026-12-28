import { expect, test } from '@playwright/test';
import { encode } from '../src/persistence/codec';
import { lab, run, world } from '../tests/helpers';
import { Game } from './game';

test('first film by hand: created, cast, shot, reviewed, self-released, run and banked, then saved and reopened', async ({ page }) => {
  const g = new Game(page);
  await g.found('alpha');

  await test.step('shape an original film and its characters', async () => {
    await g.concept('Horror', 'The Quiet Tenant');
    await page.getByLabel('Theme', { exact: true }).selectOption({ label: 'Supernatural' });
    await g.main.locator('button.item').first().click();
    await g.dialog.getByLabel('Name').fill('Wren Okafor');
    await g.dialog.getByRole('button', { name: 'Done' }).click();
    await expect(g.main).toContainText('Wren Okafor');
    await g.fits();
    await g.button('Add to the slate').click();
    await expect(page.getByRole('heading', { name: 'The Quiet Tenant' })).toBeVisible();
  });

  const writer = await test.step('hire a writer', () => g.sign(g.button('Find a writer').first()));
  await g.until('a finished screenplay', g.stage(3), 25);
  await g.tab('Cast');
  await g.fits();

  const director = await test.step('negotiate with a director: a low offer is refused and costs more', async () => {
    await g.button('Hire').click();
    await g.dialog.locator('.item').first().click();
    const name = await g.dialog.getByRole('heading').first().innerText();
    const slider = g.dialog.getByLabel('Your offer');
    await slider.focus();
    await page.keyboard.press('Home');
    await g.dialog.getByRole('button', { name: /^Offer/ }).click();
    await expect(g.dialog).toContainText('Refused');
    await expect(g.dialog).toContainText('2 offers left');
    await g.dialog.getByRole('button', { name: 'Match the ask' }).click();
    await g.dialog.getByRole('button', { name: /^Offer/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    return name;
  });

  await test.step('cast every role', async () => {
    for (let i = 0; i < 9 && (await g.button('Cast').count()); i++) await g.sign(g.button('Cast').first());
    await expect(g.button('Cast')).toHaveCount(0);
    await expect(g.main).toContainText('Ready to greenlight');
  });

  await test.step('budget and greenlight', async () => {
    await g.tab('Budget and dates');
    await g.button('Lean').click();
    await expect(g.main).toContainText('Tight');
    await g.button('Standard').click();
    await g.fits();
    await g.greenlight();
  });

  await test.step('production through to reviews', async () => {
    await g.tab('Overview');
    const seen = await g.until('reviews', async () => (await g.text()).includes('CriticWire'), 80);
    expect(seen.some((x) => x.includes('The reviews are in'))).toBe(true);
  });

  await test.step('release it independently', async () => {
    await g.tab('Release');
    await g.button('Pick a date').click();
    await g.dialog.locator('.item').nth(6).click();
    await g.button('North America').click();
    await g.button(/^Plan a campaign from/).click();
    await g.button('Channels and regions').click();
    await expect(page.getByLabel('Social media')).toBeVisible();
    await g.fits();
    await g.button(/^Ask circuits/).click();
    // A film nobody has heard of is turned down flat until the campaign is worth something.
    for (let i = 0; i < 8 && (await g.button(/^Ask again/).count()); i++) {
      await expect(g.main).toContainText('A bigger campaign');
      await page.getByLabel('Your spend').focus();
      for (let k = 0; k < 4; k++) await page.keyboard.press('PageUp');
      await g.button(/^Ask again/).click();
    }
    await g.button('Make a counteroffer').click();
    await g.button('Send counteroffer').click();
    if (await g.main.getByText('No deal').count()) {
      // They walked. Another date brings them back.
      await g.button('Change date').click();
      await g.dialog.locator('.item').nth(9).click();
      await g.button(/^Ask circuits/).click();
    }
    await g.main.locator('article').filter({ hasText: 'Guaranteed run' }).getByRole('button', { name: 'Accept' }).click();
    await expect(g.main).toContainText('Booked');
    await g.button('Confirm the release').click();
    await expect(g.main).toContainText('step 8 of 10');
  });

  await test.step('opening, run and money', async () => {
    await g.tab('Overview');
    const seen = await g.until('the end of the run', async () => !(await g.text()).includes('of 10') && !!(await page.getByRole('link', { name: 'Library' }).filter({ visible: true }).first().getAttribute('aria-current')), 40);
    expect(seen.some((x) => x.includes('Opening results') && x.includes('Domestic opening day'))).toBe(true);
    await expect(g.main).toContainText('FilmIndex');
    await expect(g.main).toContainText('Framebook');
    await g.tab('Box office');
    await expect(g.main).toContainText('Week by week');
    await g.fits();
    await g.tab('Money');
    await expect(g.main).toContainText('Profit so far');
    await g.fits();
  });

  await test.step('the people involved remember it', async () => {
    await g.tab('Overview');
    await page.getByRole('link', { name: new RegExp(director) }).first().click();
    await expect(page.getByRole('heading', { name: director })).toBeVisible();
    await expect(g.main).toContainText('The Quiet Tenant');
    await g.open('library/mine');
    await expect(g.main).toContainText('The Quiet Tenant');
    expect(writer).not.toBe(director);
  });

  await test.step('save, reload and pick up in the same week', async () => {
    await g.open('settings');
    await page.getByLabel('Name this save').fill('After the first film');
    await g.button('Save game').click();
    await expect(g.main).toContainText('After the first film');
    await g.open('finances');
    const cash = await g.main.locator('dl, .facts').first().innerText();
    await page.reload();
    await g.button('Continue Low Tide Pictures').click();
    await g.open('finances');
    expect(await g.main.locator('dl, .facts').first().innerText()).toBe(cash);
    await g.open('library/mine');
    await expect(g.main).toContainText('The Quiet Tenant');
  });
  expect(g.errors).toEqual([]);
});

test('second route: delegated casting, a negotiated distribution deal, and a full theatrical run', async ({ page }) => {
  const g = new Game(page);
  await g.found('hotel', { rich: true, name: 'Harbor Nine' });
  await g.concept('Thriller', 'Quiet Arrangements', 'Moderate');
  await g.button('Add to the slate').click();
  await g.sign(g.button('Find a writer').first());
  await g.until('a finished screenplay', g.stage(3), 25);

  await test.step('the casting team fills every job within the budget it was given', async () => {
    await g.tab('Cast');
    await page.getByLabel('Let my team cast this film').check();
    await page.getByLabel('Talent budget').focus();
    await page.keyboard.press('End');
    await g.until('a full cast', async () => (await g.text()).includes('Every job is filled'), 20);
  });
  await g.greenlight();
  await g.tab('Overview');
  await g.until('reviews', async () => (await g.text()).includes('CriticWire'), 90);

  await test.step('compare offers, counter one, sign one', async () => {
    await g.tab('Release');
    await expect(g.button('Accept').first()).toBeVisible();
    await g.button('Negotiate').first().click();
    await g.dialog.getByLabel('Their fee').focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft');
    await g.dialog.getByRole('button', { name: 'Send counteroffer' }).click();
    await g.fits();
    await g.button('Accept').first().click();
    await g.dialog.getByRole('button', { name: 'Sign' }).click();
    await expect(g.main).toContainText('Signed deals');
  });
  await test.step('date it', async () => {
    const pick = g.button('Pick a date');
    if (await pick.count()) {
      await pick.click();
      await g.dialog.locator('.item').filter({ hasText: 'Strong' }).first().click();
      await g.button('Confirm the release').click();
    }
    await g.tab('Overview');
  });
  await g.until('an opening', async () => / opened /.test(await g.text()), 90);
  await g.tab('Box office');
  await g.until('several weeks in theatres', async () => (await g.main.getByRole('region', { name: 'Weekly results' }).locator('tbody tr').count()) >= 3, 8);
  await g.tab('Money');
  await expect(g.main).toContainText('Marketing recovered');
  await g.fits();
  expect(g.errors).toEqual([]);
});

test('a star with a clash can be waited for by moving the shoot', async ({ page }) => {
  const g = new Game(page);
  await g.found('kilo', { rich: true });
  await g.concept('Drama', 'Borrowed Weather', 'Moderate');
  await g.button('Add to the slate').click();
  await g.sign(g.button('Find a writer').first());
  await g.until('a finished screenplay', g.stage(3), 25);
  await g.tab('Cast');
  const shooting = async () => /Shooting (.+) to/.exec(await g.text())![1];
  const before = await shooting();
  await g.button('Cast').first().click();
  // The list opens on people who are free and willing. Clear that to see everyone.
  await g.dialog.getByRole('button', { name: /^Filter/ }).click();
  await g.dialog.getByRole('button', { name: /Clear|Reset/ }).click();
  await g.dialog.getByRole('button', { name: /^Show \d/ }).click();
  await g.dialog.getByLabel('Sort by').selectOption('fame');
  const busy = g.dialog.locator('.item').filter({ hasText: 'Busy until' });
  await busy.first().click();
  await expect(g.dialog).toContainText('They are next free for that long from');
  await expect(g.dialog.getByRole('button', { name: /^Offer/ })).toHaveCount(0);
  await g.dialog.getByRole('button', { name: /^Move the shoot to/ }).click();
  await expect(g.dialog).not.toContainText('They are next free');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await shooting()).not.toBe(before);
  expect(g.errors).toEqual([]);
});

test('circuits ask to extend a hit, and the player bargains for more', async ({ page }) => {
  // The engine plays up to the moment, then the game opens the save like any other import.
  const s = world('hold');
  const f = lab(s, { quality: 82, crowd: 84, marketing: 25e6, week: s.week + 14, regions: [0] });
  f.delegate.release = false;
  for (let i = 0; i < 30 && !s.decisions.some((d) => d.kind === 'extension'); i++) run(s, 1);
  const g = new Game(page);
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({ name: 'hit.save', mimeType: 'application/octet-stream', buffer: Buffer.from(await encode(s)) });
  await g.button(/^1 decision/).first().click();
  await expect(g.dialog).toContainText('North America wants more of');
  await g.dialog.getByRole('button', { name: 'Make a counteroffer' }).click();
  await g.dialog.getByLabel('Your share of the gross').focus();
  await page.keyboard.press('ArrowLeft');
  await g.dialog.getByRole('button', { name: 'Send counteroffer' }).click();
  await g.fits();
  if (await g.dialog.locator('.pick').count()) await g.dialog.locator('.pick').first().click();
  await g.clear();
  await g.button('Next week').first().click();
  await g.clear();
  await g.open(`film/${f.id}/results`);
  await expect(g.main).toContainText('Theatre commitments');
  expect(g.errors).toEqual([]);
});
