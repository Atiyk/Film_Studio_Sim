import type { Difficulty } from '../types';

/**
 * Every tuning constant in the simulation. If a number changes how the game plays, it belongs here
 * (or in the genre, theme, region, story and calendar tables beside this file).
 * docs/SIMULATION.md explains the reasoning; `npm run sim` shows the effect.
 */
export const BAL = {
  world: { actors: 470, directors: 96, writers: 120, properties: 34, /** Weeks of quiet development that fill the opening pipeline. Nothing is released in them. */ pipelineWeeks: 66, /** Weeks over which films finished before Year 1 may start looking for a date. */ openingSpread: 14 },

  difficulty: {
    // Money and access to money. The world, the people, the audience and every price are the same. How bold rivals are is the only other thing that differs: see `rivalry` below.
    easy: { cash: 15e6, credit: 1.3, interest: 0.0014, investors: 0.04 },
    normal: { cash: 10e6, credit: 1, interest: 0.0018, investors: 0 },
    hard: { cash: 5e6, credit: 0.75, interest: 0.0023, investors: -0.04 },
  } satisfies Record<Difficulty, Record<string, number>>,
  /**
   * What poor work costs a film. It scales only what is already wrong: a part nobody could play, a story no one on the film could hold together, a shoot without the money it needed, trouble left
   * alone, a promise the film does not keep. Work that is sound meets the same public everywhere, and every studio answers to the same figure.
   */
  consequence: { easy: 0.7, normal: 1.1, hard: 1.6 } satisfies Record<Difficulty, number>,
  /**
   * How hard other companies compete. It changes what they try and never what anything is worth: films, audiences, prices, odds and money are the same for everybody.
   * `court`: how often a rival casting over the same dates goes after somebody in open talks with the player. `drive`: how much of an earned good run a company turns into bolder
   * offers, scripts and plans. `hold`: how readily a company with the stronger film keeps its date. `read`: error in how it reads the calendar and an idea, against its usual one. `notice`: how
   * much more often it goes after people in talks with a studio everybody can see is doing well. `ideas`: how many more ideas it compares before it picks one. `polish`: how much better a script has
   * to be before it stops rewriting. `judge`: how well it tells one candidate from another.
   */
  rivalry: {
    easy: { court: 0.3, drive: 0.6, hold: 0.3, read: 1.2, notice: 0.08, ideas: 0, polish: -3, judge: 0.94 },
    normal: { court: 0.45, drive: 1.15, hold: 0.6, read: 0.95, notice: 0.22, ideas: 0, polish: 0, judge: 1 },
    hard: { court: 0.6, drive: 1.6, hold: 0.82, read: 0.65, notice: 0.34, ideas: 2, polish: 4, judge: 1.1 },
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
    /** What a point of ability adds to a fee. Steep for casts and directors, so that the best cast is a real choice against the rest of the budget. Writers stay as they were: a dearer script line starved small films of a decent draft. */
    skillSlope: { actor: 0.035, director: 0.035, writer: 0.006 },
    /** Ability at which a fee is what fame alone would make it. Set where the whole trade's bill for the people it hires stays what it was, so that only who gets the money changes. */
    skillPivot: { actor: 68, director: 72, writer: 50 },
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
    /** Points of audience reaction lost to a pitch for another kind of film, and won or lost by how well the film keeps the promise it was sold on. */
    /** What poor work costs before difficulty: points for each point a part is badly cast by, a director falls short by, or a shoot went without. */
    poor: { part: 0.3, director: 0.2, money: 0.6 },
    misled: 12,
    promise: 4,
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
    /** How far paid advertising decides which of a film's possible audience have heard of it. */
    meets: 0.85,
    again: 1.7,
    /** What the right channel for a film is worth in interest, in log-odds. */
    says: 0.8,
    /** Worth of advertising after opening, for a film people shrugged at, and what being loved adds to it. */
    late: { base: 0.5, liked: 0.62 },
    /** Dollars (North American cost) for the awareness curve to bend: 1 - exp(-spend / k). */
    awarenessK: 64e6,
    awarenessPower: 0.72,
    /**
     * How the look of a film moves interest, in log-odds. `short` is the cost of looking cheaper than the story
     * needs. `spectacle` is what money on screen is worth per tenfold above `even`, for genres sold on it.
     */
    production: { short: 0.8, even: 14e6, spectacle: 0.3, top: 1.4 },
    /**
     * Money people can see, spent well, makes a film feel like an occasion. The first millions count for the most and the gain levels
     * off: `half` is the money on screen that earns 63% of it, `fit` how hard a film is marked down for spending less than its story
     * needs. `craft` is the quality that neither helps nor hurts and `per` the points to full effect.
     * `pull` moves interest in log-odds, `talk` word of mouth, `hold` how many still mean to go next week.
     */
    event: { half: 95e6, curve: 0.9, fit: 1.2, craft: 62, per: 14, pull: 0.36, talk: 0.42, hold: 0.05 },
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
    /**
     * What it costs to be known by everybody a film is for, against a film for everybody, when it opens everywhere. A story of ordinary size has fewer people
     * to find than an epic does, and telling the rest about it is money nobody has to spend.
     */
    everywhere: { contained: 0.8, moderate: 0.72, epic: 1.06 },
    /** Spread of how a film happens to land in each region, at home and abroad. Some catch on somewhere nobody planned for. */
    local: { home: 0.2, abroad: 0.34 },
    /** Limited and platform campaigns speak to fewer people for much less money. A bigger story has more people worth speaking to, and they cost more to find. */
    targeted: { cost: { contained: 0.1, moderate: 0.175, epic: 0.35 }, cap: { contained: 0.4, moderate: 0.54, epic: 0.6 }, pull: 0.22 },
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
    /**
     * What a studio's own commercial record is worth at its best to a company deciding on its next film: off the receipts it has to expect, on its willingness to bid, off its
     * fee and on its advance. It never changes what the film itself is expected to sell.
     */
    proof: { bar: 0.35, appetite: 0.24, fee: 0.026, advance: 0.16 },
    /**
     * A guarantee that grows with the film, from companies that would rather pay for a success than for a hope. `often`: how many work this way. `at`: the gross that brings it, against what they expect.
     * `less`: how much smaller the first guarantee is for it, and `more` the share of what they would still pay that it adds.
     */
    raise: { often: 0.4, at: 1.4, less: 0.25, more: 0.75 },
    /** Part of the campaign a distributor carries itself. `from`: how keen it has to be. `often`: how many companies work this way. `price`: how much of it they ask back in a larger fee. */
    /**
     * What a company's word is worth to theatres beyond its size, film by film. `slow` and `minor`: what a major loses on a film that does not open everywhere, and on a small one. `calling`
     * and `acclaim`: what a specialist gains on its own kind of film and on one critics love. `epic`: what it loses on one built for everybody.
     */
    clout: { slow: 0.3, minor: 0.16, calling: 0.3, acclaim: 0.34, proof: 0.1, epic: 0.12, abroad: 0.22 },
    /** What a company gets out of a marketing dollar that another would not, by the same reasons. */
    edge: { proof: 0.09, calling: 0.18, acclaim: 0.18, minor: 0.14, epic: 0.08, abroad: 0.14, most: 0.45 },
    /** `beyond`: how much less a specialist makes of an event that is not its kind of film. `small`: how far down it will look for one that is. */
    beyond: 0.22,
    small: 0.5,
    share: { from: 0.24, often: 0.45, most: 0.5, rate: 1.1, price: 0.55 },
  },
  /** Opening screens for smaller release plans, as shares of a region's screens. A limited release of a mid-size film is a few theatres in every city, not a few cities. */
  formats: { limited: { contained: 0.012, moderate: 0.027, epic: 0.045 }, platform: { contained: 0.0012, moderate: 0.0018, epic: 0.0025 }, event: { contained: 0.035, moderate: 0.07, epic: 0.1 }, eventWeeks: 2,
    /**
     * A platform release once it has opened. `hold`: share of its campaign kept back until it goes wider. `wait`: weeks of results before anybody talks about more. `ready`: how full the rooms have to be, against what circuits
     * hope for. `step`: how far circuits multiply a full run at once, with `extra` screens (North American) on top, and `most` the largest share of a region's screens they go to.
     * `perScreen`: dollars of campaign for each new screen at home. `times` and `apart`: how often the question comes up. `ask`: what a studio may try to get instead of what is offered.
     */
    build: { hold: 0.6, wait: 2, ready: 0.62, step: 2.5, extra: 120, most: { contained: 0.036, moderate: 0.055, epic: 0.09 }, perScreen: 5500, times: 3, apart: 3, ask: 1.35 },
    /** What an only chance to see it adds to how much people want to go, in log-odds, for a film that is wholly an occasion. */ eventPull: 0.8, /** How much more of its audience a film sold as a few nights only draws in its first week, on top of how much of an occasion it is. */ eventRush: 1.2 },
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
   * up against tracking. `shield`: how much of a bad draw a very well made film is spared. `again`: how much harder one falls on a chapter of something people have seen many times. `sourAt`: how
   * far below that people start to warn each other. `devoted`: the scores between which a film goes from nobody pressing it on friends to everybody. `carry`: how far word of mouth can go for a film people like; `wide`, `fresh` and `performance`: what
   * having something for everybody, a new idea and a great performance each do to that, in logs; `spread`: how much it differs between films with all of those the same; `most`: its limit. `rate` and `spark`: weekly growth. `lasts`: weeks before it tires.
   * `event`: how much more it is worth when the idea that catches on belongs to a bigger film. `talk`, `keep`, `reach`, `screens`, `told`: what full talk adds to word of mouth, to how long interest lasts, to who might come, to how fast circuits add
   * screens, and to how far the news travels. It stops adding anything once `everyone`, a share of a region's moviegoers, has been. `cold` and `drop`: the same for a film people dislike.
   */
  /** `scope`: how much further than usual a small film's fate can swing once people talk. `find`: how much readier people are to pass on something they found for themselves. */
  response: { scope: { contained: 1.15, moderate: 1.35, epic: 1.8 }, find: { contained: 0.35, moderate: 0.25, epic: 0.3 }, idea: 0.7, event: { contained: 1.05, moderate: 1.3, epic: 1.95 }, night: 0.24, shield: 0.68, again: 1, pleased: { at: 6.8, width: 1.8 }, sourAt: 0.34, devoted: { from: 6.1, to: 8.9 }, carry: 0.56, wide: 0.35, spark: 1, fresh: 0.65, performance: 0.55, spread: 1.35, sell: 0.6, most: 2.8, rate: 1.15, /** News of a success elsewhere. `from`: how loud it has to be there. `rate`: share of the people who had not heard of it who do in a week, at its loudest. */ abroad: { from: 0.45, rate: 0.09, known: 0.45 }, lasts: 16, talk: 0.9, keep: 0.05, reach: 0.55, screens: 0.6, told: 1, cold: 0.6, drop: 0.16, everyone: { contained: 0.09, moderate: 0.2, epic: 0.4 }, hard: { horror: 0.28, documentary: 0.36, thriller: 0.25, drama: 0.2 } },
  /**
   * Who a film is for. `fit`: points on the audience score between the people a film suits best and people it has nothing for. `taste`: how much
   * crowds differ for no reason anyone could give. `core`: how close to the best fit counts as the people it was made for. `cross`: share of
   * the talk that reaches other kinds of moviegoer. They come only as far as the film has something for them.
   */
  audience: { fit: 1.9, taste: 0.22, core: 0.78, cross: 0.3 },
  boxOffice: {
    /** Log-odds that someone who knows about an ordinary film wants to see it, before anything about the film counts. */
    interest: -3.28,
    /** Share of the aware-and-interested pool that goes in a week, before rush and competition. */
    hazard: 0.54,
    /** How much more of its audience a film everyone knows about draws in its first week. */
    event: 0.6,
    /**
     * A film that is the event of its week. `from` and `over`: its demand against everybody who goes to the movies that week, where it starts to be one and how
     * much more makes it one entirely. `self`: how much any film runs into its own size. `out`: how far it brings out people who were staying at home instead of filling the usual seats. `extra`: the part of its
     * crowd that no other film would have had.
     */
    occasion: { self: 2.2, from: 0.2, over: 0.7, out: 0.75, extra: 0.4 },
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
     * they are keener or cooler than that. `gain`: the most of its own audience a film can add by filling a gap, and `crowd` the number of people waiting, in North American
     * tickets, at which it adds half of that. A few people with nothing to see are a smaller chance than many with too little. `turn`: tickets sold for each person in a
     * film's possible audience, which turns seats left unsold into people. `dated`: tickets the public expects per dollar of a film with a date.
     */
    room: { memory: 34, gain: { contained: 0.7, moderate: 0.85, epic: 0.2 }, crowd: 3e6, want: 1.5, turn: 0.1, dated: 0.1, even: [0.86, 1, 0.95, 1, 0.73, 1.1, 1.03, 0.42] },
    /** Share of a region's screens at which most willing viewers have a convenient showing. */
    accessK: 0.03,
    /** What films take from each other's audience. `crossBase` is the general part, for films with nothing in common: an evening out is an evening out. `crossOverlap` is the part that comes from wanting the same people. */
    crossBase: 0.24,
    crossOverlap: 2.1,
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
  /** Services after the same film. `near`: how close another has to value it. `raise`: what each one adds to the price. `keen`: how good the film has to be before anybody minds losing it. */
  digitalRivalry: { near: 0.72, raise: 0.14, keen: 66 },
  /** What each genre is worth at home against an ordinary film: how many people look for one, and what it costs to make another. Documentaries are cheap to make, so services have plenty to choose from. */
  home: { drama: 0.85, comedy: 1, action: 1.05, scifi: 1.05, thriller: 1, horror: 0.85, musical: 0.95, documentary: 0.45 },

  /**
   * People who come to the player with several films in mind. Looked at every four weeks: `chance` of one, plus up to `known` for a studio everybody has heard of, never above
   * `most`. `films`: how many a studio must have released before anybody trusts it with a plan. `stature`: how well known somebody must be to ask for this. `stranger`: standing a
   * studio needs, prestige and commercial together, before people it has never worked with come. `cash`: they do not ask for a payment above this share of what the studio has.
   * `apart`: weeks between one and the next. `memory`: weeks before the same person tries again. `price`: what they ask against the usual fee, for the least and the best known.
   * `signing`: share of all the fees paid on the day. `penalty`: share of the first fee owed for each film never made. `story`: how often they bring the first one with them.
   */
  proposals: { chance: 0.03, known: 0.14, most: 0.14, films: 2, stature: 48, stranger: 90, cash: 0.3, apart: 20, memory: 130, price: [1.05, 1.45], signing: 0.18, penalty: 0.4, story: 0.6, /** How often another company has heard about the plan as well. */ rival: 0.45 },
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
    /** `expect`: how much bigger a chapter has to look after a long run of loved ones. `drift`: points a quarter by which interest in a series moves for reasons of its own. */
    expect: 0.22,
    drift: 4,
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
  ai: { projectOverlap: 1.9, par: 0.7, parIndie: 0.18, spread: 0.45, memory: 0.65, floor: { slate: 0.6, budget: 0.5 }, roof: { slate: 1.25, budget: 1.35 }, support: 3,
    /**
     * What a company is moves with what it has done. Each year `rise` of the distance it has grown past its usual size becomes its usual size, and `fall` of what it
     * has shrunk by. `slate`: more films than this a year is more than one company can look after. `usual`: a company whose usual film costs this much gains half as much ambition from success. `most`: the largest budget anybody plans on.
     */
    drift: { rise: 0.07, fall: 0.09, slate: 44, usual: 100e6, most: 330e6 },
    /**
     * Money a company keeps. `due`: share of what it still owes on films it has begun, because their predecessors are earning meanwhile. In shares of a usual year's films: `ahead` for the films it will begin next, `release` for selling them when it releases its own, `growth` on top when
     * it is getting bigger. `pay`: how much of anything beyond that goes to its owners each quarter.
     */
    keep: { due: 0.5, ahead: 0.45, release: 0.12, growth: 0.2, pay: 0.75 } },
} as const;
