import type { Film, GameState } from '../types';

/** How a campaign is going, in a word. The number behind it is never shown. */
export function campaignWord(s: GameState, f: Film): { word: string; note: string } | null {
  const c = f.campaign;
  if (!c || s.week < c.startWeek || c.spent <= 0 || !['scheduled', 'released'].includes(f.stage)) return null;
  const x = Math.max(...c.momentum);
  if (x >= 0.7) return { word: 'Everyone is talking', note: 'People are passing it on faster than the ads can.' };
  if (x >= 0.52) return { word: 'Building', note: 'Each week finds it a little better known than the money explains.' };
  if (x >= 0.32) return { word: 'Steady', note: 'It is doing what it was paid to do.' };
  return { word: 'Losing steam', note: 'People have seen it and moved on. Something fresh would help.' };
}
