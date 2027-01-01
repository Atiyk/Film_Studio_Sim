import { expect, type Locator, type Page } from '@playwright/test';
import { newGame } from '../src/engine/game';
import type { GameState } from '../src/engine/types';
import { encode } from '../src/persistence/codec';

/** Drives the game the way a player does: visible labels and buttons only. */
export class Game {
  readonly errors: string[] = [];
  constructor(readonly page: Page) {
    page.on('pageerror', (e) => this.errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && this.errors.push(m.text()));
  }
  button = (name: string | RegExp, exact = typeof name === 'string') => this.page.getByRole('button', { name, exact }).filter({ visible: true });
  get dialog(): Locator { return this.page.getByRole('dialog').last(); }
  get main(): Locator { return this.page.locator('main'); }
  text = () => this.main.innerText();

  /** Founds a studio through the start screen. The seed fixes the luck a real player would get at random. */
  async found(seed: string, o: { name?: string; difficulty?: 'Easy' | 'Normal' | 'Hard'; tour?: boolean } = {}) {
    const name = o.name ?? 'Low Tide Pictures';
    await this.page.addInitScript((x) => {
      crypto.getRandomValues = ((a: Uint8Array) => {
        for (let i = 0; i < a.length; i++) a[i] = (x.charCodeAt(i % x.length) * 7 + i * 13) % 251;
        return a;
      }) as typeof crypto.getRandomValues;
    }, seed);
    await this.page.goto('/');
    await this.button('New studio').click();
    await this.page.getByLabel('Studio name').fill(name);
    await this.page.getByRole('radio', { name: new RegExp(`^${o.difficulty ?? 'Normal'}`) }).click();
    // Whether the first film is guided is settled here, and nothing asks about it afterwards.
    await this.page.getByRole('radio', { name: o.tour ? /^Guided/ : /^Skip/ }).click();
    await this.button('Open the studio').click();
    await expect(this.page.getByRole('heading', { name, level: 1 })).toBeVisible({ timeout: 40_000 });
  }
  /** A new studio with money to spare, for stories that are not about money. */
  async rich(seed: string, name: string) {
    const s = newGame({ seed, studioName: name, color: '#2f43c4', mark: 0, difficulty: 'normal' });
    s.studios[s.playerId]!.cash = 100e6;
    await this.import(s);
  }
  async open(path: string) {
    await this.page.evaluate((x) => { location.hash = `#/${x}`; }, path);
    await this.settled();
    // Stories about one film in particular start from a blank one.
    if (path === 'new') await this.button(/^Your own/).click();
  }
  /** Types an exact amount and leaves the field, which is when it counts. */
  async money(label: string, amount: string, within: Page | Locator = this.page) {
    const box = within.getByLabel(label, { exact: true });
    await box.fill(amount);
    await box.press('Enter');
    await this.settled();
  }
  /** Opens a save made by the engine, the same way a player imports a file. */
  async import(s: GameState) {
    // Stories that start in the middle are not about the tutorial.
    if (s.settings.tour.state !== 'on') s.settings.tour.state = 'off';
    await this.page.goto('/');
    await this.page.locator('input[type=file]').setInputFiles({ name: 'story.studio', mimeType: 'application/octet-stream', buffer: Buffer.from(await encode(s)) });
    await expect(this.button('Next week').first()).toBeVisible({ timeout: 30_000 });
  }
  /** Closes the game and comes back to it, once it has had its pause to save. */
  async reopen() {
    await this.page.waitForTimeout(4500);
    await this.page.reload();
    await this.button(/^Continue/).first().click();
    await expect(this.button('Next week').first()).toBeVisible({ timeout: 30_000 });
    await this.clear();
  }
  /** Time has stopped, and React has drawn whatever just changed. */
  settled = async () => {
    await this.page.getByRole('group', { name: 'Time is moving' }).waitFor({ state: 'detached', timeout: 30_000 });
    await this.frames();
  };
  private frames = () => this.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  /** Opens the choice of who does the work in front of a film. It is one line until somebody asks for it. */
  async who() {
    const open = this.button('Change who decides').first();
    if (await open.count()) await open.click();
  }
  async tab(name: string) {
    await this.page.getByRole('tab', { name }).click();
    await this.settled();
  }
  /** Nothing may stick out sideways at any size. */
  async fits() {
    expect(await this.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `sideways scroll at ${this.page.url()}`).toBeLessThanOrEqual(0);
  }
  /** The strip that says what the last weeks brought. It covers nothing. */
  get news(): Locator { return this.page.getByRole('status', { name: 'What happened' }); }
  /** Opens a question from the strip, the way a player does. */
  answer = () => this.news.getByRole('button', { name: /^Answer/ }).click();
  /** Reads what the week brought and answers every question in it. Returns what it read. */
  async clear(choose?: (title: string) => string | undefined): Promise<string[]> {
    const seen: string[] = [];
    if (await this.news.count()) seen.push(await this.news.innerText());
    for (let i = 0; i < 20; i++) {
      if (!(await this.page.getByRole('dialog').count())) {
        if (!(await this.news.getByRole('button', { name: /^Answer/ }).count())) break;
        await this.answer();
        await this.settled();
        if (!(await this.page.getByRole('dialog').count())) break;
      }
      const d = this.dialog;
      seen.push(await d.innerText());
      const picks = d.locator('.pick');
      if (await picks.count()) {
        const want = choose?.(seen[seen.length - 1]!);
        await (want ? picks.filter({ hasText: want }) : picks).first().click();
      } else await d.getByRole('button', { name: /^(Done|Look around|Close)$/ }).first().click();
      await this.settled();
    }
    return seen;
  }
  /** Advances until the condition holds. Fails loudly if it never does. */
  async until(what: string, done: () => Promise<boolean>, max = 60, choose?: (title: string) => string | undefined): Promise<string[]> {
    const seen: string[] = [];
    for (let i = 0; i < max; i++) {
      if (await done()) return seen;
      await this.button('Next week').first().click();
      await this.settled();
      seen.push(...(await this.clear(choose)));
    }
    if (await done()) return seen;
    throw new Error(`Never reached: ${what}`);
  }
  /** Where the film on screen has got to, in the words under its title. */
  stage = (label: string) => async () => (await this.page.locator('.hero').innerText()).includes(label);

  async concept(genre: string, title: string, scale = 'Contained') {
    await this.open('new');
    await this.button(genre).click();
    await this.page.getByRole('radio', { name: scale }).or(this.button(scale)).first().click();
    await this.button('Generate a concept').click();
    await this.page.getByLabel('Title', { exact: true }).fill(title);
  }
  /** Signs the nth person on the recommended list at the asking price. */
  async sign(opener: Locator): Promise<string> {
    await opener.click();
    const n = await this.dialog.locator('.item').count();
    for (let k = 0; k < Math.min(n, 8); k++) {
      await this.dialog.locator('.item').nth(k).click();
      const name = await this.dialog.getByRole('heading').first().innerText();
      const ask = this.dialog.getByRole('button', { name: 'Match the ask' });
      if (await ask.count()) {
        // Nothing to press when the offer already matches.
        if (await ask.isEnabled()) await ask.click();
        await this.dialog.getByRole('button', { name: /^Offer/ }).click();
        await expect(this.page.getByRole('dialog')).toHaveCount(0);
        return name.replace(/^.*: /, '');
      }
      await this.dialog.getByRole('button', { name: 'Back to the list' }).click();
    }
    throw new Error('Nobody would sign');
  }
  async greenlight() {
    await this.tab('Budget and dates');
    const move = this.button(/^Move it to/);
    if (await move.count()) await move.click();
    await this.button('Greenlight').click();
    await this.dialog.getByRole('button', { name: 'Greenlight' }).click();
    await expect(this.main).toContainText('Pre-production');
  }
}
