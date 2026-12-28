import { BAL } from '../config/balance';
import { REGIONS } from '../config/regions';
import { filmCost, sum } from '../core';
import type { Film, Forecast, GameState } from '../types';
import { forecast } from './boxoffice';
import { autoMix, awarenessFrom, baseAwareness, combineAwareness, effectiveSpend, interestFor, leadWeeks, makeCampaign } from './marketing';

const SPREAD: Record<Forecast['kind'], number> = { early: 0.75, plan: 0.5, booked: 0.38, final: 0.3 };
export const FORECAST_LABEL: Record<Forecast['kind'], string> = { early: 'Early estimate', plan: 'With a release plan', booked: 'With theatres booked', final: 'Opening-day forecast' };

/** First-week and lifetime gross in dollars, never more than the seats under contract can hold. */
export function project(s: GameState, f: Film, week: number, o: { awareness: number[]; interest: number[]; screens?: number[]; regions: number[] }): { opening: number; total: number; domestic: number; byRegion: number[] } {
  const fc = forecast(s, f, week, { awareness: o.awareness, interest: o.interest, ...(o.screens ? { screens: o.screens } : {}) });
  let opening = 0;
  let total = 0;
  let domestic = 0;
  const byRegion = REGIONS.map((reg, r) => {
    if (!o.regions.includes(r)) return 0;
    const seats = o.screens ? o.screens[r]! * 7 * BAL.exhibition.maxTicketsPerDay * 0.7 : Infinity;
    const x = Math.min(fc.opening[r]!, seats) * reg.ticketPrice;
    opening += x;
    total += fc.opening[r]! > 0 ? (fc.total[r]! / fc.opening[r]!) * x : 0;
    if (r === 0) domestic = x;
    return x;
  });
  return { opening, total, domestic, byRegion };
}
/** What is known about the release right now, as a forecast. Reads only. */
export function currentForecast(s: GameState, f: Film, kind: Forecast['kind'], week = f.release?.week ?? s.week + 12): Omit<Forecast, 'why'> {
  const rel = f.release;
  const booked = rel?.bookings.filter((b) => !b.closed) ?? [];
  const sellers = [...new Set([...(rel?.selfReleased ?? []), ...f.deals.flatMap((d) => d.regions)])];
  let regions = sellers.length ? sellers : REGIONS.map((_, r) => r);
  let screens: number[] | undefined;
  let marketing = f.campaign?.budget ?? 0;
  let awareness: number[];
  let interest: number[];
  if (kind === 'final') {
    awareness = f.awareness.slice();
    interest = f.interest.slice();
  } else {
    // No campaign yet: assume one of ordinary size for a film like this.
    if (!f.campaign) marketing = Math.max(150_000, (filmCost(f) || f.budget.physical + f.budget.post) * 0.45);
    const c = f.campaign ?? makeCampaign(s, f, marketing, regions, 0);
    const mix = f.campaign ? c.mix : autoMix(s, f, marketing);
    const weeks = leadWeeks(marketing);
    awareness = REGIONS.map((reg, r) => Math.max(f.awareness[r]!, combineAwareness(baseAwareness(s, f, r), awarenessFrom(effectiveSpend(s, f, mix, (marketing * (1 - c.holdback) * c.regions[r]!) / reg.mediaCost / weeks) * weeks * reg.mediaCost, r, f.releaseType))));
    interest = REGIONS.map((_, r) => interestFor(s, f, r, { ...c, mix }));
  }
  if ((kind === 'booked' || kind === 'final') && booked.length) {
    regions = regions.filter((r) => booked.some((b) => b.region === r));
    screens = REGIONS.map((_, r) => booked.find((b) => b.region === r)?.openingScreens ?? 0);
  }
  const p = project(s, f, week, { awareness, interest, regions, ...(screens ? { screens } : {}) });
  return { week: s.week, kind, opening: Math.round(p.opening), total: Math.round(p.total), domestic: Math.round(p.domestic), marketing: Math.round(marketing), screens: screens ? sum(screens) : 0, spread: SPREAD[kind] };
}
/** Files a forecast. Earlier ones are kept, and the reason for the difference is written down. */
export function noteForecast(s: GameState, f: Film, kind: Forecast['kind']): Forecast {
  const now = currentForecast(s, f, kind);
  const last = f.forecasts[f.forecasts.length - 1];
  const next: Forecast = { ...now, why: last ? reason(last, now, f) : 'First estimate.' };
  // Re-planning in the same week replaces that week's figure instead of piling up.
  if (last && last.week === s.week && last.kind === kind) {
    next.why = f.forecasts.length > 1 ? reason(f.forecasts[f.forecasts.length - 2]!, now, f) : 'First estimate.';
    f.forecasts[f.forecasts.length - 1] = next;
  } else f.forecasts.push(next);
  if (f.forecasts.length > 14) f.forecasts.splice(1, 1);
  return next;
}
function reason(a: Omit<Forecast, 'why'>, b: Omit<Forecast, 'why'>, f: Film): string {
  const change = b.opening / Math.max(1, a.opening) - 1;
  if (Math.abs(change) < 0.04) return 'Little changed.';
  const why: string[] = [];
  const mk = b.marketing / Math.max(1, a.marketing) - 1;
  if (a.screens === 0 && b.screens > 0) why.push(`theatres agreed to ${b.screens.toLocaleString('en-US')} screens`);
  else if (b.screens !== a.screens && Math.abs(b.screens / Math.max(1, a.screens) - 1) > 0.05) why.push(b.screens > a.screens ? 'more screens' : 'fewer screens');
  if (Math.abs(mk) > 0.08) why.push(mk > 0 ? 'a bigger campaign' : 'a smaller campaign');
  if (f.campaign && b.kind === 'final') why.push(change > 0 ? 'the campaign landed better than planned' : 'audience tracking came in below plan');
  if (!why.length) why.push('new dates, reviews or tracking');
  return `${change > 0 ? 'Up' : 'Down'} ${Math.round(Math.abs(change) * 100)}%: ${why.join(', ')}.`;
}
/** The forecast a result should be judged by: the last one made before opening. */
export const finalForecast = (f: Film): Forecast | null => f.forecasts.findLast((x) => x.kind === 'final') ?? f.forecasts[f.forecasts.length - 1] ?? null;
/** The range shown to the player. */
export const forecastRange = (x: Pick<Forecast, 'opening' | 'spread'>): [number, number] => [x.opening / (1 + x.spread), x.opening * (1 + x.spread)];

const ABROAD = sum(REGIONS.slice(1).map((r) => r.population));
const abroad = (v: readonly number[]) => REGIONS.slice(1).reduce((a, r, i) => a + v[i + 1]! * r.population, 0) / ABROAD;
/** Weekly audience tracking, kept for the player's own films. */
export function track(s: GameState, f: Film): void {
  const r3 = (x: number) => Math.round(x * 1000) / 1000;
  const last = f.tracking[f.tracking.length - 1];
  if (last?.week === s.week) f.tracking.pop();
  f.tracking.push({ week: s.week, aware: [r3(f.awareness[0]), r3(abroad(f.awareness))], want: [r3(f.interest[0]), r3(abroad(f.interest))], spent: Math.round(f.campaign?.spent ?? 0) });
  if (f.tracking.length > 40) f.tracking.shift();
}
