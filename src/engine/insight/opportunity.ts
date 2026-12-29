import { type Genre, GENRES } from '../config/genres';
import { themeRegion } from '../config/demand';
import { REGIONS } from '../config/regions';
import type { Scope, Tone } from '../config/story';
import { GENRE_THEMES } from '../config/themes';
import { activeFilms, isPublic, sum, vec } from '../core';
import { logistic } from '../rng';
import { audienceCeiling, forecast, marketHeat, supplyDrag } from '../systems/boxoffice';
import { allocate, applyBudget, budgetTotal, suggestedTotal } from '../systems/budget';
import { genreIdx, overlap, segmentAppeal } from '../systems/filmmath';
import { fatigueOf } from '../systems/market';
import { knownPull, makeCampaign, plannedAwareness } from '../systems/marketing';
import { expectedHome } from '../systems/results';
import type { Film, GameState, ReleaseType, Talent } from '../types';
import { direction, type Direction, level } from './market';

/**
 * What the market offers one kind of film at one size, with the parts kept apart: how many people would enjoy
 * it, how much they want it now, who else is making it, and what an ordinary, competently made one would
 * return on its cost. The last is worked out by the same rules that sell tickets, for a film nobody has made.
 */
export interface Opportunity {
  genre: Genre;
  theme: string;
  scope: Scope;
  /** People worldwide who would enjoy it if they all knew and cared. */
  audience: number;
  /** 100 is an average film with nobody else making the same thing. */
  demand: number;
  direction: Direction;
  change: number;
  /** Weight of similar films in theatres or coming within six months. 0 is none. */
  rivals: number;
  /** Share of the audience that recent films of the kind have used up, plus tiredness with the genre. */
  worn: number;
  /** Production and marketing for a film of this size. */
  cost: number;
  gross: number;
  /** Expected result over cost, for the producer: -0.3 loses thirty cents on the dollar. */
  back: number;
}
/** How famous a lead a film of each size can usually afford. */
const LEAD: Record<Scope, number> = { contained: 28, moderate: 55, epic: 78 };
const ADS: Record<Scope, number> = { contained: 0.55, moderate: 0.55, epic: 0.55 };
/** Studios seldom pay for everything a script asks for, and less so the bigger it is. */
const THRIFT: Record<Scope, number> = { contained: 0.9, moderate: 0.7, epic: 0.52 };
/** Reviews of a decent film, and of the kind that carries a small serious one. */
const DECENT = { critics: 60, audience: 6.5 };
const ACCLAIMED = { critics: 84, audience: 7.4 };

const TONE: Record<Genre, Tone> = { drama: 'serious', comedy: 'feelgood', action: 'suspenseful', scifi: 'suspenseful', thriller: 'suspenseful', horror: 'dark', musical: 'feelgood', documentary: 'serious' };
/** An ordinary film of this kind. It exists only for this sum and never enters the game. */
function sample(s: GameState, genre: Genre, theme: string, scope: Scope, acclaimed: boolean, releaseType: ReleaseType): Film {
  const role = (id: number, importance: 'lead' | 'supporting') => ({ id, name: '', archetype: 'hero', importance, gender: null, age: 35, demand: 50, actorId: -1, salary: 0 });
  const f = {
    id: -1, studioId: s.playerId, genre, genre2: null, theme, theme2: null, tone: TONE[genre], structure: 'classic', runtime: 110, rating: genre === 'horror' ? 'R' : 'PG-13', format: 'live', scope, stage: 'concept',
    characters: [role(1, 'lead'), role(2, 'supporting'), role(3, 'supporting')], relations: [], directorId: null, franchiseId: null, mode: null, source: 'original', origin: 0, environment: 0, craft: null, screened: null,
    reception: { ...(acclaimed ? ACCLAIMED : DECENT), reviews: 0, votes: 0, fans: 3, fanVotes: 0, history: [], reasons: [] }, releaseType, beats: {}, campaign: null, awareness: vec(), interest: vec(), gross: vec(), deals: [], release: null,
    budget: { physical: 0, post: 0, contingency: 0 }, people: { development: 0, director: 0, cast: 0 }, costs: { rights: 0, development: 0, talent: 0, physical: 0, post: 0, overrun: 0, marketing: 0 }, equity: { share: 0, amount: 0 },
  } as unknown as Film;
  applyBudget(f, allocate(suggestedTotal(f, THRIFT[scope]), f));
  return f;
}
/** The state as the sums need it, with one unremarkable lead in it instead of everybody. */
function stage(s: GameState, fame: number): GameState {
  const lead = { id: -1, kind: 'actor', fame, reputation: 55, followers: 0, traits: [], skills: [55, 55, 55, 60], assoc: GENRES.map(() => 40), regional: vec(100) } as unknown as Talent;
  return { ...s, talent: { [-1]: lead } };
}
export interface Look {
  scope: Scope;
  /** Judge it as a well-reviewed film opening in a few theatres. */
  acclaimed?: boolean;
  region?: number | null;
}
export function opportunity(s: GameState, genre: Genre, theme: string, look: Look, world = stage(s, LEAD[look.scope]), live = coming(s)): Opportunity {
  if (look.acclaimed || look.scope !== 'contained') return judge(s, genre, theme, look, look.acclaimed ? 'platform' : 'wide', world, live);
  // A small film goes out whichever way pays better.
  const [a, b] = [judge(s, genre, theme, look, 'wide', world, live), judge(s, genre, theme, look, 'limited', world, live)];
  return a.back > b.back ? a : b;
}
function judge(s: GameState, genre: Genre, theme: string, look: Look, type: ReleaseType, world: GameState, live: Live[]): Opportunity {
  const f = sample(s, genre, theme, look.scope, !!look.acclaimed, type);
  const m = s.market;
  const here = look.region ?? null;
  const at = (v: readonly number[]) => (here === null ? sum(v) : v[here]!);
  const production = budgetTotal(f);
  const ads = Math.round(production * (look.acclaimed ? 0.45 : ADS[look.scope]));
  const all = REGIONS.map((_, r) => r);
  const camp = makeCampaign(world, f, ads, all, 12);
  const awareness = all.map((r) => plannedAwareness(world, f, camp, r));
  const interest = all.map((r) => Math.min(0.72, logistic(knownPull(world, f, r, camp))));
  const tickets = forecast(world, f, s.week + 20, { awareness, interest }).total;
  const gross = tickets.map((t, r) => t * REGIONS[r]!.ticketPrice);
  const receipts = sum(gross.map((g, r) => g * REGIONS[r]!.distributorShare));
  const home = expectedHome({ ...f, gross: gross as Film['gross'] }, sum(gross), receipts, null);
  const seg = segmentAppeal(f);
  const crowd = sum(live.map((x) => Math.max(0, overlap({ seg, genre, genre2: null, theme, theme2: null }, { ...x.f, seg: x.seg }) - 0.35) * x.size));
  const then = m.history[Math.max(0, m.history.length - 14)];
  const now = level(genre, theme, m.genre, m.theme);
  const change = then ? (now - level(genre, theme, then.genre, then.theme)) * 100 : 0;
  const g = genreIdx(genre);
  const target = level(genre, theme, m.genreTarget.map((x, i) => x - fatigueOf(s, i)), m.themeTarget);
  const cost = production + ads;
  return {
    genre, theme, scope: look.scope,
    audience: at(all.map((r) => sum(audienceCeiling(world, f, r, seg)))),
    demand: marketHeat(s, f, 1) * (here === null ? 1 : m.taste[here]![g]!) * 100,
    direction: direction(now, target, change), change,
    rivals: crowd,
    worn: 1 - supplyDrag(s, f) + Math.max(0, fatigueOf(s, g)),
    cost,
    gross: at(gross),
    back: (receipts + home - cost) / cost,
  };
}
interface Live { f: Film; seg: number[]; size: number }
/** Films audiences will be choosing between, playing now or opening within six months. */
const coming = (s: GameState): Live[] => activeFilms(s).filter((f) => isPublic(f) && (f.stage === 'released' ? f.release!.weeks.length < 4 : !f.release || f.release.week - s.week < 26)).map((f) => ({ f, seg: segmentAppeal(f), size: f.scope === 'epic' ? 1 : f.scope === 'moderate' ? 0.6 : 0.25 }));

export type Lens = 'budget' | 'large' | 'under' | 'growing' | 'saturated' | 'prestige' | 'regional';
export const LENSES: Record<Lens, { label: string; note: string; scope: Scope; acclaimed?: true }> = {
  budget: { label: 'Best on a small budget', note: 'Kinds of film where a small budget goes furthest.', scope: 'contained' },
  large: { label: 'Largest audiences', note: 'The most people to sell to, at full scale. Reaching them costs the most too.', scope: 'epic' },
  under: { label: 'Underserved', note: 'People want these and few are being made.', scope: 'moderate' },
  growing: { label: 'Growing', note: 'Demand is up on a year ago, or heading up.', scope: 'moderate' },
  saturated: { label: 'Saturated', note: 'Too many alike, too recently. Wait, or make something different.', scope: 'moderate' },
  prestige: { label: 'Prestige', note: 'What a well-reviewed film opening in a few theatres could do. Weaker reviews would do much worse.', scope: 'contained', acclaimed: true },
  regional: { label: 'By region', note: 'Where each region leans furthest from the rest of the world.', scope: 'moderate' },
};
const SERIOUS: Genre[] = ['drama', 'documentary', 'thriller', 'musical'];
/** The kinds of film that stand out through one lens, best first. Pairs the genre rarely makes are left out. */
export function scan(s: GameState, lens: Lens, opts: { scope?: Scope; region?: number | null } = {}, n = 12): Opportunity[] {
  const def = LENSES[lens];
  const look: Look = { scope: opts.scope ?? def.scope, acclaimed: !!def.acclaimed, region: opts.region ?? null };
  const world = stage(s, LEAD[look.scope] + (look.acclaimed ? 14 : 0));
  const live = coming(s);
  const rows: Opportunity[] = [];
  for (const genre of lens === 'prestige' ? SERIOUS : GENRES) for (const theme of GENRE_THEMES[genre]!) rows.push(opportunity(s, genre, theme, look, world, live));
  const lean = (o: Opportunity) => (look.region == null ? 0 : s.market.taste[look.region]![genreIdx(o.genre)]! * themeRegion(o.theme, look.region));
  const score: Record<Lens, (o: Opportunity) => number> = {
    budget: (o) => o.back, large: (o) => o.audience, under: (o) => o.demand * (1 - o.worn) - o.rivals * 6, growing: (o) => o.change + (o.direction === 'rising' ? 6 : o.direction === 'edging up' ? 3 : 0), saturated: (o) => o.worn * 100 + o.rivals * 2, prestige: (o) => o.back, regional: lean,
  };
  const keep: Partial<Record<Lens, (o: Opportunity) => boolean>> = { under: (o) => o.rivals < 4 && o.demand > 95, growing: (o) => o.change > 1 || o.direction === 'rising' || o.direction === 'edging up', saturated: (o) => o.worn > 0.08 || o.rivals > 7 };
  const seen: Partial<Record<Genre, number>> = {};
  const most = lens === 'regional' || lens === 'saturated' || lens === 'large' ? 4 : 3;
  return rows.filter(keep[lens] ?? (() => true)).sort((a, b) => score[lens](b) - score[lens](a) || a.theme.localeCompare(b.theme)).filter((o) => (seen[o.genre] = (seen[o.genre] ?? 0) + 1) <= most).slice(0, n);
}
export const rivalWord = (x: number) => (x < 2 ? 'Light' : x < 4 ? 'Some' : x < 7 ? 'Heavy' : 'Crowded');
