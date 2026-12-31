import { followedIn } from '../../engine/insight/frontpage';
import type { GameState, NewsItem } from '../../engine/types';
import { dateShort } from '../format';
import { href } from '../router';
import { useGame } from '../store';
import { Icon } from './Icon';
import { Empty } from './ui';

/** The page a story is about. */
export const newsTo = (s: GameState, n: NewsItem): string | null =>
  n.filmId !== undefined && s.films[n.filmId] ? href('film', n.filmId) : n.talentId !== undefined ? href('person', n.talentId) : n.franchiseId !== undefined ? href('series', n.franchiseId) : n.studioId !== undefined ? (n.studioId === s.playerId ? href('studio') : href('rival', n.studioId)) : null;

/** `by` prints each week's date once, above everything from that week. */
export function NewsList({ items, by }: { items: NewsItem[]; by?: boolean }) {
  const { s } = useGame();
  if (!items.length) return <div className="panel"><Empty title="A quiet week" /></div>;
  return (
    <ul className="panel rows">
      {items.map((n, i) => {
        const to = newsTo(s, n);
        const again = by && i > 0 && items[i - 1]!.week === n.week;
        const names = followedIn(s, n);
        const inner = <><span className="num dimmer small" style={{ width: 50, flex: 'none' }}>{again ? <span className="sr">{dateShort(s, n.week)}</span> : dateShort(s, n.week).replace(/, .+$/, '')}</span><span className="grow">{n.text}{names.length > 0 && <span className="followed"><Icon name="flag" size={14} />{names.slice(0, 2).join(', ')}</span>}</span>{to && <Icon name="right" size={16} />}</>;
        return <li key={n.id}>{to ? <a className="item" href={to}>{inner}</a> : <div className="item">{inner}</div>}</li>;
      })}
    </ul>
  );
}
