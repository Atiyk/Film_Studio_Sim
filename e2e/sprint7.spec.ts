import { readFileSync } from 'node:fs';
import { expect, type Locator, type Page, test } from '@playwright/test';
import * as cmd from '../src/engine/commands';
import { REVISIONS } from '../src/engine/config/revisions';
import { calendarYear, player, rngFor } from '../src/engine/core';
import { isFree } from '../src/engine/systems/casting';
import { makeProperty, offerProperty } from '../src/engine/systems/properties';
import { survey } from '../src/engine/systems/research';
import type { Film, GameState, PropertyOffer } from '../src/engine/types';
import { decode } from '../src/persistence/codec';
import { copy, lab, must, run, world } from '../tests/helpers';
import { Game } from './game';

/**
 * A player who has never seen the game. It does what the tutorial points at and nothing else: presses the control that is lit, or says that it has read
 * something. If the tutorial ever fails to say where to press next, the story stops there and the test fails.
 */
interface Step { title: string; say: string; mark: string }
async function look(page: Page): Promise<Step | null> {
  return page.evaluate(() => {
    const coach = [...document.querySelectorAll<HTMLElement>('.coach')].find((x) => x.offsetParent !== null || getComputedStyle(x).position === 'fixed');
    if (!coach || getComputedStyle(coach).display === 'none') return null;
    const lit = document.querySelector<HTMLElement>('.coached');
    return { title: coach.querySelector('h2')?.textContent ?? '', say: coach.querySelector('p')?.textContent ?? '', mark: lit?.dataset.tour ?? (lit ? 'close' : '') };
  });
}
async function follow(g: Game, o: { team?: boolean; until: (x: Step) => boolean; max?: number; pick?: Record<string, RegExp | ((lit: Locator) => Locator)>; each?: (x: Step, n: number) => Promise<void>; acks?: string[] }): Promise<Step[]> {
  const { page } = g;
  const log: Step[] = [];
  for (let n = 0; n < (o.max ?? 170); n++) {
    await expect(async () => expect(await look(page)).not.toBeNull()).toPass({ timeout: 15_000 });
    await g.settled();
    let x = (await look(page))!;
    // A page that has just changed gets a moment to settle before it is judged.
    if (!x?.mark) { await page.waitForTimeout(350); x = (await look(page))!; if (!x) continue; }
    if (process.env.TELL) console.log(`${x.title} | ${x.say} [${x.mark}]`);
    log.push(x);
    if (process.env.SHOTS && !log.slice(0, -1).some((y) => y.mark === x.mark)) { await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.SHOTS}/${page.viewportSize()!.width}-${String(log.length).padStart(3, '0')}-${x.mark || 'none'}.png` }); }
    if (o.until(x)) return log;
    await o.each?.(x, n);
    // Time can take several presses, because it stops for news. Nothing else should be asked for over and over.
    if (x.mark && x.mark !== 'skip' && log.filter((y) => y.mark === x.mark && y.say === x.say).length > (['carry-on', 'decide', 'advance'].includes(x.mark) ? 25 : 6)) throw new Error(`Stuck at "${x.title}": ${x.say} [${x.mark}]`);
    const coach = page.locator('.coach').filter({ visible: true }).last();
    const ok = coach.getByRole('button', { name: /^(Keep|Skip the test|Follow the money)/ });
    if (x.mark === 'hiring' && o.team) { await page.locator('[data-tour="hiring"]').getByRole('button', { name: 'Delegate' }).click(); await page.waitForTimeout(700); continue; }
    if (await ok.count()) { o.acks?.push(x.mark); await ok.click(); continue; }
    if (!x.mark) { await coach.getByRole('button', { name: 'Take me there' }).click(); continue; }
    const lit = page.locator('.coached').first();
    // What it points at has to be on screen and must not be under the tutorial itself.
    const self = await lit.evaluate((e) => e.matches('button,a'));
    const want = o.pick?.[x.mark];
    const target = self ? lit : typeof want === 'function' ? want(lit) : want ? lit.getByRole('button', { name: want }).first() : lit.locator('button:enabled, a[href]').first();
    await target.click();
    await g.settled();
  }
  throw new Error(`Never got there. Last: ${log.slice(-6).map((x) => `${x.title}: ${x.say} [${x.mark}]`).join('\n')}`);
}
/** A refusal is part of the lesson. After one, this player matches the ask. */
const matching = (g: Game) => async (x: Step) => { if (x.mark === 'offer' && x.say.startsWith('They said no')) { const m = g.dialog.getByRole('button', { name: 'Match the ask' }); if (await m.isEnabled()) await m.click(); } };

const PICK = { ways: (lit: Locator) => lit.locator('.way').filter({ hasText: 'Sign with' }).getByRole('button'), deal: /^Accept/, offers: /^Accept/, campaign: /^(Suggest a figure|Plan the campaign)/, 'campaign-go': /^Plan the campaign/ };

const pointing = (page: Page, at: string) => expect(async () => expect((await look(page))?.mark).toBe(at)).toPass({ timeout: 8_000 });

test('the tutorial leads every press from an empty studio to the opening weekend', async ({ page }) => {
  test.setTimeout(240_000);
  const g = new Game(page);
  await g.found('guided', { tour: true });
  const acks: string[] = [];
  const log = await follow(g, { until: (x) => x.title === 'That is the whole business', pick: PICK, each: matching(g), acks });
  // The walk used to stop nine times to be told that something had been read. What is left are choices, asked only on the page they are about. The optional
  // test screening is offered as well to somebody who passes the edit a week at a time.
  expect(acks).toEqual(['budget', 'hiring', 'report', 'results']);
  expect(new Set(log.map((x) => x.title)).size).toBeGreaterThan(9);
  await expect(page.locator('.coach')).toContainText('Start another film');
  expect(g.errors).toEqual([]);
});

test('it covers handing the hiring to a team, releasing the film yourself, and a reload in the middle of talks', async ({ page }) => {
  test.setTimeout(240_000);
  const g = new Game(page);
  await g.found('handover', { tour: true });
  // The team hires. The player never sees a casting step to do.
  const log = await follow(g, { team: true, until: (x) => x.mark === 'greenlight', pick: PICK });
  expect(log.some((x) => x.mark === 'role' || x.mark === 'director' || x.mark === 'offer')).toBe(false);
  expect(log.some((x) => /^Your team is/.test(x.say))).toBe(true);
  // Closing and reopening the game with a question on screen comes back to the same step and pays for nothing twice.
  await page.locator('.coached').click();
  await pointing(page, 'sure');
  const cash = await page.evaluate(() => document.querySelector('.masthead .num, .when .num')!.textContent);
  await g.reopen();
  await expect(async () => expect(['greenlight', 'tab-budget', '']).toContain((await look(page))!.mark)).toPass();
  expect(await page.evaluate(() => document.querySelector('.masthead .num, .when .num')!.textContent)).toBe(cash);
  // Turn every distributor down and go it alone.
  const no: Step[] = await follow(g, {
    until: (x) => x.title === 'That is the whole business', pick: { ...PICK, ways: /^Plan it/, offers: /^Decline/, 'own-release': /^Pick a date/ },
  });
  const said = no.map((x) => x.mark);
  for (const m of ['week', 'pick-week', 'places', 'circuits', 'booking', 'confirm']) expect(said, m).toContain(m);
  expect(g.errors).toEqual([]);
});

test('a sale to a digital service gets its own ending, and the next film gets no lesson', async ({ page }) => {
  test.setTimeout(240_000);
  const g = new Game(page);
  await g.found('straight', { tour: true });
  await follow(g, { team: true, until: (x) => x.title === 'Find its way to audiences' && x.mark !== 'carry-on', pick: PICK });
  await g.main.locator('.way').filter({ hasText: 'Sell to a streaming service' }).getByRole('button').click();
  await g.settled();
  if (!(await page.getByRole('dialog').count())) { await pointing(page, 'services'); await page.locator('.coached').getByRole('button', { name: 'Sell' }).first().click(); }
  await pointing(page, 'sign-digital');
  const log = await follow(g, { until: (x) => x.title === 'That is the whole business', pick: PICK });
  expect(log.map((x) => x.say).join(' ')).toContain('what the service paid');
  expect(log.map((x) => x.mark)).not.toContain('confirm');
  await page.locator('.coach').getByRole('button', { name: 'Start another film' }).click();
  await expect(page.locator('.coach')).toHaveCount(0);
  await expect(page.locator('.coached')).toHaveCount(0);
});

test('it can be stopped, skipped and picked up again', async ({ page }) => {
  const g = new Game(page);
  await g.found('pause', { tour: true });
  await follow(g, { until: (x) => x.mark === 'pick', pick: PICK });
  // Closing the list is allowed. The guide goes back to the button that opens it.
  await g.dialog.getByRole('button', { name: 'Close' }).first().click();
  await expect(async () => expect((await look(page))!.mark).toBe('writer-go')).toPass();
  await page.getByRole('button', { name: 'Stop the tutorial' }).click();
  await expect(page.locator('.coach')).toHaveCount(0);
  await g.open('settings');
  await g.button('Resume').click();
  await expect(async () => expect((await look(page))!.title).toBe('Get it written')).toPass();
});

const pic = async (page: Page, name: string) => {
  if (!process.env.SHOTS) return;
  await page.waitForTimeout(4600);
  await page.screenshot({ path: `${process.env.SHOTS}/${page.viewportSize()!.width}-${name}.png` });
};
/** A studio with a finished draft by a real writer and money to work with. */
function drafted(seed: string): { s: GameState; f: Film } {
  const s = world(seed, 1);
  Object.assign(player(s), { cash: 120e6, prestige: 60, commercial: 60 });
  const f = must(cmd.createProject(s, cmd.draftConcept(s, { title: 'The Long Table', genre: 'drama', theme: 'family', scope: 'moderate' })));
  const w = Object.values(s.talent).filter((t) => t.kind === 'writer' && t.retired === null).sort((a, b) => b.skills[0]! - a.skills[0]!)[4]!;
  f.stage = 'packaging';
  f.script = { quality: 60, originality: 55, drafts: 1, writerId: w.id, writerFee: 400_000, log: [] };
  return { s, f };
}

test('a script is rewritten on purpose, put away and taken up again', async ({ page }) => {
  const g = new Game(page);
  const { s, f } = drafted('e2e7');
  await g.import(s);
  await g.open(`film/${f.id}/script`);
  await g.button('Commission a revision').click();
  await g.dialog.getByText(REVISIONS.broaden.label, { exact: true }).click();
  await expect(g.dialog).toContainText(REVISIONS.broaden.takes);
  await g.fits();
  await pic(page, 'revision');
  await g.dialog.getByRole('button', { name: /^Pay/ }).click();
  await g.until('the new draft', async () => { await g.tab('Script'); return (await g.button('Commission a revision').count()) > 0; }, 20);
  await expect(g.main).toContainText(`${REVISIONS.broaden.label}.`);
  await g.button('Put on hold').click();
  await g.dialog.getByRole('button', { name: /hold/i }).last().click();
  await g.open('projects/development');
  await expect(g.main.getByRole('heading', { name: 'On hold' })).toBeVisible();
  await expect(g.main).toContainText('The Long Table');
  await g.open(`film/${f.id}`);
  await g.button(/^Pick it up again/).first().click();
  await g.open('projects/development');
  await expect(g.main.getByRole('heading', { name: 'On hold' })).toHaveCount(0);
  expect(g.errors).toEqual([]);
});

test('another studio is after a script, and paying more than it did wins it', async ({ page }) => {
  const g = new Game(page);
  const { s } = drafted('e2e7b');
  let o: PropertyOffer | undefined;
  for (let i = 0; i < 80 && !o; i++) {
    const p = makeProperty(s, rngFor(s, 'offers'), { genre: 'thriller' });
    if (p.kind !== 'screenplay') continue;
    const d = Object.values(s.talent).find((t) => t.kind === 'director' && t.retired === null && isFree(t, s.week, s.week + 90))!;
    p.attached = [{ talentId: d.id, role: 'director', status: 'signed', budget: null, fee: 900_000, until: s.week + 30 }];
    o = offerProperty(s, rngFor(s, 'offers'), p);
  }
  const st = Object.values(s.studios).filter((x) => x.ai).sort((a, b) => b.cash - a.cash)[0]!;
  o!.rival = { studioId: st.id, price: Math.round(o!.ask * 1.2), by: s.week + 3 };
  Object.assign(o!, { expires: s.week + 3, status: 'final', countered: true });
  await g.import(s);
  await g.open('projects/incoming');
  const title = s.properties[o!.propertyId]!.title;
  await expect(g.main).toContainText(`${st.name} wants it`);
  await g.main.getByRole('button', { name: title }).or(g.main.getByText(title, { exact: true })).first().click();
  await expect(g.dialog).toContainText(`${st.name} has offered`);
  await expect(g.dialog).toContainText(/Signed/);
  await g.fits();
  await pic(page, 'rival-bid');
  await g.dialog.getByRole('button', { name: /^Outbid them for/ }).click();
  await g.settled();
  await expect(page.locator('.hero h1')).toHaveText(title);
  expect(g.errors).toEqual([]);
});

test('research shows two readings of its own for genre and theme, and never one for both', async ({ page }) => {
  const g = new Game(page);
  const s = world('e2e7c', 1);
  player(s).cash = 80e6;
  s.departments.marketing = { level: 3, plan: null, pay: null };
  s.research = survey(s);
  await g.import(s);
  await g.open('industry/market');
  await expect(g.main).toContainText('Demand');
  await expect(g.main).toContainText('Competition');
  await g.fits();
  await pic(page, 'research');
  await g.open('new');
  await g.button(/^A small/).click();
  await page.locator('.starters .pick').first().click();
  await expect(g.main).toContainText('Competition');
  expect(await g.text()).not.toMatch(/natural pair|score|\bROI\b|expected gross/i);
  await g.fits();
  await pic(page, 'create');
  expect(g.errors).toEqual([]);
});

test('the week in the trades, a run told in screens and money, and a year that stays as it was written', async ({ page }) => {
  const g = new Game(page);
  const s = world('e2e7d', 0);
  const f = lab(s, { prefs: { title: 'Paper Lanterns' }, marketing: 14e6, week: s.week + 9, quality: 78, crowd: 82, critics: 88, type: 'platform' });
  while ((f.release?.weeks.length ?? 0) < 5) run(s, 1);
  await g.import(s);
  await g.open('industry/boxoffice/recap');
  await expect(g.main).toContainText('Studios this week');
  await expect(g.main).toContainText('Your films');
  await g.fits();
  await pic(page, 'recap');
  await g.main.getByText('Who made it', { exact: true }).click();
  await expect(g.main).toContainText(player(s).name);
  await g.open(`film/${f.id}/run`);
  await expect(g.main.getByRole('heading', { name: 'Screens' })).toBeVisible();
  await g.fits();
  await pic(page, 'run');
  const year = calendarYear(s);
  const t = copy(s);
  while (calendarYear(t) === year) run(t, 1);
  await g.import(t);
  await g.open('industry/yearbook');
  await expect(g.main).toContainText('by the end of the year');
  await expect(g.main).toContainText('passed $100M worldwide');
  await g.fits();
  await pic(page, 'yearbook');
  expect(g.errors).toEqual([]);
});

test('a career from version 0.7 opens where it was, with what it cannot know left blank', async ({ page }) => {
  const g = new Game(page);
  const s = await decode(new Uint8Array(readFileSync('tests/fixtures/save-v8.atl')));
  await g.import(s);
  await g.clear();
  await g.open('industry/market');
  await expect(g.main).toContainText('Demand');
  await g.open('projects');
  await expect(g.main).toContainText('Bad Honeymoon');
  await g.button('Next week').first().click();
  await g.clear();
  await g.open('industry/boxoffice/recap');
  await expect(g.main).toContainText('Studios this week');
  await g.open('studio/relationships');
  await g.fits();
  await pic(page, 'relationships');
  await g.reopen();
  expect(g.errors).toEqual([]);
});
