import { expect, test } from '@playwright/test';
import * as cmd from '../src/engine/commands';
import { player } from '../src/engine/core';
import { goDigital } from '../src/engine/systems/ai';
import { foundFranchise } from '../src/engine/systems/franchise';
import { stepFeats } from '../src/engine/systems/feats';
import { lab, must, play, run, success, world } from '../tests/helpers';
import { Game } from './game';

test('a first film from a starter idea, made with a team, reaches the end in a few dozen presses', async ({ page }) => {
  const g = new Game(page);
  await g.found('starter', { tour: true });
  let presses = 0;
  // Theatres once. If none will have it, the next certain offer is taken.
  let asked = 0;
  let left = false;
  const press = async (l: ReturnType<Game['button']>) => {
    await l.click();
    presses++;
    await g.settled();
  };
  const coach = page.getByRole('region', { name: 'Tutorial' });
  await g.open('new');
  await press(g.button(/^A small/));
  await press(page.locator('.starters .pick').first());
  await expect(page.getByLabel('Title', { exact: true })).not.toHaveValue('');
  await g.fits();
  await press(g.main.locator('[data-tour="hiring"]').getByRole('button', { name: 'Delegate' }));
  await expect(g.main).toContainText('You can change it at any point');
  await press(g.button('Add to the slate'));
  for (let i = 0; i < 90 && !(await coach.innerText().catch(() => '')).includes('whole business'); i++) {
    if (await page.getByRole('dialog').count()) {
      const commit = g.dialog.getByRole('button', { name: /^Greenlight/ });
      if (await commit.count()) await press(commit.last());
      else await g.clear((t) => { presses += 2; return /nowhere to open/.test(t) ? (asked++ ? 'Sell to' : undefined) : undefined; });
      continue;
    }
    // The way out can be left to the team as well. That choice is one line until it is opened.
    if (!left && (await coach.innerText()).includes('Find its way') && await g.button('Change who decides').count()) {
      left = true;
      await press(g.button('Change who decides').first());
      await press(page.locator('.handoff').getByRole('button', { name: 'Recommend', pressed: false }).first());
      continue;
    }
    const lit = page.locator('.coached[data-tour="needs"]').filter({ visible: true }).first();
    if (await lit.count()) { await press(lit); continue; }
    const mine = page.locator('[data-tour="greenlight"]').filter({ visible: true }).first();
    const on = coach.getByRole('button', { name: /^(Keep|Skip the test|Follow the money)/ });
    if (await on.count()) await press(on.first());
    else if ((await mine.count()) && (await mine.isEnabled())) await press(mine);
    else if (await g.button('Take me there').count()) await press(g.button('Take me there').first());
    // The film's own button names what comes next, and moves time when that is all there is to do.
    else if (await page.locator('main [data-tour="skip"]').filter({ visible: true }).count()) await press(page.locator('main [data-tour="skip"]').filter({ visible: true }).first());
    else if (await g.button('Answer it').count()) await press(g.button('Answer it').first());
    // Otherwise the tutorial has lit the control it means.
    else await press(page.locator('.coached').filter({ visible: true }).first());
  }
  await expect(coach).toContainText('That is the whole business');
  test.info().annotations.push({ type: 'presses', description: String(presses) });
  expect(presses).toBeLessThan(60);
  expect(g.errors).toEqual([]);
});

test('every choice about a story is still there, one press away, and survives being opened and shut', async ({ page }) => {
  const g = new Game(page);
  await g.found('details');
  await g.concept('Comedy', 'Two Left Shoes');
  await expect(page.getByLabel('Second genre')).toHaveCount(0);
  const details = g.button(/^Story details/);
  await details.click();
  for (const label of ['Second genre', 'Second theme', 'Rating', 'Format', 'Story structure', 'Running time']) await expect(page.getByLabel(label, { exact: true }).first()).toBeVisible();
  await page.getByLabel('Second genre', { exact: true }).selectOption({ label: 'Musical' });
  await details.click();
  await expect(details).toContainText('with musical');
  await g.button(/^Where the money goes/).click();
  await expect(page.getByLabel(/How to divide it/)).toBeVisible();
  await g.button(/^Characters and relationships/).click();
  await expect(g.button('Add a character')).toBeVisible();
  await g.money('Production budget', '2,345,678');
  await g.fits();
  await g.button('Add to the slate').click();
  await expect(page.getByRole('heading', { name: 'Two Left Shoes', level: 1 })).toBeVisible();
  await g.tab('Overview');
  // Told what it could make, never a season it cannot.
  await expect(g.main).toContainText(/From about \w+/);
  expect(g.errors).toEqual([]);
});

test('two openings on one Friday are two results, and eight weeks in one press still tells both', async ({ page }) => {
  const s = world('test');
  lab(s, { prefs: { title: 'The Loud One' }, marketing: 40e6, week: s.week + 5, quality: 84, crowd: 86, critics: 92 });
  lab(s, { prefs: { title: 'The Quiet One' }, marketing: 2e6, week: s.week + 5, quality: 42, crowd: 40, critics: 12 });
  const g = new Game(page);
  await g.import(s);
  // Read where the player is. On the studio page the recap says it instead.
  await g.open('library');
  await g.button('How many weeks').first().click();
  await page.getByRole('menuitem', { name: /^8 weeks/ }).click();
  await g.settled();
  // Anything that stops it is answered, and the rest of the weeks are run.
  for (let i = 0; i < 8 && !/The Loud One/.test((await g.news.count()) ? await g.news.innerText() : ''); i++) { await g.clear(); await g.button('Next week').first().click(); await g.settled(); }
  const strip = await g.news.innerText();
  for (const x of ['The Loud One', 'The Quiet One']) expect(strip).toContain(x);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await g.open('studio');
  const recap = g.main.locator('.recap');
  for (const x of ['The Loud One', 'The Quiet One']) await expect(recap).toContainText(x);
  await expect(recap).toContainText('Tickets sold, worldwide');
  await g.fits();
  expect(g.errors).toEqual([]);
});

test('a film sold to a service is announced without a box office it never had', async ({ page }) => {
  const s = world('test');
  const f = lab(s, { prefs: { title: 'Straight Home' }, marketing: 1e6, week: s.week + 9, quality: 60 });
  Object.assign(f, { stage: 'finished', release: null, campaign: null });
  goDigital(s, f);
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}`);
  await expect(g.main).not.toContainText('Opening weekend');
  expect(g.errors).toEqual([]);
});

test('milestones are kept in the history once each, and a reload does not repeat them', async ({ page }) => {
  const s = world('test');
  success(s);
  expect(stepFeats(s)).toEqual([]);
  const told = s.feats!.find((x) => x.key === 'profit')!;
  expect(told).toBeTruthy();
  const g = new Game(page);
  await g.import(s);
  await g.open('studio/history');
  await expect(g.main.locator('.timeline').getByText(told.text)).toHaveCount(1);
  await page.waitForTimeout(4500);
  await page.reload();
  await g.button(/^Continue/).first().click();
  await g.clear();
  await g.open('studio/history');
  await expect(g.main.locator('.timeline').getByText(told.text)).toHaveCount(1);
  expect(g.errors).toEqual([]);
});

test('someone signed for a series comes back in their part at the price agreed, after a reload too', async ({ page }) => {
  const s = world('test');
  const f = play(s, lab(s, { prefs: { title: 'Nine Doors' }, marketing: 40e6, week: s.week + 9, quality: 82, critics: 88 }));
  const fr = foundFranchise(s, f);
  Object.assign(player(s), { prestige: 90, commercial: 90, cash: 9e7 });
  const part = fr.characters.find((c) => c.actorId !== null)!;
  must(cmd.signAgreement(s, part.actorId!, 'multi', 3, 1.4, { franchiseId: fr.id, role: part.id, years: 6 }));
  const next = must(cmd.createProject(s, must(cmd.draftFranchiseFilm(s, fr.id, 'sequel')), 30e6));
  next.script = { ...next.script, drafts: 1, quality: 72 };
  next.stage = 'packaging';
  const [due] = cmd.promisedTo(s, next);
  expect(due!.problem).toBeNull();
  const g = new Game(page);
  await g.import(s);
  await g.open(`person/${part.actorId}`);
  await expect(g.main).toContainText(fr.name);
  await page.waitForTimeout(4500);
  await page.reload();
  await g.button(/^Continue/).first().click();
  await g.open(`film/${next.id}/cast`);
  await expect(g.main).toContainText('Signed for this series');
  await g.fits();
  await g.button('Bring back').first().click();
  await g.settled();
  await expect(g.button('Bring back')).toHaveCount(0);
  expect(g.errors).toEqual([]);
});

test('past films can be compared by size, with real scores and labelled estimates', async ({ page }) => {
  const s = world('test');
  s.departments.marketing.level = 5;
  run(s, 1);
  const g = new Game(page);
  await g.import(s);
  await g.open('industry/market/horror');
  await expect(g.main).toContainText('Actual box office and scores');
  const rows = page.getByRole('region', { name: 'Past films' }).getByRole('row');
  const all = await rows.count();
  await page.getByLabel('Budget', { exact: true }).selectOption({ label: 'Under $15M' });
  await g.settled();
  expect(await rows.count()).toBeGreaterThan(1);
  expect(await rows.count()).toBeLessThanOrEqual(all);
  expect(await g.text()).not.toMatch(/predicted|forecast|expected (gross|return)|ROI/i);
  await g.fits();
  expect(g.errors).toEqual([]);
});
