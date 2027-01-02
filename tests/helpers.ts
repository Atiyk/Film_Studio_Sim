import * as cmd from '../src/engine/commands';
import { filmProfit, player, rngFor, sum } from '../src/engine/core';
import { advanceWeek, newGame } from '../src/engine/game';
import { noiseN } from '../src/engine/rng';
import type { ConceptPrefs } from '../src/engine/gen/concept';
import { announce, autoBook } from '../src/engine/systems/distribution';
import { makeCampaign, refreshInterest } from '../src/engine/systems/marketing';
import { criticsScreening } from '../src/engine/systems/reception';
import type { Angle, Craft, Decision, Film, GameState, Talent, ReleaseType } from '../src/engine/types';

const worlds = new Map<string, string>();
/** A fresh copy of a generated world. Worlds are built once per seed and file. */
export function world(seed = 'test', historyYears = 2): GameState {
  const key = `${seed}:${historyYears}`;
  if (!worlds.has(key)) worlds.set(key, JSON.stringify(newGame({ seed, studioName: 'Test Pictures', color: '#2f43c4', mark: 0, difficulty: 'normal', historyYears })));
  return JSON.parse(worlds.get(key)!) as GameState;
}
export const copy = (s: GameState) => JSON.parse(JSON.stringify(s)) as GameState;
export const run = (s: GameState, weeks: number) => {
  for (let i = 0; i < weeks; i++) advanceWeek(s);
};
export const must = <T>(r: cmd.Result<T>): T => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
/** What a player in a hurry picks when a film is stuck: the first real way out. Null for any other question. */
export const wayOut = (d: Decision): string | null => (d.kind === 'impasse' ? d.options[0]!.id : null);
export const actors = (s: GameState) => Object.values(s.talent).filter((t) => t.kind === 'actor' && t.retired === null);
export const byFame = (s: GameState, dir: 1 | -1) => actors(s).sort((a, b) => dir * (a.fame - b.fame));

export interface Lab {
  prefs?: ConceptPrefs;
  /** Same craft in every department unless overridden. */
  quality?: number;
  craft?: Partial<Craft>;
  crowd?: number;
  stars?: Talent[];
  /** Overrides what critics thought. */
  critics?: number;
  marketing: number;
  angle?: Angle;
  week: number;
  regions?: number[];
  type?: ReleaseType;
  /** Neither loved nor ignored beyond its merits. Use it when a test needs a film to open or sell, and not one world's luck. */
  ordinary?: boolean;
}
const plain = (s: GameState, id: number) => [[41, 0], [47, 0], [43, 0], [43, 1], [48, 0]].every(([a, b]) => Math.abs(noiseN(s.seedNum, id, a!, b!)) < 0.5);
/** Puts a finished film with known qualities into a release slot, through the same code every studio uses. */
export function lab(s: GameState, o: Lab): Film {
  player(s).cash = 2e9;
  const idea = cmd.draftConcept(s, { genre: 'thriller', genre2: null, theme: 'mystery', theme2: null, tone: 'suspenseful', scope: 'moderate', format: 'live', rating: 'PG-13', runtime: 110, structure: 'mystery', ...o.prefs });
  // A film's own luck follows its number.
  if (o.ordinary) while (!plain(s, s.nextId)) s.nextId++;
  const f = must(cmd.createProject(s, idea));
  const cast = o.stars ?? byFame(s, 1).slice(100, 106);
  f.characters.forEach((c, i) => {
    if (cast[i]) c.actorId = cast[i]!.id;
    c.perf = 60;
  });
  const q = o.quality ?? 64;
  f.craft = { script: q, direction: q, cast: q, production: q, post: q, total: q, crowd: o.crowd ?? q, ...o.craft };
  f.script = { quality: q, originality: 52, drafts: 1, writerId: null, writerFee: 0, log: [] };
  f.stage = 'finished';
  f.modes.release = 'delegate';
  f.costs.physical = f.budget.physical;
  f.costs.post = f.budget.post;
  criticsScreening(s, f);
  if (o.critics !== undefined) f.reception!.critics = o.critics;
  refreshInterest(s, f);
  if (o.type) f.releaseType = o.type;
  const regions = o.regions ?? [0, 1, 2, 3, 4, 5];
  announce(s, f, o.week).selfReleased = regions;
  f.campaign = makeCampaign(s, f, o.marketing, regions, o.week - s.week);
  f.brief.budget = o.marketing;
  if (o.angle) must(cmd.setCampaign(s, f.id, { budget: o.marketing, angle: o.angle, mix: f.campaign.mix, holdback: 0.12 }));
  autoBook(s, f, rngFor(s, 'ai'));
  f.stage = 'scheduled';
  return f;
}
export const gross = (f: Film) => sum(f.gross);
export function play(s: GameState, f: Film): Film {
  for (let i = 0; i < 80 && f.stage !== 'library'; i++) advanceWeek(s);
  if (f.stage !== 'library') throw new Error(`${f.title} never finished its run (${f.stage})`);
  return f;
}
/** Runs the same film under two sets of conditions in identical copies of several worlds. */
export function compare(a: (s: GameState) => Lab, b: (s: GameState) => Lab, seeds = ['lab1', 'lab2', 'lab3', 'lab4']): { a: Film; b: Film }[] {
  return seeds.map((seed) => {
    const x = world(seed);
    const y = world(seed);
    return { a: play(x, lab(x, a(x))), b: play(y, lab(y, b(y))) };
  });
}
/** What the same film grosses each time it is made, smallest first: `draws` films in each world that differ only in their luck. One hit can outweigh everything else in a sum, so use the middle of this for what usually happens. */
export const grosses = (make: (s: GameState) => Lab, draws: number, seeds?: string[]): number[] => luck(make, draws, seeds).sort((a, b) => a - b);
/** The same, in the order they were made, so that two versions of a film can be compared under equal luck. */
export const luck = (make: (s: GameState) => Lab, draws: number, seeds = ['lab1', 'lab2', 'lab3', 'lab4']): number[] =>
  seeds.flatMap((seed) => Array.from({ length: draws }, (_, i) => {
    const s = world(seed);
    s.nextId += i * 37;
    return gross(play(s, lab(s, make(s))));
  }));
export const middle = (sorted: number[]) => sorted[Math.floor(sorted.length / 2)]!;
export const total = (list: { a: Film; b: Film }[], side: 'a' | 'b', get: (f: Film) => number = gross) => sum(list.map((x) => get(x[side])));
/** Plays very cheap films people love, opened in the cities where they can be sold, until one has made a profit. Any single small film can still miss, and the tests that use this are not about that. */
export function success(s: GameState, title = 'The Loud One'): Film {
  for (let i = 0; i < 12; i++) {
    const f = lab(s, { prefs: { title, scope: 'contained' }, type: 'limited', marketing: 3e6, week: s.week + 9, quality: 84, crowd: 86, critics: 92 });
    f.costs.physical = 2e5;
    f.costs.post = 1e5;
    play(s, f);
    if (filmProfit(f) > 0) return f;
  }
  throw new Error('Twelve loved films in a row lost money.');
}
