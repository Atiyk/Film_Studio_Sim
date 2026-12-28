import { WINDOWS, weekOfYear } from '../config/calendar';
import { REGIONS } from '../config/regions';
import { activeFilms, sum } from '../core';
import { seasonDemand } from '../systems/boxoffice';
import { scoreWeek, screensOpen, type WeekScore } from '../systems/distribution';
import { overlap, segmentAppeal } from '../systems/filmmath';
import { currentForecast } from '../systems/tracking';
import type { Film, GameState } from '../types';

export interface DateLook extends WeekScore {
  /** Season that suits this film, if any, and how much it helps. */
  suits: string | null;
  /** Films already playing that should still matter that week, with their expected weekly gross at home. */
  holdovers: { film: Film; gross: number; overlap: number }[];
  /** North American screens no contract has claimed yet. */
  screens: number;
  /** First-week worldwide range. Wider the further ahead it is. */
  opening: [number, number];
}
const tag = (f: Film) => ({ seg: segmentAppeal(f), genre: f.genre, genre2: f.genre2, theme: f.theme, theme2: f.theme2 });
/** Everything known today about opening a film in a given week. */
export function lookAt(s: GameState, f: Film, week: number): DateLook {
  const w = scoreWeek(s, f, week);
  const me = tag(f);
  const gap = week - s.week;
  const holdovers = activeFilms(s)
    .filter((g) => g.id !== f.id && g.stage === 'released' && g.release!.weeks.length > 0)
    .map((g) => ({ film: g, gross: g.release!.weeks[g.release!.weeks.length - 1]!.gross[0] * 0.6 ** (gap + 1), overlap: overlap(me, tag(g)) }))
    .filter((x) => x.gross > 1.5e6)
    .sort((a, b) => b.gross * (0.3 + b.overlap) - a.gross * (0.3 + a.overlap));
  const pull = sum(holdovers.map((x) => Math.min(0.12, x.gross / 2.5e8) * (0.4 + x.overlap)));
  const woy = weekOfYear(week);
  const suits = WINDOWS.filter((x) => woy >= x.from && woy <= x.to && (x.boosts[f.genre] ?? 0) + (x.boosts[f.theme] ?? 0) > 0).sort((a, b) => (b.boosts[f.genre] ?? 0) + (b.boosts[f.theme] ?? 0) - (a.boosts[f.genre] ?? 0) - (a.boosts[f.theme] ?? 0))[0]?.name ?? null;
  const base = currentForecast(s, f, f.campaign ? 'plan' : 'early', week);
  // The estimate already allows for ordinary competition. This week's is measured against that.
  const crowd = w.score / Math.max(0.01, w.season * w.fit);
  const mid = base.opening * Math.max(0.55, Math.min(1.12, crowd / 0.62)) * (1 - Math.min(0.2, pull));
  const spread = Math.min(1.4, base.spread + gap * 0.008);
  return { ...w, suits, holdovers, screens: screensOpen(s, f, 0, week, 2), opening: [mid / (1 + spread), mid * (1 + spread)] };
}
/** How much two films want the same people, in words. */
export const crowdWord = (o: number) => (o > 0.75 ? 'much the same crowd' : o > 0.5 ? 'some shared crowd' : 'mostly a different crowd');
export const attendance = (week: number) => REGIONS.map((_, r) => seasonDemand(week, r));
