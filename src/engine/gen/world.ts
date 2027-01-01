import { BAL } from '../config/balance';
import { CHAINS } from '../config/regions';
import { DISTRIBUTOR_SEEDS, STUDIO_COLORS, STUDIO_SEEDS, type StudioSeed } from '../config/studios';
import { NG } from '../config/genres';
import { bumpRel, chainId, newId, rngFor, vec } from '../core';
import { clamp, hashString, makeStreams, type Rng } from '../rng';
import type { Difficulty, GameState, Studio } from '../types';
import { newDepartments } from '../systems/departments';
import { newServices } from '../systems/digital';
import { newMarket } from '../systems/market';
import { makeProperty } from '../systems/properties';
import { makeTalent } from '../systems/talent';
import { studioName } from './names';

export const SCHEMA = 13;
/** Raise this whenever the shared starting world changes, then run `npm run world`. */
export const WORLD_VERSION = 6;

export interface NewGameOptions {
  seed: string;
  studioName: string;
  color: string;
  mark: number;
  /** Letters for monogram and wordmark logos. Taken from the name when left out. */
  initials?: string;
  accent?: string;
  difficulty: Difficulty;
  cash?: number;
  /** Starts with the guide on. It points at the work and changes nothing about it. */
  guided?: boolean;
  /** For tests and tools: lets the industry run this long before the studio is founded. */
  historyYears?: number;
}

/** A state with nothing in it. Week 0 is the first week of Year 1. */
export function emptyState(o: Pick<NewGameOptions, 'seed' | 'difficulty'>): GameState {
  return {
    schema: SCHEMA,
    seed: o.seed,
    seedNum: hashString(o.seed),
    week: 0,
    epoch: 1,
    playerStart: 0,
    difficulty: o.difficulty,
    playerId: -1,
    rng: makeStreams(o.seed),
    nextId: 1,
    talent: {},
    studios: {},
    distributors: {},
    films: {},
    active: [],
    franchises: {},
    properties: {},
    propertyOffers: [],
    distributionOffers: [],
    exhibitionOffers: [],
    negotiations: {},
    decisions: [],
    relations: {},
    market: null as never,
    news: [],
    awards: [],
    ledger: [],
    years: [],
    agreements: {},
    proposals: [],
    roadmap: [],
    listings: [],
    filmMarket: [],
    departments: newDepartments(),
    research: null,
    dateNotices: {},
    digitalOffers: [],
    services: newServices(),
    inbox: [],
    feats: [],
    found: {},
    loans: [],
    books: [],
    yearbooks: [],
    records: [],
    views: [],
    shortlist: [],
    follows: [],
    rivalries: [],
    worldVersion: WORLD_VERSION,
    settings: { autoEvents: false, autosave: true, delegate: { writing: false, casting: false, production: false, marketing: false, release: false, greenlight: false }, strategy: 'balanced', tour: { state: 'off', filmId: null, seen: [] }, signoff: true },
    gameOver: null,
    usedTitles: {},
    usedNames: {},
  };
}

export const ACCENT = '#ffffff';
/** First letters of the words that matter, up to three. */
export function initialsOf(name: string): string {
  const words = name.replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w && !['the', 'and', 'of', 'a', 'co'].includes(w.toLowerCase()));
  const from = words.length ? words : name.trim().split(/\s+/);
  return from.map((w) => [...w][0] ?? '').join('').slice(0, 3).toUpperCase() || 'S';
}

/** `newcomer`: opens during play, smaller than its model and under a name of its own. */
export function makeStudio(s: GameState, rng: Rng, seed: StudioSeed, newcomer = false): Studio {
  const scale = newcomer ? 0.6 : 1;
  const jitter = (lo: number, hi: number) => (newcomer ? rng.range(lo, hi) : 1);
  const wobble = (sd: number) => (newcomer ? rng.normal(0, sd) : 0);
  const name = newcomer ? studioName(rng, s.usedNames) : seed.name;
  const id = newId(s);
  const bias = seed.genres.map((g) => Math.max(0.01, g * jitter(0.7, 1.35)));
  const top = Math.max(...bias);
  const st: Studio = {
    id,
    name,
    tag: seed.archetype,
    color: STUDIO_COLORS[Object.keys(s.studios).length % STUDIO_COLORS.length]!,
    mark: rng.int(0, 11),
    initials: initialsOf(name),
    accent: ACCENT,
    founded: newcomer ? s.week : -52 * (6 + ((id * 37) % 61)),
    closed: null,
    isPlayer: false,
    cash: Math.round(seed.cash * scale * jitter(0.85, 1.2)),
    prestige: clamp(seed.prestige * (0.5 + scale / 2) + wobble(4), 3, 95),
    commercial: clamp(seed.commercial * (0.5 + scale / 2) + wobble(4), 3, 97),
    talentStanding: clamp(rng.normal(54, 9), 20, 85),
    reliability: clamp(rng.normal(58, 9), 25, 90),
    regional: [0, 1, 2, 3, 4, 5].map((r) => Math.round(r === seed.home ? 122 : r === 0 ? 104 : rng.range(86, 106))) as Studio['regional'],
    recognition: clamp(seed.recognition * scale, 1, 90),
    // An established studio is known for its usual fare. A new one is known for nothing.
    identity: { genre: bias.map((g) => (newcomer ? 0 : clamp((g / top) * 0.5, 0, 0.8))), theme: {}, pair: {} },
    brand: null,
    home: seed.home,
    distributorId: null,
    ai: {
      archetype: seed.archetype,
      plan: seed.plan,
      share: newcomer ? 0 : seed.share,
      releases: [...seed.releases],
      range: [...seed.range],
      themes: seed.themes.slice(),
      animation: seed.animation,
      adapt: seed.adapt,
      series: seed.series,
      slate: seed.slate,
      budgetMu: Math.log(seed.budget),
      budgetSigma: seed.sigma,
      genreBias: bias,
      risk: clamp(seed.risk + wobble(0.08), 0.1, 0.95),
      taste: clamp(seed.taste + wobble(0.06), 0, 1),
      skill: clamp(seed.skill * 0.92 + wobble(0.03), 0.4, 1.03),
      marketingLean: seed.marketing,
      strategyShift: s.week,
      nextProject: s.week,
      form: 0,
      stance: 'steady',
      base: { slate: seed.slate, budgetMu: Math.log(seed.budget), range: [...seed.range] },
      rescues: 0,
      season: { year: -1, begun: 0, spent: 0, films: 0, money: 0 },
    },
    distressWeeks: 0,
    recent: [],
    yearly: [],
  };
  s.studios[id] = st;
  if (seed.arm) {
    const d = newId(s);
    s.distributors[d] = { id: d, name: `${name.split(' ').slice(0, -1).join(' ')} Distribution`, kind: seed.arm, studioId: id, leverage: seed.arm === 'major' ? clamp(0.45 + seed.commercial / 190, 0, 0.95) : 0.52, regions: [0, 1, 2, 3, 4, 5], genreBias: bias.map((g) => clamp(g / top - 0.45, -0.6, 0.5)), prestigeTaste: seed.taste - 0.35, fee: seed.arm === 'major' ? 0.25 : 0.22, maxMarketing: seed.arm === 'major' ? 130e6 : 36e6, cash: 0, acquire: seed.acquire, pickups: [] };
    st.distributorId = d;
  }
  CHAINS.forEach((c, i) => bumpRel(s, id, chainId(i), (seed.commercial - 40) * 0.35 * (1 - c.specialty * 0.5) + seed.prestige * 0.2 * c.specialty + rng.normal(0, 6)));
  return st;
}

/** The people, companies, tastes and material every standard game begins with. */
export function seedWorld(s: GameState): void {
  const rng = rngFor(s, 'world');
  s.market = newMarket();
  for (let i = 0; i < BAL.world.actors; i++) makeTalent(s, rng, 'actor');
  for (let i = 0; i < BAL.world.directors; i++) makeTalent(s, rng, 'director');
  for (let i = 0; i < BAL.world.writers; i++) makeTalent(s, rng, 'writer');
  for (const seed of STUDIO_SEEDS) makeStudio(s, rng, seed);
  for (const d of DISTRIBUTOR_SEEDS) {
    const id = newId(s);
    s.distributors[id] = { id, name: d.name, kind: d.kind, studioId: null, leverage: d.leverage, regions: d.regions.slice(), genreBias: d.genres.slice(), prestigeTaste: d.prestige, fee: d.fee, maxMarketing: d.max, cash: d.cash, acquire: d.acquire, pickups: [] };
  }
  for (let i = 0; i < BAL.world.properties; i++) makeProperty(s, rng);
}

export function foundPlayerStudio(s: GameState, o: NewGameOptions): Studio {
  const id = newId(s);
  const d = BAL.difficulty[o.difficulty];
  const st: Studio = {
    id,
    name: o.studioName,
    tag: 'Independent',
    color: o.color,
    mark: o.mark,
    initials: (o.initials ?? '').trim().slice(0, 4) || initialsOf(o.studioName),
    accent: o.accent ?? ACCENT,
    founded: s.week,
    closed: null,
    isPlayer: true,
    cash: Math.round(o.cash ?? d.cash),
    // Nobody has heard of the studio. Talent and partners have no opinion yet, which the numbers hold as neutral.
    prestige: 0,
    commercial: 0,
    talentStanding: 50,
    reliability: 50,
    regional: vec(100),
    recognition: 0,
    identity: { genre: Array.from({ length: NG }, () => 0), theme: {}, pair: {} },
    brand: null,
    home: 0,
    distributorId: null,
    ai: null,
    distressWeeks: 0,
    recent: [],
    yearly: [],
  };
  s.studios[id] = st;
  s.playerId = id;
  s.settings.tour = { state: o.guided ? 'on' : 'off', filmId: null, seen: [] };
  s.settings.signoff = true;
  return st;
}
