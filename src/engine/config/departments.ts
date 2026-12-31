import type { DepartmentId } from '../types';

export const LEVEL_NAMES = ['None', 'Basic', 'Established', 'Advanced', 'Elite', 'World-class'] as const;
export const TOP_LEVEL = 5;
type Ladder = readonly [number, number, number, number, number, number];
export interface DepartmentDef {
  label: string;
  /** What it does, in one line. */
  gives: string;
  /** Dollars a year at each level. */
  yearly: Ladder;
}
/**
 * What each department costs and does at levels 0 to 5. A new studio has none of them, pays for none of them and can still make
 * any film. Each level costs about three times the one before and adds less than three times the help, so size has to justify it.
 */
export const DEPARTMENTS: Record<DepartmentId, DepartmentDef> = {
  production: { label: 'Production', gives: 'Fewer delays, smaller overruns, and more films in production at once.', yearly: [0, 0.5e6, 1.5e6, 4.5e6, 13.5e6, 40.5e6] },
  marketing: { label: 'Marketing', gives: 'Campaigns you run yourself reach further, and market research gets more accurate.', yearly: [0, 0.5e6, 1.5e6, 4.5e6, 13.5e6, 40.5e6] },
  development: { label: 'Development', gives: 'Brings in more scripts and rights, and reads them more accurately.', yearly: [0, 0.3e6, 0.9e6, 2.7e6, 8.1e6, 24.3e6] },
  distribution: { label: 'Distribution', gives: 'Lower fees, stronger bids and better theatre terms. From Advanced, your own releasing team.', yearly: [0, 1e6, 3e6, 9e6, 27e6, 81e6] },
  international: { label: 'International', gives: 'Campaigns you run outside North America reach further.', yearly: [0, 0.4e6, 1.2e6, 3.6e6, 10.8e6, 32.4e6] },
  casting: { label: 'Casting', gives: 'Finds better people for less when casting is delegated, and puts more names on every shortlist.', yearly: [0, 0.15e6, 0.45e6, 1.35e6, 4e6, 12e6] },
};
export const DEPARTMENT_IDS = Object.keys(DEPARTMENTS) as DepartmentId[];
/** Fee to set up a level, as a share of what it adds to the yearly cost, and the weeks until it opens. */
export const SETUP_SHARE = 0.5;
export const SETUP_WEEKS: Ladder = [0, 4, 8, 16, 26, 40];
/** Weeks of the saved pay owed to people let go when a department shrinks. */
export const NOTICE_WEEKS = 8;

export const EFFECT = {
  /** Share of an overrun avoided, and share of the usual chance of a delay. */
  overrun: [0, 0.08, 0.15, 0.25, 0.35, 0.45] as Ladder,
  delay: [0, 0.06, 0.12, 0.2, 0.28, 0.36] as Ladder,
  /** Extra films in production at once. */
  capacity: [0, 1, 2, 4, 7, 11] as Ladder,
  /** Extra reach of every campaign dollar the studio spends itself. */
  reach: [0, 0.05, 0.1, 0.17, 0.25, 0.35] as Ladder,
  /** The same again on top, for campaigns outside North America. */
  abroad: [0, 0.04, 0.08, 0.13, 0.18, 0.24] as Ladder,
  /** Extra scripts and rights a year for a studio of ordinary standing. */
  scripts: [0, 3, 6.5, 11.5, 18.5, 29] as Ladder,
  /** How much of a reader's error is removed, and points of quality in what comes in. */
  reading: [0, 0.2, 0.36, 0.52, 0.68, 0.8] as Ladder,
  taste: [0, 1, 2, 3, 4, 5] as Ladder,
  /** Points off a distributor's fee, share of the bar a buyer sets for a film, and strength in talks with circuits. */
  fee: [0, 0.006, 0.012, 0.02, 0.028, 0.036] as Ladder,
  access: [0, 0.06, 0.12, 0.2, 0.28, 0.36] as Ladder,
  booking: [0, 0.03, 0.055, 0.085, 0.11, 0.14] as Ladder,
  /** Judgement of people working to instructions: the same scale rivals are rated on. */
  delegate: [0, 0.05, 0.1, 0.15, 0.2, 0.24] as Ladder,
};
/**
 * How good market research is at each Marketing level. `error` is the usual miss on a demand reading of about 1, `refresh` the
 * weeks between surveys. Without a department a studio has what everybody in the trade believes: broad, and built on figures `behind` weeks old.
 * At the top level nothing is estimated: the reading is the market as it stands today.
 */
export const RESEARCH = {
  error: [0.066, 0.054, 0.04, 0.026, 0.011, 0] as Ladder,
  refresh: [13, 10, 6, 4, 2, 0] as Ladder,
  /** The trade writes most about the kinds of film most people see, so everybody is surer of those. Films a year above which a genre is one of them, and the size of the usual miss for it and for the rest, until the studio has a team of its own that can look closer. */
  covered: { load: 3, major: 0.75, minor: 1.2, until: 2 },
  /** How much further out a reading of the competition is than one of demand. The calendar is public; what a film is really after is not. */
  crowd: 1.7,
  /** Weeks after which a reading is called out of date. */
  confidence: ['Limited', 'Low', 'Fair', 'Good', 'Very good', 'Exact'] as const,
  behind: 10,
  /** Levels at which there is an answer for a region outside North America, whose charts nobody prints here, and for themes by region. */
  regions: 2,
  themeRegions: 3,
};
/** The level at which Distribution runs its own releasing operation. */
export const ARM_LEVEL = 3;
/** Films a studio can have between greenlight and delivery before its people are stretched. */
export const BASE_CAPACITY = 3;
