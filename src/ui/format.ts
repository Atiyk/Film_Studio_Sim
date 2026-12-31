import { fridayLabel, weekOfYear, yearIndex } from '../engine/config/calendar';
import type { GameState, Stage } from '../engine/types';

const trim = (x: number, d: number) => x.toFixed(d).replace(/\.0+$/, '');
/** $1.2M, $850K, -$3.4B. */
export function usd(x: number): string {
  const a = Math.abs(x);
  const s = x < 0 && a >= 0.5 ? '-' : '';
  if (a >= 1e9) return `${s}$${trim(a / 1e9, a >= 1e10 ? 1 : 2)}B`;
  if (a >= 999_500) return `${s}$${trim(a / 1e6, a >= 1e8 ? 0 : 1)}M`;
  if (a >= 1000) return `${s}$${Math.round(a / 1000)}K`;
  return `${s}$${Math.round(a)}`;
}
/** Every digit, for budgets and contracts. */
export const exact = (x: number) => `${x < 0 ? '-' : ''}$${Math.abs(Math.round(x)).toLocaleString('en-US')}`;
export const signed = (x: number) => (x > 0 ? `+${usd(x)}` : usd(x));
export const num = (x: number) => Math.round(x).toLocaleString('en-US');
export function short(x: number): string {
  if (x >= 1e9) return `${trim(x / 1e9, 1)}B`;
  if (x >= 1e6) return `${trim(x / 1e6, 1)}M`;
  if (x >= 1000) return `${trim(x / 1000, x >= 1e4 ? 0 : 1)}K`;
  return String(Math.round(x));
}
export const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`;
/** The calendar year as a number, for comparing and sorting. Show it with yearText. */
export const yearOf = (s: GameState, week: number) => s.epoch + yearIndex(week);
/** Year 3 in the shared world, 2031 in games begun before there was one. */
export const yearText = (year: number) => (year < 1 ? 'Before Year 1' : year < 1000 ? `Year ${year}` : String(year));
/** For chart axes. */
export const yearShort = (year: number) => (year < 1000 ? `Y${year}` : String(year));
export const sinceYear = (s: GameState, week: number) => yearAt(s, week).replace('Before', 'before');
export const yearAt = (s: GameState, week: number) => yearText(yearOf(s, week));
/** Mar 13, Year 2 */
export const date = (s: GameState, week: number) => `${fridayLabel(week)}, ${yearAt(s, week)}`;
/** Mar 13, with the year only when it is not this one. */
export const dateShort = (s: GameState, week: number) => (yearOf(s, week) === yearOf(s, s.week) ? fridayLabel(week) : date(s, week));
const MONTHS: Record<string, string> = { Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', May: 'May', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December' };
/** For dates nobody can be exact about yet. */
export const monthYear = (s: GameState, week: number) => `${MONTHS[fridayLabel(week).slice(0, 3)]}, ${yearAt(s, week)}`;
export const weeks = (n: number) => `${n} week${n === 1 ? '' : 's'}`;
export const inWeeks = (n: number) => (n <= 0 ? 'now' : n === 1 ? 'next week' : `in ${n} weeks`);
export const weekNo = weekOfYear;
export const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
export const STAGE_LABEL: Record<Stage, string> = {
  concept: 'Concept',
  writing: 'Writing',
  packaging: 'Casting',
  preproduction: 'Pre-production',
  shooting: 'Shooting',
  post: 'Post-production',
  finished: 'Ready to release',
  scheduled: 'Dated',
  released: 'In theatres',
  library: 'Library',
  held: 'On hold', shelved: 'Shelved',
  abandoned: 'Abandoned',
};
/** A genre or theme label inside a sentence. */
export const inText = (label: string) => label.toLowerCase().replace('christmas', 'Christmas');
