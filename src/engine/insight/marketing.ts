import { CHANNEL_IDS, CHANNELS } from '../config/marketing';
import { sum } from '../core';
import { channelEffect } from '../systems/marketing';
import type { Channel, Film, GameState } from '../types';

export interface ChannelValue {
  ch: Channel;
  spend: number;
  /** Share of the campaign's reach this channel is expected to bring. */
  part: number;
  /** Reach per dollar against the campaign as a whole. One is average. */
  value: number;
  word: 'Working hard' | 'Fair value' | 'Poor value' | 'Not used';
}
/** What each channel should deliver for this film. Every channel fades as more is put into it. */
export function channelValues(s: GameState, f: Film, mix: Partial<Record<Channel, number>>, budget: number): ChannelValue[] {
  const w = sum(CHANNEL_IDS.map((c) => mix[c] ?? 0)) || 1;
  const rows = CHANNEL_IDS.map((ch) => {
    const spend = (budget * (mix[ch] ?? 0)) / w;
    const depth = CHANNELS[ch].depth;
    return { ch, spend, reach: depth * Math.log1p(spend / depth) * channelEffect(s, f, ch) };
  });
  const reach = sum(rows.map((x) => x.reach));
  return rows.map(({ ch, spend, reach: r }) => {
    const value = spend > 0 && reach > 0 ? r / spend / (reach / Math.max(1, budget)) : 0;
    return { ch, spend, part: reach > 0 ? r / reach : 0, value, word: spend <= 0 ? 'Not used' : value >= 1.12 ? 'Working hard' : value >= 0.82 ? 'Fair value' : 'Poor value' };
  });
}
