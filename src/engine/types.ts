import type { Genre } from './config/genres';
import type { RegionVec } from './config/regions';
import type { Archetype, ContentRating, Format, Importance, RelationType, Scope, Tone, Trait } from './config/story';
import type { RngState, StreamName } from './rng';

export type TalentKind = 'actor' | 'director' | 'writer';
export type Gender = 'f' | 'm';

/** An exclusive hold on a person's time. Two bookings for one person never overlap. */
export interface Booking {
  filmId: number;
  start: number;
  /** Exclusive. */
  end: number;
}

export interface Talent {
  id: number;
  kind: TalentKind;
  name: string;
  gender: Gender;
  /** Absolute week of birth (negative). */
  born: number;
  debut: number;
  retired: number | null;
  /**
   * Four craft skills, 1-100. Actor: acting, charisma, versatility, professionalism.
   * Director: directing, creativity, leadership, efficiency. Writer: writing, creativity, versatility, professionalism.
   */
  skills: [number, number, number, number];
  fame: number;
  reputation: number;
  followers: number;
  /** Real ability per genre. */
  prof: number[];
  /** What the public associates them with, per genre, 0-100. */
  assoc: number[];
  /** What they want to do, per genre, -1..1. */
  pref: number[];
  /** Regional popularity index, centred on 100. */
  regional: RegionVec;
  traits: Trait[];
  /** Mean-reverting run of form, -1..1. It moves development; it is not a ceiling. */
  form: number;
  lastSalary: number;
  bookings: Booking[];
  films: number[];
  /** Career interruption: unavailable until this week. */
  awayUntil: number;
  log: CareerNote[];
  /** Long-term agreement in force, if any. */
  pact: number | null;
  /** Skill snapshot a year ago, for trend arrows. */
  prev: [number, number, number, number, number];
}

/** A turning point in a career. The kind and film are there when it can be traced to one. */
export interface CareerNote {
  week: number;
  text: string;
  kind?: 'breakout' | 'acclaim' | 'genre' | 'award' | 'craft' | 'reinvention';
  filmId?: number;
}

export interface Character {
  id: number;
  name: string;
  archetype: Archetype;
  importance: Importance;
  gender: Gender | 'any';
  ageMin: number;
  ageMax: number;
  actorId: number | null;
  salary: number;
  /** Franchise character this role continues. */
  originId: number | null;
  fate: 'lives' | 'dies' | 'open';
  /** Shooting around an actor who arrives late. */
  lateFrom?: number;
  perf?: number;
  /** Who they are in the story, when the story was generated: "A cab driver new to the city". Gone once somebody writes their own. */
  who?: string;
}
export interface CharRelation {
  a: number;
  b: number;
  type: RelationType;
}

export type Stage =
  | 'concept'
  | 'writing'
  | 'packaging'
  | 'preproduction'
  | 'shooting'
  | 'post'
  | 'finished'
  | 'scheduled'
  | 'released'
  | 'library'
  /** An unmade project put aside. It keeps its script and costs nothing. */
  | 'held'
  | 'shelved'
  | 'abandoned';

export type Source = 'original' | 'generated' | 'screenplay' | 'pitch' | 'book' | 'graphic' | 'remake' | 'turnaround' | 'franchise';
/** How a film meets the public. Wide opens everywhere at once; limited stays small; platform starts small and earns its screens. */
export type ReleaseType = 'wide' | 'limited' | 'platform' | 'event';
/** What a film is trying to be first. An intention: whether it comes off depends on the people and the money behind it. */
export type Direction = 'balanced' | 'commercial' | 'artistic' | 'character' | 'spectacle' | 'filmmaker';
export type FranchiseMode = 'sequel' | 'prequel' | 'spinoff' | 'crossover' | 'generation' | 'reboot' | 'finale' | 'standalone';

/** What a new draft was asked to do. */
export type Focus = 'polish' | 'tighten' | 'tone' | 'smaller' | 'bigger' | 'places' | 'people' | 'broaden' | 'sharpen';
export interface Script {
  /** Every revision asked for, oldest first, with what changed on the page. */
  log: { week: number; focus: Focus; text: string }[];
  quality: number;
  originality: number;
  drafts: number;
  writerId: number | null;
  writerFee: number;
}

export interface Budget {
  physical: number;
  post: number;
  contingency: number;
}

export interface CostSheet {
  rights: number;
  development: number;
  talent: number;
  physical: number;
  post: number;
  overrun: number;
  /** Marketing and release costs paid by the studio, not by an outside distributor. */
  marketing: number;
}

export interface Craft {
  script: number;
  direction: number;
  cast: number;
  production: number;
  post: number;
  total: number;
  crowd: number;
}

export interface Reception {
  /** Percent of critics who approve. */
  critics: number;
  reviews: number;
  /** General audience, out of 10. */
  audience: number;
  votes: number;
  /** Enthusiasts, out of 5. */
  fans: number;
  fanVotes: number;
  /** How the scores moved from the first reviews until they settled. */
  history: RatingPoint[];
  /** The facts the reviews are written from, strongest first. */
  reasons: ReviewReason[];
  /** Who has been, and what they thought. Null before it opens and for films that played before anybody kept count. */
  crowd: Crowd | null;
}
/** The people who saw a film, by the kind of moviegoer they are. The public score is their average, so it moves when a different crowd turns up. */
export interface Crowd {
  /** What each kind of moviegoer makes of it, out of 10. */
  liked: number[];
  /** Tickets each has bought so far. Together they are the film's tickets, each counted once. */
  saw: number[];
  /** Share of the first week's tickets that went to the people the film was made for. */
  core: number;
}
export interface RatingPoint {
  week: number;
  critics: number;
  audience: number;
  fans: number;
}
export interface ReviewReason {
  key: 'script' | 'direction' | 'cast' | 'performance' | 'chemistry' | 'production' | 'post' | 'crowded' | 'originality' | 'misleading' | 'recast' | 'fatigue' | 'clash' | 'tone';
  good: boolean;
  weight: number;
  talentId?: number;
  talentId2?: number;
}

export type Channel = 'social' | 'digital' | 'tv' | 'trailers' | 'outdoor' | 'press' | 'previews' | 'talent';
export type Angle = 'humor' | 'action' | 'romance' | 'emotion' | 'suspense' | 'star' | 'spectacle' | 'acclaim' | 'franchise';

/** What a delegated or suggested campaign is trying to do. */
/** What advertising money is meant to do. Shares of one budget, in whole percent. */
export type Priority = 'broad' | 'core' | 'prestige' | 'abroad' | 'momentum';
export type Split = Record<Priority, number>;
/** Public moments in the selling of a film. Each happens at most once. */
export type Beat = 'announcement' | 'trailer' | 'launch' | 'final' | 'extension' | 'awards';
export interface Campaign {
  angle: Angle;
  /** Total committed spend. */
  budget: number;
  spent: number;
  mix: Partial<Record<Channel, number>>;
  /** Share of spend aimed at each region. */
  regions: RegionVec;
  startWeek: number;
  /** Share of the budget held back for after opening. */
  holdback: number;
  /** 0 honest .. 1 misleading. */
  mismatch: number;
  /** Effective dollars delivered so far, per region. */
  reach: RegionVec;
  /** Lift or drag on interest from what has happened during the campaign, per region. Log scale. */
  buzz: RegionVec;
  /** How much the film is being talked about, per region, 0..1. Built by an active, honest campaign and lost quickly without one. */
  momentum: RegionVec;
  /** What the studio's own money has gone to so far, in dollars. */
  funded: Split;
  log: CampaignEvent[];
}
export interface CampaignEvent {
  week: number;
  kind: 'viral' | 'trailer' | 'interview' | 'region' | 'reactions' | 'conversion' | 'audience' | 'spend' | 'cut';
  text: string;
  good: boolean;
}
/** A dated estimate of a release, kept so results are compared with what was known at the time. */
export interface Forecast {
  week: number;
  /** early: before a release plan. plan: with a campaign and date. booked: with theatres under contract. final: opening day. */
  kind: 'early' | 'plan' | 'booked' | 'final';
  /** First-week and lifetime gross, worldwide, in dollars. */
  opening: number;
  total: number;
  /** First week in North America. */
  domestic: number;
  marketing: number;
  screens: number;
  /** Half-width of the range, as a fraction. */
  spread: number;
  /** What changed since the last one. */
  why: string;
}
/** One week of audience tracking before and during a release. */
export interface Tracking {
  week: number;
  /** North America, then the rest of the world by population. */
  aware: [number, number];
  want: [number, number];
  spent: number;
}

/** A film catching on in the culture for a few weeks. At most one per film. */
export interface Moment {
  kind: 'performance' | 'craze' | 'region' | 'sleeper' | 'topic';
  week: number;
  until: number;
  /** Share of the people who had not heard of it who do so each week. */
  strength: number;
  region: number | null;
  text: string;
}
/** A private screening for an invited audience, before critics see the film. */
export interface TestScreening {
  state: 'booked' | 'running' | 'done';
  /** The week the results are in. */
  ready: number;
  cost: number;
  weeks: number;
  notes: { about: string; good: boolean; text: string }[];
  /** The part of the film the audience had most trouble with, as far as anyone could tell. */
  weak: 'script' | 'cast' | 'post' | null;
  fix: 'keep' | 'recut' | 'reshoot' | null;
}
/** A digital service's offer for one film. */
export interface Services {
  year: number;
  /** Per service: premieres bought, money spent on them, windows bought and money spent on those. */
  films: number[];
  spent: number[];
  windows: number[];
  windowSpent: number[];
  /** Per service, premieres bought in each genre. */
  genres: number[][];
}
export interface DigitalOffer {
  id: number;
  filmId: number;
  /** Index into the digital buyers. */
  buyer: number;
  /** premiere: instead of theatres. window: an exclusive period after them. */
  kind: 'premiere' | 'window';
  price: number;
  years: number;
  /** Part of the home income still to come that the window replaces. */
  share: number;
  expires: number;
  status: 'open' | 'accepted' | 'declined' | 'withdrawn';
}

export interface DealTerms {
  regions: number[];
  feePct: number;
  marketing: number;
  /** Share of the marketing the distributor recoups from the producer's side. */
  recoupPct: number;
  minimumGuarantee: number;
  /** Opening screens the distributor intends to book, per region. */
  reach: RegionVec;
  timing: 'mutual' | 'distributor';
  /** How the buyer means to release it. */
  format: ReleaseType;
  rightsYears: number;
  /** A larger guarantee the film can earn: the gross in these territories that brings it, and what the guarantee becomes. */
  raise: { gross: number; to: number } | null;
  /** The week the company means to open it, as things stand. A plan until the date is set, and missing from contracts older than this field. */
  week?: number;
}
export interface Deal extends DealTerms {
  distributorId: number;
  signedWeek: number;
  receipts: number;
  marketingSpent: number;
  /** Cumulative amount already paid to the producer, including the guarantee. */
  paidToProducer: number;
  ancillary: number;
}

export interface DistributionOffer {
  id: number;
  filmId: number;
  distributorId: number;
  terms: DealTerms;
  /** What the distributor would still accept. Never shown. */
  limitFee: number;
  limitMarketing: number;
  limitMg: number;
  countered: boolean;
  status: 'open' | 'final' | 'accepted' | 'withdrawn' | 'declined';
  expires: number;
  note: string;
}

export interface ExhibitionOffer {
  id: number;
  filmId: number;
  region: number;
  kind: 'opening' | 'extension';
  /** The player asked for more screens during a run. Saying no leaves the run as it was. */
  extra?: true;
  screens: number;
  share: number;
  /** Length of the guaranteed run. */
  weeks: number;
  /** Fewest screens the circuits must keep for the whole guaranteed run. */
  floor: number;
  limitScreens: number;
  limitShare: number;
  limitWeeks: number;
  limitFloor: number;
  countered: boolean;
  status: 'open' | 'final' | 'accepted' | 'withdrawn' | 'declined';
  expires: number;
  note: string;
}

export interface RegionBooking {
  region: number;
  /** Distributor's share of the gross. */
  share: number;
  openingScreens: number;
  guaranteeWeeks: number;
  /** Absolute week the present commitment ends. */
  until: number;
  /** Fewest screens the circuits must keep during the commitment. */
  floor: number;
  /** Total screens under contract at the start of the present commitment. */
  base: number;
  /** The week those screens apply in full. After it the circuits may cut to the floor. */
  fullWeek: number;
  closed: boolean;
}

export interface WeekResult {
  week: number;
  gross: RegionVec;
  screens: RegionVec;
  tickets: RegionVec;
  rank: number;
}

export interface Release {
  week: number;
  announced: number;
  moves: number;
  bookings: RegionBooking[];
  /** Current screens per circuit. */
  chainScreens: number[];
  /** Screens promised per circuit for opening week, before release. */
  promised: number[];
  weeks: WeekResult[];
  /** Domestic gross per day since opening, trimmed after the run. */
  daily: number[];
  openingDay: number;
  openingWeekend: number;
  /** People still wanting to see it, per region and segment. */
  pool: number[][];
  unserved: number;
  selfReleased: number[];
  /** Rounds of late offers for territories nobody had bought. */
  late: number;
  /** Talk about the film in each region, growing or souring week by week. 0 is ordinary, below 0 people are warning each other, 1 is a phenomenon. */
  swell: RegionVec;
  /**
   * A slow release: still `small`, gone `wider`, or `ending` because the studio said so. `asked`: how often going wider has come up, and `week` when it last did or was
   * decided. `blocked`: circuits wanted to and had no screens. Null for every other way of opening.
   */
  build: { stage: 'small' | 'wider' | 'ending'; asked: number; week: number; blocked: boolean } | null;
  /** What the trade has already said about how the public took to it: 1 growing, 2 a phenomenon, 4 collapsing. The rest are in `systems/coverage.ts`. */
  told?: number;
  /** Regions that opened after the first week, with the week they did. */
  joined: Record<number, number>;
  /** Regions the studio holds back, with how many weeks after the first opening they get the film. */
  wait: Record<number, number>;
  /** What was known when the first week closed. Null for other studios' films, and for openings from before this was written down. */
  opening: OpeningNote | null;
}
/** The parts of an opening that would read differently later: the scores of the day, and who else was there. The figures are in `weeks[0]`. */
export interface OpeningNote {
  critics: number;
  audience: number;
  votes: number;
  marks: string[];
  against: { id: number; gross: number }[];
  /** The domestic chart for that Friday to Sunday, as it stood. Null for openings from before it was kept, and for films that did not open in North America. */
  weekend: WeekendChart | null;
  /** One line on how it opened, against what had opened in the year before. Openings from before 0.17 have none. */
  headline?: string;
}
export interface WeekendChart {
  /** The film's own place, and how many films had a domestic weekend. */
  rank: number;
  field: number;
  /** The first three, highest first. Titles stay as they were billed that weekend. */
  top: { filmId: number; title: string; studioId: number; gross: number; fresh: boolean }[];
}

export interface ProductionPlan {
  start: number;
  preWeeks: number;
  shootWeeks: number;
  postWeeks: number;
}

export interface Incident {
  week: number;
  text: string;
  good: boolean;
}

/** How the studio's own staff should sell a film. */
export type ReleaseStyle = 'return' | 'awareness' | 'conservative' | 'international' | 'awards';

/** What a campaign is told to do. Everything but the first two can be left to whoever plans it. */
export interface Brief {
  /** The most the studio may spend on advertising this film, start to finish. Null: nobody has approved a figure yet, and nothing is spent until somebody does. Zero means zero. */
  budget: number | null;
  /** What the money is for, in percent. Always adds up to 100. */
  split: Split;
  /** Audience segments it is aimed at. */
  audience?: number[];
  /** Territories its money goes to. Places left out still open, with nothing spent on them. */
  regions?: number[];
  /** What it is sold on. */
  angle?: Angle;
}
/** A kind of work the studio's people can prepare or take over. */
export type Job = 'writing' | 'casting' | 'greenlight' | 'production' | 'marketing' | 'release';
/** Who decides: the player, the player with a proposal from the team in front of them, or the team. */
export type Mode = 'manual' | 'recommend' | 'delegate';
/** Choices somebody made. A job that is not in it follows the level above: a film its studio, a studio its staff. Read it through `systems/authority.ts`. */
export type Modes = Partial<Record<Job, Mode>>;

/** One festival a finished film was sent to. */
export interface FestivalRun {
  id: string;
  /** Weeks of the programme announcement and of the screening. */
  answer: number;
  week: number;
  /** What sending it cost, and what going there costs if it is chosen. */
  paid: number;
  travel: number;
  status: 'sent' | 'chosen' | 'passed' | 'shown' | 'withdrawn';
  /** How the room took it, 0 to 1, with what critics had written by then. Null until it has been shown. */
  room: number | null;
  critics: number | null;
}
export interface Film {
  id: number;
  /** Seeds the poster, so a film keeps the art it was shown with before it had an id. */
  art?: number;
  title: string;
  /** Mentions characters by id. Show it with synopsisText(). */
  synopsis: string;
  /** The idea the title and premise came from, and what the player wrote or chose. Null for other studios and older films. */
  idea: { idea: number; place: number; kind?: 'subject'; own: string[] } | null;
  studioId: number;
  stage: Stage;
  created: number;
  source: Source;
  /** How many people already loved what it is based on, 0 to 100, as it said on the offer. Missing on films begun before it was kept. */
  following?: number;
  genre: Genre;
  genre2: Genre | null;
  theme: string;
  theme2: string | null;
  tone: Tone;
  structure: string;
  runtime: number;
  rating: ContentRating;
  format: Format;
  scope: Scope;
  characters: Character[];
  relations: CharRelation[];
  script: Script;
  /** Weeks of work left in the present stage. */
  weeksLeft: number;
  revision: boolean;
  /** What the draft now being written was asked to do, and the tone wanted when that is the point. */
  focus: { id: Focus; tone: Tone | null } | null;
  /** Written for more people than usual, or for its own crowd. */
  aim: 'broad' | 'core' | null;
  /** People who came with the script, until they sign or move on. */
  attached: Attachment[];
  /** When an unmade project was put aside and what stage it goes back to. */
  held: { week: number; stage: 'concept' | 'packaging' } | null;
  directorId: number | null;
  directorFee: number;
  plan: ProductionPlan;
  budget: Budget;
  costs: CostSheet;
  /** Outside investors: fraction of the producer's receipts they own. */
  equity: { share: number; amount: number };
  /** Fraction of the budget the investors cover, chosen before the greenlight. */
  equityFraction?: number;
  castPromise: number;
  environment: number;
  delays: number;
  conflicts: { characterId: number | null; talentId: number; freeFrom: number }[];
  incidents: Incident[];
  /** Correlated creative spark for the whole collaboration. */
  alchemy: number;
  adjust: { script: number; direction: number; cast: number; production: number; post: number };
  craft: Craft | null;
  reception: Reception | null;
  screened: number | null;
  recut: boolean;
  awareness: RegionVec;
  interest: RegionVec;
  campaign: Campaign | null;
  deals: Deal[];
  release: Release | null;
  gross: RegionVec;
  tickets: number;
  /** Everything received by the producing studio before paying investors. */
  receipts: number;
  theatrical: number;
  ancillary: number;
  investorPaid: number;
  /** Profit shares promised to talent, as fractions of the studio's profit on the film, and what has been paid. */
  backend: { talentId: number; pct: number }[];
  backendPaid: number;
  releaseType: ReleaseType;
  /** Campaign moments already used, with the week they happened. */
  beats: Partial<Record<Beat, number>>;
  library: { start: number; total: number; paid: number; /** The home rights were sold, so nothing more comes from them. */ sold?: true } | null;
  digitalOnly: boolean;
  /** Its first weeks at home. `pool` is the FilmIndex votes still to come from people who see it there, `votes` the new ones of the last four weeks, oldest first. `due` is what the service that bought it hopes for, and when it looks back. Gone once it is old news. */
  home?: { from: number; pool: number; votes: number[]; due?: { buyer: number; week: number; hope: number; from: number } };
  /**
   * Why it skipped theatres: a home sale paid better, nobody would take it on, its studio chose to, or it was made for home from the start (`meant`).
   * On a finished film nobody has bought yet, `unwanted` says everyone has already passed on it once.
   */
  digitalWhy: 'paid' | 'unwanted' | 'chosen' | 'meant' | null;
  /** How much bigger than an ordinary film of its kind people expect this one to look, because of the chapters before it. 1 for anything new. */
  lift: number;
  /** What it takes to stage the story against an ordinary one of its size, once a draft has given it fewer places or put its people first. Missing means 1. */
  staged?: number;
  /** Developed for people who would rather watch it at home. It can still open in theatres if somebody wants it there. */
  homeFirst: boolean;
  /** How the market for it stood when the money was committed: how keen people were on this kind of film, and on the series it belongs to. Never corrected afterwards. */
  approved: { week: number; heat: number; popularity: number | null; hunger: number | null; fatigue: number | null } | null;
  franchiseId: number | null;
  /** The other series in a crossover. The film belongs to the history of both and is counted once everywhere else. */
  crossId: number | null;
  mode: FranchiseMode | null;
  baseTitle: string | null;
  /** Festivals it was sent to, oldest first. */
  festivals: FestivalRun[];
  awards: { show: AwardShow; year: number; category: string; talentId: number | null; won: boolean }[];
  awardPush: number;
  /** Talent budget given to delegated casting. */
  purse: number;
  /** First-week worldwide gross the trade expected. */
  expected: number;
  /** Where this film differs from the studio's own settings. */
  modes: Modes;
  /** People the player has turned down when the team put them forward. */
  passed?: number[];
  /** The player is happy with a draft the team would have sent back. */
  noted?: true;
  /** When the player last told the team not to start it yet. */
  startPassed?: number;
  /** The week the player would like it to open. It books nothing, costs nothing and goes when a real date is set. */
  pencil?: number;
  /** What the film rests on, when its writer and the studio agreed on something other than what its parts say. */
  heart?: Heart;
  /** What its writer and its director saw in it, and what the studio said. */
  readings?: Reading[];
  /** What it became, long after its run. Absent for the many films that became nothing in particular. */
  legacy?: Legacy[];
  /** Commercial standing, prestige and recognition its studio has already been given while it is still playing. Taken off what the end of the run brings. */
  credited?: [number, number, number];
  /** Film predates the simulated record; its box office is a summary. */
  archival?: boolean;
  castStrategy: CastStrategy;
  releaseStyle: ReleaseStyle;
  /** What the studio has approved for advertising, and what it is for. Read and changed through `systems/approval.ts`. */
  brief: Brief;
  /** Advertising the studio has paid for so far. Booking, festival and rescheduling costs are not in it, and neither is anything a distributor paid. */
  adsPaid: number;
  /** The week a film sold straight to a service was released there. */
  homeWeek?: number;
  /** Nobody would show or buy it as things stood. The team leaves it alone until something it has not seen before turns up, or the player asks it to look again. */
  stuck?: Stuck;
  /** Who the people on the film have put in a word for, and for which job. */
  intros?: Introduction[];
  /** The week the player last had everybody asked again. It outlives the hold, so that leaving and coming back does not shorten the wait. */
  askedAgain?: number;
  /** Region whose industry and language the film comes from. 0 is North America. */
  origin: number;
  /** The rest of the production budget: what is set aside for the script and the people. */
  people: PeopleBudget;
  /** Total production budget the player approved. Nothing may push spending past it without asking. */
  authorized: number | null;
  /**
   * The budget is a figure nobody has looked at since the film became what it is: `bought` is the default that came with a script, `resized` is a plan from before a
   * draft changed the size of the story. Gone as soon as the player sets a budget or says to keep this one. See `insight/readiness.ts`.
   */
  unset?: 'bought' | 'resized' | 'proposed';
  forecasts: Forecast[];
  tracking: Tracking[];
  /** Auditions held or booked for this film. */
  auditions: Audition[];
  direction: Direction;
  /** The private screening, if one was booked. */
  test: TestScreening | null;
  /** A creative disagreement has already come up on this film. */
  clash: boolean;
  /** How the pairs that mattered came across together, written down when the film was finished. Absent on films from before this was kept. */
  chem?: PairResult[];
  /** The week the player's film first had more in than out. */
  paidOff?: number;
  moment: Moment | null;
  /** Which continuity of its series the film belongs to. 0 is the original. */
  generation: number;
  /** The exclusive digital window sold after theatres. */
  window: { buyer: number; price: number; from: number; until: number } | null;
}
/** Two characters whose relationship carries weight on screen, and how the people playing them worked together. -1 to 1. */
export interface PairResult { a: number; b: number; v: number }
/** A paid screen test. It says how someone plays one part today and nothing about their future. */
export interface Audition {
  characterId: number;
  talentId: number;
  /** The week the result is in. */
  ready: number;
  cost: number;
}
export interface PeopleBudget {
  development: number;
  director: number;
  cast: number;
}
export type CastStrategy = 'balanced' | 'craft' | 'stars' | 'discovery' | 'thrift';

export interface StudioIdentity {
  /** What the studio has actually released, decayed. Drives audience and talent perceptions. */
  genre: number[];
  theme: Record<string, number>;
  /** Genre and theme together, such as "comedy|romance". Built only by films people liked. */
  pair: Record<string, number>;
}

export interface AiProfile {
  archetype: string;
  plan: string;
  /** Domestic distribution share the trade expected at the start, percent. Shown until there are results. */
  share: number;
  releases: [number, number];
  range: [number, number];
  themes: string[];
  animation: number;
  adapt: number;
  series: number;
  /** Target films per year. */
  slate: number;
  budgetMu: number;
  budgetSigma: number;
  genreBias: number[];
  risk: number;
  /** Preference for prestige over money. */
  taste: number;
  skill: number;
  marketingLean: number;
  strategyShift: number;
  nextProject: number;
  /** Several years of results in one number, from about -1 to 1. Slow on purpose: one film never decides it. */
  form: number;
  stance: Stance;
  /** What the company set out to be. A studio in trouble works its way back to this, not to nothing. */
  base: { slate: number; budgetMu: number; range: [number, number] };
  /** Times its owners have had to put money in. */
  rescues: number;
  /** This year's plan: films it means to begin and money it means to commit, with what it has done so far. */
  season: { year: number; begun: number; spent: number; films: number; money: number };
}
/** How a rival is using its resources this year. */
export type Stance = 'expanding' | 'growing' | 'steady' | 'trimming' | 'rebuilding';

export interface Studio {
  id: number;
  name: string;
  tag: string;
  color: string;
  mark: number;
  /** Letters for monogram and wordmark logos. */
  initials: string;
  /** Second logo color. */
  accent: string;
  founded: number;
  /** How its films have gone down with each digital service's audience, by service. Missing until it has sold one. */
  ties?: number[];
  closed: number | null;
  isPlayer: boolean;
  cash: number;
  prestige: number;
  commercial: number;
  /** How talent speaks about working there. */
  talentStanding: number;
  /** How partners rate its reliability. */
  reliability: number;
  regional: RegionVec;
  recognition: number;
  identity: StudioIdentity;
  /** What the trade last called it, so a new reputation is news once. */
  brand: string | null;
  /** Home region. */
  home: number;
  /** Distribution arm, if any. */
  distributorId: number | null;
  ai: AiProfile | null;
  distressWeeks: number;
  /** What it opened over the past two years. Audiences notice a studio repeating itself. */
  recent: { week: number; genre: string; theme: string }[];
  yearly: { year: number; revenue: number; costs: number; films: number; gross: number; cash: number; /** Where the player's reputation stood when the year ended. */ standing?: { prestige: number; commercial: number; recognition: number; known: string | null } }[];
}

export interface Distributor {
  id: number;
  name: string;
  kind: 'major' | 'specialty' | 'boutique' | 'digital';
  studioId: number | null;
  leverage: number;
  regions: number[];
  genreBias: number[];
  prestigeTaste: number;
  fee: number;
  maxMarketing: number;
  cash: number;
  /** Films a year it is willing to pick up, and the weeks it last did. */
  acquire: number;
  pickups: number[];
}

export interface FranchiseCharacter {
  id: number;
  name: string;
  archetype: Archetype;
  /** Who they were in the first film, so that later chapters do not give them a new past. */
  who?: string;
  gender: Gender | 'any';
  actorId: number | null;
  status: 'alive' | 'dead' | 'unresolved';
  firstFilm: number | null;
  popularity: number;
  appearances: number;
  /** The continuity this version of the character belongs to. */
  generation: number;
  /** Everyone who has played the part, in order of their first film in it. */
  faces: Portrayal[];
}
/** One actor's time in a part. */
export interface Portrayal {
  actorId: number;
  /** Released films, oldest first. */
  films: number[];
  /** How attached audiences are to this version of the character, 0-100. Null when it was played before anybody kept track. */
  love: number | null;
  /** Week their last film in the part opened. */
  last: number;
}
export interface Franchise {
  id: number;
  name: string;
  ownerId: number;
  created: number;
  films: number[];
  characters: FranchiseCharacter[];
  relations: CharRelation[];
  genre: Genre;
  genre2: Genre | null;
  theme: string;
  theme2: string | null;
  /** How much people like it, 0-100. */
  popularity: number;
  /** How many people know it exists, 0-100. Fades slowly and never below what it once was by much. */
  awareness: number;
  /** How long a run of chapters people loved has lasted, 0 to 1. It builds a chapter at a time and one bad film ends most of it. */
  run: number;
  /** Anticipation for the next chapter, 0-100. Rises and falls with announcements, trailers and dates. */
  hype: number;
  regional: RegionVec;
  loyalty: number;
  fatigue: number;
  /** How ready audiences are for another one, 0-100. Spent by every release and won back by time. */
  hunger: number;
  /** The continuity now in use. A reboot starts the next. */
  generation: number;
  lastRelease: number;
  /** Another studio has put the series away for a while. It says so, and says until about when. */
  rest: { since: number; until: number } | null;
  history: { week: number; popularity: number; fatigue: number; loyalty?: number; hype?: number }[];
  concluded: boolean;
}

/** One planned chapter on a series roadmap. */
export interface RoadmapItem {
  id: number;
  franchiseId: number;
  mode: FranchiseMode;
  title: string;
  note: string;
  /** Hoped-for release week. */
  target: number;
  announced: boolean;
  filmId: number | null;
  status: 'planned' | 'started' | 'cancelled';
  created: number;
}

/** A long-term arrangement between a studio and a person. */
export interface PactTerms {
  kind: Agreement['kind'];
  years: number;
  films: number;
  signing: number;
  retainer: number;
  rate: number;
  penalty: number;
  base: number;
  raise: number;
  backend: number;
  franchiseId: number | null;
  role: number | null;
  /** Everything it costs if nothing is ever made. */
  floor: number;
  /** Everything it costs if every film is made, before profit shares. */
  full: number;
}
/** Somebody sought after offering the studio several films on terms of their own. It binds nobody until the player signs. */
export interface Proposal {
  id: number;
  talentId: number;
  week: number;
  expires: number;
  /** `open` can be answered once with other figures. `final` can only be signed or passed on. */
  status: 'open' | 'final' | 'signed' | 'ended';
  countered: boolean;
  terms: PactTerms;
  /** The least they would take for the first film. Never shown. */
  least: number;
  /** A story of theirs that comes with it. */
  propertyId: number | null;
  /** Somebody they have worked with and want beside them on the first film. A wish, and never a contract. */
  partnerId: number | null;
  /** Another studio that has heard about it, and the week it gets its answer. */
  rival: { studioId: number; by: number } | null;
  why: string;
  note: string;
}
export interface Agreement {
  id: number;
  studioId: number;
  talentId: number;
  kind: 'firstlook' | 'multi' | 'exclusive';
  start: number;
  end: number;
  /** Paid every four weeks. */
  retainer: number;
  signing: number;
  /** Films promised in a multi-picture deal, and how many are done or under way. */
  films: number;
  used: number[];
  /** Price per film agreed in advance, as a multiple of the normal rate. */
  rate: number;
  /** Due if promised films never happen. */
  penalty: number;
  /** Fee for the first film of a multi-picture deal, before the size of the part. */
  base: number;
  /** Raise agreed for each further film. */
  raise: number;
  /** Share of the studio's profit on each covered film. */
  backend: number;
  /** Series the films are promised to, if any. */
  franchiseId: number | null;
  /** The part they are signed to play in that series, if one was named. */
  role: number | null;
  status: 'active' | 'ended';
  warned: boolean;
}

/** Something the player's studio did, kept because it happened. It changes nothing else. */
/** A word a film earned after its run, with the two figures it was given for: `a` is the film's own and `b` is what it is set against. */
export interface Legacy {
  kind: 'favorite' | 'cult' | 'breakthrough' | 'awards' | 'defining';
  week: number;
  a: number;
  b: number;
  /** The film it is set against, when there is one. */
  filmId: number | null;
}
export interface Feat {
  /** What it is about, such as `gross:100000000` or `star:41`. No key is ever kept twice. */
  key: string;
  week: number;
  text: string;
  filmId: number | null;
  talentId: number | null;
  /** Already true when an older save was opened, so it was never announced. */
  old?: true;
}
/** Where someone stood on the day their first film for the player came out. */
export interface Found {
  filmId: number;
  week: number;
  fame: number;
  /** It was the first film of their career in this record. */
  debut: boolean;
}

/** A series someone is openly trying to sell. */
export interface Listing {
  id: number;
  franchiseId: number;
  sellerId: number;
  ask: number;
  floor: number;
  created: number;
  expires: number;
  why: string;
  countered: boolean;
}

/** A finished film from another producer that is looking for a distributor. */
export interface MarketFilm {
  filmId: number;
  listed: number;
  /** The producer decides at the end of this week. */
  closes: number;
  bid: { feePct: number; marketing: number; minimumGuarantee: number; regions: number[] } | null;
}

export interface Property {
  id: number;
  kind: 'screenplay' | 'pitch' | 'book' | 'graphic' | 'remake' | 'turnaround' | 'franchise';
  title: string;
  synopsis: string;
  genre: Genre;
  genre2: Genre | null;
  theme: string;
  theme2: string | null;
  tone: Tone;
  structure: string;
  scope: Scope;
  /** Live action or animation, length and rating, as offered. Whoever buys it gets the same. A rating is missing from scripts written before it was kept. */
  format: Format;
  runtime: number;
  rating?: ContentRating;
  /** Built-in audience, 0-100. */
  following: number;
  /** True script quality for finished screenplays; the reader's report is a noisy view of it. */
  quality: number;
  reader: number;
  originality: number;
  ask: number;
  ownerId: number | null;
  optionUntil: number | null;
  optionedBy: number | null;
  optionPaid: number;
  created: number;
  writerId: number | null;
  sourceFilmId: number | null;
  franchiseId: number | null;
  /** As on the film it was adapted for, when somebody sold it on. */
  staged?: number;
  /** A director, writer or actor whose own project it is. */
  broughtBy?: number;
  attached: Attachment[];
  /** The people in the story, so a bought script keeps the cast its premise describes. */
  characters?: Character[];
  relations?: CharRelation[];
}
/** Somebody real who came with a script, and how firm that is. `signed` has a contract at `fee`. `conditional` has named what it would take. */
export interface Attachment {
  talentId: number;
  role: 'director' | 'lead';
  status: 'interested' | 'conditional' | 'signed';
  /** Total production money they want to see behind the film. */
  budget: number | null;
  fee: number;
  /** After this week they have moved on. */
  until: number;
  /** The studio went to them, before there was anything to sign. */
  asked?: true;
}
/** A property being shown to the player. */
export interface PropertyOffer {
  id: number;
  propertyId: number;
  from: string;
  ask: number;
  floor: number;
  countered: boolean;
  status: 'open' | 'final' | 'declined' | 'withdrawn' | 'accepted';
  expires: number;
  note: string;
  /** Another studio that has made an offer. It buys the script in `by` unless it is outbid. */
  rival: { studioId: number; price: number; by: number } | null;
  /** The person who brought it to this studio because they want to make it there. They are in the business, not an agent. */
  by?: number;
}

export interface NegotiationEntry {
  offer: number;
  ask: number;
  accepted: boolean;
}
export interface Negotiation {
  key: string;
  filmId: number;
  talentId: number;
  characterId: number | null;
  ask: number;
  floor: number;
  attempts: number;
  status: 'open' | 'signed' | 'dead';
  log: NegotiationEntry[];
  week: number;
  /** Another studio's real film that wants the same person over the same dates. They choose in the week of `until`. */
  rival: { studioId: number; filmId: number; characterId: number | null; offer: number; since: number; until: number } | null;
}

export type NewsKind = 'hit' | 'flop' | 'breakout' | 'deal' | 'release' | 'delay' | 'trend' | 'trouble' | 'franchise' | 'award' | 'distress' | 'career' | 'record' | 'studio' | 'dates';
export interface NewsItem {
  id: number;
  week: number;
  kind: NewsKind;
  text: string;
  filmId?: number;
  talentId?: number;
  studioId?: number;
  franchiseId?: number;
  /** A film of the player's that this news matters to. */
  concernsId?: number;
  weight: number;
}

/** What a film rests on. See `systems/weights.ts`. */
export type Heart = 'even' | 'one' | 'pair' | 'group' | 'against';
/** Another way to make a film, put forward by somebody hired to make it. A director speaks about direction, a writer about whose story it is. */
export interface Reading {
  kind: 'writer' | 'director';
  talentId: number;
  week: number;
  take: Direction | Heart;
  was: Direction | Heart;
  answer: 'open' | 'taken' | 'brief';
}
export type DecisionKind =
  | 'vision'
  | 'conflict'
  | 'digital'
  | 'impasse'
  | 'onset'
  | 'overrun'
  | 'testscreening'
  | 'test'
  | 'creative'
  | 'controversy'
  | 'injury'
  | 'extension'
  | 'platform'
  | 'distress'
  | 'awardpush'
  | 'campaign'
  | 'talent'
  | 'agreement'
  | 'plan'
  | 'rights';
export interface DecisionOption {
  id: string;
  label: string;
  detail: string;
}
export interface Decision {
  id: number;
  kind: DecisionKind;
  week: number;
  /** After this week passes, the default option is taken. */
  expires: number;
  filmId: number | null;
  title: string;
  body: string;
  options: DecisionOption[];
  fallback: string;
  data: Record<string, number>;
  /** What a recommendation would sign, pay and date, line by line. */
  terms?: [string, string][];
}

export interface Relation {
  /** -100..100 */
  v: number;
  /** Times they have worked together. */
  n: number;
  w: number;
}

export interface Market {
  /** Genre demand multiplier around 1. */
  genre: number[];
  genreTarget: number[];
  /** What audiences have come to think of as normal. It follows the target over many years. */
  genreCentre: number[];
  themeCentre: number[];
  /** Weekly drift of each target. Changes slowly, so trends last for years. */
  genreDrift: number[];
  theme: number[];
  themeTarget: number[];
  themeDrift: number[];
  /** Recent supply, decayed, measured in wide-release equivalents. */
  genreLoad: number[];
  themeLoad: number[];
  comboLoad: Record<string, number>;
  comboHeat: Record<string, number>;
  /** Regional taste multiplier [region][genre]. */
  taste: number[][];
  history: { week: number; genre: number[]; theme: number[] }[];
  /** When each genre's trend was last reported. */
  told: number[];
  /** Slow averages of recent films. Critics and audiences grade partly against what they are used to. */
  standard: { craft: number; crowd: number };
  totalHistory: { week: number; gross: RegionVec; tickets: number; util: number }[];
  /** Screens in each region today. Circuits build slowly when seats are full for years. */
  screens: RegionVec;
  /** Every change in screens since the game began, newest last. */
  building: { week: number; region: number; from: number; to: number }[];
  /** What recent openings have taught everyone who forecasts. Below 1 means films have been opening under expectations. */
  hindsight: number;
}

export type AwardShow = 'meridian' | 'laurel' | 'lanterns';
export interface AwardRecord {
  show: AwardShow;
  year: number;
  week: number;
  categories: { name: string; nominees: { filmId: number; talentId: number | null }[]; winner: number }[];
}

export type LedgerKind = 'production' | 'talent' | 'participation' | 'rights' | 'marketing' | 'receipts' | 'library' | 'equity' | 'payout' | 'loan' | 'interest' | 'payroll' | 'finance' | 'overhead' | 'other';
export interface LedgerEntry {
  week: number;
  amount: number;
  label: string;
  kind: LedgerKind;
  filmId?: number;
}
/** One quarter of the player's books. Kept for good, while the week-by-week ledger is trimmed. */
export interface QuarterBook {
  year: number;
  quarter: number;
  open: number;
  close: number;
  flows: Partial<Record<LedgerKind, number>>;
  /** Film costs carried forward when the quarter ended: money spent on films that have yet to earn it back. */
  carried?: number;
}
export interface Loan {
  id: number;
  kind: 'bank' | 'rescue';
  principal: number;
  balance: number;
  /** Weekly interest. */
  rate: number;
  /** Paid every week, interest included. */
  payment: number;
  start: number;
}
export type DepartmentId = 'production' | 'marketing' | 'development' | 'distribution' | 'international' | 'casting';
export interface Department {
  level: number;
  /** A change already paid for, and the week it takes effect. */
  plan: { to: number; since: number; ready: number; paid: number } | null;
  /** Yearly cost when it differs from the usual one for its level. Only teams from older saves have this. */
  pay: number | null;
}
export type Departments = Record<DepartmentId, Department>;
/**
 * The last survey of the market the studio paid for with its Marketing department, or read in the trade papers without one.
 * It keeps what was measured, errors included, so looking again never changes the answer.
 */
export interface Research {
  week: number;
  level: number;
  genre: number[];
  theme: number[];
  /** [region][genre], around 1. */
  taste: number[][];
  /** How particular pairings are doing. Kept for the engine; no screen shows a judgment on a pairing. */
  heat: Record<string, number>;
  /** What else is playing and announced for the same people, worldwide first and then by region. Around 1 for an ordinary season. Null in a survey from before anyone counted. */
  crowd: { genre: number[][]; theme: number[][] } | null;
}
/** A finished year, written up from what really happened. */
export interface Yearbook {
  year: number;
  domestic: number;
  worldwide: number;
  tickets: number;
  films: number;
  /** Highest grossing, best reviewed and most loved films of the year. */
  top: number[];
  critics: number[];
  audience: number[];
  /** Film that did best against what it was expected to do. */
  surprise: number | null;
  /** The expensive film that opened furthest below what it was expected to do. */
  miss: number | null;
  /** What the ten biggest had taken when the year closed, in the order of `top`. Empty in books written before it was kept. */
  took: number[];
  /** How many of the year's films had passed $100M, $250M, $500M and $1B by then. */
  over: number[];
  breakout: number | null;
  director: number | null;
  genres: { id: string; gross: number; films: number }[];
  themes: { id: string; gross: number; films: number }[];
  shares: { name: string; studioId: number | null; share: number }[];
  franchises: { id: number; gross: number }[];
  player: { films: number; gross: number; best: number | null; cash: number } | null;
  /** The player's own year, written once when it ended. Null in years that were over before anybody kept one. */
  studio: StudioYear | null;
  /** What stood out, with every figure as it was on the last day. Empty in books written before it was kept. */
  facts: YearFact[];
}
/** One thing about a year, for `insight/review.ts` to put into words. What `a` and `b` mean depends on `key`; `b` is usually the figure to compare with. */
export interface YearFact {
  key: 'record' | 'small' | 'original' | 'rise' | 'fall' | 'awards' | 'split' | 'series' | 'slate' | 'lead' | 'meet';
  a: number;
  b: number;
  filmId: number | null;
  studioId: number | null;
  franchiseId: number | null;
  /** Key of the industry record that changed hands. */
  record: string | null;
}
/** One year of the player's studio as it stood on the last day of it. */
export interface StudioYear {
  /** Films that opened in theatres, and films that went straight home, in order. */
  opened: number[];
  digital: number[];
  /** Projects under way when the year ended. */
  making: number;
  /** What theatres took for the studio's films during these twelve months, whenever the films opened. */
  gross: number;
  /** Place among every company whose films played, by that figure. Null when nothing played. */
  rank: number | null;
  companies: number;
  share: number;
  /** The film that ran furthest past what it cost, and the one that fell furthest short, among runs that ended this year. */
  breakout: number | null;
  letdown: number | null;
  nominations: number;
  wins: { filmId: number; category: string; show: AwardShow; talentId: number | null }[];
  /** Keys of the milestones reached, and of the industry records taken. */
  feats: string[];
  records: string[];
  /** People who became a regular team on the studio's films this year. */
  teams: [number, number][];
}
/** A record and whoever set it. `filmId` is null for a record held by a whole series. */
export interface RecordHeld {
  key: string;
  week: number;
  value: number;
  filmId: number | null;
  franchiseId: number | null;
  studioId: number;
}
/** What the studio believed about the market when a year ended, one digit from 1 to 5 for each kind of film and 0 for what it had not studied. */
export interface PastView {
  year: number;
  /** Week of the survey behind it. */
  week: number;
  level: number;
  /** Demand for genres, then themes, for the world and then each region. Files from before version 0.8 also hold pairings after those. */
  tiers: string[];
  /** Competition for the same people in the same order. Null in files from before anyone counted. */
  crowds: string[] | null;
}

export interface YearStats {
  year: number;
  gross: RegionVec;
  tickets: number;
  films: number;
  /** Worldwide gross by producing studio. */
  studioGross: Record<number, number>;
  /** North American gross and releases by whoever distributed the film there. Each dollar counts once. */
  distGross: Record<number, number>;
  distFilms: Record<number, number>;
  /** Worldwide gross by primary genre. */
  genreGross: number[];
  genreFilms: number[];
}

export interface Settings {
  autosave: boolean;
  /** Who decides each kind of work, on every film without a setting of its own. Only what the player chose: the rest follows from who the studio employs. */
  modes: Modes;
  /** What the team looks for in people on a new film. Changing it touches no film already under way. */
  strategy: CastStrategy;
  /** The first-film tutorial. `offer` until the player picks. `seen` lists the notes already read. */
  /** Short explanations beside the work. Off for a player who wants none. Says nothing about the game itself. */
  hints: boolean;
  tour: { state: 'offer' | 'on' | 'off' | 'done'; filmId: number | null; seen: string[] };
}
/** One message to the studio. */
export interface Note {
  /** Week and place within it, so that it is the same however the week was reached. */
  id: string;
  week: number;
  kind: 'script' | 'reviews' | 'offer' | 'decision' | 'talent' | 'release' | 'run' | 'award' | 'milestone' | 'money' | 'team' | 'deadline';
  text: string;
  filmId?: number;
  talentId?: number;
  /** The decision, offer or talks it is about, named as `deadlines()` names them. */
  ref?: string;
  /** How a question ended. Absent while it is open, and for everything that is not a question. */
  end?: 'answered' | 'team' | 'lapsed';
}
/** Somebody or something the player follows in the trades. It changes what they are shown and nothing else. */
export interface Follow {
  /** A genre is followed by its place in `GENRES`. */
  kind: 'talent' | 'studio' | 'franchise' | 'film' | 'genre';
  id: number;
  since: number;
}
export type PinMeasure = 'gross' | 'audience' | 'critics' | 'awards' | 'steady' | 'series';
/** A table of studios the player chose to keep an eye on. It asks for nothing and pays nothing. See `insight/standing.ts`. */
export interface Pin {
  measure: PinMeasure;
  genre: Genre | null;
  /** Years looked back on, or 0 for all of them. */
  span: 0 | 1 | 3;
  /** Without the majors. */
  small: boolean;
  /** When it was pinned, and where the studio stood that day. */
  week: number;
  from: number | null;
}
/** Two studios that keep meeting. Kept from dates, awards and people they really competed for. It is a record, and nothing in the business reads it. */
export interface Rivalry {
  a: number;
  b: number;
  meetings: { week: number; kind: 'date' | 'award' | 'talent' | 'series'; films: [number, number] | null }[];
  /** Week it was first written about, or null while it is only a few coincidences. */
  named: number | null;
}

export type Difficulty = 'easy' | 'normal' | 'hard';

/** The last stretch of weeks the player ran: the dates, the cash on each side, and what moved. Read through `insight/period.ts`. */
export interface RunNote {
  from: number;
  to: number;
  /** How many weeks were asked for, when it was a number of weeks. */
  of: number | null;
  cash: [number, number];
  moves: { filmId: number; from: Stage; to: Stage }[];
  offers: { filmId: number; n: number }[];
  scripts: number;
}
export interface GameState {
  schema: number;
  seed: string;
  seedNum: number;
  week: number;
  /** Calendar year of week 0. */
  epoch: number;
  playerStart: number;
  difficulty: Difficulty;
  playerId: number;
  rng: Record<StreamName, RngState>;
  nextId: number;
  talent: Record<number, Talent>;
  studios: Record<number, Studio>;
  distributors: Record<number, Distributor>;
  films: Record<number, Film>;
  active: number[];
  franchises: Record<number, Franchise>;
  properties: Record<number, Property>;
  propertyOffers: PropertyOffer[];
  distributionOffers: DistributionOffer[];
  exhibitionOffers: ExhibitionOffer[];
  digitalOffers: DigitalOffer[];
  /** What each digital service has bought this year. Their money is finite and shared by everyone who sells to them. */
  services: Services;
  /** What has been put in front of the player, oldest first. Whether any of it still needs them is read from the thing itself. */
  inbox: Note[];
  /** Firsts and records the player's studio has reached, each once. Null until the first week has looked at what an older save already did. */
  feats: Feat[] | null;
  /** How known each person was when they first worked for the player's studio, by talent id. */
  found: Record<number, Found>;
  negotiations: Record<string, Negotiation>;
  decisions: Decision[];
  relations: Record<string, Relation>;
  market: Market;
  news: NewsItem[];
  awards: AwardRecord[];
  ledger: LedgerEntry[];
  years: YearStats[];
  agreements: Record<number, Agreement>;
  proposals: Proposal[];
  roadmap: RoadmapItem[];
  listings: Listing[];
  filmMarket: MarketFilm[];
  /** The studio's own teams, each at a level from 0 to 5. */
  departments: Departments;
  /** Last reading of the market, or null when nobody has looked yet. */
  research: Research | null;
  /** What the trade believes: the same for every studio, printed every few months, and behind the times. Null before the first printing, when it is worked out as it is read. */
  trade: Research | null;
  /** When the player was last told about a pair of release dates, so a film that keeps moving is not reported every week. */
  dateNotices: Record<string, number>;
  loans: Loan[];
  books: QuarterBook[];
  yearbooks: Yearbook[];
  /** Industry records in the order they fell. Null until the first week has looked at what an older save already held. */
  records: RecordHeld[] | null;
  /** The studio's own market research as it stood at the end of each year. Never corrected afterwards. */
  views: PastView[];
  /** People the player is keeping an eye on. */
  follows: Follow[];
  /** Written when a jump ends, so that opening the game again still says what it brought. */
  lastRun?: RunNote;
  pins?: Pin[];
  rivalries: Rivalry[];
  /** Version of the starting world. 0 marks games begun before there was a shared one. */
  worldVersion: number;
  settings: Settings;
  gameOver: string | null;
  /** Recently used titles and names, to avoid repeats. */
  usedTitles: Record<string, 1>;
  usedNames: Record<string, 1>;
}

/** `by` has worked well with `who` on `film`, and suggests them for a part, or to direct when `role` is null. */
export interface Introduction { by: number; who: number; role: number | null; film: number; week: number }
/** Everything that was on offer for a film when it came to a dead end. */
export interface Stuck {
  week: number;
  seen: string[];
  /** The most each of them has offered so far, so that the same buyer with a much better offer is news. Absent in older saves until the next look. */
  best?: Record<string, number>;
  /** Somebody new, or somebody with a much better offer, has not been looked at yet. */
  fresh?: true;
}
