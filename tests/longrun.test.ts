import { describe, expect, it } from 'vitest';
import { BAL } from '../src/engine/config/balance';
import { advanceWeek, industry } from '../src/engine/game';
import { checkInvariants } from '../src/sim/invariants';
import { craftOfYear, measure } from '../src/sim/metrics';

describe.concurrent.each(['alpha', 'nova'])('twenty years on seed %s', (seed) => {
  // Both seeds share one thread, so the clock of each covers the two.
  it('stays healthy', { timeout: 600_000 }, () => {
    const s = industry(seed);
    const craft: number[] = [];
    for (let w = 0; w < 52 * 20; w++) {
      advanceWeek(s);
      if (w % 52 === 51) craft.push(craftOfYear(s));
      if (w % 26 === 0) expect(checkInvariants(s)).toEqual([]);
    }
    const m = measure(s);
    const late = m.years.slice(-10).map((y) => y.domestic / 1e9);
    // A stable industry: no collapse and no runaway growth.
    expect(Math.min(...late)).toBeGreaterThan(5);
    expect(Math.max(...late)).toBeLessThan(15);
    // Films do not get better every year. They settle a little above the first year, once people have worked together.
    const over = (from: number, to: number) => craft.slice(from, to).reduce((a, x) => a + x, 0) / (to - from);
    expect(over(15, 20) - over(0, 3)).toBeLessThan(6);
    expect(over(15, 20) - over(5, 10)).toBeLessThan(3);
    expect(m.criticsMean).toBeGreaterThan(48);
    expect(m.criticsMean).toBeLessThan(72);
    expect(m.criticsSd).toBeGreaterThan(14);
    expect(m.lossRate).toBeGreaterThan(0.2);
    expect(m.lossRate).toBeLessThan(0.7);
    expect(m.studiosAlive).toBeGreaterThanOrEqual(14);
    expect(m.concentration).toBeLessThan(0.82);
    expect(m.topOpeningWeekend).toBeLessThan(260e6);
    expect(m.peakTicketsPerScreen).toBeLessThanOrEqual(BAL.exhibition.maxTicketsPerDay);
    expect(m.franchises).toBeGreaterThan(20);
    for (const [g, v] of Object.entries(m.byGenre)) if (v.n > 20) expect(v.roi, g).toBeGreaterThan(-0.75);
    const alive = Object.values(s.talent).filter((t) => t.kind === 'actor' && t.retired === null);
    expect(alive.length).toBeGreaterThan(300);
    expect(alive.length).toBeLessThan(720);
    expect(alive.filter((t) => t.fame > 60).length).toBeGreaterThan(8);
    expect(alive.filter((t) => t.fame > 60).length).toBeLessThan(alive.length * 0.3);
    expect(s.awards.length).toBeGreaterThanOrEqual(36);
  });
});
