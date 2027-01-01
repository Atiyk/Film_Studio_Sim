import { IMPORTANCE, RELATION_TYPES } from '../config/story';
import type { Character, Film, Heart } from '../types';

/** What a film rests on. Read from its parts and the ties between them, unless its writer and its studio agreed on something else. */
export const HEARTS: Record<Heart, { short: string; label: string; note: string }> = {
  even: { short: 'the lead\'s story with everybody around them', label: 'The leads carry it', note: 'The leads matter most and the parts around them help.' },
  one: { short: 'one person\'s story', label: 'It rests on one part', note: 'Nearly everything depends on one performance.' },
  pair: { short: 'the story of two people', label: 'It rests on two people', note: 'The two of them, and what is between them, matter more than anybody else.' },
  group: { short: 'a story about all of them', label: 'It rests on the whole group', note: 'The smaller parts count for more, and how they play together counts too.' },
  against: { short: 'a story of two sides', label: 'It rests on both sides of the conflict', note: 'Whoever stands against the lead matters nearly as much as the lead.' },
};
type Shape = Pick<Film, 'characters' | 'relations' | 'genre' | 'genre2' | 'theme' | 'theme2' | 'structure'>;
const main = (f: Shape) => f.characters.filter((c) => c.importance !== 'minor');
const top = (f: Shape) => f.characters.find((c) => c.importance === 'lead') ?? f.characters[0];
/** The two people the strongest tie of a kind joins, the first lead's before anybody's. */
function tie(f: Shape, by: 'spark' | 'tension', least: number): [Character, Character] | null {
  const lead = top(f);
  const list = f.relations.flatMap((r) => {
    const a = f.characters.find((c) => c.id === r.a);
    const b = f.characters.find((c) => c.id === r.b);
    const v = RELATION_TYPES[r.type][by];
    return a && b && v >= least && a.importance !== 'minor' && b.importance !== 'minor' ? [{ a, b, v: v + (a === lead || b === lead ? 0.2 : 0) + (a.importance === 'lead' && b.importance === 'lead' ? 0.3 : 0) }] : [];
  }).sort((x, y) => y.v - x.v);
  return list[0] ? [list[0].a, list[0].b] : null;
}
/** Everything this set of parts could be about. */
export function heartsFor(f: Shape): Heart[] {
  const n = main(f);
  const pair = tie(f, 'spark', 0.5);
  const against = tie(f, 'tension', 0.9);
  return ['even', ...(pair && pair[0].importance === 'lead' ? ['pair' as const] : []), ...(n.length >= 5 ? ['group' as const] : []), ...(against ? ['against' as const] : []), ...(n.filter((c) => c.importance === 'lead').length === 1 ? ['one' as const] : [])] as Heart[];
}
export function heartOf(f: Shape & { heart?: Heart }): Heart {
  const can = heartsFor(f);
  // Parts can be cut after the script was agreed. What it was to be about goes with them.
  if (f.heart && can.includes(f.heart)) return f.heart;
  const is = (x: string) => f.genre === x || f.genre2 === x;
  const leads = f.characters.filter((c) => c.importance === 'lead').length;
  if (can.includes('pair') && (f.theme === 'romance' || f.theme2 === 'romance') && leads <= 3) return 'pair';
  if (can.includes('group') && (f.structure === 'ensemble' || leads >= 3)) return 'group';
  if (can.includes('against') && (is('thriller') || is('action') || is('horror'))) return 'against';
  if (can.includes('one') && (is('drama') || is('documentary')) && main(f).length <= 4) return 'one';
  return 'even';
}
/** Past this many, more parts of a size share the same room on screen instead of adding to it. */
const ROOM = { lead: 3, supporting: 5, minor: 6 } as const;
/**
 * How much of the acting each part is. Only the proportions matter, because whatever uses them divides by their sum: a film is not better for having more
 * parts, and one strong name does not hide everybody else.
 */
export function partWeights(f: Shape & { heart?: Heart }): Map<number, number> {
  const h = heartOf(f);
  const lead = top(f);
  const pair = h === 'pair' ? tie(f, 'spark', 0.5) : h === 'against' ? tie(f, 'tension', 0.9) : null;
  const n = (k: Character['importance']) => f.characters.filter((c) => c.importance === k).length;
  return new Map(f.characters.map((c) => {
    let w = IMPORTANCE[c.importance].weight * Math.min(1, ROOM[c.importance] / Math.max(1, n(c.importance)));
    if (h === 'pair') w *= pair!.includes(c) ? 1.25 : 0.85;
    else if (h === 'one') w *= c === lead ? 1.3 : 0.9;
    else if (h === 'group') w *= c.importance === 'lead' ? 0.85 : c.importance === 'supporting' ? 1.4 : 1;
    else if (h === 'against' && pair!.includes(c) && c !== lead) w = Math.max(w * 1.15, w + 0.25);
    return [c.id, w];
  }));
}
/** The people a film cannot do without, in the order they matter. Said on the cast page as part of what the film is, and never as a figure. */
export function keyParts(f: Film): Character[] {
  const w = partWeights(f);
  const list = main(f).sort((a, b) => w.get(b.id)! - w.get(a.id)! || a.id - b.id);
  const h = heartOf(f);
  return h === 'group' ? list : list.slice(0, h === 'one' ? 1 : h === 'even' ? Math.max(1, list.filter((c) => c.importance === 'lead').length) : 2);
}
