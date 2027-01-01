import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { rngFor } from '../src/engine/core';
import { advanceWeek } from '../src/engine/game';
import { deadlines } from '../src/engine/insight/deadlines';
import { bidsFor } from '../src/engine/systems/distribution';
import type { Film, GameState } from '../src/engine/types';
import { shift, usd, versus } from '../src/engine/usd';
import { keep } from '../src/ui/keep';
import { lab, run, world } from './helpers';

const live = (o: { status: string }) => o.status === 'open' || o.status === 'final';
/** A finished film of the player's that critics have seen, with real offers on the desk that run to `until`. */
function onDesk(s: GameState, weeks: number): Film {
  const f = lab(s, { week: s.week + 30, marketing: 0, quality: 80, critics: 84 });
  f.studioId = s.playerId;
  if (!s.active.includes(f.id)) s.active.push(f.id);
  Object.assign(f, { stage: 'finished', release: null, campaign: null, screened: s.week, weeksLeft: 0 });
  f.modes.release = 'manual';
  s.distributionOffers = [];
  for (let i = 0; i < 20 && !s.distributionOffers.length; i++) s.distributionOffers = bidsFor(s, f, rngFor(s, 'offers'));
  for (const o of s.distributionOffers) o.expires = s.week + weeks;
  expect(s.distributionOffers.length).toBeGreaterThan(0);
  return f;
}

describe('an offer and the date on it', () => {
  it('can be signed in the week it names', () => {
    const s = world('until');
    onDesk(s, 1);
    advanceWeek(s);
    const o = s.distributionOffers[0]!;
    expect([live(o), o.expires]).toEqual([true, s.week]);
    expect(cmd.takeDistribution(s, o.id).ok).toBe(true);
  });
  it('is gone the week after, and nothing still counts it', () => {
    const s = world('until');
    const f = onDesk(s, 1);
    run(s, 2);
    const mine = s.distributionOffers.filter((o) => o.filmId === f.id);
    expect(mine.filter((o) => live(o) && o.expires < s.week)).toEqual([]);
    expect(cmd.takeDistribution(s, mine[0]!.id).ok).toBe(false);
  });
  it('is the same for a script somebody has sent', () => {
    const s = world('scripts');
    let seen = 0;
    for (let i = 0; i < 60; i++) {
      advanceWeek(s);
      seen += s.propertyOffers.filter(live).length;
      expect(s.propertyOffers.filter((o) => live(o) && o.expires < s.week)).toEqual([]);
      // Whatever can be answered and is about to go is listed with its date.
      const told = new Set(deadlines(s).map((x) => x.key));
      for (const o of s.propertyOffers) if (live(o) && !o.rival && o.expires - s.week <= 2) expect(told.has(`p${o.id}`)).toBe(true);
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('a week after a very small one', () => {
  it('gives a share while that means something, and the earlier amount once it does not', () => {
    expect([versus(112, 100), versus(60, 100), versus(999, 100), versus(1000, 100)]).toEqual(['up 12% on the week before', 'down 40% on the week before', 'up 899% on the week before', 'against $100 the week before']);
    expect([shift(112, 100), shift(60, 100), shift(100, 100), shift(5e6, 2500)]).toEqual(['+12%', '-40%', '+0%', `from ${usd(2500)}`]);
  });
});

describe('the list of films in work', () => {
  it('keeps every film where it was and puts new ones at the end', () => {
    expect(keep([5, 2, 9], [9, 5, 2])).toEqual([5, 2, 9]);
    expect(keep([5, 2, 9], [11, 9, 2])).toEqual([5, 2, 9, 11]);
    expect(keep([], [3, 1])).toEqual([3, 1]);
  });
});
