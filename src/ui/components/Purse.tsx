import { purse } from '../../engine/insight/money';
import type { GameState } from '../../engine/types';
import { exact, usd } from '../format';

/** How much of the cash is still open to spend, in a few words. Every place that shows cash says this too. */
export function freeText(s: GameState, brief = false): string {
  const p = purse(s);
  if (brief && p.committed < 1000) return '';
  if (brief) return p.free >= 0 ? `${usd(p.free)} free` : `${usd(-p.free)} short`;
  if (p.committed < 1000) return 'Nothing committed';
  return p.free >= 0 ? `${usd(p.free)} free, ${usd(p.committed)} committed to films` : `${usd(p.committed)} committed to films, ${usd(-p.free)} more than you have`;
}
/** The balance to the dollar, so that anything spent can be seen to go. */
export const balance = (s: GameState): string => exact(purse(s).cash);
