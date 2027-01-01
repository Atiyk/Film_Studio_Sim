import type { Concept } from '../gen/concept';
import { newId, vec } from '../core';
import { noiseN } from '../rng';
import type { Film, GameState } from '../types';
import { BAL } from '../config/balance';
import { expected } from './series';
import { planDurations, recommendedBudget } from './filmmath';

export function createFilm(s: GameState, studioId: number, c: Concept): Film {
  const id = newId(s);
  const budget = recommendedBudget({ ...c, lift: c.franchiseId ? expected(s.franchises[c.franchiseId]!, c.mode ?? null) : 1 });
  const film: Film = {
    id,
    title: c.title,
    synopsis: c.synopsis,
    idea: studioId === s.playerId && c.idea ? { ...c.idea, own: c.own } : null,
    studioId,
    stage: 'concept',
    created: s.week,
    source: c.source,
    genre: c.genre,
    genre2: c.genre2,
    theme: c.theme,
    theme2: c.theme2,
    tone: c.tone,
    structure: c.structure,
    runtime: c.runtime,
    rating: c.rating,
    format: c.format,
    scope: c.scope,
    characters: c.characters,
    relations: c.relations,
    script: { log: [], quality: 0, originality: 50, drafts: 0, writerId: null, writerFee: 0 },
    weeksLeft: 0,
    revision: false,
    focus: null,
    aim: null,
    attached: [],
    held: null,
    directorId: null,
    directorFee: 0,
    plan: { start: s.week + 10, ...planDurations(c, budget, null) },
    budget,
    costs: { rights: 0, development: 0, talent: 0, physical: 0, post: 0, overrun: 0, marketing: 0 },
    equity: { share: 0, amount: 0 },
    castPromise: 0,
    environment: 0,
    delays: 0,
    conflicts: [],
    incidents: [],
    alchemy: noiseN(s.seedNum, id, 77) * BAL.quality.alchemySd,
    adjust: { script: 0, direction: 0, cast: 0, production: 0, post: 0 },
    craft: null,
    reception: null,
    screened: null,
    recut: false,
    awareness: vec(),
    interest: vec(),
    campaign: null,
    deals: [],
    release: null,
    gross: vec(),
    tickets: 0,
    receipts: 0,
    theatrical: 0,
    ancillary: 0,
    investorPaid: 0,
    backend: [],
    backendPaid: 0,
    releaseType: 'wide',
    beats: {},
    library: null,
    digitalOnly: false,
    digitalWhy: null,
    homeFirst: false,
    lift: c.franchiseId ? expected(s.franchises[c.franchiseId]!, c.mode ?? null) : 1,
    approved: null,
    franchiseId: c.franchiseId ?? null,
    crossId: c.mode === 'crossover' ? (c.crossId ?? null) : null,
    mode: c.mode ?? null,
    baseTitle: c.baseTitle ?? null,
    festivals: [],
    awards: [],
    awardPush: 0,
    purse: 0,
    expected: 0,
    // A new film starts with the studio's own defaults, and can be set differently from there.
    delegate: studioId === s.playerId ? { ...s.settings.delegate } : { writing: false, casting: false, production: false, marketing: false, release: false, greenlight: false },
    castStrategy: studioId === s.playerId ? s.settings.strategy : 'balanced',
    releaseStyle: 'return',
    brief: { budget: null, objective: 'reach' },
    origin: c.origin ?? s.studios[studioId]?.home ?? 0,
    people: { development: 0, director: 0, cast: 0 },
    authorized: null,
    forecasts: [],
    tracking: [],
    auditions: [],
    direction: c.direction ?? 'balanced',
    test: null,
    clash: false,
    moment: null,
    generation: c.franchiseId ? (s.franchises[c.franchiseId]?.generation ?? 0) + (c.mode === 'reboot' ? 1 : 0) : 0,
    window: null,
  };
  s.films[id] = film;
  s.active.push(id);
  return film;
}

export function deactivate(s: GameState, film: Film): void {
  const i = s.active.indexOf(film.id);
  if (i >= 0) s.active.splice(i, 1);
}
