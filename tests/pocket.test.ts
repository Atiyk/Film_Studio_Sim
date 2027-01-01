import { describe, expect, it } from 'vitest';
import { player } from '../src/engine/core';
import { newGame } from '../src/engine/game';
import { checkInvariants } from '../src/sim/invariants';
import { begin, type Card, deal, type Gauge, gauges } from '../src/ui/pocket/run';

/** Plays films the pocket way, answering by turns, and hands each question to `see`. */
function play(seed: string, films: number, side: (n: number) => 0 | 1, see: (c: Card, before: Record<Gauge, number>, after: Record<Gauge, number>) => void) {
  const s = newGame({ seed, studioName: 'Pocket Pictures', color: '#74223a', mark: 0, difficulty: 'normal' });
  s.settings.tour.state = 'off';
  s.settings.signoff = false;
  const r = begin();
  for (let n = 0; r.films < films; n++) {
    expect(n, seed).toBeLessThan(films * 32);
    const c = deal(s, r);
    const before = gauges(s);
    (c.choices[side(n)] ?? c.choices[0]).do();
    see(c, before, gauges(s));
  }
  return s;
}
describe('the pocket prototype', () => {
  it('takes every film from an idea to an ending, whatever is answered', () => {
    for (const [seed, side] of [['p1', () => 0], ['p2', () => 1], ['p3', (n: number) => (n % 2) as 0 | 1], ['e', (n: number) => (n % 3 ? 0 : 1)]] as [string, (n: number) => 0 | 1][]) {
      const ends: Card[] = [];
      let cards = 0;
      const s = play(seed, 2, side, (c, before, after) => {
        cards++;
        const text = [c.name, c.line, ...c.facts, ...c.choices.map((x) => x.label)].join(' ');
        expect(text).not.toMatch(/undefined|NaN|\{|\[object/);
        expect(new Set(c.choices.map((x) => x.label)).size, text).toBe(c.choices.length);
        // Whatever moves at once has its dot.
        for (const g of Object.keys(before) as Gauge[]) if (Math.abs(before[g] - after[g]) > 1e-9) expect(c.choices.some((x) => x.moves.includes(g)), `${c.id}: ${g}`).toBe(true);
        if (c.id === 'end') ends.push(c);
      });
      expect(ends.length, seed).toBe(2);
      expect(cards / 2, seed).toBeGreaterThan(7);
      expect(cards / 2, seed).toBeLessThan(26);
      expect(checkInvariants(s), seed).toEqual([]);
      expect(Number.isFinite(player(s).cash)).toBe(true);
    }
  });
});
