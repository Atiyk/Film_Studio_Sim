import { useState } from 'react';
import { LEVEL_NAMES, RESEARCH } from '../../engine/config/departments';
import type { Genre } from '../../engine/config/genres';
import { REGIONS } from '../../engine/config/regions';
import { crowdTier, kindName, needs, quality, type Place, readMarket, type Tier, tierWord, consensus, divergence } from '../../engine/insight/intel';
import { nextSeason } from '../../engine/insight/market';
import { SMALL_FILM_WEEKS } from '../../engine/insight/ready';
import { date, monthYear } from '../format';
import { href } from '../router';
import { useGame } from '../store';
import { cx, Select } from './ui';

/** Five marks and a word, in one neutral color. More is not better and less is not worse: that depends on the film. */
const Marks = ({ n, square }: { n: Tier | null; square?: boolean }) => <span className={cx('marks', square && 'square')} aria-hidden>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={n !== null && i <= n ? 'on' : ''} />)}</span>;
/** How many people want such films in theatres, in one of five words. Never a figure. */
export const TierWord = ({ tier }: { tier: Tier | null }) => <span className={cx('read', tier === null && 'none')}><Marks n={tier} />{tierWord(tier)}</span>;
/** How much else is out there for the same people, in one of five words. */
export const CrowdWord = ({ tier }: { tier: Tier | null }) => <span className={cx('read', tier === null && 'none')}><Marks n={tier} square />{crowdTier(tier)}</span>;

/** What the trade says where the studio's own team says something else. Nothing where they agree, and nothing without a team. */
export function TradeSays({ word }: { word: string | null }) {
  return word === null ? null : <span className="trade-says">Trade: {word}</span>;
}
/** The genre and the theme, each with its own two answers. What they add up to is for the player to judge, so no line says. */
export function TwoReads({ genre, theme, place = null }: { genre: Genre | null; theme: string | null; place?: Place }) {
  const { s } = useGame();
  const rows = [genre && { k: 'Genre', name: kindName(genre, null), r: readMarket(s, genre, null, place), d: divergence(s, genre, null, place) }, theme && { k: 'Theme', name: kindName(null, theme), r: readMarket(s, null, theme, place), d: divergence(s, null, theme, place) }].filter((x) => !!x);
  return (
    <table className="reads">
      <thead><tr><th scope="col"><span className="sr">Kind of film</span></th><th scope="col">Demand</th><th scope="col">Competition</th></tr></thead>
      <tbody>{rows.map((x) => <tr key={x.k}><th scope="row"><span className="small dim">{x.k}</span>{x.name.charAt(0).toUpperCase() + x.name.slice(1)}</th><td data-label="Demand"><TierWord tier={x.r.tier} /><TradeSays word={x.d?.tier ? tierWord(x.d.tier) : null} /></td><td data-label="Competition"><CrowdWord tier={x.r.crowd} /><TradeSays word={x.d?.crowd ? crowdTier(x.d.crowd) : null} /></td></tr>)}</tbody>
    </table>
  );
}
/** Where the studio's view comes from, how old it is and how far to trust it. Said once, wherever the view is shown. */
export function Source({ short }: { short?: boolean }) {
  const { s } = useGame();
  const q = quality(s);
  const level = s.departments.marketing.level;
  const trade = `Where the trade consensus differs, it is written underneath, as of ${date(s, consensus(s).week)}.`;
  if (q.shared) return <p className="small dim"><b>Trade consensus</b>, as of {date(s, q.week)}. {short ? 'The same for every studio, and often behind the times.' : 'It comes from published charts. It is broad, often behind the times, and the same for every studio.'} {!short && <a className="link" href={href('studio', 'team')}>Hire a marketing team</a>}</p>;
  if (q.exact) return <p className="small dim"><b>Your marketing team</b>, exact as of today. {trade}</p>;
  return <p className="small dim"><b>Your marketing team</b>, {LEVEL_NAMES[level]!.toLowerCase()}. {q.confidence} accuracy, updated {date(s, q.week)}{q.stale ? ', so it may have moved since' : ''}.{!short && ` A new survey comes every ${RESEARCH.refresh[level]} weeks.`} {trade} {level < RESEARCH.themeRegions && !short && <a className="link" href={href('studio', 'team')}>Better research</a>}</p>;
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
const WHERE = [{ id: -1, label: 'Worldwide' }, ...REGIONS.map((r, i) => ({ id: i, label: r.name }))];
/** What the studio knows about the audience for one idea: the genre and the theme, side by side and never combined. */
export function MarketBrief({ genre, theme, earliest }: { genre: Genre; theme: string; earliest?: number }) {
  const { s } = useGame();
  const [at, setAt] = useState(-1);
  const place = at < 0 ? null : at;
  const missing = [needs(genre, null, place), needs(null, theme, place)].filter((x) => x > s.departments.marketing.level);
  return (
    <div className="stack s8">
      <div className="narrow"><Select label="Where" value={at} onChange={setAt} options={WHERE} /></div>
      <TwoReads genre={genre} theme={theme} place={place} />
      {missing.length > 0 && <p className="small dim">Unknown means nobody at the studio has studied it. {article(LEVEL_NAMES[Math.min(...missing)]!)} Marketing department would.</p>}
      <p className="small dim">Demand is how many people go out for such films. Competition is what is playing or announced for the same people.</p>
      <SeasonNote genre={genre} theme={theme} earliest={earliest} />
      <Source short />
    </div>
  );
}
export const article = (x: string) => `${/^[AEIOU]/.test(x) ? 'An' : 'A'} ${x}`;
