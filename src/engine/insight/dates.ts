import { WINDOWS, weekOfYear } from '../config/calendar';
import { RESEARCH } from '../config/departments';
import { GENRE_DEFS } from '../config/genres';
import { REGIONS } from '../config/regions';
import { activeFilms, sum } from '../core';
import { clamp, noiseN } from '../rng';
import { seasonDemand } from '../systems/boxoffice';
import { levelOf } from '../systems/departments';
import { clashes, isTentpole, scoreWeek, screensOpen, type WeekScore } from '../systems/distribution';
import { overlap, segmentAppeal } from '../systems/filmmath';
import { leadWeeks } from '../systems/marketing';
import { screensIn } from '../systems/screens';
import type { Film, GameState } from '../types';
import { research } from './intel';
import { readyWeek } from './ready';

export interface DateLook extends WeekScore {
  /** Season that suits this film, if any. */
  suits: string | null;
  /** Films already playing that should still matter that week. */
  holdovers: { film: Film; gross: number; overlap: number }[];
  /** North American screens no contract has claimed yet. */
  screens: number;
}
/** Why a film opening nearby matters. `audience`: it is after the same people. `screens`: it takes theatres this one will want. One film can be both. */
export type Rivalry = 'audience' | 'screens' | 'limited';
export const RIVALRY: Record<Rivalry, string> = { audience: 'Same audience', screens: 'Wants the same theatres', limited: 'Little overlap' };
/** Places a film is known to open in. Empty until anything is settled. */
const places = (f: Film): number[] => [...new Set([...f.deals.flatMap((d) => d.regions), ...(f.release?.selfReleased ?? [])])];
/** North American theatres already promised to a film, as a part of all of them. */
const held = (f: Film): number => { const r = f.release; if (!r) return 0; const n = sum(r.bookings.filter((b) => b.region === 0 && !b.closed).map((b) => b.openingScreens)); return n / REGIONS[0]!.screens; };
/** Read from the calendar, the kind of film and the bookings anyone in the trade can see. It is a kind, never a figure, and says nothing about money. */
export function rivalry(s: GameState, mine: Film, g: Film): Rivalry[] {
  const [a, b] = [places(mine), places(g)];
  if (a.length && b.length && !a.some((r) => b.includes(r))) return ['limited'];
  const out: Rivalry[] = [];
  if (g.budget.physical >= mine.budget.physical * 0.12 && overlap(tag(mine), tag(g)) >= 0.62) out.push('audience');
  if (isTentpole(s, g) || held(g) >= 0.07) out.push('screens');
  return out.length ? out : ['limited'];
}
export type Verdict = 'recommended' | 'favorable' | 'mixed' | 'difficult';
export const VERDICT = { recommended: 'Recommended', favorable: 'Favorable', mixed: 'Mixed', difficult: 'Difficult' } as const;
export interface DateAdvice {
  week: number;
  verdict: Verdict;
  /** Why, most important first. Every line is a fact anyone could check on the calendar. */
  reasons: { text: string; good: boolean }[];
  rivals: WeekScore['rivals'];
  season: number;
  fit: number;
  event: Film | null;
}
const tag = (f: Film) => ({ seg: segmentAppeal(f), genre: f.genre, genre2: f.genre2, theme: f.theme, theme2: f.theme2 });
const suitsWhen = (f: Film, week: number): string | null => {
  const woy = weekOfYear(week);
  const gain = (x: (typeof WINDOWS)[number]) => (x.boosts[f.genre] ?? 0) + (x.boosts[f.theme] ?? 0);
  return WINDOWS.filter((x) => woy >= x.from && woy <= x.to && gain(x) > 0).sort((a, b) => gain(b) - gain(a))[0]?.name ?? null;
};
/** Everything public about opening a film in a given week. Nothing here says what the film would take. */
export function lookAt(s: GameState, f: Film, week: number): DateLook {
  const me = tag(f);
  const gap = week - s.week;
  const holdovers = activeFilms(s)
    .filter((g) => g.id !== f.id && g.stage === 'released' && g.release!.weeks.length > 0)
    .map((g) => ({ film: g, gross: g.release!.weeks[g.release!.weeks.length - 1]!.gross[0] * 0.6 ** (gap + 1), overlap: overlap(me, tag(g)) }))
    .filter((x) => x.gross > 1.5e6)
    .sort((a, b) => b.gross * (0.3 + b.overlap) - a.gross * (0.3 + a.overlap));
  return { ...scoreWeek(s, f, week), suits: suitsWhen(f, week), holdovers, screens: screensOpen(s, f, 0, week, 2) };
}
/**
 * Rates every week from the first possible one for this particular film: its audience and season, films after the same people,
 * events, what is still playing, free screens and time to sell it. A weaker Marketing team misjudges some weeks; what is
 * on the calendar is never misreported. A good week is an easier week, not a promise.
 */
export function adviseDates(s: GameState, f: Film, from: number, span: number): DateAdvice[] {
  const d = research(s);
  const level = Math.min(d.level, levelOf(s, s.playerId, 'marketing'));
  const error = RESEARCH.error[level]!;
  const ready = readyWeek(s, f);
  const lead = leadWeeks(f.campaign?.budget ?? Math.max(200_000, (f.budget.physical + f.budget.post) * 0.45));
  const looks = Array.from({ length: Math.max(span, 40) }, (_, i) => {
    const week = from + i;
    const x = scoreWeek(s, f, week);
    const near = activeFilms(s).filter((g) => g.id !== f.id && g.release && g.stage !== 'released' && Math.abs(g.release.week - week) <= 1);
    const event = near.find((g) => Math.abs(g.release!.week - week) <= 0 && isTentpole(s, g)) ?? null;
    const same = near.filter((g) => clashes(s, f, g) === 'same');
    const free = week - s.week < 12 ? screensOpen(s, f, 0, week, 2) / screensIn(s, 0) : 1;
    const rush = clamp((Math.max(ready, s.week) + Math.min(lead, 10) - week) / 10, 0, 1);
    let v = x.score * (1 - rush * 0.35) * (free < 0.12 ? 0.8 : 1);
    if (error > 0) v *= Math.exp(noiseN(s.seedNum, f.id, week, d.week + 5000) * error * 0.9);
    return { week, x, near, event, same, free, rush, v };
  });
  const sorted = looks.map((l) => l.v).sort((a, b) => a - b);
  const mid = sorted[sorted.length >> 1]!;
  const top = sorted[Math.floor(sorted.length * 0.86)]!;
  return looks.slice(0, span).map((l): DateAdvice => {
    const { x, near, event, same, free, rush } = l;
    const suits = suitsWhen(f, l.week);
    const reasons: DateAdvice['reasons'] = [];
    const blocked = same.some((g) => g.release!.week === l.week) || (event !== null && f.scope !== 'contained');
    const own = near.filter((g) => g.studioId === f.studioId && Math.abs(g.release!.week - l.week) <= 1).sort((a, b) => Math.abs(a.release!.week - l.week) - Math.abs(b.release!.week - l.week))[0];
    if (own) reasons.push({ text: `Your own ${own.title} opens ${own.release!.week === l.week ? 'the same week' : own.release!.week < l.week ? 'the week before' : 'the week after'}.${same.includes(own) ? ' Both want the same audience.' : ''}`, good: false });
    if (event && event !== own) reasons.push({ text: `${s.studios[event.studioId]!.name} has a tentpole ${GENRE_DEFS[event.genre].label.toLowerCase()} film that week.`, good: false });
    const others = same.filter((g) => g !== own);
    if (others.length) reasons.push({ text: others.length === 1 ? `${others[0]!.title} wants the same audience.` : `${others.length} films nearby want the same audience.`, good: false });
    if (suits) reasons.push({ text: `${suits} suits this film.`, good: true });
    if (x.season > 1.1) reasons.push({ text: 'More people go to theatres that week.', good: true });
    else if (x.season < 0.92) reasons.push({ text: 'A quiet week for theatres.', good: false });
    if (!same.length && !event && !own) reasons.push({ text: 'Nothing close to it is dated nearby.', good: true });
    if (free < 0.12) reasons.push({ text: 'Few screens are free.', good: false });
    if (l.week < ready) reasons.unshift({ text: 'The film may not be ready.', good: false });
    else if (rush > 0.3) reasons.push({ text: 'Little time to advertise.', good: false });
    const verdict: Verdict = l.week < ready ? 'difficult' : l.v >= top && l.v > mid * 1.08 && !blocked && rush < 0.5 ? 'recommended' : l.v > mid * 1.05 && !(event && same.length) ? 'favorable' : l.v < mid * 0.82 ? 'difficult' : 'mixed';
    // The line shown first has to agree with the word beside it.
    const kind = verdict === 'recommended' || verdict === 'favorable';
    if (verdict === 'difficult' && !reasons.some((r) => !r.good)) reasons.unshift({ text: 'Your team rates it below most other weeks.', good: false });
    if (kind && !reasons.some((r) => r.good)) reasons.unshift({ text: 'Your team rates it above most other weeks.', good: true });
    if (verdict !== 'mixed') reasons.sort((a, b) => Number(b.good === kind) - Number(a.good === kind));
    return { week: l.week, verdict, reasons, rivals: x.rivals, season: x.season, fit: x.fit, event };
  });
}
/** How much two films want the same people, in words. */
export const crowdWord = (o: number) => (o > 0.75 ? 'much the same crowd' : o > 0.5 ? 'some shared crowd' : 'mostly a different crowd');
export const attendance = (week: number) => sum(REGIONS.map((r, i) => seasonDemand(week, i) * r.population)) / sum(REGIONS.map((r) => r.population));
