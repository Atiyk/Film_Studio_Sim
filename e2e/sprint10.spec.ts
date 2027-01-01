import { expect, type Page, test } from '@playwright/test';
import { player, rngFor } from '../src/engine/core';
import * as cmd from '../src/engine/commands';
import { advanceWeek } from '../src/engine/game';
import { bidsFor } from '../src/engine/systems/distribution';
import type { Film, GameState } from '../src/engine/types';
import { copy, lab, must, world } from '../tests/helpers';
import { Game } from './game';

const SIZES = [{ width: 1024, height: 768 }, { width: 1440, height: 900 }, { width: 375, height: 812 }];

/** A finished film that critics have seen and nobody has bought. */
function finished(s: GameState): Film {
  const f = lab(s, { marketing: 1e6, week: s.week + 20, quality: 80, crowd: 80, critics: 84, prefs: { title: 'Paper Boats', genre: 'drama', theme: 'family', scope: 'contained' } });
  Object.assign(f, { stage: 'finished', release: null, campaign: null, screened: s.week });
  f.delegate.release = false;
  return f;
}
/** What the guide covers, and whether the control it points at can be pressed where it stands. */
const overlap = (page: Page) => page.evaluate(() => {
  const box = [...document.querySelectorAll<HTMLElement>('.coach')].find((x) => getComputedStyle(x).display !== 'none');
  const lit = document.querySelector<HTMLElement>('.coached');
  if (!box) return null;
  const a = box.getBoundingClientRect();
  const over = (e: Element) => { const b = e.getBoundingClientRect(); return b.width > 0 && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1; };
  const h = lit?.getBoundingClientRect();
  const hit = h && h.height < innerHeight * 0.5 ? document.elementFromPoint(h.left + h.width / 2, h.top + h.height / 2) : null;
  return {
    tall: a.height / innerHeight,
    target: !!lit && over(lit),
    // With the page at the top, nothing in it may start under the guide.
    under: scrollY === 0 && !box.closest('.sheet') ? [...document.querySelectorAll('main :is(h1,h2,button,a,input)')].filter((e) => !box.contains(e) && over(e)).length : 0,
    reach: !hit || lit!.contains(hit) || hit.contains(lit),
  };
});

test('the guide stands clear of the page and of what it points at, at every size', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'sets its own sizes');
  test.setTimeout(150_000);
  const g = new Game(page);
  await g.found('guided', { tour: true });
  const check = async (where: string) => {
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await expect(async () => {
        const x = await overlap(page);
        expect(x, `${where} at ${size.width}`).not.toBeNull();
        expect(x!.target, `${where} at ${size.width}: over its target`).toBe(false);
        expect(x!.under, `${where} at ${size.width}: over the page`).toBe(0);
        expect(x!.reach, `${where} at ${size.width}: target is covered`).toBe(true);
        expect(x!.tall, `${where} at ${size.width}: too tall`).toBeLessThan(0.3);
      }).toPass({ timeout: 6000 });
      await g.fits();
    }
  };
  await check('the studio');
  await page.evaluate(() => { location.hash = '#/new'; });
  await check('a new film');
  await g.button(/^A small/).click();
  await check('small films');
  await page.locator('.starters .pick').first().click();
  await check('the idea');
  await g.button('Add to the slate').click();
  await check('a writer');
  await g.button('Find a writer').first().click();
  await check('names');
  await g.dialog.locator('.item').first().click();
  await check('an offer');
  await g.dialog.getByRole('button', { name: /^Offer/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await check('writing');
  // It folds away to one line and comes back.
  await g.button('Make the tutorial smaller').click();
  await expect(g.button('Show the guide')).toBeVisible();
  await g.button('Show the guide').click();
  await check('back again');
  expect(g.errors).toEqual([]);
});

test('ways out stand side by side, with what is certain and what it takes to break even', async ({ page }) => {
  const s = world('lab1');
  const f = finished(s);
  s.distributionOffers = bidsFor(s, f, rngFor(s, 'offers'));
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}/release`);
  await expect(page.getByRole('heading', { name: 'How should Paper Boats reach people?' })).toBeVisible();
  const ways = page.locator('.way');
  await expect(ways).toHaveCount(3);
  for (let i = 0; i < 3; i++) await expect(ways.nth(i)).toContainText(/profit, certain today|short today|wants it today|is bidding|no money/);
  await expect(ways.last()).toContainText('It pays for itself at about');
  await g.fits();
  await ways.last().getByRole('button', { name: 'Plan it' }).click();
  await expect(g.button('Pick a date')).toBeVisible();
  await ways.nth(1).getByRole('button', { name: 'See the deal' }).click();
  await expect(g.dialog).toContainText('Their fee');
  await g.dialog.getByRole('button', { name: /^Accept/ }).click();
  await g.dialog.getByRole('button', { name: 'Sign' }).click();
  await expect(g.main).toContainText('Signed deals');
  expect(g.errors).toEqual([]);
});

test('a greenlight gets its moment, and a player can turn moments off', async ({ page }) => {
  const g = new Game(page);
  const make = async () => {
    const s = world('lab1');
    player(s).cash = 80e6;
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'drama', theme: 'family', scope: 'contained', title: 'Paper Boats' }), 4e6));
    must(cmd.setDelegation(s, f.id, { writing: true, casting: true }));
    // A team gets it ready, as far as a greenlight that would be accepted.
    for (let i = 0; i < 60; i++) {
      for (const d of [...s.decisions]) cmd.decide(s, d.id, d.fallback);
      if (f.stage === 'packaging') {
        if (f.plan.start < s.week + f.plan.preWeeks) cmd.setShootDate(s, f.id, s.week + f.plan.preWeeks + 1);
        if (cmd.greenlight(copy(s), f.id).ok) break;
      }
      advanceWeek(s);
    }
    s.openings = [];
    await g.import(s);
    return f;
  };
  const whole = async () => {
    const at = (await g.dialog.boundingBox())!;
    return at.width >= page.viewportSize()!.width - 1 && at.height >= page.viewportSize()!.height - 1;
  };
  const f = await make();
  await g.open(`film/${f.id}/budget`);
  await g.button('Greenlight').first().click();
  // What goes out is set against everything the studio could reach.
  await expect(g.dialog).toContainText('of everything you can reach');
  await expect(g.dialog).toContainText('Who is making it');
  await expect(async () => expect(await whole()).toBe(true)).toPass();
  await g.fits();
  await g.dialog.getByRole('button', { name: 'Cancel' }).click();
  await g.open('settings');
  await page.getByRole('group', { name: 'Big moments' }).getByRole('button', { name: 'In a window' }).click();
  await g.open(`film/${f.id}/budget`);
  await g.button('Greenlight').first().click();
  // The facts stay. Only the size goes.
  await expect(g.dialog).toContainText('of everything you can reach');
  expect(await whole()).toBe(false);
  await g.dialog.getByRole('button', { name: 'Greenlight' }).click();
  await expect(g.main).toContainText('Pre-production');
  expect(g.errors).toEqual([]);
});

test('the studio opens on its paper: one lead, and every call has a button', async ({ page }) => {
  const s = world('lab1');
  const f = finished(s);
  s.distributionOffers = bidsFor(s, f, rngFor(s, 'offers'));
  const g = new Game(page);
  await g.import(s);
  await g.open('studio');
  const front = page.locator('.front.home');
  await expect(front).toBeVisible();
  await expect(front.getByRole('heading', { level: 2 }).first()).not.toHaveText('');
  const calls = front.locator('.call');
  expect(await calls.count()).toBeGreaterThan(0);
  for (const to of await calls.evaluateAll((l) => l.map((a) => a.getAttribute('href')))) expect(to).toMatch(/^#\/\w/);
  expect(await g.text()).not.toMatch(/undefined|NaN|\[object/);
  await g.fits();
  expect(g.errors).toEqual([]);
});

test('the wall moves an opening with the keyboard, and only when it is confirmed', async ({ page, viewport }) => {
  const s = world('lab1');
  const f = finished(s);
  const g = new Game(page);
  await g.import(s);
  await g.open('projects/schedule');
  await expect(g.main).toContainText('Paper Boats');
  await g.fits();
  if (viewport!.width < 900) {
    await page.locator('main button[aria-pressed="false"]').filter({ hasText: /\d/ }).last().click();
  } else {
    const slide = page.getByRole('slider', { name: 'Opening week for Paper Boats' });
    const before = await slide.getAttribute('aria-valuetext');
    await slide.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    expect(await slide.getAttribute('aria-valuetext')).not.toBe(before);
  }
  await g.main.getByRole('button', { name: /^Open \w+ \d+/ }).first().click();
  if (await page.getByRole('dialog').count()) await g.dialog.getByRole('button').last().click();
  await g.settled();
  await g.open(`film/${f.id}/release`);
  await expect(g.button('Change date')).toBeVisible();
  expect(g.errors).toEqual([]);
});
