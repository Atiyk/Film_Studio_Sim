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
    /** How fast people's idea of normal follows what they are watching. About a tenth of the gap in a year. */
    settle: 0.002,
    driftShock: 0.00042,
    /** Tickets that weigh on a kind of film as much as one ordinary wide release does. */
    perLoad: 30e6,
    /** What a run usually adds up to against its first week, by release plan. */
    legs: { wide: 2.5, limited: 4, platform: 12, event: 1.4 },
    /** Decayed wide releases each genre normally has in the market, and the cost of each one above that. */
    usualLoad: [4, 3.5, 6.6, 5, 2, 3.1, 2.3, 0.25],
    fatigue: 0.024,
    min: 0.62,
    max: 1.42,
    loadDecay: 0.93,
    saturation: 0.052,
    comboSaturation: 0.11,
    heatDecay: 0.978,
  },

  season: { cap: 1.15 },
  /** How companies judge an idea before making it. `back`: what an ordinary $20M film returns per dollar. `usual`: appetite for an ordinary film. `keen`: how much more a keener audience is worth. `size`: how returns grow with budget. `least`: below this an idea is dropped. */
  slate: { back: 1.45, usual: 0.75, keen: 0.8, size: 0.86, least: 0.72, reason: 0.8 },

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
     * Money people can see, spent well, makes a film feel like an occasion. The first millions count for the most and the gain levels
     * off: `half` is the money on screen that earns 63% of it, `fit` how hard a film is marked down for spending less than its story
     * needs. `craft` is the quality that neither helps nor hurts and `per` the points to full effect.
     * `pull` moves interest in log-odds, `talk` word of mouth, `hold` how many still mean to go next week.
     */
    event: { half: 55e6, curve: 0.8, fit: 1.2, craft: 62, per: 14, pull: 0.32, talk: 0.36, hold: 0.05 },
    /**
     * What money a story can use, past its basic needs, does for how many people a film can reach: at home, abroad, and in how much it looks like something
     * to see. `size` is how much each scale has left to gain. An epic is already as big as films get.
     */
    scale: { breadth: 0.18, travel: 0.3, pull: 0.22, size: { contained: 0.6, moderate: 1, epic: 0.35 } },
    /**
     * A film with a clear audience can be sold to that audience without paying to reach everyone. `gain` is the most a perfectly aimed
     * campaign for a narrow film saves, and falls to nothing for a film that wants everybody.
     */
    aim: { gain: 0.6 },
    /** What people know a star for beyond being known. `charm` moves the pull of a name by how watchable the person is. `rush` brings opening weekend forward. */
    star: { charm: 0.35, rush: 0.12 },
    /** Spread of how a film happens to land in each region, at home and abroad. Some catch on somewhere nobody planned for. */
    local: { home: 0.2, abroad: 0.34 },
    /** Limited and platform campaigns speak to fewer people for much less money. A bigger story has more people worth speaking to, and they cost more to find. */
    targeted: { cost: { contained: 0.1, moderate: 0.2, epic: 0.35 }, cap: { contained: 0.4, moderate: 0.5, epic: 0.6 }, pull: 0.22 },
    /**
     * Audiences who have just seen nearly this film. `from`: how alike two films must be before the second one suffers, on the scale in `sameness`.
     * `memory`: weeks in which two thirds of it wears off. `own`: the least a studio's own last film counts for, because its followers saw it.
     * `most`: the log-odds lost when there has been nothing else, `per` how fast it gets there, and `bend` how much of that
     * waits for the third and fourth copy.
     */
    echo: { from: 0.58, memory: 30, own: 0.5, most: 1.9, per: 0.55, bend: 1.5 },
    /**
     * Talk around a film, 0 to 1. `usual` is what an ordinary campaign reaches by opening. `news`: share of a region newly aware in a week
     * that counts as big news. `rise` and `fall`: how fast it follows. `fresh`: weeks before a campaign starts to repeat itself.
     * `pull` moves interest in log-odds, `rush` brings opening weekend forward and `talk` lifts word of mouth, each per point from usual.
     */
    momentum: { usual: 0.42, news: 0.035, rise: 0.4, fall: 0.24, fresh: 9, pull: 0.3, rush: 0.14, talk: 0.18 },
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
  /** Opening screens for smaller release plans, as shares of a region's screens. A limited release of a mid-size film is a few theatres in every city, not a few cities. */
  formats: { limited: { contained: 0.012, moderate: 0.027, epic: 0.045 }, platform: { contained: 0.0012, moderate: 0.0018, epic: 0.0025 }, event: { contained: 0.035, moderate: 0.07, epic: 0.1 }, eventWeeks: 2, /** What an only chance to see it adds to how much people want to go, in log-odds, for a film that is wholly an occasion. */ eventPull: 0.8, /** How much more of its audience a film sold as a few nights only draws in its first week, on top of how much of an occasion it is. */ eventRush: 1.2 },
  /**
   * What a company wants back before it commits another marketing dollar. Forecasts miss, its fee is a share of receipts, and money it cannot recover is its
   * own loss, so the last dollars of a campaign have to promise more than themselves. `build`: how much of the growth hoped for from a slow release it will plan on.
   */
  planning: { keep: 0.78, build: 0.8 },

  exhibition: {
    maxTicketsPerDay: 250,
    /** No single film may hold more than this share of a circuit. */
    maxShare: 0.42,
    /** How far a playing film may spread into screens nobody else wants. */
    spread: 2.2,
    /** Share of its screens a circuit never promises to films that have yet to open, so films already playing can stay. */
    holdover: 0.1,
    /** Most of the screens still free that one renewed run may be promised. It plays on more when tickets justify it. */
    renewal: 0.35,
    guaranteeFloor: 0.55,
    /** A circuit wants to clear this many tickets per screen per day before giving a film more room. */
    targetTickets: 105,
    /** The same for an opening, booked before anyone knows. Circuits order a little generously, because a queue sent home does not come back. */
    openingTickets: 86,
    dropTickets: 17,
    /**
     * Most a film's screens may multiply in a week. `base`: by release plan, ordinary weeks. `full`: when its seats are full. `loved`: when
     * they are full, audiences rate it highly and the seats sold last week prove it. Circuits still need free screens to do it.
     */
    growth: { base: { wide: 1.12, limited: 1.1, platform: 1.6, event: 1 }, full: { wide: 2.6, limited: 1.7, platform: 5, event: 1.5 }, loved: { wide: 3, limited: 3, platform: 5, event: 2 } },
    shareBounds: { domestic: [0.42, 0.58], international: [0.33, 0.48] },
    minScreens: 6,
  },

  /**
   * What audiences make of a film. `pleased`: the audience score that neither helps nor hurts, and how many points it takes to change people's minds.
   * `idea`: spread, in log-odds of interest, of how an idea lands before opening. `night`: spread of who turns
   * up against tracking. `shield`: how much of a bad draw a very well made film is spared. `sourAt`: how
   * far below that people start to warn each other. `devoted`: the scores between which a film goes from nobody pressing it on friends to everybody. `carry`: how far word of mouth can go for a film people like; `wide`, `fresh` and `performance`: what
   * having something for everybody, a new idea and a great performance each do to that, in logs; `spread`: how much it differs between films with all of those the same; `most`: its limit. `rate` and `spark`: weekly growth. `lasts`: weeks before it tires.
   * `event`: how much more it is worth when the idea that catches on belongs to a bigger film. `talk`, `keep`, `reach`, `screens`, `told`: what full talk adds to word of mouth, to how long interest lasts, to who might come, to how fast circuits add
   * screens, and to how far the news travels. It stops adding anything once `everyone`, a share of a region's moviegoers, has been. `cold` and `drop`: the same for a film people dislike.
   */
  /** `scope`: how much further than usual a small film's fate can swing once people talk. `find`: how much readier people are to pass on something they found for themselves. */
  response: { scope: { contained: 1.45, moderate: 1.35, epic: 1.35 }, find: { contained: 0.35, moderate: 0.25, epic: 0.3 }, idea: 0.7, event: { contained: 1.05, moderate: 1.3, epic: 1.95 }, night: 0.24, shield: 0.68, pleased: { at: 6.8, width: 1.8 }, sourAt: 0.34, devoted: { from: 6.1, to: 8.9 }, carry: 0.56, wide: 0.35, spark: 1, fresh: 0.65, performance: 0.55, spread: 1.35, sell: 0.6, most: 2.8, rate: 1.15, lasts: 16, talk: 0.9, keep: 0.05, reach: 0.55, screens: 0.6, told: 1, cold: 0.6, drop: 0.16, everyone: { contained: 0.09, moderate: 0.2, epic: 0.25 }, hard: { horror: 0.28, documentary: 0.36, thriller: 0.25, drama: 0.2 } },
  /**
   * Who a film is for. `fit`: points on the audience score between the people a film suits best and people it has nothing for. `taste`: how much
   * crowds differ for no reason anyone could give. `core`: how close to the best fit counts as the people it was made for. `cross`: share of
   * the talk that reaches other kinds of moviegoer. They come only as far as the film has something for them.
   */
  audience: { fit: 1.5, taste: 0.22, core: 0.78, cross: 0.3 },
  boxOffice: {
    /** Log-odds that someone who knows about an ordinary film wants to see it, before anything about the film counts. */
    interest: -3.16,
    /** Share of the aware-and-interested pool that goes in a week, before rush and competition. */
    hazard: 0.54,
    /** How much more of its audience a film everyone knows about draws in its first week. */
    event: 0.6,
    /** How far a film everyone knows about brings out people who were not going to the movies that week, instead of filling the usual seats. */
    outing: 0.36,
    /** How quickly word of mouth turns viewers into new potential viewers. */
    wom: 0.186,
    /** Extra pull of word of mouth for films few people had heard of. Their audience is still out there to be told. */
    discovery: 1.5,
    /** What pleasing people does. `talk`: how much more a delighted viewer says, in logs. `stay`: share of the people still meaning to go who mean to next week, and `keep`
     * what hearing good things adds to it. `wait`: how far people hold out for a talked-about film that has not reached them. `reach`: how much of everyone who could like it
     * ordinary talk can find. */
    loved: { talk: 1.3, stay: 0.625, keep: 0.17, wait: 0.9, reach: 0.34 },
    /** People each satisfied viewer tells about a film, on top of the ones they bring along. */
    spreads: 2.2,
    /**
     * What it is worth to give people a kind of film they have been missing, counted in tickets. `memory`: weeks in which two thirds of a film's effect on
     * the appetite for its own kind wears off. `even`: how keen people are on an ordinary film of each genre, and `want` how much more or less is enough when
     * they are keener or cooler than that. `gain`: the most of its own audience a film can add by filling a gap. `turn`: tickets sold for each person in a
     * film's possible audience, which turns seats left unsold into people. `dated`: tickets the public expects per dollar of a film with a date.
     */
    room: { memory: 34, gain: { contained: 0.7, moderate: 0.6, epic: 0.16 }, want: 1.5, turn: 0.1, dated: 0.1, even: [0.86, 1, 0.95, 1, 0.73, 1.1, 1.03, 0.42] },
    /** Share of a region's screens at which most willing viewers have a convenient showing. */
    accessK: 0.03,
    /** Direct and general substitution between films. */
    crossBase: 0.42,
    crossOverlap: 1.6,
    spill: 0.3,
    /** What everyone who has to guess an opening allows for the competition an ordinary week brings, and for a very big film's own size. */
    forecastTrim: 0.35,
    forecastSelf: 0.9,
    /** How much one opening teaches everyone who forecasts, and how far those lessons can go. */
    learn: { rate: 0.012, min: 0.55, max: 1.25 },
    noise: 0.13,
    dayNoise: 0.05,
    minRunGross: 8_000,
  },

  /** What a digital service pays for a film that skips theatres, by scale, before its look, names and reviews count. */
  digital: { contained: 1.45e6, moderate: 4.2e6, epic: 12e6 },
  /** What each genre is worth at home against an ordinary film: how many people look for one, and what it costs to make another. Documentaries are cheap to make, so services have plenty to choose from. */
  home: { drama: 0.85, comedy: 1, action: 1.05, scifi: 1.05, thriller: 1, horror: 0.85, musical: 0.95, documentary: 0.45 },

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
    /** One exclusive digital window after a run that passed `gross` and that audiences scored at least `audience`. `share` of the home income still to come is swapped for cash, at about `premium` times its value. */
    window: { gross: 25e6, audience: 6.4, share: 0.34, premium: 0.98, weeks: 6 },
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
    /** What complete fatigue costs, in log-odds. */
    tired: 1.25,
    /** What a chapter everyone has been waiting for is worth: in how much people want it, and in how many people who seldom go come out for it. */
    event: { pull: 0.5, crowd: 0.4 },
    /** Fatigue added by a chapter that follows too soon, and by each point the audience score fell or missed. */
    rush: 15,
    restYears: 1.6,
    decline: 11,
    poor: 12,
    /** Fatigue added by a chapter for each one of its kind that came before it lately, past the second. */
    again: 13,
    fatigueDecay: 0.99,
    popularityDecay: 0.9988,
    awarenessDecay: 0.9994,
    hypeDecay: 0.97,
    /**
     * Appetite for one more, 0 to 100. Every release spends `spend` of it, a side story `side`. It comes back toward `full` by `back` a week,
     * which is about half the gap in a year and a half, and faster by up to `keen` for people who have loved every chapter. `usual` neither helps nor hurts; `pull` is the log-odds per 100 points either way.
     */
    hunger: { start: 60, spend: 0.52, side: 0.34, full: 92, back: 0.0088, keen: 0.6, usual: 58, pull: 0.75 },
    /** What it is worth to have the faces people love back, and to lose them, in log-odds at full attachment. */
    back: 0.24,
    lost: 0.36,
    /** What complete loyalty is worth, in log-odds. It is earned a chapter at a time by films people liked. */
    loyal: 0.38,
    /** Years a series must have been silent before it can start over. Long enough for a new audience, short enough for the old one to remember. */
    rebootYears: 4,
    /** How much of what tires people is put aside for a chapter that really is a different film, with new people at its center. */
    fresh: 0.35,
    /** `gain`: how much of a second series' own pull it can add to a crossover, before the followings they share. `clash`: what forcing two that do not fit costs, in log-odds. */
    cross: { gain: 0.55, clash: 0.7 },
  },

  /**
   * How theatre circuits build. `every`: years between reviews of a region. `comfortable`: tickets a screen sells a day, averaged over a whole
   * year, that circuits are content with. `pace` and `most`: how much of the excess is built, and the most in one step. `ceiling`: of the first count.
   */
  capacity: { first: 3, every: 4, comfortable: [38, 38, 38, 38, 38, 38], pace: 0.25, most: 0.045, ceiling: 1.3 },

  /**
   * How rivals answer their own results. `par`: return on three years of films that counts as ordinary (`parIndie` for producers without distribution of their own), and `spread` the distance from it
   * to a clear success or failure. `memory`: how much of last year's judgement carries over. `floor`: the smallest slate and budget a
   * company in trouble falls back to, as shares of what it set out to be. `roof`: the same for one on a long run.
   */
  ai: { projectOverlap: 1.9, par: 0.4, parIndie: 0.08, spread: 0.45, memory: 0.65, floor: { slate: 0.6, budget: 0.5 }, roof: { slate: 1.25, budget: 1.35 }, support: 3 },
} as const;
