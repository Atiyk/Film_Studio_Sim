import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import * as cmd from '../src/engine/commands';
import { player, rngFor } from '../src/engine/core';
import { allModes } from '../src/engine/systems/authority';
import { bidsFor } from '../src/engine/systems/distribution';
import { directorReads, hearReading } from '../src/engine/systems/vision';
import type { Film, GameState } from '../src/engine/types';
import { decode } from '../src/persistence/codec';
import { lab, must, play, run, world } from '../tests/helpers';
import { Game } from './game';

/** A studio with money, and films at the points these stories start from. */
function studio(seed = 'lab1', cash = 60e6): GameState { const s = world(seed); player(s).cash = cash; return s; }
function at(s: GameState, title: string, on: Partial<Film>): Film {
  const f = lab(s, { marketing: 0, week: s.week + 40, quality: 74, critics: 80, prefs: { title, genre: 'drama', theme: 'family', scope: 'contained' } });
  Object.assign(f, { release: null, campaign: null, ...on });
  f.modes = allModes('manual');
  if (!s.active.includes(f.id)) s.active.push(f.id);
  player(s).cash = 60e6;
  return f;
}
const unmade = { craft: null, reception: null, screened: null } as const;
const group = (g: Game, job: string) => g.main.getByRole('group', { name: `${job}: who decides` }).first();
/** Text that is too faint to read against what is behind it. Only plain backgrounds are judged. */
const faint = (page: Page) => page.evaluate(() => {
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const rgb = (c: string) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data]; };
  const lum = (c: number[]) => { const [r, g, b] = c.map((x) => { const v = x / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
  const out: string[] = [];
  const walk = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const e = walk.currentNode.parentElement!;
    const text = walk.currentNode.textContent!.trim();
    const box = e.getBoundingClientRect();
    const style = getComputedStyle(e);
    if (!text || box.width < 2 || box.height < 2 || style.visibility === 'hidden' || e.closest('[disabled],[aria-disabled="true"],svg,.sr')) continue;
    let back: number[] | null = null;
    let clear = true;
    for (let p: Element | null = e; p; p = p.parentElement) { const q = getComputedStyle(p); if (q.backgroundImage !== 'none' || Number(q.opacity) < 1) { clear = false; break; } const c = rgb(q.backgroundColor); if (c[3] === 255) { back = c; break; } if (c[3]! > 0) { clear = false; break; } }
    if (!clear || !back) continue;
    const [a, b] = [lum(rgb(style.color).slice(0, 3)), lum(back.slice(0, 3))];
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio < 4.5) out.push(`${text.slice(0, 40)}: ${ratio.toFixed(2)}`);
  }
  return [...new Set(out)];
});

test('1. the three ways in open the same studio, and only the guided one points at anything', async ({ page }) => {
  for (const [way, guide, note] of [[/^Guided/, 1, 1], [/^Standard/, 0, 1], [/^Skip/, 0, 0]] as const) {
    const g = new Game(page);
    await page.goto('/');
    await g.button('New studio').click();
    await page.getByLabel('Studio name').fill('Same Start');
    await page.getByRole('radio', { name: way }).click();
    await g.button('Open the studio').click();
    await expect(page.getByRole('heading', { name: 'Same Start', level: 1 })).toBeVisible({ timeout: 40_000 });
    await expect(page.getByRole('region', { name: 'Tutorial' })).toHaveCount(guide);
    await expect(page.locator('.folio .num:visible, .when .num:visible').first()).toHaveText(/^\$10(,000,000|M)(?![0-9])/);
    await expect(g.main).toContainText('No question or offer is open');
    await expect(g.main.getByRole('button', { name: 'How the business works' }).or(g.main.getByRole('link', { name: 'How the business works' }))).toHaveCount(1);
    await g.concept('Comedy', 'First Steps');
    await g.button('Add to the slate').click();
    await g.settled();
    await expect(page.locator('.hero')).toContainText('First Steps');
    await expect(g.button('How a film gets made')).toHaveCount(note);
    await g.fits();
    expect(g.errors).toEqual([]);
  }
});

test('2. two people with the same word are told apart by skill, price and time, never by a score', async ({ page }) => {
  const s = studio();
  const f = at(s, 'Same Word', { stage: 'packaging', ...unmade, directorId: null });
  f.characters.forEach((c) => { c.actorId = null; delete c.perf; });
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}/cast`);
  await g.directorSeat.click();
  await g.settled();
  const people = await g.candidates();
  const list = await people.innerText();
  const words = list.match(/(Excellent|Good|Reasonable|Questionable|Poor) fit/g) ?? [];
  expect(words.length).toBeGreaterThan(2);
  expect(words.length, 'some share a word').toBeGreaterThan(new Set(words).size);
  expect(list).not.toMatch(/fit\s*[:,]?\s*\d|\d+\s*fit|\d+% (fit|match)/i);
  await people.locator('button.item').first().click();
  expect(await g.dialog.innerText()).not.toMatch(/predicted|expected performance|will score/i);
  await g.fits();
  expect(g.errors).toEqual([]);
});

test('3. manual, recommend and delegate each do what they say, and taking a job back undoes nothing', async ({ page }) => {
  const g = new Game(page);
  await g.rich('modes', 'Three Ways');
  await g.open('studio/team');
  for (const job of ['Script', 'Director and cast', 'Greenlight', 'Release']) await expect(group(g, job).getByRole('button', { name: 'Manual' })).toHaveAttribute('aria-pressed', 'true');
  await g.concept('Comedy', 'Asked First');
  await g.button('Add to the slate').click();
  await g.settled();
  await g.who();
  await group(g, 'Script').getByRole('button', { name: 'Recommend' }).click();
  await expect(g.main).toContainText('Your team is looking for a writer');
  await g.button('Advance to their proposal').first().click();
  await g.settled();
  if (!(await page.getByRole('dialog').count())) await g.button(/^Answer/).first().click();
  // Names, prices and dates are on the page before anybody is paid.
  await expect(g.dialog).toContainText('to write Asked First');
  await expect(g.dialog).toContainText('Asking');
  await g.fits();
  await g.dialog.locator('.pick').filter({ hasText: /^Hire/ }).click();
  await g.settled();
  // The writer may come with a question of their own.
  if (await page.getByRole('dialog').count()) await g.dialog.getByRole('button', { name: /^(Done|Close)$/ }).first().click();
  await expect(g.main).toContainText(/being written|delivers in/);
  await g.who();
  await g.button('Who decides what on this film').click();
  await g.dialog.getByRole('group', { name: 'Everything' }).getByRole('button', { name: 'Manual' }).click();
  await g.dialog.getByRole('button', { name: 'Done' }).click();
  await expect(g.main).toContainText(/being written|delivers in/);
  await g.reopen();
  await expect(g.main).toContainText(/being written|delivers in/);
  expect(g.errors).toEqual([]);
});

test('4. offers name their week and their theatres, and the one signed is the one that happens', async ({ page }) => {
  const s = studio();
  const f = at(s, 'Paper Boats', { stage: 'finished', screened: 0 });
  f.screened = s.week;
  for (let i = 0; i < 20 && s.distributionOffers.length < 3; i++) s.distributionOffers.push(...bidsFor(s, f, rngFor(s, 'offers')));
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}/release`);
  await g.button(/^Compare \d+ contracts?$/).click();
  await expect(g.main).toContainText('How it opens');
  await expect(g.main).toContainText(/about [\d,]+ theatres/);
  expect(await g.text()).not.toMatch(/expected (gross|profit)|best offer|% chance/i);
  await g.fits();
  await g.button('Accept').first().click();
  await g.dialog.getByRole('button', { name: 'Sign' }).click();
  await g.settled();
  await g.open(`film/${f.id}/money`);
  await g.fits();
  await g.open(`film/${f.id}/release`);
  await expect(g.main).toContainText(/Your contracts|Signed|Released by|Territories/);
  await g.reopen();
  expect(g.errors).toEqual([]);
});

test('5. a director with another idea is answered once, and a film nobody argued over gets made too', async ({ page }) => {
  const s = studio('ideas');
  const f = at(s, 'Two Minds', { stage: 'packaging', ...unmade });
  const quiet = at(s, 'One Mind', { stage: 'packaging', ...unmade });
  const d = Object.values(s.talent).find((t) => t.kind === 'director' && t.retired === null && directorReads(s, t, f))!;
  f.directorId = d.id;
  hearReading(s, f, d);
  const calm = Object.values(s.talent).find((t) => t.kind === 'director' && t.retired === null && t !== d && !directorReads(s, t, quiet))!;
  quiet.directorId = calm.id;
  hearReading(s, quiet, calm);
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${quiet.id}`);
  await expect(g.main).not.toContainText('another way');
  await g.open(`film/${f.id}`);
  await expect(g.main).toContainText(`${d.name} sees Two Minds another way`);
  await g.button('Answer it').first().click();
  expect(await g.dialog.innerText()).not.toMatch(/better|worse|\d+%/i);
  await g.fits();
  await g.dialog.locator('.pick').filter({ hasText: `Go with ${d.name}` }).click();
  await g.settled();
  if (await page.getByRole('dialog').count()) await g.dialog.getByRole('button', { name: 'Done' }).click();
  await expect(g.main).not.toContainText('another way');
  await g.open(`film/${f.id}/script`);
  await expect(g.main).toContainText(d.name);
  await g.fits();
  expect(g.errors).toEqual([]);
});

test('6. the desk grows with the slate: every film that needs an answer is on it, and one answer leaves the rest', async ({ page }) => {
  const s = studio('ideas');
  const g = new Game(page);
  const asking: Film[] = [];
  for (let i = 0; i < 12; i++) {
    const f = at(s, `Film ${i + 1}`, i % 3 ? { stage: 'shooting', ...unmade, weeksLeft: 6 + i } : { stage: 'packaging', ...unmade });
    if (f.stage === 'shooting') { f.plan = { ...f.plan, start: s.week - 1, shootWeeks: 7 + i }; f.modes = { ...f.modes, production: 'delegate' }; continue; }
    const d = Object.values(s.talent).find((t) => t.kind === 'director' && t.retired === null && !asking.some((x) => x.directorId === t.id) && directorReads(s, t, f));
    if (!d) continue;
    f.directorId = d.id;
    hearReading(s, f, d);
    asking.push(f);
  }
  expect(asking.length).toBeGreaterThanOrEqual(3);
  await g.import(s);
  await g.open('studio');
  const desk = g.main.getByRole('region').filter({ has: page.getByRole('heading', { name: /^On your desk/ }) }).first().or(g.main);
  for (const f of asking) await expect(desk.first()).toContainText(`sees ${f.title} another way`);
  await expect(g.main).toContainText(/Films in work \(1[012]\)/);
  await expect(g.main).not.toContainText(/this year|annual profit/i);
  await g.fits();
  await g.main.getByText(`sees ${asking[0]!.title} another way`).first().click();
  await g.settled();
  // The one that was pressed comes first, and the others wait below it.
  const page1 = await g.question();
  await expect(page1.getByText(/another way/).first()).toContainText(asking[0]!.title);
  await page1.locator('.pick').filter({ hasText: 'Keep to the brief' }).first().click();
  await g.settled();
  while (await page.getByRole('dialog').count()) await g.dialog.getByRole('button', { name: /^(Done|Close)$/ }).first().click();
  await g.open('studio');
  await expect(g.main).not.toContainText(`sees ${asking[0]!.title} another way`);
  await expect(g.main).toContainText(`sees ${asking[1]!.title} another way`);
  expect(g.errors).toEqual([]);
});

test('7. a hoped-for week is a note until it is a date, and the library sorts and finds', async ({ page, viewport }) => {
  const s = studio('years2');
  for (const [i, q] of [82, 50, 68, 74].entries()) play(s, lab(s, { prefs: { title: ['Salt Road', 'Empty Chairs', 'The Long Yes', 'Low Water'][i]! }, quality: q, critics: q, marketing: 6e6, week: s.week + 9 }));
  const f = at(s, 'Not Yet', { stage: 'shooting', ...unmade, weeksLeft: 8 });
  f.plan = { ...f.plan, start: s.week - 1, shootWeeks: 9 };
  const g = new Game(page);
  await g.import(s);
  await g.open('projects/schedule');
  await g.button(/^Plan for \w+ \d+/).first().click();
  await g.settled();
  await expect(g.main).toContainText('Hoped for');
  await expect(g.button(/^Take .* off the calendar/).first()).toBeVisible();
  for (const span of ['8 weeks', 'Quarter', 'Year']) { await g.button(span).click(); await g.fits(); }
  await g.open(`film/${f.id}/money`);
  await expect(g.main).not.toContainText('Theatre booking');
  await g.open('library');
  const titles = () => g.main.locator('.films tbody a').allInnerTexts();
  await expect(g.main).toContainText('Salt Road');
  if (viewport!.width >= 640) {
    const by = g.main.getByRole('columnheader', { name: /Theatrical/ }).getByRole('button');
    await by.click();
    const a = (await titles()).filter((x) => /Salt|Empty|Long Yes/.test(x));
    await by.click();
    expect((await titles()).filter((x) => /Salt|Empty|Long Yes/.test(x))).toEqual(a.slice().reverse());
  }
  await g.main.getByLabel('Search your films').fill('empty');
  await expect(g.main).not.toContainText('Salt Road');
  await expect(g.main).toContainText('Empty Chairs');
  await g.fits();
  expect(g.errors).toEqual([]);
});

test('8. the paper is read for its stories: no posters, and every link goes somewhere', async ({ page }) => {
  const s = studio('paper');
  lab(s, { prefs: { title: 'Near Enough' }, quality: 80, critics: 84, marketing: 20e6, week: s.week + 6 });
  run(s, 12);
  const g = new Game(page);
  await g.import(s);
  await g.open('industry');
  await expect(page.locator('.paper, .front').first()).toBeVisible();
  const heads = (await g.main.locator('.front h2, .front h3, .near a').allInnerTexts()).map((x) => x.trim()).filter(Boolean);
  expect(new Set(heads).size).toBe(heads.length);
  await expect(page.locator('.poster, [class*="poster"]')).toHaveCount(0);
  const links = [...new Set(await g.main.locator('a[href^="#/film/"], a[href^="#/person/"], a[href^="#/studio-"]').evaluateAll((all) => all.map((a) => a.getAttribute('href')!.slice(2))))].slice(0, 5);
  expect(links.length).toBeGreaterThan(1);
  for (const x of links) { await g.open(x); await expect(g.main.getByRole('heading', { level: 1 })).toBeVisible(); await expect(page.locator('[class*="poster"]')).toHaveCount(0); }
  expect(g.errors).toEqual([]);
});

test('9. a career from the last version opens with everything it had, plays on and comes back', async ({ page }) => {
  const bytes = readFileSync('tests/fixtures/save-v12.atl');
  const was = await decode(new Uint8Array(bytes));
  const g = new Game(page);
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({ name: 'old.studio', mimeType: 'application/octet-stream', buffer: bytes });
  await expect(g.button('Next week').first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('heading', { name: player(was).name, level: 1 })).toBeVisible();
  for (const x of ['studio', 'studio/team', 'studio/identity', 'projects', 'projects/schedule', 'library', 'industry', 'settings', 'help']) { await g.open(x); await g.fits(); expect(await g.text(), x).not.toMatch(/undefined|NaN|\[object/); }
  for (let i = 0; i < 3; i++) { await g.button('Next week').first().click(); await g.settled(); await g.clear(); }
  await g.reopen();
  await g.open('library');
  const mine = Object.values(was.films).filter((f) => f.studioId === was.playerId && f.stage === 'library');
  for (const f of mine.slice(0, 3)) await expect(g.main).toContainText(f.title);
  expect(g.errors).toEqual([]);
});

test('every main screen is readable and fits on a phone, a tablet and a laptop, in both themes', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'Sets its own sizes.');
  test.setTimeout(240_000);
  const s = studio('years2');
  play(s, lab(s, { prefs: { title: 'Salt Road' }, quality: 82, critics: 84, marketing: 6e6, week: s.week + 9 }));
  const out = Object.values(s.films).find((f) => f.title === 'Salt Road')!;
  for (let i = 0; i < 9; i++) { const f = at(s, `Dense ${i + 1}`, i % 2 ? { stage: 'shooting', ...unmade, weeksLeft: 5 + i } : { stage: 'finished' }); if (f.stage === 'finished') f.screened = s.week; else f.plan = { ...f.plan, start: s.week - 1, shootWeeks: 6 + i }; }
  must(cmd.setAim(s, s.active.map((id) => s.films[id]!).find((f) => f.title === 'Dense 2')!.id, s.week + 40));
  const g = new Game(page);
  await g.import(s);
  const bad: string[] = [];
  for (const scheme of ['light', 'dark'] as const) for (const [w, h] of [[390, 844], [820, 1180], [1280, 860]] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.setViewportSize({ width: w, height: h });
    for (const x of ['studio', 'studio/team', 'projects', 'projects/schedule', 'library', 'industry', `film/${out.id}`, `film/${out.id}/ratings`, `film/${out.id}/cast`]) {
      await g.open(x);
      await g.fits();
      for (const t of await faint(page)) bad.push(`${scheme} ${w} ${x}: ${t}`);
      const bare = await page.locator('main button:visible, main a[href]:visible, main select:visible, main input:visible').evaluateAll((all) => all.filter((e) => !(e.getAttribute('aria-label') || e.textContent?.trim() || (e as HTMLInputElement).labels?.length || e.getAttribute('title'))).map((e) => e.outerHTML.slice(0, 80)));
      for (const t of bare) bad.push(`${scheme} ${w} ${x}: no name ${t}`);
    }
  }
  expect(bad).toEqual([]);
  expect(g.errors).toEqual([]);
});
