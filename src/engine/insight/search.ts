import { isPublic } from '../core';
import type { Film, Franchise, GameState, Studio, Talent } from '../types';

export interface Found {
  films: Film[];
  people: Talent[];
  studios: Studio[];
  series: Franchise[];
}
/** Finds anything the player is allowed to know about by name. Names that start with the text come first. */
export function search(s: GameState, text: string, limit = 6): Found {
  const q = text.trim().toLowerCase();
  if (!q) return { films: [], people: [], studios: [], series: [] };
  const pick = <T>(all: T[], name: (x: T) => string, weight: (x: T) => number): T[] =>
    all
      .flatMap((x) => {
        const n = name(x).toLowerCase();
        const i = n.indexOf(q);
        return i < 0 ? [] : [{ x, k: (i === 0 ? 2000 : n[i - 1] === ' ' ? 1000 : 0) + weight(x) }];
      })
      .sort((a, b) => b.k - a.k)
      .slice(0, limit)
      .map((o) => o.x);
  return {
    films: pick(Object.values(s.films).filter((f) => f.studioId === s.playerId || isPublic(f)), (f) => f.title, (f) => (f.studioId === s.playerId ? 500 : 0) + Math.log10(1 + f.gross.reduce((a, b) => a + b, 0)) * 10),
    people: pick(Object.values(s.talent), (t) => t.name, (t) => t.fame + (t.retired === null ? 50 : 0) + (s.shortlist.includes(t.id) ? 200 : 0)),
    studios: pick(Object.values(s.studios), (x) => x.name, (x) => x.commercial + (x.closed === null ? 100 : 0)),
    series: pick(Object.values(s.franchises), (x) => x.name, (x) => x.popularity),
  };
}
