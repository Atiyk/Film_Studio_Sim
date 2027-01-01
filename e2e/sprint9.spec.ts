import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { FESTIVAL } from '../src/engine/config/festivals';
import { player, rngFor } from '../src/engine/core';
import { advanceWeek } from '../src/engine/game';
import { openingReport } from '../src/engine/insight/weekly';
import { nextHeld } from '../src/engine/systems/festivals';
import { bidsFor } from '../src/engine/systems/distribution';
import { meet, RIVALRY } from '../src/engine/systems/rivalries';
import type { Film, GameState } from '../src/engine/types';
import { decode } from '../src/persistence/codec';
import { lab, world } from '../tests/helpers';
import { Game } from './game';

const shot = async (g: Game, name: string) => {
  await g.fits();
  await g.page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true });
};
const clean = async (g: Game, where: string) => expect(await g.text(), where).not.toMatch(/undefined|NaN|\[object/);

/** The player's film on the eve of its first weekend, with somebody else's films around it. */
function eve(seed = 'lab1'): { s: GameState; f: Film } {
  const s = world(seed);
  const f = lab(s, { marketing: 30e6, week: s.week + 3, quality: 76, crowd: 76, critics: 80, prefs: { genre: 'comedy', theme: 'family', scope: 'moderate' } });
  while (s.week < f.release!.week) advanceWeek(s);
  s.openings = [];
  s.decisions = [];
  return { s, f };
}
/** A film nobody has bought, shown to its first critics, a few weeks before a festival. */
function finished(s: GameState): Film {
  const f = lab(s, { marketing: 1e6, week: s.week + 12, quality: 84, crowd: 82, critics: 92, prefs: { genre: 'drama', theme: 'family', scope: 'contained' } });
  Object.assign(f, { stage: 'finished', release: null, campaign: null, screened: s.week });
  f.delegate.release = false;
  return f;
}

test('nobody is guided who did not ask to be, and nothing offers it again', async ({ page }) => {
  const g = new Game(page);
  await g.found('free-hand');
  await expect(page.locator('.coach')).toHaveCount(0);
  await g.open('projects');
  await expect(page.locator('.coach')).toHaveCount(0);
  await g.open('settings');
  // It waits in Settings for anyone who changes their mind.
  await expect(g.main).toContainText('Learn the business by making a film.');
  await g.button('Start').click();
  await expect(page.locator('.coach')).toHaveCount(1);
  expect(g.errors).toEqual([]);
});

test('an opening weekend arrives a line at a time, and the end is one press away', async ({ page }) => {
  const g = new Game(page);
  const { s, f } = eve();
  const twin = JSON.parse(JSON.stringify(s)) as GameState;
  await g.import(s);
  await g.button('Next week').first().click();
  await expect(g.dialog).toContainText('Opening weekend');
  await g.dialog.getByRole('button', { name: 'Show everything' }).click();
  await expect(g.dialog.getByRole('button', { name: 'Full results' }).or(g.dialog.getByRole('link', { name: 'Full results' }))).toBeVisible();
  // What it says is what the engine worked out from the same week, and the chart is of films that really played.
  advanceWeek(twin);
  const r = openingReport(twin, twin.films[f.id]!)!;
  const said = await g.dialog.innerText();
  expect(r.chart!.top).toHaveLength(3);
  for (const x of r.chart!.top) expect(said).toContain(x.title);
  expect(said).toContain(f.title);
  // Nothing on it explains, advises or puts words in anybody's mouth.
  expect(said).not.toMatch(/because|should have|next time|undefined|NaN|[“”"]/i);
  await shot(g, 'opening');
  await g.dialog.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // Seen once is seen. Coming back does not play it again.
  await g.reopen();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(g.errors).toEqual([]);
});

test('an opening can be left half way, and can always come all at once', async ({ page }) => {
  const g = new Game(page);
  const { s } = eve();
  await g.import(s);
  await g.open('settings');
  await page.getByRole('group', { name: 'Big moments' }).or(page.getByRole('radiogroup', { name: 'Big moments' })).getByText('All at once').click();
  await g.button('Next week').first().click();
  await expect(g.dialog).toContainText('Opening weekend');
  await expect(g.dialog.getByRole('button', { name: 'Show everything' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(g.errors).toEqual([]);
});

test('with less motion an opening is there in full from the start', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const g = new Game(page);
  await g.import(eve().s);
  await g.button('Next week').first().click();
  await expect(g.dialog).toContainText('Opening weekend');
  await expect(g.dialog.getByRole('button', { name: 'Show everything' })).toHaveCount(0);
  await expect(g.dialog.getByRole('heading', { name: 'North American weekend, all films' })).toBeVisible();
  expect(g.errors).toEqual([]);
});

test('a finished film goes to a festival, once, for the price on the button', async ({ page }) => {
  const g = new Game(page);
  const s = world('lab1');
  const x = FESTIVAL.kingfisher!;
  while (nextHeld(s, x) - s.week > 14) s.week += 4;
  const f = finished(s);
  await g.import(s);
  await g.open(`film/${f.id}/release`);
  await expect(g.main).toContainText('Show it at a festival first');
  await shot(g, 'festivals');
  await g.main.locator('li', { hasText: x.name }).getByRole('button').click();
  await expect(g.dialog).toContainText(`Send ${f.title} to ${x.name}?`);
  // The whole cost is on the page before the press, and no promise is.
  expect(await g.dialog.innerText()).not.toMatch(/chance|likely|%|will win/i);
  await g.dialog.getByRole('button', { name: /^Pay \$/ }).click();
  await expect(g.main).toContainText('Sent. It answers');
  await expect(g.main.getByRole('button', { name: /^Send/ })).toHaveCount(0);
  await g.until('an answer', async () => /Chosen|Not chosen|Played/.test(await g.text()), 20);
  await g.reopen();
  await g.open(`film/${f.id}/release`);
  expect(await g.text()).toMatch(/Chosen|Not chosen|Played/);
  await clean(g, 'festival');
  await shot(g, 'festival-answer');
  expect(g.errors).toEqual([]);
});

test('offers are read side by side for the places they cover', async ({ page }) => {
  const g = new Game(page);
  const s = world('lab1');
  const f = finished(s);
  s.distributionOffers = bidsFor(s, f, rngFor(s, 'offers'));
  expect(new Set(s.distributionOffers.map((o) => o.distributorId)).size).toBeGreaterThan(1);
  await g.import(s);
  await g.open(`film/${f.id}/release`);
  await expect(g.main.getByText('Everywhere', { exact: false }).first()).toBeVisible();
  await clean(g, 'offers');
  await g.button(/^Compare all \d+ distributor offers$/).click();
  await shot(g, 'offers');
  const sign = g.main.getByRole('button', { name: /^(Accept|Sign)/ }).first();
  await sign.click();
  if (await page.getByRole('dialog').count()) await g.dialog.getByRole('button', { name: /^(Accept|Sign)/ }).click();
  await expect(g.main).toContainText(/Sold, not dated|Set the release date/);
  expect(g.errors).toEqual([]);
});

test('following a person marks their news and changes nothing else', async ({ page }) => {
  const g = new Game(page);
  const s = await decode(new Uint8Array(readFileSync('tests/fixtures/save-v10.atl')));
  s.openings = []; s.decisions = [];
  const star = Object.values(s.talent).filter((t) => t.kind === 'actor' && t.retired === null).sort((a, b) => b.fame - a.fame)[0]!;
  await g.import(s);
  await g.open(`person/${star.id}`);
  const name = star.name;
  await g.button(`Follow ${name}`).click();
  await expect(g.button(`Stop following ${name}`)).toHaveAttribute('aria-pressed', 'true');
  await shot(g, 'career');
  await g.open('industry/news');
  await clean(g, 'news');
  await shot(g, 'news');
  await g.reopen();
  await g.open(`person/${star.id}`);
  await g.button(`Stop following ${name}`).click();
  await expect(g.button(`Follow ${name}`)).toHaveAttribute('aria-pressed', 'false');
  expect(g.errors).toEqual([]);
});

test('studios that keep meeting are shown with the meetings', async ({ page }) => {
  const g = new Game(page);
  const s = world('lab1');
  const [a, b] = Object.values(s.studios).filter((x) => !x.isPlayer && x.closed === null).map((x) => x.id) as [number, number];
  s.rivalries = [];
  for (let i = 0; i < RIVALRY.named; i++) { s.week += 8; meet(s, a, b, i % 2 ? 'date' : 'award', null); }
  await g.import(s);
  await g.open(`rival/${a}`);
  await expect(g.main).toContainText('Keeps meeting');
  await expect(g.main).toContainText(s.studios[b]!.name);
  // What a rival has in the bank is nobody's business.
  expect(await g.text()).not.toMatch(/cash|in the bank/i);
  await shot(g, 'rivalry');
  expect(g.errors).toEqual([]);
});

test('a career from version 0.9 opens every page and plays on', async ({ page }) => {
  const g = new Game(page);
  const s = await decode(new Uint8Array(readFileSync('tests/fixtures/save-v10.atl')));
  const cash = player(s).cash;
  await g.import(s);
  const mine = Object.values(s.films).find((f) => f.studioId === s.playerId && f.stage === 'library');
  for (const path of ['studio', 'studio/identity', 'studio/relationships', 'studio/delegation', 'studio/finance', 'projects', 'talent', 'industry/news', 'industry/boxoffice', 'industry/calendar', 'industry/market', 'industry/rankings', 'industry/awards', 'industry/yearbook', 'library', 'settings', ...(mine ? [`film/${mine.id}/results`] : [])]) {
    await g.open(path);
    await clean(g, path);
    await shot(g, `old-${path.replaceAll('/', '-')}`);
  }
  expect(player(s).cash).toBe(cash);
  await g.button('Next week').first().click();
  await g.clear();
  await clean(g, 'after a week');
  expect(g.errors).toEqual([]);
});
