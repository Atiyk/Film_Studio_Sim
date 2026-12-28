/**
 * A game year is exactly 52 weeks. Release day is Friday. The demand curve is a smoothed reading of
 * 2025 North American monthly totals (Box Office Mojo), flattened because part of the real curve is
 * caused by which films studios chose to release, and the simulation produces that part itself.
 */
export const WEEKS_PER_YEAR = 52;

const BASE: number[] = [
  1.22, 0.98, 0.95, 0.86, 0.84, 0.84, 1.0, 0.92, 0.88, 0.88, 0.92, 0.94, 0.96, 1.02, 1.02, 0.95, 0.92, 1.02, 1.05, 1.06, 1.12, 1.2,
  1.1, 1.12, 1.16, 1.2, 1.3, 1.24, 1.2, 1.16, 1.12, 1.06, 1.0, 0.94, 0.86, 0.9, 0.78, 0.76, 0.78, 0.8, 0.84, 0.86, 0.9, 0.96, 0.92,
  0.96, 1.08, 1.2, 1.02, 0.98, 1.16, 1.42,
];
export const SEASON_DEMAND: readonly number[] = BASE;

export interface SeasonWindow {
  id: string;
  name: string;
  from: number;
  to: number;
  boosts: Record<string, number>;
}
/** Genre and theme appeal boosts. Combined boosts are capped by BAL.season.cap. */
export const WINDOWS: readonly SeasonWindow[] = [
  { id: 'valentine', name: "Valentine's Day", from: 6, to: 8, boosts: { romance: 0.14, marriage: 0.1, musical: 0.06 } },
  { id: 'spring', name: 'Spring break', from: 12, to: 16, boosts: { comedy: 0.08, school: 0.08, animals: 0.1, adventure: 0.08, family: 0.08 } },
  { id: 'memorial', name: 'Memorial Day', from: 18, to: 22, boosts: { war: 0.15, historical: 0.12, action: 0.08, superhero: 0.08 } },
  { id: 'summer', name: 'Summer season', from: 19, to: 33, boosts: { action: 0.1, superhero: 0.12, scifi: 0.1, adventure: 0.12, summer: 0.15, disaster: 0.12, space: 0.08 } },
  { id: 'halloween', name: 'Halloween', from: 39, to: 44, boosts: { horror: 0.15, supernatural: 0.12, mystery: 0.06 } },
  { id: 'prestige', name: 'Awards season', from: 40, to: 50, boosts: { drama: 0.1, documentary: 0.1, political: 0.08, historical: 0.1, ambition: 0.08, redemption: 0.08 } },
  { id: 'thanksgiving', name: 'Thanksgiving', from: 46, to: 49, boosts: { family: 0.14, musical: 0.13, holiday: 0.15, animals: 0.1, fantasy: 0.08 } },
  { id: 'christmas', name: 'Christmas', from: 48, to: 52, boosts: { christmas: 0.15, holiday: 0.13, romance: 0.1, fantasy: 0.12, family: 0.12, musical: 0.1, adventure: 0.08 } },
];
export const HOLIDAYS: Record<number, string> = {
  1: "New Year's", 7: "Valentine's Day", 13: 'Spring break', 22: 'Memorial Day', 27: 'Fourth of July', 36: 'Labor Day', 44: 'Halloween', 48: 'Thanksgiving', 52: 'Christmas',
};
export const AWARDS_WEEK = 10;
export const NOMINATIONS_WEEK = 4;

/** Share of a week's demand on each day, Friday first. */
export const DAY_SHAPE_OPENING = [0.24, 0.215, 0.15, 0.09, 0.11, 0.1, 0.095];
export const DAY_SHAPE_HOLD = [0.17, 0.245, 0.185, 0.09, 0.11, 0.1, 0.1];
export const DAY_NAMES = ['Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export const weekOfYear = (week: number) => (((week % 52) + 52) % 52) + 1;
export const yearIndex = (week: number) => Math.floor(week / 52);
/** The calendar label of the Friday that opens the given week. */
export function fridayLabel(week: number): string {
  let day = (weekOfYear(week) - 1) * 7 + 3;
  let m = 0;
  while (day > MONTH_DAYS[m]!) {
    day -= MONTH_DAYS[m]!;
    m = (m + 1) % 12;
  }
  return `${MONTHS[m]} ${day}`;
}
