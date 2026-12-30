import { TONE_DEFS } from '../engine/config/story';
import { hashString } from '../engine/rng';
import type { Film, GameState, ReviewReason } from '../engine/types';

/**
 * Review copy is written from the recorded reasons a film was liked or disliked, never the other way round.
 * The lines are chosen by hashing the film, so a film's reviews never change.
 */
export interface Quote {
  text: string;
  by: string;
  outlet: string;
  good: boolean;
}
const OUTLETS = ['The Marquee', 'Second Reel', 'Aisle Seat Weekly', 'Projection', 'The Evening Ledger', 'Frame & Focus', 'Matinee Report', 'Harbor City Courier', 'Long Take', 'The Balcony', 'The Cutting Copy', 'Northern Post'];
const BYLINES = ['Odile Marchetti', 'Bram Okonkwo', 'Tess Valdivia', 'Ruben Halloran', 'Mina Farrow-Cho', 'Ignace Bell', 'Priya Lindqvist', 'Desmond Ayre', 'Carla Wrenfield', 'Yusuf Tarrant', 'Helene Bascombe', 'Otto Nakagawa'];
const HANDLES = ['reelpenny', 'backrow_ines', 'marlow.watches', 'twotickets', 'celluloidkid', 'popcorn_ethics', 'nightshift_nora', 'ozwald', 'filmgran', 'latecomer', 'quietcar', 'jun_at_the_movies'];

const NOUN: Record<Film['genre'], string> = { drama: 'a drama', comedy: 'a comedy', action: 'an action film', scifi: 'a science fiction film', thriller: 'a thriller', horror: 'a horror film', musical: 'a musical', documentary: 'a documentary' };

type Line = (x: { a: string; b: string; genre: string; tone: string; title: string }) => string;
const CRITIC: Record<ReviewReason['key'], { good: Line[]; bad: Line[] }> = {
  script: {
    good: [() => 'The screenplay never wastes a scene, and the last act lands exactly as hard as it should.', (x) => `Sharply written, this is ${x.genre} that trusts its audience to keep up.`, () => 'You could put this script on a stage with two chairs and it would still work.'],
    bad: [() => 'The script gives its characters a great deal to say and very little to do.', () => 'Every turn in the story arrives a scene after you have guessed it.', (x) => `Somewhere inside ${x.title} is a better draft.`],
  },
  direction: {
    good: [(x) => `${x.a} directs with total command of pace and tone.`, (x) => `You can feel ${x.a} making choices in every shot, and nearly all of them are right.`],
    bad: [(x) => `${x.a} never settles on what kind of film this is.`, (x) => `The staging is flat, and ${x.a} lets good moments slip by.`],
  },
  cast: {
    good: [() => 'There is not a weak link in the ensemble.', () => 'The cast lifts the quiet scenes into the best ones.'],
    bad: [() => 'The performances stay on the surface.', () => 'A cast that seems to be acting in several different films.'],
  },
  performance: {
    good: [(x) => `${x.a} is extraordinary, and the film knows it.`, (x) => `Worth the ticket for ${x.a} alone.`],
    bad: [(x) => `${x.a} looks lost in a role that asks for more.`, (x) => `The part needs weight that ${x.a} does not bring to it.`],
  },
  chemistry: {
    good: [(x) => `${x.a} and ${x.b} are electric together.`, (x) => `The film wakes up whenever ${x.a} and ${x.b} share the frame.`],
    bad: [(x) => `${x.a} and ${x.b} never seem to be in the same room.`, (x) => `We are told ${x.a} and ${x.b} matter to each other. It does not show.`],
  },
  production: {
    good: [() => 'Beautifully mounted. Every room looks lived in.', () => 'The money is on the screen, and spent with taste.'],
    bad: [() => 'The production cannot keep up with what the story asks of it.', () => 'Thin sets and hurried coverage give the game away.'],
  },
  post: {
    good: [() => 'Crisp editing and a superb sound mix.', () => 'Cut with real rhythm.'],
    bad: [() => 'The edit is ragged and the effects look unfinished.', () => 'It needed another month in the cutting room.'],
  },
  crowded: { good: [], bad: [() => 'Too many characters, too many threads, not enough film to hold them.', () => 'Overstuffed. Two of these subplots belong in a different picture.'] },
  originality: {
    good: [(x) => `Here is ${x.genre} that does not feel like anything else this year.`, () => 'Strange, specific and all the better for it.'],
    bad: [(x) => `This is ${x.genre} assembled from other people's leftovers.`, () => 'You have seen this one before, probably recently.'],
  },
  misleading: { good: [], bad: [() => 'The trailers sold a different movie. This is not it.', () => 'Nothing like what was advertised.'] },
  recast: { good: [], bad: [() => 'The new face in a familiar role is a distraction the film never gets past.', () => 'Recasting a beloved part was a gamble, and it did not pay.'] },
  clash: { good: [], bad: [() => 'Two series share the screen and never the same story.', () => 'These worlds have nothing to say to each other, and the film keeps introducing them.'] },
  fatigue: { good: [], bad: [() => 'The franchise is running on habit.', () => 'It may be time to let this story rest.'] },
  tone: { good: [(x) => `Finds a ${x.tone} register and holds it.`], bad: [(x) => `The ${x.tone} tone wobbles from scene to scene.`] },
};
const MILD = {
  good: [() => 'Solid, unshowy work. It does what it sets out to do.', (x: { genre: string }) => `A perfectly good night out for anyone in the mood for ${x.genre}.`],
  bad: [() => 'Competent, and gone from the mind by the car park.', () => 'Nothing here is terrible. Nothing here is necessary.'],
};
const CASUAL = {
  good: [() => 'had a good time, no notes', () => 'glad i went'],
  bad: [() => 'it was fine i guess', () => 'would not rush out for it'],
};
const PUBLIC: Partial<Record<ReviewReason['key'], { good: Line[]; bad: Line[] }>> = {
  script: { good: [() => 'the writing!! i want the screenplay framed'], bad: [() => 'story went nowhere and took its time getting there'] },
  direction: { good: [(x) => `${x.a} knew exactly what they were doing`], bad: [() => 'felt like nobody was steering'] },
  cast: { good: [() => 'whole cast showed up to work'], bad: [() => 'did not buy anyone in this'] },
  performance: { good: [(x) => `${x.a} deserves every prize going`], bad: [(x) => `sorry but ${x.a} was wrong for this`] },
  chemistry: { good: [(x) => `${x.a} and ${x.b} carry the entire thing and i would watch ten more`], bad: [(x) => `zero spark between ${x.a} and ${x.b}`] },
  production: { good: [() => 'looks gorgeous on a big screen'], bad: [() => 'looked cheap'] },
  crowded: { good: [], bad: [() => 'could not tell you who half those people were'] },
  misleading: { good: [], bad: [() => 'trailer lied to me'] },
  recast: { good: [], bad: [() => 'not the same without the original actor'] },
  clash: { good: [], bad: [() => 'felt like two movies fighting each other'] },
  fatigue: { good: [], bad: [() => 'ok i think i am done with this franchise'] },
  originality: { good: [() => 'have not seen anything like it in ages'], bad: [() => 'seen it before, title was different'] },
};

function write(s: GameState, f: Film, kind: 'critic' | 'public', approve: number, n: number): Quote[] {
  const rec = f.reception;
  if (!rec) return [];
  const h = (k: string) => hashString(`${f.id}:${kind}:${k}`);
  const x = { genre: NOUN[f.genre], tone: TONE_DEFS[f.tone].label.toLowerCase(), title: f.title };
  const nPos = Math.round(n * approve);
  const pool = { good: rec.reasons.filter((r) => r.good), bad: rec.reasons.filter((r) => !r.good) };
  const at = { good: 0, bad: 0 };
  const used = new Set<string>();
  const out: Quote[] = [];
  for (let i = 0; i < n; i++) {
    // Spread approval through the list instead of stacking it at the top.
    const good = Math.floor(((i + 1) * nPos) / n) > Math.floor((i * nPos) / n);
    const side = good ? 'good' : 'bad';
    let text = '';
    while (!text) {
      const r = pool[side][at[side]++];
      const lines = r ? ((kind === 'critic' ? CRITIC[r.key] : PUBLIC[r.key])?.[side] ?? []) : (kind === 'critic' ? MILD : CASUAL)[side];
      const name = (id: number | undefined, or: string) => (id !== undefined ? (s.talent[id]?.name ?? or) : or);
      const line = lines.length ? lines[h(`${side}${at[side]}`) % lines.length]! : null;
      if (line) {
        const t = line({ ...x, a: name(r?.talentId, 'The director'), b: name(r?.talentId2, 'their co-star') });
        if (!used.has(t)) text = t;
      }
      if (!r && !text) break;
    }
    if (!text) continue;
    used.add(text);
    out.push({ text, good, by: kind === 'critic' ? BYLINES[(h('by') + i) % BYLINES.length]! : HANDLES[(h('by') + i) % HANDLES.length]!, outlet: kind === 'critic' ? OUTLETS[(h('out') + i * 5) % OUTLETS.length]! : '' });
  }
  return out;
}
export const criticQuotes = (s: GameState, f: Film, n = 5) => write(s, f, 'critic', (f.reception?.critics ?? 0) / 100, n);
export const publicQuotes = (s: GameState, f: Film, n = 3) => (f.reception?.votes ? write(s, f, 'public', Math.max(0.05, Math.min(0.95, (f.reception.fans - 1) / 3.4)), n) : []);
const REASON: Record<ReviewReason['key'], [string, string]> = {
  script: ['Screenplay', 'Screenplay'], direction: ['Direction', 'Direction'], cast: ['Ensemble', 'Ensemble'], performance: ['Performance', 'Performance'], chemistry: ['Chemistry', 'Chemistry'], production: ['Production', 'Production'], post: ['Editing and effects', 'Editing and effects'], crowded: ['', 'Overcrowded story'], originality: ['Fresh idea', 'Familiar idea'], misleading: ['', 'Misleading campaign'], recast: ['', 'Recast role'], clash: ['The crossover', 'The crossover'], fatigue: ['', 'Franchise fatigue'], tone: ['Tone', 'Tone'],
};
export function reasonLabel(s: GameState, r: ReviewReason): string {
  const names = [r.talentId, r.talentId2].filter((x): x is number => x !== undefined).map((id) => s.talent[id]?.name ?? '');
  return REASON[r.key][r.good ? 0 : 1] + (names.length && r.key !== 'direction' ? `: ${names.join(' and ')}` : '');
}
