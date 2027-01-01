import { expect, test } from '@playwright/test';
import type { Film, GameState } from '../src/engine/types';
import { lab, world } from '../tests/helpers';
import { Game } from './game';

/** Three films at different points, so that what is most pressing changes as the weeks go by. */
function three(): GameState {
  const s = world('lab1');
  const add = (title: string, on: Partial<Film>, shootWeeks = 12) => {
    const f = lab(s, { marketing: 0, week: s.week + 40, prefs: { title, genre: 'drama', theme: 'family', scope: 'moderate' } });
    Object.assign(f, { release: null, campaign: null, craft: null, reception: null, screened: null, ...on });
    f.studioId = s.playerId;
    const who = (kind: 'director' | 'writer') => Object.values(s.talent).find((t) => t.kind === kind && t.retired === null)!.id;
    f.directorId = who('director');
    f.script.writerId = who('writer');
    f.modes = { ...f.modes, production: 'delegate', release: 'manual' };
    f.plan = { ...f.plan, start: s.week - 1, shootWeeks };
    if (!s.active.includes(f.id)) s.active.push(f.id);
  };
  add('Long Shoot', { stage: 'shooting', weeksLeft: 30 }, 31);
  add('Short Shoot', { stage: 'shooting', weeksLeft: 2 }, 3);
  add('In the Edit', { stage: 'post', weeksLeft: 2 });
  return s;
}

test('films keep their places and their columns while the weeks go by', async ({ page }) => {
  const g = new Game(page);
  await g.import(three());
  const list = g.main.locator('.slates').first();
  const titles = () => list.locator('.slate-film .strong').allInnerTexts();
  for (const where of ['studio', 'projects']) {
    await g.open(where);
    const first = await titles();
    expect(first.length).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < 4; i++) {
      await g.button('Next week').first().click();
      await g.settled();
      await g.clear();
      expect((await titles()).slice(0, first.length)).toEqual(first);
    }
    if (page.viewportSize()!.width < 640) continue;
    for (const part of ['.slate-date', '.stagebar']) {
      const at = await list.locator(part).evaluateAll((all) => all.map((x) => { const r = x.getBoundingClientRect(); return `${Math.round(r.left)} ${Math.round(r.width)}`; }));
      expect(new Set(at).size, part).toBe(1);
    }
  }
  await g.fits();
  expect(g.errors).toEqual([]);
});
