import { BAL } from '../config/balance';
import { CHAINS } from '../config/regions';
import { DISTRIBUTOR_SEEDS, STUDIO_COLORS, STUDIO_SEEDS, type StudioSeed } from '../config/studios';
import { GENRES, NG } from '../config/genres';
import { bumpRel, chainId, newId, rngFor, sum, vec } from '../core';
import { clamp, hashString, makeStreams, type Rng } from '../rng';
import type { Difficulty, Film, GameState, Studio } from '../types';
import { roleFit } from '../systems/casting';
import { createFilm, deactivate } from '../systems/film';
import { foundFranchise, franchiseConcept, franchiseResult } from '../systems/franchise';
import { newMarket } from '../systems/market';
import { assembleCraft } from '../systems/production';
import { makeProperty } from '../systems/properties';
import { audienceVerdict, criticsScreening } from '../systems/reception';
import { announce } from '../systems/distribution';
import { livingTalent, makeTalent } from '../systems/talent';
import { generateConcept } from './concept';
import { studioName } from './names';

export const SCHEMA = 2;

export interface NewGameOptions {
  seed: string;
  studioName: string;
  color: string;
  mark: number;
  difficulty: Difficulty;
  startYear: number;
  cash?: number;
  /** Genres the studio wants to be known for. A small head start in identity, nothing more. */
  mandate?: number | null;
  historyYears?: number;
}

export function emptyState(o: Pick<NewGameOptions, 'seed' | 'difficulty' | 'startYear'> & { historyYears: number }): GameState {
  return {
    schema: SCHEMA,
    seed: o.seed,
    seedNum: hashString(o.seed),
    week: 0,
    epoch: o.startYear - o.historyYears,
    playerStart: o.historyYears * 52,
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
    settings: { autoEvents: false, autosave: true, pauseOnNews: false },
    gameOver: null,
    usedTitles: {},
    usedNames: {},
  };
}

export function makeStudio(s: GameState, rng: Rng, seed: StudioSeed, scale = 1): Studio {
  const name = studioName(rng, s.usedNames);
  const id = newId(s);
  const bias = seed.genres.map((g) => Math.max(0.01, g * rng.range(0.7, 1.35)));
  const top = Math.max(...bias);
  const st: Studio = {
    id,
    name,
    tag: seed.archetype,
    color: STUDIO_COLORS[Object.keys(s.studios).length % STUDIO_COLORS.length]!,
    mark: rng.int(0, 11),
    // Studios that exist when the world begins have a past; later ones start fresh.
    founded: s.week === 0 ? -52 * (6 + ((id * 37) % 61)) : s.week,
    closed: null,
    isPlayer: false,
    cash: Math.round(seed.cash * scale * rng.range(0.85, 1.2)),
    prestige: clamp(seed.prestige * (0.5 + scale / 2) + rng.normal(0, 4), 3, 95),
    commercial: clamp(seed.commercial * (0.5 + scale / 2) + rng.normal(0, 4), 3, 97),
    talentStanding: clamp(rng.normal(54, 9), 20, 85),
    reliability: clamp(rng.normal(58, 9), 25, 90),
    regional: [Math.round(rng.range(98, 116)), ...[0, 0, 0, 0, 0].map(() => Math.round(rng.range(82, 112)))] as Studio['regional'],
    recognition: clamp(seed.commercial * 0.8 * scale, 2, 85),
    identity: { genre: bias.map((g) => clamp((g / top) * 0.6 * scale, 0, 0.8)), theme: {} },
    distributorId: null,
    ai: {
      archetype: seed.archetype,
      slate: seed.slate,
      budgetMu: Math.log(seed.budget),
      budgetSigma: seed.sigma,
      genreBias: bias,
      risk: clamp(seed.risk + rng.normal(0, 0.08), 0.1, 0.95),
      taste: clamp(seed.taste + rng.normal(0, 0.06), 0, 1),
      skill: clamp(seed.skill * BAL.difficulty[s.difficulty].aiSkill * 1.08 + rng.normal(0, 0.03), 0.4, 1.03),
      marketingLean: seed.marketing,
      strategyShift: s.week,
      nextProject: s.week,
    },
    distressWeeks: 0,
    yearly: [],
  };
  s.studios[id] = st;
  if (seed.arm) {
    const d = newId(s);
    s.distributors[d] = { id: d, name: `${name.split(' ')[0]} Distribution`, kind: seed.arm, studioId: id, leverage: seed.arm === 'major' ? clamp(0.62 + seed.commercial / 320, 0, 0.95) : 0.52, regions: [0, 1, 2, 3, 4, 5], genreBias: bias.map((g) => clamp(g / top - 0.45, -0.6, 0.5)), prestigeTaste: seed.taste - 0.35, fee: seed.arm === 'major' ? 0.25 : 0.22, maxMarketing: seed.arm === 'major' ? 120e6 : 30e6, cash: 0 };
    st.distributorId = d;
  }
  CHAINS.forEach((c, i) => bumpRel(s, id, chainId(i), (seed.commercial - 40) * 0.35 * (1 - c.specialty * 0.5) + seed.prestige * 0.2 * c.specialty + rng.normal(0, 6)));
  return st;
}

/** Everything that exists on day one of the simulated record. */
export function seedWorld(s: GameState): void {
  const rng = rngFor(s, 'world');
  s.market = newMarket(rng);
  for (let i = 0; i < BAL.world.actors; i++) makeTalent(s, rng, 'actor');
  for (let i = 0; i < BAL.world.directors; i++) makeTalent(s, rng, 'director');
  for (let i = 0; i < BAL.world.writers; i++) makeTalent(s, rng, 'writer');
  for (const seed of STUDIO_SEEDS) makeStudio(s, rng, seed);
  for (const d of DISTRIBUTOR_SEEDS) {
    const id = newId(s);
    s.distributors[id] = { id, name: d.name, kind: d.kind, studioId: null, leverage: d.leverage, regions: d.regions.slice(), genreBias: d.genres.slice(), prestigeTaste: d.prestige, fee: d.fee, maxMarketing: d.max, cash: d.cash };
  }
  seedArchive(s, rng);
  for (let i = 0; i < BAL.world.properties; i++) makeProperty(s, rng);
}

/** Films from before the simulated record: the credits established people arrive with, and the roots of existing series. */
function seedArchive(s: GameState, rng: Rng): void {
  const studios = Object.values(s.studios);
  const actors = livingTalent(s, 'actor').filter((t) => t.debut < -150);
  const directors = livingTalent(s, 'director').filter((t) => t.debut < -100);
  const writers = livingTalent(s, 'writer');
  const make = (st: Studio, week: number, f: Film, keep = false) => {
    const now = s.week;
    s.week = week;
    f.created = week - 80;
    if (!keep || f.directorId === null) f.directorId = rng.weighted(directors, (d) => 4 + d.fame * 0.6 + d.skills[0] * 0.2).id;
    f.script.writerId = rng.pick(writers).id;
    f.script.quality = clamp(s.talent[f.script.writerId]!.skills[0] * 0.75 + 15 + rng.normal(0, 7), 25, 92);
    f.script.originality = Math.round(clamp(rng.normal(52, 14), 10, 95));
    f.script.drafts = 1;
    const used = new Set<number>();
    for (const c of f.characters) {
      if (c.importance === 'minor') continue;
      const o = c.originId !== null ? s.franchises[f.franchiseId!]?.characters.find((x) => x.id === c.originId)?.actorId : null;
      const fits = o ? [s.talent[o]!] : actors.filter((t) => !used.has(t.id) && roleFit(s, t, c, f) > 0);
      if (!fits.length) continue;
      const t = o ? fits[0]! : rng.weighted(fits, (x) => (c.importance === 'lead' ? 3 + x.fame ** 1.5 * 0.2 : 20 + x.fame) * (0.5 + x.skills[0] / 100));
      c.actorId = t.id;
      used.add(t.id);
    }
    const total = Math.min(260e6, Math.exp(st.ai!.budgetMu + rng.normal(0.15, st.ai!.budgetSigma * 0.8)));
    f.scope = total < 8e6 ? 'contained' : total < 70e6 ? 'moderate' : 'epic';
    f.costs.physical = f.budget.physical = Math.round(total * 0.62);
    f.costs.post = f.budget.post = Math.round(total * 0.16);
    f.costs.talent = Math.round(total * 0.22);
    f.costs.marketing = Math.round(total * 0.5);
    assembleCraft(s, f);
    criticsScreening(s, f);
    audienceVerdict(s, f);
    const mult = Math.exp(rng.normal(0.95 + (f.reception!.audience - 6.3) * 0.38, 0.6));
    const ww = clamp(total * mult, 2e5, 1.6e9);
    const split = [0.42, 0.2, 0.2, 0.06, 0.08, 0.04].map((x) => x * rng.range(0.7, 1.3));
    const t = sum(split);
    f.gross = split.map((x) => Math.round((ww * x) / t)) as Film['gross'];
    f.tickets = Math.round(f.gross[0] / 15 + (ww - f.gross[0]) / 10);
    f.reception!.votes = Math.round(f.tickets * 0.004) + 900;
    f.reception!.fanVotes = Math.round(f.tickets * 0.0012) + 500;
    announce(s, f, week);
    f.release!.announced = week - 40;
    f.release!.openingWeekend = Math.round(f.gross[0] * rng.range(0.26, 0.42));
    f.release!.openingDay = Math.round(f.release!.openingWeekend * 0.38);
    f.archival = true;
    f.stage = 'library';
    f.receipts = f.theatrical = Math.round(ww * 0.42);
    deactivate(s, f);
    for (const id of [...used, f.directorId!, f.script.writerId]) s.talent[id]!.films.push(f.id);
    const core = [...used, f.directorId!];
    for (let i = 0; i < core.length; i++) for (let j = i + 1; j < core.length; j++) bumpRel(s, core[i]!, core[j]!, rng.normal(6, 9), 1);
    for (const id of core) bumpRel(s, id, st.id, rng.normal(7, 8), 1);
    s.week = now;
  };
  const weeks = () => -rng.int(20, 52 * 11);
  // Series first: each has a real first film, real characters and the actors who played them.
  const owners = studios.filter((x) => x.ai!.budgetMu > Math.log(6e6)).sort((a, b) => b.commercial - a.commercial);
  const plan = [0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 6];
  for (const i of plan) {
    const st = owners[i % owners.length]!;
    const genre = rng.weighted(GENRES.filter((g) => g !== 'documentary' && g !== 'drama'), (g) => st.ai!.genreBias[GENRES.indexOf(g)]! ** 1.3);
    let at = -rng.int(52 * 4, 52 * 11);
    const f = createFilm(s, st.id, generateConcept(s, rng, { genre, source: 'original' }));
    f.gross = [2e8, 0, 0, 0, 0, 0];
    make(st, at, f);
    f.reception!.audience = Math.max(f.reception!.audience, 6.6 + rng.next());
    f.gross = f.gross.map((x) => Math.round(x * 1.8)) as Film['gross'];
    const now = s.week;
    s.week = at;
    const fr = foundFranchise(s, f);
    fr.lastRelease = at;
    s.week = now;
    const count = rng.int(0, 3);
    for (let k = 0; k < count; k++) {
      at += rng.int(90, 150);
      if (at > -20) break;
      const g = createFilm(s, st.id, franchiseConcept(s, rng, fr, 'sequel'));
      g.directorId = rng.chance(0.55) ? f.directorId : null;
      make(st, at, g, true);
      g.gross = g.gross.map((x) => Math.round(x * 1.4)) as Film['gross'];
      franchiseResult(s, g);
      fr.fatigue *= 0.6;
    }
    fr.fatigue *= Math.pow(BAL.franchise.fatigueDecay, Math.min(150, -fr.lastRelease));
    fr.popularity = clamp(fr.popularity, 32, 84);
  }
  for (let i = 0; i < 70; i++) {
    const st = rng.weighted(studios, (x) => x.ai!.slate);
    const genre = rng.weighted(GENRES, (g) => st.ai!.genreBias[GENRES.indexOf(g)]!);
    make(st, weeks(), createFilm(s, st.id, generateConcept(s, rng, { genre, source: 'original' })));
  }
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
    founded: s.week,
    closed: null,
    isPlayer: true,
    cash: Math.round(o.cash ?? d.cash),
    prestige: 8,
    commercial: 6,
    talentStanding: 50,
    reliability: 50,
    regional: vec(100),
    recognition: 1,
    identity: { genre: Array.from({ length: NG }, (_, g) => (g === o.mandate ? 0.12 : 0)), theme: {} },
    distributorId: null,
    ai: null,
    distressWeeks: 0,
    yearly: [],
  };
  s.studios[id] = st;
  s.playerId = id;
  return st;
}
