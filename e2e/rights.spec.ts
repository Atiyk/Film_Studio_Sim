import { expect, test } from '@playwright/test';
import type { GameState } from '../src/engine/types';
import { act, POLICIES } from '../src/sim/bot';
import { lab, play, run, world } from '../tests/helpers';
import { Game } from './game';

const cashIn = (s: GameState, x: number) => { s.studios[s.playerId]!.cash = x; };

test('buying a finished script and the rights to a book', async ({ page }) => {
  const s = world('rights');
  cashIn(s, 60e6);
  const on = (kinds: string[]) => s.propertyOffers.find((o) => o.status === 'open' && kinds.includes(s.properties[o.propertyId]!.kind));
  for (let i = 0; i < 80 && !(on(['screenplay', 'turnaround']) && on(['book', 'graphic', 'remake', 'pitch'])); i++) run(s, 1);
  const script = s.properties[on(['screenplay', 'turnaround'])!.propertyId]!;
  const book = s.properties[on(['book', 'graphic', 'remake', 'pitch'])!.propertyId]!;
  const g = new Game(page);
  await g.import(s);
  await g.open('projects/incoming');
  await g.main.getByRole('button').filter({ hasText: script.title }).first().click();
  await g.fits();
  await g.dialog.getByRole('button', { name: /^Buy for/ }).click();
  // The script is written, so the film is ready to cast.
  await expect(page.getByRole('heading', { level: 1 })).toContainText(script.title);
  await expect(g.main).toContainText('Casting');
  await g.open('projects/incoming');
  await g.main.getByRole('button').filter({ hasText: book.title }).first().click();
  await g.dialog.getByRole('button', { name: /^Option for/ }).click();
  await expect(g.main).toContainText('Options you hold');
  await g.button(/^Buy for/).first().click();
  // A book still needs somebody to write the film.
  await expect(page.getByRole('heading', { level: 1 })).toContainText(book.title);
  await expect(g.button(/Find a writer|Hire a writer/).first()).toBeVisible();
  await g.open('studio/cash');
  await expect(g.main).toContainText(book.title);
  expect(g.errors).toEqual([]);
});

test('a franchise shows where it stands, a lead signs for two more, and a spin-off gets going', async ({ page }) => {
  const s = world('series');
  const f = play(s, lab(s, { prefs: { title: 'Lantern House', genre: 'horror', theme: 'supernatural' }, quality: 80, crowd: 86, marketing: 30e6, week: s.week + 6 }));
  cashIn(s, 80e6);
  const star = s.talent[f.characters.find((c) => c.importance === 'lead')!.actorId!]!;
  Object.assign(star, { retired: null, pact: null, fame: 20 });
  s.relations[`${Math.min(star.id, s.playerId)}|${Math.max(star.id, s.playerId)}`] = { v: 60, n: 1, w: s.week } as never;
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}`);
  await page.getByRole('tab', { name: 'Overview' }).click();
  await g.button('Create a sequel').click();
  await g.dialog.getByRole('button', { name: /Start/ }).last().click();
  await expect(page).toHaveURL(/new\//);
  await g.open('library/series');
  await page.getByRole('link', { name: /Lantern House/ }).first().click();
  for (const x of ['The next film', 'Audience', 'Steady interest', 'Roadmap']) await expect(g.main).toContainText(x);
  const series = page.url().split('#/')[1]!;

  await g.open(`person/${star.id}`);
  await g.button('Offer an agreement').click();
  await g.dialog.getByText('Multi-picture', { exact: true }).click();
  await g.dialog.getByLabel('What the films are').selectOption({ label: 'Lantern House films only' });
  await expect(g.dialog).toContainText('Their fees');
  await g.dialog.getByLabel('Offer more than usual').focus();
  await page.keyboard.press('End');
  await g.fits();
  await g.dialog.getByRole('button', { name: /^Sign/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await g.open(series);
  await expect(g.main).toContainText('Signed to return');
  await expect(g.main).toContainText(star.name);

  await g.button('Plan a chapter').click();
  await g.dialog.getByLabel('Kind of film').selectOption('spinoff');
  await g.dialog.getByLabel('Working title').fill('The Lamplighter');
  await g.dialog.getByRole('button', { name: 'Add to the roadmap' }).click();
  await g.button('Start developing').first().click();
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('The Lamplighter');
  await g.button('Add to the slate').click();
  await g.open(series);
  await expect(g.main).toContainText('In the works');
  await expect(g.main).toContainText('Spin-off');
  expect(g.errors).toEqual([]);
});

test('a career of many years opens, advances, saves and comes back', async ({ page }) => {
  test.setTimeout(240_000);
  const s = world('long');
  const plan = POLICIES.find((p) => p.name === 'Diversified indie')!;
  while (s.week < 52 * 12) {
    act(s, plan);
    run(s, 1);
  }
  const g = new Game(page);
  await g.import(s);
  const when = async () => /[A-Z][a-z]{2} \d+, Year \d+/.exec(await page.locator('.timebar, .deskbar').filter({ visible: true }).first().innerText())![0];
  const before = await when();
  // The game saves itself at least every four weeks.
  let last = before;
  let weeks = 0;
  await g.until('four more weeks', async () => {
    const now = await when();
    if (now !== last) weeks++;
    last = now;
    return weeks >= 4;
  }, 12);
  // Every past year has its yearbook, and none of them is from before the game began.
  await g.open('industry/yearbook');
  const years = await page.getByLabel('Yearbook').locator('option').allInnerTexts();
  expect(new Set(years).size).toBe(years.length);
  expect(years.length).toBeGreaterThanOrEqual(11);
  await g.open('studio/cash');
  await expect(g.main).toContainText('Cash in the bank');
  await g.fits();
  // A pause is enough for the week to be on disk, however long the career.
  await page.waitForTimeout(12_000);
  const after = await when();
  await page.reload();
  await page.getByRole('button', { name: /Continue|Low Tide|Test|Studio/ }).first().click().catch(() => undefined);
  await expect(g.button('Next week').first()).toBeVisible({ timeout: 40_000 });
  expect(await when()).toBe(after);
  expect(g.errors).toEqual([]);
});
