import { expect, test } from '@playwright/test';
import { player } from '../src/engine/core';
import { allModes } from '../src/engine/systems/authority';
import type { Film, GameState } from '../src/engine/types';
import { lab, world } from '../tests/helpers';
import { Game } from './game';

const unmade = { craft: null, reception: null, screened: null } as const;
function at(s: GameState, title: string, on: Partial<Film>): Film {
  const f = lab(s, { marketing: 0, week: s.week + 40, quality: 74, critics: 80, prefs: { title, genre: 'drama', theme: 'family', scope: 'contained' } });
  Object.assign(f, { release: null, campaign: null, ...on });
  f.modes = allModes('manual');
  if (!s.active.includes(f.id)) s.active.push(f.id);
  player(s).cash = 60e6;
  return f;
}
const slate = () => {
  const s = world('lab1');
  const films = [at(s, 'First Light', { stage: 'packaging', ...unmade, directorId: null }), at(s, 'Second Wind', { stage: 'packaging', ...unmade }), at(s, 'Third Rail', { stage: 'finished' })];
  films[0]!.characters.forEach((c) => { c.actorId = null; delete c.perf; });
  return { s, films };
};

test('old addresses lead to the page that took over', async ({ page }) => {
  const g = new Game(page);
  await g.import(slate().s);
  for (const [from, tab] of [['talent/relationships', 'Relationships'], ['library/awards', 'Awards'], ['library/rankings', 'Rankings'], ['projects/releases', 'Active'], ['finances', 'Cash']] as const) {
    await g.open(from);
    await expect(page.getByRole('tab', { name: new RegExp(`^${tab}`) }), from).toHaveAttribute('aria-selected', 'true');
    await g.fits();
  }
  expect(g.errors).toEqual([]);
});

test('a film is one page: the part it is at stands open, and the next film is one press away', async ({ page, isMobile }) => {
  const { s, films } = slate();
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${films[0]!.id}`);
  await expect(page.locator('main').getByRole('tab')).toHaveCount(0);
  await expect(g.part('Cast')).toHaveAttribute('aria-expanded', 'true');
  await expect(g.part('Script')).toHaveAttribute('aria-expanded', 'false');
  await g.part('Script').click();
  await expect(g.part('Script')).toHaveAttribute('aria-expanded', 'true');
  await expect(g.part('Cast')).toHaveAttribute('aria-expanded', 'true');
  const films_ = page.getByRole('navigation', { name: 'Your films' });
  await films_.getByRole('link', { name: /Second Wind/ }).click();
  await expect(g.main.getByRole('heading', { level: 1 })).toHaveText('Second Wind');
  // It opens on the part that was being read.
  await expect(g.part('Script')).toHaveAttribute('aria-expanded', 'true');
  if (!isMobile) await expect(films_.getByRole('link', { name: /Third Rail/ })).toBeVisible();
  await page.goBack();
  await expect(g.main.getByRole('heading', { level: 1 })).toHaveText('First Light');
  await g.fits();
  expect(g.errors).toEqual([]);
});

test('casting: a part is picked, talks open on their own, and the table moves on to the next open part', async ({ page, isMobile }) => {
  const { s, films } = slate();
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${films[0]!.id}/cast`);
  await g.directorSeat.click();
  const pick = await g.candidates();
  await expect(pick.locator('.item').first()).toBeVisible();
  if (!isMobile) {
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await pick.locator('button.item').first().click();
    await expect(page.getByRole('dialog')).toHaveCount(1);
  }
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const open = await g.roles.count();
  await g.sign(g.directorSeat);
  // The director's place is taken, and every part is still to cast.
  await expect(g.directorSeat).toHaveCount(0);
  await expect(g.roles).toHaveCount(open);
  await g.fits();
  expect(g.errors).toEqual([]);
});

test('320 pixels hold the desk, a film and its cast without scrolling sideways', async ({ page }) => {
  const { s, films } = slate();
  const g = new Game(page);
  await g.import(s);
  for (const width of [320, 768, 1000, 1120]) {
    await page.setViewportSize({ width, height: 800 });
    for (const to of ['studio', 'studio/relationships', `film/${films[0]!.id}/cast`, `film/${films[2]!.id}`]) { await g.open(to); await g.fits(); }
  }
  expect(g.errors).toEqual([]);
});
