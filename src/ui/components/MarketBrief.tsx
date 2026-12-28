import type { Genre } from '../../engine/config/genres';
import { NA } from '../../engine/config/regions';
import { type Direction, intel, type Intel } from '../../engine/insight/market';
import type { GameState } from '../../engine/types';
import { inWeeks, pct, usd } from '../format';
import { useGame } from '../store';
import { cx, KV } from './ui';

export const DIRECTION: Record<Direction, { label: string; tone: '' | 'good' | 'bad' }> = { rising: { label: 'Rising', tone: 'good' }, 'edging up': { label: 'Gradually rising', tone: 'good' }, steady: { label: 'Steady', tone: '' }, 'edging down': { label: 'Gradually falling', tone: 'bad' }, falling: { label: 'Falling', tone: 'bad' } };
export const Trend = ({ d }: { d: Direction }) => <span className={cx(DIRECTION[d].tone)}>{DIRECTION[d].label}</span>;
/** Demand as a word, for places too small to explain an index. */
export function demandTag(index: number): { label: string; tone: '' | 'good' | 'warn' | 'bad' } {
  return index >= 118 ? { label: 'In demand', tone: 'good' } : index >= 105 ? { label: 'Healthy demand', tone: 'good' } : index >= 88 ? { label: 'Average demand', tone: '' } : index >= 68 ? { label: 'Soft demand', tone: 'warn' } : { label: 'Little demand', tone: 'bad' };
}
export const DemandTag = ({ index }: { index: number }) => <span className={cx('tag', demandTag(index).tone)}>{demandTag(index).label}</span>;
export const seasonLine = (x: Intel) => (x.season ? `${x.season.name}, +${pct(x.season.boost)}, ${x.season.weeks === 0 ? 'on now' : inWeeks(x.season.weeks)}` : 'No special season');

/** What the market looks like for one kind of film. */
export function MarketBrief({ genre, theme }: { genre: Genre; theme: string }) {
  const { s } = useGame();
  return <MarketFacts s={s} x={intel(s, genre, theme, 2)} />;
}
export const MarketFacts = ({ s, x }: { s: GameState; x: Intel }) => (
  <KV items={[
    ['Demand index', <span key="d" className="strong">{Math.round(x.index)}</span>],
    ['North America', Math.round(x.regions[NA]!)],
    ['Underlying trend', <Trend key="t" d={x.direction} />],
    ['In theatres now', x.playing.length],
    ['Announced or in production', x.upcoming.length],
    ['Best season', seasonLine(x)],
    x.gross !== null && x.budget !== null && ['Typical result, two years', `${usd(x.gross)} on ${usd(x.budget)}`],
    s.market.history.length < 2 && null,
  ]} />
);
