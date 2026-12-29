import { LEVEL_NAMES, RESEARCH } from '../../engine/config/departments';
import type { Genre } from '../../engine/config/genres';
import { quality, type Tier, tierWord, viewOf } from '../../engine/insight/intel';
import { nextSeason } from '../../engine/insight/market';
import { SMALL_FILM_WEEKS } from '../../engine/insight/ready';
import { date, monthYear } from '../format';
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
/** The next season a film like this could really open in, given how long films take. */
export function SeasonNote({ genre, theme, earliest, film }: { genre: Genre | null; theme: string | null; earliest?: number | undefined; film?: boolean }) {
  const { s } = useGame();
  const from = earliest ?? s.week + SMALL_FILM_WEEKS;
  const x = nextSeason(genre, theme, s.week, from);
  if (!x) return null;
  const when = film ? (x.week <= from ? 'and it could be ready in time' : `and the next one it could make is ${monthYear(s, x.week)}`) : x.week <= from ? `and one started now could make it, opening from ${monthYear(s, from)}` : `and the next one a film started now could make is ${monthYear(s, x.week)}`;
  return <p className="small dim">{x.name} suits this kind of film, {when}.{x.missed && x.missed !== x.name && ` ${x.missed} suits it too, and comes too soon.`}</p>;
}
/** What the studio knows about demand for one film, and how sure it is. A view of the genre alone is said to be just that. */
export function MarketBrief({ genre, theme, earliest }: { genre: Genre; theme: string; earliest?: number }) {
  const { s } = useGame();
  const v = viewOf(s, genre, theme);
  const name = v.of.charAt(0).toUpperCase() + v.of.slice(1);
  return (
    <div className="stack s8">
      <div className="row between base"><span>Demand for {v.of}</span><TierWord tier={v.read.tier} /></div>
      {v.partial && <p className="small dim">{name} as a whole. Nobody at the studio has studied how this theme changes that.</p>}
      <SeasonNote genre={genre} theme={theme} earliest={earliest} />
      <Source short />
    </div>
  );
}
