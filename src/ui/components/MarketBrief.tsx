import type { Genre } from '../../engine/config/genres';
import { REGIONS } from '../../engine/config/regions';
import { assessment, type Read, readMarket, TONE, type Tone, WORD } from '../../engine/insight/intel';
import { nextSeason } from '../../engine/insight/market';
import { dateShort, inWeeks } from '../format';
import { href } from '../router';
import { useGame } from '../store';
import { cx } from './ui';

const CLASS: Record<Tone, string> = { good: 'good', mid: 'mid', bad: 'bad', none: 'none' };
/** A market reading: always a word, with a color to match. Never a figure. */
export function Reading<K extends keyof typeof WORD>({ of, value }: { of: K; value: keyof (typeof WORD)[K] | null }) {
  if (value === null) return <span className="read none">Unknown</span>;
  return <span className={cx('read', CLASS[(TONE[of] as Record<string, Tone>)[value as string]!])}>{(WORD[of] as Record<string, string>)[value as string]}</span>;
}
/** Says how far to trust it, and offers the way to a better one. */
export function Source({ r }: { r: Pick<Read, 'confidence' | 'week' | 'stale'> }) {
  const { s } = useGame();
  return (
    <p className="small dim">
      {r.confidence === 'Exact' ? 'Exact, as of today.' : `${s.departments.marketing.level ? 'Marketing department' : 'Trade papers'}, ${r.confidence.toLowerCase()} confidence, ${dateShort(s, r.week)}.${r.stale ? ' This may be out of date.' : ''}`}{' '}
      {s.departments.marketing.level < 3 && <a className="link" href={href('studio', 'team')}>Better research</a>}
    </p>
  );
}
export function MarketFacts({ r }: { r: Read }) {
  const { s } = useGame();
  const season = nextSeason(r.genre, r.theme, s.week);
  const known = r.regions.some((x) => x !== null);
  return (
    <div className="stack s12">
      <p>{assessment(s, r)}</p>
      <dl className="reads">
        <div><dt>Opportunity</dt><dd><Reading of="outlook" value={r.outlook} /></dd></div>
        <div><dt>Demand</dt><dd><Reading of="demand" value={r.demand} /></dd></div>
        <div><dt>Trend</dt><dd><Reading of="trend" value={r.trend} /></dd></div>
        <div><dt>Competition</dt><dd><Reading of="competition" value={r.competition} /></dd></div>
      </dl>
      {season && <p className="small dim">{season.name} suits this kind of film, {season.weeks === 0 ? 'and it is on now' : `starting ${inWeeks(season.weeks)}`}.</p>}
      {known && <p className="small dim">{where(r)}</p>}
      <Source r={r} />
    </div>
  );
}
const list = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0]!);
function where(r: Read): string {
  const at = (x: string) => REGIONS.filter((_, i) => r.regions[i] === x).map((g) => g.name);
  const [up, down] = [at('stronger'), at('weaker')];
  return [up.length ? `Stronger in ${list(up)}.` : '', down.length ? `Weaker in ${list(down)}.` : ''].filter(Boolean).join(' ') || 'About as popular in every region.';
}
/** What the market looks like for one kind of film. */
export function MarketBrief({ genre, theme }: { genre: Genre; theme: string }) {
  const { s } = useGame();
  return <MarketFacts r={readMarket(s, genre, theme)} />;
}
