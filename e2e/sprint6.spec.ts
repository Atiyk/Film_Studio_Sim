import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import * as cmd from '../src/engine/commands';
import { player, rngFor } from '../src/engine/core';
import { newGame } from '../src/engine/game';
import { bidsFor } from '../src/engine/systems/distribution';
import { foundFranchise } from '../src/engine/systems/franchise';
import type { GameState } from '../src/engine/types';
import { decode } from '../src/persistence/codec';
import { lab, must, play, run, world } from '../tests/helpers';
import { Game } from './game';

/** A real save from version 0.6: two released films, one dated for July 11, one finished with offers waiting. */
const v6 = () => decode(new Uint8Array(readFileSync('tests/fixtures/save-v7.atl')));

test('1a. a first film: priorities before anybody is hired, and the opening shown in the week it opens', async ({ page }) => {
  const g = new Game(page);
  await g.found('gala', { tour: true });
  await g.open('new');
  await g.button(/^A small/).click();
  await page.locator('.starters .pick').first().click();
  await page.locator('[data-tour="hiring"]').getByRole('button', { name: 'Delegate' }).click();
  const looks = page.getByRole('radiogroup', { name: 'What the team should look for' });
  await expect(looks).toBeVisible();
  await looks.getByRole('radio').nth(3).focus();
  await page.keyboard.press('Space');
  await expect(looks.getByRole('radio').nth(3)).toBeChecked();
  await g.fits();
  await g.button('Add to the slate').click();
  const title = await page.locator('.hero h1').innerText();
  const next = page.locator('main').getByRole('region', { name: 'Next' });
  for (let i = 0; i < 60 && !/Opens \w+ \d+/.test(await next.innerText()); i++) {
    if (await page.getByRole('dialog').count()) {
      const go = g.dialog.getByRole('button', { name: /^Greenlight/ });
      if (await go.count()) await go.last().click();
      else await g.clear();
      await g.settled();
      continue;
    }
    const light = g.button('Greenlight').first();
    if (await light.count() && (await light.isEnabled())) await light.click();
    else if (await next.getByRole('button', { name: /^(Advance|Set|Plan|Compare|Finish|Answer|Go|Review|Hire|Cast|Greenlight|Look|Pick)/ }).count()) await next.getByRole('button').first().click();
    else { await g.who(); await next.getByRole('button', { name: 'Recommend' }).first().click(); }
    await g.settled();
  }
  const due = /Opens (\w+ \d+)/.exec(await next.innerText())![1]!;
  // The default button goes to the opening and no further.
  await next.getByRole('button', { name: 'Advance to opening weekend' }).click();
  await g.settled();
  for (let i = 0; i < 6 && !(await page.locator('.hero').innerText().catch(() => '')).includes('opened'); i++) {
    await g.clear();
    await g.settled();
    if (!(await page.locator('.hero').innerText()).includes('opened')) await next.getByRole('button').first().click();
    await g.settled();
  }
  await expect(page.locator('.hero')).toContainText(`opened ${due}`);
  await expect(page.locator('.hero')).toContainText(title);
  await expect(page.locator('main')).toContainText('In theatres');
  expect(g.errors).toEqual([]);
});

test('1b. a save from the last version stops at each opening on the day it happens', async ({ page }) => {
  const s = await v6();
  const f = Object.values(s.films).find((x) => x.title === 'Saltwater')!;
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}`);
  const due = /opens (\w+ \d+)/i.exec(await page.locator('.hero').innerText())![1]!;
  for (let i = 0; i < 8 && !(await page.locator('.hero').innerText()).includes('opened'); i++) {
    const next = g.main.getByRole('region', { name: 'Next' });
    // A territory may be asking for something before then.
    if (await next.getByRole('button', { name: 'Answer it' }).count()) await next.getByRole('button', { name: 'Answer it' }).click();
    else await next.getByRole('button', { name: 'Advance to opening weekend' }).click();
    await g.settled();
    // A question on the way is answered, and the button is pressed again.
    await g.clear();
  }
  await expect(page.locator('.hero')).toContainText(`opened ${due}`);
  await g.tab('Box office');
  // One weekend has been played, and the second has not started.
  await expect(g.main).toContainText('Week 2 begins now');
  await expect(g.main.locator('table').first().locator('tbody tr')).toHaveCount(1);
  await g.reopen();
  expect(g.errors).toEqual([]);
});

/** A finished film with several companies bidding. Set up, not played. */
function offered(): { s: GameState; id: number } {
  const s = world('bids');
  const f = lab(s, { marketing: 1e6, week: s.week + 12, quality: 74, critics: 84, prefs: { title: 'The Extraordinary Disappearance of Marguerite Vandenberg', genre: 'drama', theme: 'family' } });
  Object.assign(f, { stage: 'finished', release: null, campaign: null, screened: s.week });
  f.modes.release = 'manual';
  player(s).cash = 12e6;
  for (let i = 0; i < 20 && s.distributionOffers.length < 4; i++) s.distributionOffers.push(...bidsFor(s, f, rngFor(s, 'offers')));
  return { s, id: f.id };
}
test('3. offers are compared term by term, one is countered, one signed, and only what is left can still be sold', async ({ page, viewport }) => {
  const { s, id } = offered();
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${id}`);
  // The page opens on the offers, because that is what is waiting. Once they are folded away, one button goes back to them.
  await expect(g.main).toContainText('reach people?');
  await g.part('Release').click();
  await g.main.getByRole('region', { name: 'Next' }).getByRole('button', { name: 'Compare offers' }).click();
  await g.settled();
  await g.button(/^Compare \d+ contracts$/).click();
  await expect(g.main).toContainText('Distribution offers');
  await g.fits();
  const wide = viewport!.width >= 900;
  if (wide) {
    const table = page.getByRole('table', { name: /^Offers side by side/ }).first();
    await table.getByRole('button', { name: 'All the terms' }).click();
    for (const x of ['Covers', 'How it opens', 'Guarantee, paid to you today', 'Their fee', 'Campaign, paid by them', 'They hold it for', 'Still yours afterwards', 'Films like this']) await expect(table.getByRole('rowheader', { name: new RegExp(`^${x}`) })).toBeVisible();
  }
  // Offers for the same places stand together, and every one of them is on the page or behind a button that says how many are left.
  const left = (await g.button(/^Show \d+ more offer/).allInnerTexts()).reduce((a, x) => a + Number(/\d+/.exec(x)![0]), 0);
  expect((await g.button('Accept').count()) + left).toBe(s.distributionOffers.length);
  // Nothing tells the player which one is best or what the film will take.
  expect(await g.text()).not.toMatch(/recommended|best offer|expected gross/i);
  const more = g.button(/^Show \d+ more offer/);
  if (await more.count()) await more.first().click();
  // On a phone a declined offer makes room for one that was behind the button, so both are counted.
  const all = async () => (await g.button('Accept').count()) + (await more.allInnerTexts()).reduce((a, x) => a + Number(/\d+/.exec(x)![0]), 0);
  const before = await all();
  await g.button('Negotiate').first().click();
  await expect(g.dialog).toContainText('One counteroffer');
  await g.dialog.getByRole('button', { name: 'Send counteroffer' }).click();
  await g.settled();
  await g.button('Decline').last().click();
  await g.settled();
  expect(await all()).toBeLessThan(before);
  await g.button('Accept').first().click();
  await expect(g.dialog).toContainText('Theatres keep their own share');
  await g.dialog.getByRole('button', { name: 'Sign' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await g.fits();
  await g.tab('Profit and loss');
  await g.fits();
  expect(g.errors).toEqual([]);
});

/** Two franchises the studio owns, each with a finished first film. Set up through the engine, not played by hand. */
function twoSeries(): { s: GameState; a: number; b: number } {
  const s = world('shared', 0);
  const make = (title: string) => {
    const f = play(s, lab(s, { prefs: { title, genre: 'action', theme: 'survival', structure: 'hero' }, quality: 82, crowd: 86, critics: 84, marketing: 8e6, week: s.week + 9 }));
    f.reception!.audience = Math.max(7.6, f.reception!.audience);
    return foundFranchise(s, f).id;
  };
  const [a, b] = [make('Nightwatch Harbor'), make('The Lantern Guard')];
  player(s).cash = 200e6;
  return { s, a, b };
}
test('4. a sequel remembers who played whom, a new generation starts over, and two series meet in one film', async ({ page }) => {
  const { s, a, b } = twoSeries();
  s.franchises[a]!.lastRelease = s.week - 260;
  const g = new Game(page);
  await g.import(s);
  await test.step('the series page speaks in words', async () => {
    await g.open(`series/${a}`);
    await expect(g.main).toContainText('Played by');
    await expect(g.main).toContainText(/Established|Fan favorite/);
    await g.fits();
  });
  await test.step('a sequel shows the part’s history when somebody is cast', async () => {
    await g.main.getByRole('link', { name: 'Create a sequel' }).last().click();
    await g.fits();
    await g.button('Add to the slate').click();
    await g.sign(g.button('Find a writer').first());
    await g.until('casting', g.stage('Casting'), 30);
    await g.tab('Cast');
    await g.roles.first().click();
    await expect(await g.candidates()).toContainText(/Audiences know .+ as/);
    if (await page.getByRole('dialog').count()) await g.dialog.getByRole('button', { name: 'Close' }).first().click();
  });
  await test.step('a new generation and a crossover are real drafts', async () => {
    await g.open(`series/${a}`);
    await g.button('Another kind of film').click();
    await expect(g.main).toContainText(/generation/i);
    await g.main.getByRole('button', { name: /^Crossover/ }).click();
    await g.dialog.getByRole('link', { name: new RegExp(s.franchises[b]!.name) }).click();
    await expect(page).toHaveURL(new RegExp(`${a}-crossover-${b}`));
    await g.fits();
    await g.button('Add to the slate').click();
    await expect(page.locator('.hero')).toBeVisible();
    const url = page.url();
    for (const id of [a, b]) {
      await g.open(`series/${id}`);
      await expect(g.main).toContainText('In the works');
    }
    expect(url).toMatch(/film\/\d+/);
  });
  expect(g.errors).toEqual([]);
});

test('5. a full slate stays readable, sorts and filters, and routine work goes to the team in one go', async ({ page }) => {
  const s = newGame({ seed: 'busy', studioName: 'Harbor Nine', color: '#2f43c4', mark: 0, difficulty: 'normal' });
  player(s).cash = 300e6;
  const mk = (title: string) => must(cmd.createProject(s, { ...cmd.draftConcept(s, { genre: 'drama' }), title }));
  for (let i = 0; i < 9; i++) mk(`Project ${String.fromCharCode(65 + i)}`);
  const x = lab(s, { marketing: 5e6, week: s.week + 9, prefs: { title: 'Clash One' } });
  const y = lab(s, { marketing: 5e6, week: s.week + 10, prefs: { title: 'Clash Two' } });
  const g = new Game(page);
  await g.import(s);
  await g.open('projects');
  await g.fits();
  await expect(page.locator('.slate').first()).toContainText('Clash');
  await expect(page.locator('.slate').first()).toContainText('for much the same audience');
  await g.open('projects/development');
  await g.fits();
  await expect(g.button('Everything (9)')).toBeVisible();
  await page.getByLabel('Order').selectOption({ label: 'Title' });
  await expect(page.locator('.slate').first()).toContainText('Project A');
  await g.button(/^Needs you/).click();
  await expect(page.locator('.slate')).toHaveCount(9);
  // Three writers' desks handed over together. Nothing binding is on offer here.
  await g.button('Hand work to my team').click();
  for (const i of [0, 1, 2]) await g.dialog.getByRole('checkbox').nth(i).check();
  await expect(g.dialog).toContainText('Anything else on a film stays with whoever has it now.');
  await g.dialog.getByRole('button', { name: 'Hand over 3' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(g.button(/^Needs you \(6\)/)).toBeVisible();
  await g.open('projects');
  // The same button on the slate, on the studio page and on the film itself.
  const label = await page.locator('.slate').first().getByRole('button').innerText();
  await g.open(`film/${x.id}`);
  await expect(g.main.getByRole('region', { name: 'Next' }).getByRole('button', { name: label })).toBeVisible();
  // Many films, one opening a week apart: each one stops the clock in its own week.
  for (const f of [x, y]) {
    await g.open(`film/${f.id}`);
    const due = /opens (\w+ \d+)/i.exec(await page.locator('.hero').innerText())![1]!;
    for (let i = 0; i < 6 && !(await page.locator('.hero').innerText()).includes('opened'); i++) {
      await g.main.getByRole('region', { name: 'Next' }).getByRole('button', { name: 'Advance to opening weekend' }).click();
      await g.settled();
      await g.clear();
    }
    await expect(page.locator('.hero')).toContainText(`opened ${due}`);
  }
  await g.reopen();
  await g.open('projects');
  await expect(page.locator('.slate', { hasText: 'Clash Two' })).toContainText('In theatres');
  expect(g.errors).toEqual([]);
});

test('6. the year in review, partnerships, records and old research, and what a new or older studio sees instead', async ({ page }) => {
  const g = new Game(page);
  await test.step('a studio on its first day', async () => {
    const s = newGame({ seed: 'day', studioName: 'Day One', color: '#2f43c4', mark: 0, difficulty: 'normal' });
    await g.import(s);
    await g.open('studio/history');
    await expect(g.main).toContainText('The first one comes at the end of this year');
    await g.open('industry/rankings/records');
    await g.fits();
  });
  await test.step('a studio from version 0.6 claims nothing about years it did not write down', async () => {
    const s = await v6();
    run(s, 60);
    s.decisions = [];
    await g.import(s);
    await g.open('studio/history');
    await expect(g.main.getByText('Your biggest release of')).toBeVisible();
    await expect(g.main).toContainText('In theatres that year');
    await g.fits();
    await g.open('industry/rankings/records');
    await expect(g.main).toContainText('Highest-grossing film, worldwide');
    await g.fits();
    await g.open('industry/market');
    await expect(g.main).toContainText(/end of that year/);
    // Words only, as everywhere on this page.
    expect(await g.text()).not.toMatch(/\$\d|\d+%/);
    await g.fits();
  });
  await test.step('two people who have made two films together', async () => {
    const s = world('pairs', 0);
    const cast = Object.values(s.talent).filter((t) => t.kind === 'actor').slice(20, 26);
    for (const title of ['Paper Moons', 'Paper Suns']) {
      const f = play(s, lab(s, { prefs: { title }, stars: cast, marketing: 3e6, week: s.week + 9 }));
      for (const t of cast) if (!t.films.includes(f.id) && f.characters.some((c) => c.actorId === t.id)) t.films.push(f.id);
    }
    await g.import(s);
    await g.open(`person/${cast[0]!.id}`);
    await expect(g.main).toContainText('Paper Moons');
    await expect(g.main.getByRole('heading', { name: /work with|together|Partner/i }).first()).toBeVisible();
    await g.fits();
  });
  expect(g.errors).toEqual([]);
});
