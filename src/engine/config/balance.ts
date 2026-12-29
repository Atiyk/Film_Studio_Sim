import type { Difficulty } from '../types';

/**
 * Every tuning constant in the simulation. If a number changes how the game plays, it belongs here
 * (or in the genre, theme, region, story and calendar tables beside this file).
 * docs/SIMULATION.md explains the reasoning; `npm run sim` shows the effect.
 */
export const BAL = {
  world: { actors: 470, directors: 96, writers: 120, properties: 34, /** Weeks of quiet development that fill the opening pipeline. Nothing is released in them. */ pipelineWeeks: 66, /** Weeks over which films finished before Year 1 may start looking for a date. */ openingSpread: 14 },

  difficulty: {
    // Money and access to money. Nothing else: the world, the people, the audience and every price are the same.
    easy: { cash: 15e6, credit: 1.3, interest: 0.0014, investors: 0.04 },
    normal: { cash: 10e6, credit: 1, interest: 0.0018, investors: 0 },
    hard: { cash: 5e6, credit: 0.75, interest: 0.0023, investors: -0.04 },
  } satisfies Record<Difficulty, Record<string, number>>,

  talent: {
    /** Annual share of the actor pool replaced by newcomers. */
    entrantsPerYear: { actor: 33, director: 5, writer: 8 },
    /** Fewest and most in any one year, whatever the population needs. */
    entrantRange: { actor: [25, 45], director: [3, 7], writer: [5, 12] },
    retireFrom: 58,
    /** Development per film, before modifiers. */
    growth: 2,
    /** Random yearly drift in each skill. */
    drift: 1.1,
    /** Yearly pull of every skill toward the middle; staying exceptional takes work. */
    fade: 0.08,
    /** The same pull on genre know-how. Without it every working veteran ends up a master of everything. */
    genreFade: 0.07,
    declineAge: 61,
    declinePerYear: 0.55,
    breakthrough: 0.035,
    fameDecayPerYear: 0.09,
    fameFloorShare: 0.35,
    followersPerFame: 0.105,
  },

  salary: {
    base: { actor: 26_000, director: 60_000, writer: 38_000 },
    fameSlope: { actor: 0.0675, director: 0.058, writer: 0.05 },
    reputationSlope: 0.009,
    skillSlope: 0.006,
    /** How far the hidden floor sits under the opening ask. */
    floorMin: 0.72,
    floorMax: 0.93,
    raiseMin: 0.05,
    raiseMax: 0.14,
    maxAttempts: 3,
    /** Discount on small productions: talent scales down for work they want. */
    indieDiscount: 0.55,
    /**
     * Returning to a series. `premium` is added to the market price at full importance; `profit` is the part of the
     * studio's own profit on the last film people hope to share, never more than `most` times their market price.
     */
    series: { premium: 0.9, profit: { lead: 0.03, supporting: 0.008, minor: 0.001, director: 0.03, writer: 0.01 }, most: 2.5 },
  },

  willingness: { threshold: 40 },

  script: {
    weeks: [6, 16] as [number, number],
    revisionWeeks: [3, 7] as [number, number],
    mean: 0.62,
    noise: 6.5,
    revisionGain: 6,
    revisionNoise: 3.4,
  },

  production: {
    preWeeks: [4, 12] as [number, number],
    shootWeeks: [4, 20] as [number, number],
    postWeeks: [4, 30] as [number, number],
    /** Per-week chance that an on-set event is drawn for a shooting film. */
    eventChance: 0.075,

  },

  quality: {
    weights: [0.3, 0.25, 0.25, 0.12, 0.08],
    alchemySd: 4.6,
    directorNoise: 5.5,
    castNoise: 6,
    productionNoise: 3.5,
    crowdMid: 63,
    /** How far expectations follow the recent average, and how fast that average moves per film. */
    standardPull: 0.5,
    standardRate: 0.012,
    /** Critics' approval curve: score at which half approve, and how sharply opinion divides. */
    criticMid: 64,
    criticWidth: 11,
    criticNoise: 3.6,
    crowdNoise: 3.4,
  },

  market: {
    /** Weekly pull of demand back to its target. */
    revert: 0.03,
    shock: 0.0035,
    /** Long-run targets: how much of last week's drift carries on, the pull home, and fresh drift. */
    driftKeep: 0.985,
    driftHome: 0.00006,
    driftShock: 0.00042,
    /** Decayed wide releases each genre normally has in the market, and the cost of each one above that. */
    usualLoad: [3.4, 4.2, 5, 3, 3.6, 4.2, 1.4, 0.4],
    fatigue: 0.024,
    min: 0.62,
    max: 1.42,
    loadDecay: 0.93,
    saturation: 0.052,
    comboSaturation: 0.11,
    heatDecay: 0.978,
  },

  season: { cap: 1.15 },

  marketing: {
    /** Dollars (North American cost) for the awareness curve to bend: 1 - exp(-spend / k). */
    awarenessK: 64e6,
    awarenessPower: 0.72,
    /**
     * How the look of a film moves interest, in log-odds. `short` is the cost of looking cheaper than the story
     * needs. `spectacle` is what money on screen is worth per tenfold above `even`, for genres sold on it.
     */
    production: { short: 0.8, even: 14e6, spectacle: 0.42, top: 1.05 },
    /**
     * A big film that is also good becomes an event. `from` is the money on screen where that starts and `span` the tenfolds
     * until it counts in full; `craft` is the quality that neither helps nor hurts and `per` the points to full effect.
     * `pull` moves interest in log-odds, `talk` word of mouth, `hold` how many still mean to go next week, `luck` how much of a bad roll is forgiven.
     */
    event: { from: 30e6, span: 0.6, craft: 62, per: 14, pull: 0.26, talk: 0.4, hold: 0.05, luck: 0.6 },
    /** Limited and platform campaigns speak to fewer people for much less money. */
    targeted: { cost: 0.13, cap: 0.4, pull: 0.22 },
    /** Log-odds lost for each recent similar release by the same studio. */
    repeat: 0.14,
    awarenessCap: 0.96,
    decay: 0.985,
    maxWeeks: 14,
  },

  distribution: {
    offerWeeks: 4,
    counterWalkBase: 0.12,
    /** The most a buyer advances: this many times the production cost, plus the base. */
    advanceCap: 1.1,
    advanceBase: 300_000,
  },
  /** Opening screens and later growth for smaller release plans, as shares of a region's screens. */
  formats: { limited: 0.012, platform: 0.0012 },

  exhibition: {
    maxTicketsPerDay: 250,
    /** No single film may hold more than this share of a circuit. */
    maxShare: 0.42,
    /** Share of its screens a circuit never promises to films that have yet to open, so films already playing can stay. */
    holdover: 0.05,
    guaranteeFloor: 0.55,
    /** A circuit wants to clear this many tickets per screen per day before giving a film more room. */
    targetTickets: 105,
    dropTickets: 17,
    shareBounds: { domestic: [0.42, 0.58], international: [0.33, 0.48] },
    minScreens: 6,
  },

  boxOffice: {
    /** Log-odds that someone who knows about an ordinary film wants to see it, before anything about the film counts. */
    interest: -2.91,
    /** Share of the aware-and-interested pool that goes in a week, before rush and competition. */
    hazard: 0.54,
    /** How quickly word of mouth turns viewers into new potential viewers. */
    wom: 0.34,
    /** Extra pull of word of mouth for films few people had heard of. */
    discovery: 0.9,
    /** Share of a region's screens at which most willing viewers have a convenient showing. */
    accessK: 0.03,
    /** Direct and general substitution between films. */
    crossBase: 0.42,
    crossOverlap: 1.6,
    spill: 0.3,
    forecastTrim: 0.4,
    noise: 0.13,
    dayNoise: 0.05,
    minRunGross: 8_000,
  },

  ancillary: {
    /**
     * Producer-side home, streaming and television value. `perGross` follows the box office. `base` is what buyers
     * pay for a title people have heard of, and is earned with audience and reviews, never granted.
     */
    perGross: 0.8,
    base: 1_400_000,
    years: 5,
    startAfter: 9,
    /** Yearly licence value after the first window, as a share of what home release made. */
    tail: 0.02,
  },

  finance: {
    creditBase: 1.5e6,
    creditPerReputation: 90_000,
    distressWeeks: 10,
    /** Lenders count part of the income films already in the library still have to deliver. */
    library: 0.35,
    /** Weeks to pay back a bank loan, and what a rescue costs on top of the usual interest. */
    loanWeeks: 156,
    rescueRate: 0.0035,
  },

  franchise: {
    /** Fatigue added by a chapter that follows too soon, and by each point the audience score fell or missed. */
    rush: 15,
    restYears: 1.6,
    decline: 11,
    poor: 12,
    fatigueDecay: 0.985,
    popularityDecay: 0.9988,
    awarenessDecay: 0.9994,
    hypeDecay: 0.97,
  },

  /** `trimBelow` and `growAbove`: return on two years of films at which a rival makes fewer and cheaper ones, or more. */
  ai: { minCashWeeks: 20, projectOverlap: 1.9, trimBelow: 0.2, growAbove: 0.45 },
} as const;
