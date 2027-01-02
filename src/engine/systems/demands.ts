import { GENRE_DEFS } from '../config/genres';
import { ARCHETYPES, RELATION_TYPES, type Tone } from '../config/story';
import { clamp } from '../rng';
import type { Character, Film } from '../types';
import { weekMemo } from './filmmath';

/**
 * What a part asks of whoever plays it. Nobody is best at everything: a satire wants somebody quick, a marriage drama somebody truthful, a romantic comedy somebody
 * an audience would like to spend an evening with. It uses the four strengths people have always had and adds none.
 */
export type Story = Pick<Film, 'genre' | 'genre2'> & Partial<Pick<Film, 'tone' | 'relations' | 'characters' | 'theme' | 'theme2' | 'structure' | 'scope'>>;
export interface Demand { acting: number; charisma: number; versatility: number; genre: number }
/** Acting, charisma, versatility. */
const TONE: Record<Tone, [number, number, number]> = {
  feelgood: [0.88, 1.3, 1], serious: [1.2, 0.72, 0.95], dark: [1.15, 0.78, 1.35], satirical: [0.95, 1.05, 1.6], suspenseful: [1.06, 0.9, 1.1], inspirational: [1, 1.12, 0.9],
};
const TIES = { spark: [0.95, 1.22, 1], tension: [1.12, 1, 1.15] } as const;
export const PLAIN: Demand = { acting: 0.52, charisma: 0.29, versatility: 0.08, genre: 0.27 };

export function demandOf(c: Character, f: Story): Demand {
  const kept = weekMemo.on ? weekMemo.demand.get(c) : undefined;
  if (kept && kept.tone === f.tone) return kept.d;
  const w = ARCHETYPES[c.archetype].w;
  const g = f.genre2 ? GENRE_DEFS[f.genre].charisma * 0.7 + GENRE_DEFS[f.genre2].charisma * 0.3 : GENRE_DEFS[f.genre].charisma;
  const t = f.tone ? TONE[f.tone] : ([1, 1, 1] as const);
  let [a, b, v]: number[] = [t[0], t[1], t[2]];
  // The strongest tie a part has is what its scenes are about.
  let [spark, tension] = [0, 0];
  for (const r of f.relations ?? []) {
    if (r.a !== c.id && r.b !== c.id) continue;
    const def = RELATION_TYPES[r.type];
    if (def.spark > spark) spark = def.spark;
    if (def.tension > tension) tension = def.tension;
  }
  for (const [k, x] of [[TIES.spark, clamp((spark - 0.5) * 2, 0, 1)], [TIES.tension, clamp((tension - 0.5) * 2, 0, 1)]] as const) {
    a! *= 1 + (k[0] - 1) * x;
    b! *= 1 + (k[1] - 1) * x;
    v! *= 1 + (k[2] - 1) * x;
  }
  const d: Demand = { acting: 0.52 * w.acting * a!, charisma: (0.1 + g * 0.34) * w.charisma * b!, versatility: 0.15 * w.versatility * v!, genre: PLAIN.genre };
  if (weekMemo.on) weekMemo.demand.set(c, { tone: f.tone, d });
  return d;
}
const weigh = (d: Demand, skills: readonly number[], known: number) => (skills[0]! * d.acting + skills[1]! * d.charisma + skills[2]! * d.versatility + known * d.genre) / (d.acting + d.charisma + d.versatility + d.genre);
/** Ability in this part, 0 to 100. Being strongest at exactly what it asks is worth a few points beyond the sum, and being strong at everything else costs as many. */
export function suited(d: Demand, skills: readonly number[], known: number): number {
  const here = weigh(d, skills, known);
  return here + clamp((here - weigh(PLAIN, skills, known)) * 1.5, -6, 6);
}

/** Somebody in the story who is there for no reason the story gives, and what the story is about that nobody in it carries. */
export interface Carried { loose: number; missing: 'romance' | 'conflict' | 'closeness' | null }
/**
 * Whether the people in a story carry what it is about. A romance needs two people it is between, and may have five. A chase needs somebody on the other side. It asks for
 * no list of parts, has nothing to say about which kinds of story go together, and never reads a word anybody wrote.
 */
export function carried(f: Pick<Film, 'genre' | 'genre2' | 'theme' | 'theme2' | 'structure' | 'characters' | 'relations'>): Carried {
  const main = f.characters.filter((c) => c.importance !== 'minor');
  if (f.genre === 'documentary' || main.length < 2) return { loose: 0, missing: null };
  const ids = new Set(main.map((c) => c.id));
  const ties = f.relations.filter((r) => ids.has(r.a) && ids.has(r.b));
  const joined = new Set(ties.flatMap((r) => [r.a, r.b]));
  const loose = main.filter((c) => !joined.has(c.id)).length;
  const love = ties.some((r) => r.type === 'romanticInterest' || r.type === 'romanticPartner' || r.type === 'exPartner');
  const against = ties.some((r) => RELATION_TYPES[r.type].tension >= 0.6) || main.some((c) => ARCHETYPES[c.archetype].tension >= 0.5);
  const close = ties.some((r) => RELATION_TYPES[r.type].spark >= 0.4);
  if ([f.theme, f.structure].includes('romance') || f.structure === 'triangle') return { loose, missing: love ? null : 'romance' };
  // What is out there is enough in a story about staying alive.
  if (f.structure !== 'survival' && (f.genre === 'action' || f.genre === 'thriller' || f.structure === 'revenge')) return { loose, missing: against ? null : 'conflict' };
  if (f.genre === 'drama' || f.genre === 'comedy' || f.genre === 'musical') return { loose, missing: close || against ? null : 'closeness' };
  return { loose, missing: null };
}
/** Points of script for that, between -4 and 1.2. Somebody very good can write around most of what is missing. */
export function carries(f: Parameters<typeof carried>[0], ability: number): number {
  if (f.genre === 'documentary') return 0;
  const { loose, missing } = carried(f);
  const wrong = (missing ? 2.6 : 0) + Math.min(3, loose) * 0.6;
  return wrong ? -Math.min(4, wrong) * clamp(1.55 - ability / 100, 0.6, 1.2) : f.relations.length >= f.characters.filter((c) => c.importance !== 'minor').length ? 0.8 : 0.3;
}
