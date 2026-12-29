import { LEVEL_NAMES, RESEARCH } from '../../engine/config/departments';
import type { Genre } from '../../engine/config/genres';
import { quality, type Tier, tierWord, viewOf } from '../../engine/insight/intel';
import { nextSeason } from '../../engine/insight/market';
import { date, inWeeks } from '../format';
import { href } from '../router';
import { useGame } from '../store';
import { cx } from './ui';

const TONE = ['none', 'bad', 'soft', 'mid', 'good', 'top'];
/** How much audiences want something, in one of five words. Never a figure. */
export const TierWord = ({ tier }: { tier: Tier | null }) => <span className={cx('read', TONE[tier ?? 0])}>{tierWord(tier)}</span>;

/** Where the studio's view comes from, how old it is and how far to trust it. Said once, wherever the view is shown. */
export function Source({ short }: { short?: boolean }) {
  const { s } = useGame();
  const q = quality(s);
  const level = s.departments.marketing.level;
  const who = level ? `your ${LEVEL_NAMES[level]} Marketing department` : 'the trade papers';
  if (q.exact) return <p className="small dim">{short ? 'Exact, as of today.' : "Your studio's view, from your World-class Marketing department. Exact, and always current."}</p>;
  return <p className="small dim">{short ? '' : `Your studio's view, from ${who}. `}{q.confidence} accuracy, updated {date(s, q.week)}{q.stale ? '. It may have moved since' : ''}.{!short && ` A new survey comes every ${RESEARCH.refresh[level]} weeks.`} {level < RESEARCH.pairs && !short && <a className="link" href={href('studio', 'team')}>Better research</a>}</p>;
}
/** What the studio knows about demand for one film, and how sure it is. A view of the genre alone is said to be just that. */
export function MarketBrief({ genre, theme }: { genre: Genre; theme: string }) {
  const { s } = useGame();
  const v = viewOf(s, genre, theme);
  const season = nextSeason(genre, theme, s.week);
  const name = v.of.charAt(0).toUpperCase() + v.of.slice(1);
  return (
    <div className="stack s8">
      <div className="row between base"><span>Demand for {v.of}</span><TierWord tier={v.read.tier} /></div>
      {v.partial && <p className="small dim">{name} as a whole. Nobody at the studio has studied how this theme changes that.</p>}
      {season && <p className="small dim">{season.name} suits this kind of film, {season.weeks === 0 ? 'and it is on now' : `starting ${inWeeks(season.weeks)}`}.</p>}
      <Source short />
    </div>
  );
}
