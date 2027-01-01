import { expect, test } from '@playwright/test';
import { lab, play, run, world } from '../tests/helpers';
import { Game } from './game';

/** Opens the calendar and takes the nth week on it, looking at another one first, the way anyone would. */
async function pickDate(g: Game, opener: string | RegExp, n: number) {
  await g.button(opener).first().click();
  const weeks = g.dialog.locator('button.item');
  await weeks.nth(n + 2).click();
  await expect(g.dialog).toContainText('Theatre attendance');
  // Advice is in words. Nobody can say what a week will take.
  expect(await g.dialog.innerText()).not.toMatch(/\$\d/);
  await weeks.nth(n).click();
  await g.fits();
  await g.dialog.getByRole('button', { name: /^(Open |Keep this date)/ }).click();
  await expect(g.page.getByRole('dialog')).toHaveCount(0);
}
/** A film whose run is over belongs to the library. */
const finished = (g: Game) => async () => (!/Dated|In theatres/.test(await g.page.locator('.hero').innerText()) && (await g.page.locator('nav [aria-current=page]').filter({ visible: true, hasText: 'Library' }).count()) > 0);

test('A: a first romantic comedy, from a blank page to the last week of its run, saved and reopened', async ({ page }) => {
  const g = new Game(page);
  await g.found('alpha');

  await test.step('generate a romantic comedy, change its people, and set an exact budget', async () => {
    await g.open('new');
    await g.button('Comedy').click();
    await page.getByLabel('Theme', { exact: true }).selectOption({ label: 'Romance' });
    await expect(g.main).toContainText('What audiences want');
    await g.button('Generate a concept').click();
    await page.getByLabel('Title', { exact: true }).fill('Second Hand Hearts');
    await g.button(/^Characters and relationships/).click();
    await g.main.locator('button.item').first().click();
    await g.dialog.getByLabel('Name').fill('Wren Okafor');
    await g.dialog.getByRole('button', { name: 'Done' }).click();
    // The premise follows the new name.
    await expect(page.getByLabel('Premise')).toHaveValue(/Wren/);
    await g.money('Production budget', '850,000');
    await expect(page.getByLabel('Production budget')).toHaveValue(/850,000/);
    await g.fits();
    await g.button('Add to the slate').click();
    await expect(page.getByRole('heading', { name: 'Second Hand Hearts' })).toBeVisible();
  });

  const writer = await test.step('hire a writer', () => g.sign(g.button('Find a writer').first()));
  await g.until('a finished screenplay', g.stage('Casting'), 25);
  await g.tab('Script');
  await expect(g.main).toContainText('Originality');
  await g.tab('Cast');
  await g.fits();

  const director = await test.step('negotiate with a director: a low offer is refused and costs more', async () => {
    await g.button('Hire').click();
    await g.dialog.locator('.item').first().click();
    const name = await g.dialog.getByRole('heading').first().innerText();
    await g.money('Or type an amount', '2,000', g.dialog);
    await g.dialog.getByRole('button', { name: /^Offer/ }).click();
    await expect(g.dialog).toContainText('Refused');
    await expect(g.dialog).toContainText('2 offers left');
    await g.dialog.getByRole('button', { name: 'Match the ask' }).click();
    await g.dialog.getByRole('button', { name: /^Offer/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    return name;
  });
  let lead = await test.step('cast every role, starting with a skilled unknown', async () => {
    await g.button('Cast').first().click();
    await g.dialog.getByLabel('Sort by').selectOption({ label: 'Best fit' }).catch(() => undefined);
    await page.keyboard.press('Escape');
    const name = await g.sign(g.button('Cast').first());
    for (let i = 0; i < 9 && (await g.button('Cast').count()); i++) await g.sign(g.button('Cast').first());
    await expect(g.button('Cast')).toHaveCount(0);
    return name;
  });
  await test.step('budget and greenlight', async () => {
    await g.tab('Budget and dates');
    const more = g.button('Raise the budget to cover it');
    if (await more.count()) await more.click();
    await g.fits();
    await g.greenlight();
  });
  await test.step('production through to reviews', async () => {
    await g.tab('Overview');
    const seen = await g.until('reviews', async () => {
      // Somebody signed may still leave before cameras roll. Then the part is cast again, as a player would.
      if (await g.button('Recast').count()) {
        await g.button('Recast').first().click();
        lead = await g.sign(g.button('Cast').first());
        await g.tab('Overview');
      }
      return (await g.text()).includes('CriticWire');
    }, 80);
    expect(seen.some((x) => /critics/.test(x))).toBe(true);
  });
  await test.step('compare what distributors offer, then choose', async () => {
    await g.tab('Release');
    await expect(g.main).toContainText('How should Second Hand Hearts reach people?');
    const bids = g.main.locator('.way').filter({ hasText: 'Sign with a distributor' }).getByRole('button');
    if (await bids.count()) {
      await bids.click();
      const where = (await page.getByRole('dialog').count()) ? g.dialog : g.main;
      await expect(where).toContainText('Guarantee, paid to you today');
      await expect(where).toContainText('Their fee');
      await where.getByRole('button', { name: /^Accept/ }).first().click();
      await g.dialog.getByRole('button', { name: 'Sign' }).click();
      await expect(g.main).toContainText('Signed deals');
    } else await expect(g.main).toContainText('No distributor has made an offer.');
    if (await g.button('Plan it').count()) await g.button('Plan it').click();
    if (await g.button('Pick a date').count()) await pickDate(g, 'Pick a date', 9);
    // Anything unsold can still be opened at home by hand.
    if (!(await g.main.getByText('Signed deals').count())) {
      await g.button('Limited').click();
      await g.button('North America').click();
      await g.money('Approved for advertising', '1,000,000');
      await g.button('Plan the campaign').click();
      await g.button(/^Ask circuits/).click();
      if (await g.button('Accept').count()) await g.button('Accept').first().click();
    }
    const confirm = g.button('Confirm the release');
    if (await confirm.count()) await confirm.click();
    await expect(g.main).toContainText('Dated');
  });
  await test.step('opening, run and money', async () => {
    await g.tab('Overview');
    const seen = await g.until('the end of the run', finished(g), 60);
    expect(seen.some((x) => x.includes('Second Hand Hearts: '))).toBe(true);
    await expect(g.main).toContainText('FilmIndex');
    await expect(g.main).toContainText('Framebook');
    await g.tab('Box office');
    await expect(g.main).toContainText('Domestic opening weekend');
    await g.fits();
    // The game gives the figures and leaves the reasons to the player.
    await expect(page.getByRole('tab', { name: 'Analysis' })).toHaveCount(0);
    await expect(g.main).not.toContainText('Why it did what it did');
    await g.tab('Profit and loss');
    await expect(g.main).toContainText('Costs paid by the studio');
    await g.fits();
  });
  await test.step('the people involved remember it', async () => {
    await g.tab('Overview');
    await page.getByRole('link', { name: new RegExp(director) }).first().click();
    await expect(page.getByRole('heading', { name: director })).toBeVisible();
    await expect(g.main).toContainText('Second Hand Hearts');
    await expect(g.main).toContainText('Track record');
    expect(new Set([writer, director, lead]).size).toBe(3);
  });
  await test.step('start the next one', async () => {
    await g.concept('Horror', 'The Quiet Tenant');
    await g.button('Add to the slate').click();
    await expect(page.getByRole('heading', { name: 'The Quiet Tenant' })).toBeVisible();
  });
  await test.step('F: save, reload and pick up in the same week', async () => {
    await g.open('settings');
    await page.getByLabel('Name this save').fill('After the first film');
    await g.button('Save game').click();
    await expect(g.main).toContainText('After the first film');
    await g.open('studio/cash');
    const cash = await g.main.innerText();
    await page.reload();
    await g.button(/^Continue/).first().click();
    await expect(g.button('Next week').first()).toBeVisible({ timeout: 20_000 });
    await g.open('studio/cash');
    expect(await g.main.innerText()).toBe(cash);
    await g.open('library/mine');
    await expect(g.main).toContainText('Second Hand Hearts');
    await g.button('Next week').first().click();
    await g.clear();
  });
  expect(g.errors).toEqual([]);
});

test('B: a self-released film: exact campaign, compared dates, bargained theatres, a run and its receipts', async ({ page }) => {
  // A finished film with nothing arranged yet. Everything from here on is done by hand.
  const s = world('self');
  const f = lab(s, { prefs: { title: 'The Long Way Down', genre: 'horror', theme: 'survival' }, quality: 76, crowd: 80, marketing: 1, week: s.week + 20 });
  Object.assign(f, { stage: 'finished', release: null, campaign: null, awareness: f.awareness.map(() => 0.02) });
  f.modes.release = 'manual';
  s.distributionOffers = [];
  s.studios[s.playerId]!.cash = 20e6;
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}/release`);
  await g.button('Plan it').click();
  await pickDate(g, 'Pick a date', 11);
  await g.button('North America').click();
  await g.button('Europe').click();
  await g.money('Approved for advertising', '6,250,000');
  await g.button('Plan the campaign').click();
  await expect(g.main).toContainText('$6.25M');
  await g.button('Channels and regions').click();
  await expect(page.getByLabel('Social media')).toBeVisible();
  await page.getByLabel('Europe').focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft');
  await g.fits();
  await g.button(/^Ask circuits/).click();
  const home = g.main.locator('article').filter({ hasText: 'North America' });
  const booked = await test.step('bargain, and get exactly the screens that were agreed', async () => {
    await expect(home).toContainText('Screens they cannot take back');
    await home.getByRole('button', { name: 'Make a counteroffer' }).click();
    await home.getByRole('button', { name: 'Send counteroffer' }).click();
    if (!(await home.getByRole('button', { name: 'Accept' }).count())) {
      // They walked. Another date brings them back.
      await pickDate(g, 'Change date', 14);
      await g.button(/^Ask circuits/).click();
    }
    const offered = /Screens\s+([\d,]+)/.exec(await home.innerText())![1]!;
    await home.getByRole('button', { name: 'Accept' }).click();
    await expect(home).toContainText('Booked');
    await expect(home).toContainText(`${offered} screens`);
    const abroad = g.main.locator('article').filter({ hasText: 'Europe' }).getByRole('button', { name: 'Accept' });
    if (await abroad.count()) await abroad.first().click();
    return offered;
  });
  await g.button('Confirm the release').click();
  await expect(g.main).toContainText('Dated');
  await test.step('word spreads as the campaign runs', async () => {
    const know = async () => Number(/North America.*?(\d+)%/.exec((await g.main.getByRole('region', { name: 'Awareness and interest by region' }).innerText()).replace(/\s+/g, ' '))![1]);
    const before = await know();
    for (let i = 0; i < 8; i++) {
      await g.button('Next week').first().click();
      await g.settled();
      await g.clear();
    }
    if ((await g.text()).includes('Know it')) expect(await know()).toBeGreaterThan(before);
  });
  await test.step('it opens on the screens that were booked, and plays out', async () => {
    await g.until('an opening', async () => /, opened /.test(await g.text()), 20);
    await g.open(`film/${f.id}/results`);
    await expect(g.main).toContainText('Theatre commitments');
    await expect(g.main).toContainText(booked);
    await g.tab('Overview');
    await g.until('the end of the run', finished(g), 60, (x) => (/wants? (more|to keep)/.test(x) ? 'Accept' : undefined));
    await g.open(`film/${f.id}/money`);
    await expect(g.main).toContainText('Costs paid by the studio');
    await g.open('studio/cash');
    await expect(g.main).toContainText('Theatrical receipts');
    await g.fits();
  });
  expect(g.errors).toEqual([]);
});

test('C: a series: start it, plan it, and bring the characters and their actors back', async ({ page }) => {
  const s = world('series');
  const f = play(s, lab(s, { prefs: { title: 'Lantern House', genre: 'horror', theme: 'supernatural' }, quality: 80, crowd: 86, marketing: 30e6, week: s.week + 6 }));
  s.studios[s.playerId]!.cash = 80e6;
  const star = s.talent[f.characters.find((c) => c.importance === 'lead')!.actorId!]!;
  star.retired = null;
  const g = new Game(page);
  await g.import(s);
  await g.open(`film/${f.id}`);
  await page.getByRole('tab', { name: 'Overview' }).click();
  await g.button('Create a sequel').click();
  await g.dialog.getByRole('button', { name: /Start/ }).last().click();
  // Straight to the next film. The franchise page is where the longer plan lives.
  await expect(page).toHaveURL(/new\//);
  await g.open('library/series');
  await page.getByRole('link', { name: /Lantern House/ }).first().click();
  await expect(g.main).toContainText('Roadmap');
  for (const [title, note] of [['Lantern House: The Cellar', 'The house was only the start.'], ['Lantern House: Dawn', 'Ends it.']] as const) {
    await g.button('Plan a chapter').click();
    await g.dialog.getByLabel('Working title').fill(title);
    await g.dialog.getByLabel('Notes').fill(note);
    await g.dialog.getByRole('button', { name: 'Add to the roadmap' }).click();
    await expect(g.main).toContainText(title);
  }
  await expect(g.main).toContainText('Proposed');
  await g.button('Announce').first().click();
  await expect(g.main).toContainText('Announced');
  await g.fits();
  await g.button('Start developing').first().click();
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Lantern House: The Cellar');
  const names = f.characters.filter((c) => c.importance === 'lead').map((c) => c.name);
  await expect(g.main).toContainText(names[0]!);
  await g.button('Add to the slate').click();
  await g.sign(g.button('Find a writer').first());
  await g.until('a finished screenplay', g.stage('Casting'), 25);
  await g.tab('Cast');
  await g.button('Cast').first().click();
  // Whoever made the part famous is suggested first, if they are free and willing, and always findable.
  await g.dialog.getByRole('button', { name: /^Filter/ }).click();
  await g.dialog.getByRole('button', { name: /Clear|Reset/ }).click();
  await g.dialog.getByRole('button', { name: /^Show \d/ }).click();
  await g.dialog.getByLabel('Search by name').fill(star.name);
  await expect(g.dialog.locator('.item').filter({ hasText: star.name }).last()).toBeVisible();
  await page.keyboard.press('Escape');
  await g.open('library/series');
  await page.getByRole('link', { name: /Lantern House/ }).first().click();
  await expect(g.main).toContainText('In development');
  expect(g.errors).toEqual([]);
});

test('D: scout, shortlist, compare, and sign someone for the long term', async ({ page }) => {
  const s = world('scout');
  s.studios[s.playerId]!.cash = 40e6;
  const g = new Game(page);
  await g.import(s);
  await g.open('talent');
  const rows = g.main.locator('.item');
  const names: string[] = [];
  await page.getByLabel('Sort by').selectOption('skill').catch(() => undefined);
  for (const n of [0, 1, 2]) {
    await rows.nth(n).click();
    names.push(await g.main.getByRole('heading', { level: 1 }).innerText());
    await g.button(/to your shortlist$/).click();
    await g.open('talent');
  }
  await g.button('Compare').click();
  for (const n of [0, 1]) await rows.nth(n).click();
  await g.button(/^Compare \d|^Compare$/).last().click();
  await expect(page.getByRole('region', { name: 'Side by side' })).toBeVisible();
  await g.fits();
  await page.keyboard.press('Escape');
  await g.open('talent/shortlist');
  for (const n of names) await expect(g.main).toContainText(n);
  // An unknown is happy to have someone believe in them.
  const unknown = Object.values(s.talent).filter((t) => t.kind === 'actor' && t.retired === null && !t.pact && t.skills[0] > 66).sort((a, b) => a.fame - b.fame)[0]!;
  await g.open(`person/${unknown.id}`);
  await g.button('Offer an agreement').click();
  await expect(g.dialog).toContainText('On signing');
  await g.dialog.getByLabel('Offer more than usual').focus();
  await page.keyboard.press('End');
  await g.fits();
  await g.dialog.getByRole('button', { name: /^Sign/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(g.main).toContainText('agreement with you');
  await g.open('talent/agreements');
  await expect(g.main).toContainText(unknown.name);
  await g.open('studio/cash');
  await expect(g.main).toContainText(`Agreement with ${unknown.name}`);
  expect(g.errors).toEqual([]);
});

test('E: the industry moves on: fast-forward, awards, records, rivals and changing demand', async ({ page }) => {
  const s = world('years');
  s.studios[s.playerId]!.cash = 60e6;
  run(s, 49);
  const g = new Game(page);
  await g.import(s);
  await g.open('library/awards');
  await expect(g.main).toContainText('Meridian Awards');
  // Routine news does not interrupt: many weeks pass in a few presses.
  const when = page.locator('.when:visible').filter({ hasText: 'Year' });
  const before = await when.innerText();
  for (let i = 0; i < 12 && !/Mar|Apr|May|Jun/.test(await when.innerText()); i++) {
    await g.button('How many weeks').first().click();
    await page.getByRole('menuitem', { name: /^4 weeks/ }).click();
    await g.settled();
    await g.clear();
  }
  expect(await when.innerText()).not.toBe(before);
  await g.open('library/awards');
  await expect(g.main).toContainText('Best Picture');
  await g.open('industry/rankings');
  await expect(g.main).toContainText('Year 1');
  await g.open('industry/boxoffice/share');
  await expect(g.main).toContainText('Crownlight');
  await g.open('industry/market');
  await expect(g.main).toContainText('Demand and competition');
  await g.open('industry/calendar');
  await expect(g.main).toContainText('Announced openings');
  await page.keyboard.press('/');
  await page.getByRole('dialog').getByRole('searchbox').or(g.dialog.getByRole('textbox')).first().fill('Crownlight');
  await g.dialog.getByRole('link', { name: /Crownlight/ }).or(g.dialog.getByRole('button', { name: /Crownlight/ })).first().click();
  await expect(page.getByRole('heading', { name: 'Crownlight Entertainment' })).toBeVisible();
  await expect(g.main).toContainText('Share of the domestic market');
  expect(g.errors).toEqual([]);
});

test('second route: delegated casting, a negotiated distribution deal, and a full theatrical run', async ({ page }) => {
  const g = new Game(page);
  // A career in which somebody bids for this film. A weak one can be offered only to digital services.
  await g.rich('papa', 'Harbor Nine');
  await g.concept('Thriller', 'Quiet Arrangements', 'Moderate');
  await g.button('Add to the slate').click();
  await g.sign(g.button('Find a writer').first());
  await g.until('a finished screenplay', g.stage('Casting'), 25);

  await test.step('the casting team fills every job within the budget it was given', async () => {
    await g.tab('Cast');
    await g.who();
    await g.main.getByRole('group', { name: 'Director and cast: who decides' }).getByRole('button', { name: 'Delegate' }).first().click();
    await g.dialog.getByRole('button', { name: 'Start looking' }).click();
    await g.until('a full cast', async () => /(Ready|Almost ready) to greenlight/.test(await g.text()), 20);
  });
  await g.greenlight();
  await g.tab('Overview');
  await g.until('reviews', async () => (await g.text()).includes('CriticWire'), 90);

  await test.step('compare offers, counter one, sign one', async () => {
    await g.tab('Release');
    await g.button(/^Compare \d+ contracts$/).click();
    await expect(g.button('Accept').first()).toBeVisible();
    await g.button('Negotiate').first().click();
    await g.dialog.getByLabel('Their fee').focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft');
    await g.dialog.getByRole('button', { name: 'Send counteroffer' }).click();
    await g.fits();
    await g.button('Accept').first().click();
    await g.dialog.getByRole('button', { name: 'Sign' }).click();
    await expect(g.main).toContainText('Signed deals');
  });
  await test.step('date it', async () => {
    const pick = g.button('Pick a date');
    if (await pick.count()) {
      await pick.click();
      await g.dialog.locator('button.item').filter({ hasText: /Recommended|Favorable/ }).first().click();
      await g.dialog.getByRole('button', { name: /^Open / }).click();
      await g.button('Confirm the release').click();
    }
    await g.tab('Overview');
  });
  await g.until('an opening', async () => / opened /.test(await g.text()), 90);
  await g.tab('Box office');
  await g.until('several weeks in theatres', async () => (await g.main.getByRole('region', { name: 'Weekly results' }).locator('tbody tr').count()) >= 3, 8);
  await g.tab('Profit and loss');
  await g.button('Show detail').click();
  await expect(g.main).toContainText('Kept by theatres');
  await g.fits();
  expect(g.errors).toEqual([]);
});

test('a star with a clash can be waited for by moving the shoot', async ({ page }) => {
  const g = new Game(page);
  await g.rich('kilo', 'Low Tide Pictures');
  await g.concept('Drama', 'Borrowed Weather', 'Moderate');
  await g.button('Add to the slate').click();
  await g.sign(g.button('Find a writer').first());
  await g.until('a finished screenplay', g.stage('Casting'), 25);
  await g.tab('Cast');
  const shooting = async () => /Shooting (.+) to/.exec(await g.text())![1];
  const before = await shooting();
  await g.button('Cast').first().click();
  // The list opens on people who are free and willing. Clear that to see everyone.
  await g.dialog.getByRole('button', { name: /^Filter/ }).click();
  await g.dialog.getByRole('button', { name: /Clear|Reset/ }).click();
  await g.dialog.getByRole('button', { name: /^Show \d/ }).click();
  await g.dialog.getByLabel('Sort by').selectOption('fame');
  const busy = g.dialog.locator('.item').filter({ hasText: 'Busy until' });
  await busy.first().click();
  await expect(g.dialog).toContainText('They are next free for that long from');
  await expect(g.dialog.getByRole('button', { name: /^Offer/ })).toHaveCount(0);
  await g.dialog.getByRole('button', { name: /^Move the shoot to/ }).click();
  await expect(g.dialog).not.toContainText('They are next free');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await shooting()).not.toBe(before);
  expect(g.errors).toEqual([]);
});

test('circuits ask to extend a hit, and the player bargains for more', async ({ page }) => {
  // The engine plays up to the moment, then the game opens the save like any other import.
  const s = world('hold');
  const f = lab(s, { quality: 82, crowd: 84, marketing: 25e6, week: s.week + 14, regions: [0] });
  f.modes.release = 'manual';
  for (let i = 0; i < 30 && !s.decisions.some((d) => d.kind === 'extension'); i++) run(s, 1);
  const g = new Game(page);
  await g.import(s);
  // It can be left alone, so it waits in the inbox and never stops the week.
  await g.button(/^\d+ important/).first().click();
  await g.dialog.getByRole('button', { name: /wants? more|more of|longer/i }).first().click();
  await expect(g.dialog).toContainText('North America wants more of');
  await g.dialog.getByRole('button', { name: 'Make a counteroffer' }).click();
  await g.dialog.getByLabel('Your share of the gross').focus();
  await page.keyboard.press('ArrowLeft');
  await g.dialog.getByRole('button', { name: 'Send counteroffer' }).click();
  await g.fits();
  if (await g.dialog.locator('.pick').count()) await g.dialog.locator('.pick').first().click();
  await g.clear();
  await g.button('Next week').first().click();
  await g.clear();
  await g.open(`film/${f.id}/results`);
  await expect(g.main).toContainText('Theatre commitments');
  expect(g.errors).toEqual([]);
});
