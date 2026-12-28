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
  log: { week: number; text: string }[];
  /** Skill snapshot a year ago, for trend arrows. */
  prev: [number, number, number, number, number];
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
  | 'shelved'
  | 'abandoned';

export type Source = 'original' | 'generated' | 'screenplay' | 'pitch' | 'book' | 'graphic' | 'remake' | 'turnaround' | 'franchise';
export type FranchiseMode = 'sequel' | 'prequel' | 'spinoff' | 'crossover' | 'reboot' | 'finale' | 'standalone';

export interface Script {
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
  /** The facts the reviews are written from, strongest first. */
  reasons: ReviewReason[];
}
export interface ReviewReason {
  key: 'script' | 'direction' | 'cast' | 'performance' | 'chemistry' | 'production' | 'post' | 'crowded' | 'originality' | 'misleading' | 'recast' | 'fatigue' | 'tone';
  good: boolean;
  weight: number;
  talentId?: number;
  talentId2?: number;
}

export type Channel = 'social' | 'digital' | 'tv' | 'trailers' | 'outdoor' | 'press' | 'previews' | 'talent';
export type Angle = 'humor' | 'action' | 'romance' | 'emotion' | 'suspense' | 'star' | 'spectacle' | 'acclaim' | 'franchise';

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
  rightsYears: number;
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
  screens: number;
  share: number;
  weeks: number;
  limitScreens: number;
  limitShare: number;
  limitWeeks: number;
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

export interface FilmDelegation {
  casting: boolean;
  production: boolean;
  release: boolean;
}

export interface Film {
  id: number;
  /** Seeds the poster, so a film keeps the art it was shown with before it had an id. */
  art?: number;
  title: string;
  synopsis: string;
  studioId: number;
  stage: Stage;
  created: number;
  source: Source;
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
  library: { start: number; total: number; paid: number } | null;
  digitalOnly: boolean;
  franchiseId: number | null;
  mode: FranchiseMode | null;
  baseTitle: string | null;
  awards: { year: number; category: string; talentId: number | null; won: boolean }[];
  awardPush: number;
  /** Talent budget given to delegated casting. */
  purse: number;
  /** First-week worldwide gross the trade expected. */
  expected: number;
  delegate: FilmDelegation;
  /** Film predates the simulated record; its box office is a summary. */
  archival?: boolean;
  castStrategy: CastStrategy;
}
export type CastStrategy = 'balanced' | 'craft' | 'stars' | 'discovery';

export interface StudioIdentity {
  /** What the studio has actually released, decayed. Drives audience and talent perceptions. */
  genre: number[];
  theme: Record<string, number>;
}

export interface AiProfile {
  archetype: string;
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
}

export interface Studio {
  id: number;
  name: string;
  tag: string;
  color: string;
  mark: number;
  founded: number;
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
  /** Distribution arm, if any. */
  distributorId: number | null;
  ai: AiProfile | null;
  distressWeeks: number;
  yearly: { year: number; revenue: number; costs: number; films: number; gross: number; cash: number }[];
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
}

export interface FranchiseCharacter {
  id: number;
  name: string;
  archetype: Archetype;
  gender: Gender | 'any';
  actorId: number | null;
  status: 'alive' | 'dead' | 'unresolved';
  firstFilm: number | null;
  popularity: number;
  appearances: number;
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
  popularity: number;
  regional: RegionVec;
  loyalty: number;
  fatigue: number;
  lastRelease: number;
  history: { week: number; popularity: number; fatigue: number }[];
  concluded: boolean;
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
}

export type NewsKind = 'hit' | 'flop' | 'breakout' | 'deal' | 'release' | 'delay' | 'trend' | 'trouble' | 'franchise' | 'award' | 'distress' | 'career' | 'record' | 'studio';
export interface NewsItem {
  id: number;
  week: number;
  kind: NewsKind;
  text: string;
  filmId?: number;
  talentId?: number;
  studioId?: number;
  franchiseId?: number;
  weight: number;
}

export type DecisionKind =
  | 'conflict'
  | 'onset'
  | 'overrun'
  | 'testscreening'
  | 'controversy'
  | 'injury'
  | 'extension'
  | 'distress'
  | 'awardpush';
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
  theme: number[];
  /** Recent supply, decayed, measured in wide-release equivalents. */
  genreLoad: number[];
  themeLoad: number[];
  comboLoad: Record<string, number>;
  comboHeat: Record<string, number>;
  /** Regional taste multiplier [region][genre]. */
  taste: number[][];
  history: { week: number; genre: number[] }[];
  /** Slow averages of recent films. Critics and audiences grade partly against what they are used to. */
  standard: { craft: number; crowd: number };
  totalHistory: { week: number; gross: RegionVec; tickets: number; util: number }[];
}

export interface AwardRecord {
  year: number;
  week: number;
  categories: { name: string; nominees: { filmId: number; talentId: number | null }[]; winner: number }[];
}

export interface LedgerEntry {
  week: number;
  amount: number;
  label: string;
  kind: 'production' | 'talent' | 'rights' | 'marketing' | 'receipts' | 'library' | 'finance' | 'overhead' | 'other';
  filmId?: number;
}

export interface YearStats {
  year: number;
  gross: RegionVec;
  tickets: number;
  films: number;
  studioGross: Record<number, number>;
}

export interface Settings {
  autoEvents: boolean;
  autosave: boolean;
  pauseOnNews: boolean;
}

export type Difficulty = 'relaxed' | 'standard' | 'tough' | 'brutal';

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
  negotiations: Record<string, Negotiation>;
  decisions: Decision[];
  relations: Record<string, Relation>;
  market: Market;
  news: NewsItem[];
  awards: AwardRecord[];
  ledger: LedgerEntry[];
  years: YearStats[];
  settings: Settings;
  gameOver: string | null;
  /** Recently used titles and names, to avoid repeats. */
  usedTitles: Record<string, 1>;
  usedNames: Record<string, 1>;
}
