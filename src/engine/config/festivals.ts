import type { Genre } from './genres';

export interface Festival {
  id: string;
  name: string;
  /** Week of the year in which it shows its films. */
  week: number;
  note: string;
  /** Films that cost more to make than this are not what it is for. */
  most: number;
  /** Kinds of film its programmers look for. Anything else has a harder time and is not shut out. */
  likes: Genre[];
  /** Only these kinds, when it has a rule. */
  only?: Genre[];
  /** What it asks of a film, on the scale in `systems/festivals.ts`. */
  bar: number;
  /** What it weighs: a new voice against good reviews. */
  fresh: number;
  fee: number;
  travel: number;
  /** How far word of a good screening goes. */
  reach: number;
}
/** Four fictional festivals. None gives out prizes, and none promises anybody a buyer. */
export const FESTIVALS: Festival[] = [
  { id: 'saltmarsh', name: 'Saltmarsh', week: 5, note: 'January. Small films and first features.', most: 14e6, likes: ['drama', 'comedy', 'documentary'], bar: 66, fresh: 0.3, fee: 12_000, travel: 55_000, reach: 1 },
  { id: 'elise', name: 'Port Elise', week: 20, note: 'May. Serious films from everywhere, and hard to get into.', most: 70e6, likes: ['drama', 'thriller', 'musical'], bar: 76, fresh: 0.2, fee: 25_000, travel: 160_000, reach: 1.35 },
  { id: 'kingfisher', name: 'Kingfisher', week: 36, note: 'September. A broad programme, shown to a paying public.', most: 90e6, likes: ['drama', 'comedy', 'musical', 'action', 'scifi'], bar: 70, fresh: 0.12, fee: 20_000, travel: 110_000, reach: 1.2 },
  { id: 'blackout', name: 'Blackout Week', week: 41, note: 'October. Horror, thrillers and science fiction only.', most: 25e6, likes: ['horror', 'scifi'], only: ['horror', 'thriller', 'scifi'], bar: 60, fresh: 0.3, fee: 10_000, travel: 45_000, reach: 0.9 },
];
export const FESTIVAL = Object.fromEntries(FESTIVALS.map((x) => [x.id, x])) as Record<string, Festival>;
/** Weeks before a festival in which it still takes films, the week it answers, and how long ahead a film can be sent. */
export const FESTIVAL_RULES = { closes: 6, answers: 4, opens: 30, most: 3 } as const;
