import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { player } from '../src/engine/core';
import { askDispute } from '../src/engine/systems/production';
import type { GameState } from '../src/engine/types';
import { decode } from '../src/persistence/codec';
import { lab, world } from '../tests/helpers';
import { Game } from './game';

/** A studio with one film on the floor and one in theatres in two weeks. */
function busy(): GameState {
  const s = world('lab1');
  const shoot = lab(s, { marketing: 0, week: s.week + 40, prefs: { title: 'Long Shoot', genre: 'drama', theme: 'family', scope: 'moderate' } });
  Object.assign(shoot, { stage: 'shooting', weeksLeft: 30, release: null, campaign: null, craft: null, reception: null, screened: null });
  shoot.plan = { ...shoot.plan, start: s.week - 1, shootWeeks: 31 };
  return s;
}

test('weeks are chosen from the keyboard, and a question stops the jump until it is answered', async ({ page }) => {
  const g = new Game(page);
  const s = busy();
  await g.import(s);
  await g.open('projects');
  const more = g.button('How many weeks').first();
  await more.focus();
  await page.keyboard.press('Enter');
  const menu = page.getByRole('menu', { name: 'How many weeks' });
  await expect(menu.getByRole('menuitem')).toHaveCount(5);
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(more).toBeFocused();
  // Two people on the film fall out, and time waits for the player.
  const f = Object.values(s.films).find((x) => x.title === 'Long Shoot')!;
  const cast = f.characters.filter((c) => c.actorId !== null).map((c) => s.talent[c.actorId!]!);
  askDispute(s, f, cast[0]!, cast[1]!);
  await g.import(s);
  await expect(g.main).toContainText('Action required');
  const date = await page.locator('.when:visible').first().innerText();
  await g.button('How many weeks').first().click();
  await page.getByRole('menuitem', { name: /^8 weeks/ }).click();
  await g.settled();
  // Nothing moved. The question is in front of the player instead, and answering it is enough to go on.
  if (!(await (await g.question()).count())) await page.getByRole('button', { name: /Action required|action required|Answer/ }).filter({ visible: true }).first().click();
  expect(await page.locator('.when:visible').first().innerText()).toBe(date);
  await (await g.question()).locator('.pick').first().click();
  if (await page.getByRole('dialog').count()) await g.dialog.getByRole('button', { name: 'Done' }).click();
  await g.settled();
  await expect(g.main).not.toContainText('Action required');
  await g.button('How many weeks').first().click();
  await page.getByRole('menuitem', { name: /^2 weeks/ }).click();
  await g.settled();
  expect(await page.locator('.when:visible').first().innerText()).not.toBe(date);
  expect(g.errors).toEqual([]);
});

test('a studio hands over everything, takes one film back, and both go their own way', async ({ page }) => {
  test.setTimeout(150_000);
  const g = new Game(page);
  await g.rich('hands', 'Two Hands');
  await g.open('studio/team');
  await g.main.getByRole('group', { name: 'Everything' }).getByRole('button', { name: 'Delegate' }).click();
  for (const x of ['Script', 'Director and cast', 'Greenlight', 'Problems on set', 'Campaign', 'Release']) await expect(g.main.getByRole('group', { name: `${x}: who decides` }).getByRole('button', { name: 'Delegate' })).toHaveAttribute('aria-pressed', 'true');
  for (const title of ['Theirs', 'Mine']) {
    await g.concept('Drama', title);
    await g.button('Create film').or(g.button(/^Add to|^Create/)).first().click();
    await g.settled();
    await expect(page.locator('.hero')).toContainText(title);
  }
  // The second film is the player's own from here.
  await g.who();
  await g.button('Who decides what on this film').click();
  await g.dialog.getByRole('group', { name: 'Everything' }).getByRole('button', { name: 'Manual' }).click();
  await g.dialog.getByRole('button', { name: 'Done' }).click();
  await expect(g.main).toContainText('Hire a writer');
  const mine = page.url();
  // A distributor may want the film for a date half a year away.
  for (let i = 0; i < 9; i++) {
    await g.button('How many weeks').first().click();
    await page.getByRole('menuitem', { name: /^8 weeks/ }).click();
    await g.settled();
    await g.clear((t) => (/plan for/.test(t) ? 'Approve' : undefined));
  }
  await expect(async () => expect(page.url()).toBe(mine)).toPass();
  await expect(g.main).toContainText('Hire a writer');
  // Theirs went all the way, whichever way out the team took.
  await g.open('library');
  await expect(g.main).toContainText('Theirs');
  await g.open('projects');
  await expect(g.main).not.toContainText('Your team is looking for a writer');
  await g.button(/^Inbox/).first().click();
  await expect(g.dialog).toContainText('to write Theirs');
  await expect(g.dialog).not.toContainText('to write Mine');
  expect(g.errors).toEqual([]);
});

test('a film can begin with a director, who answers for themselves', async ({ page }) => {
  const g = new Game(page);
  const s = world('director');
  const d = Object.values(s.talent).filter((t) => t.kind === 'director' && t.retired === null).sort((a, b) => a.fame - b.fame)[3]!;
  await g.import(s);
  await g.open(`person/${d.id}`);
  await g.main.getByRole('link', { name: /^Develop a film with/ }).click();
  await g.settled();
  await g.button(/^Your own/).click();
  await g.button('Drama').click();
  await g.button('Generate a concept').click();
  await g.button('Create film').or(g.button(/^Add to|^Create/)).first().click();
  await expect(page.getByText(new RegExp(`${d.name} is (interested in directing it|not interested in this one)`)).first()).toBeVisible();
  // Nothing was signed or paid by asking.
  await expect(g.main).toContainText('Hire a writer');
  expect(g.errors).toEqual([]);
});

test('a career from version 0.11 opens, plays on, and its old film says what was never written down', async ({ page }) => {
  const g = new Game(page);
  const s = await decode(new Uint8Array(readFileSync('tests/fixtures/save-v12.atl')));
  const cash = player(s).cash;
  const old = Object.values(s.films).find((f) => f.studioId === s.playerId && f.release && f.release.weeks.length)!;
  await g.import(s);
  await expect(page.locator('.coach')).toHaveCount(0);
  await g.open(`film/${old.id}/overview`);
  await expect(g.main).toContainText('On screen together');
  await expect(g.main).toContainText('Not recorded for this film');
  await g.open('library');
  await expect(g.main).toContainText(old.title);
  expect(player(s).cash).toBe(cash);
  await g.button('How many weeks').first().click();
  await page.getByRole('menuitem', { name: /^4 weeks/ }).click();
  await g.settled();
  await g.clear();
  const week = await page.locator('.when:visible').first().innerText();
  await g.reopen();
  expect(await page.locator('.when:visible').first().innerText()).toBe(week);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(g.errors).toEqual([]);
});
