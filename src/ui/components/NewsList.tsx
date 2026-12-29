import type { NewsItem } from '../../engine/types';
import { dateShort } from '../format';
import { href } from '../router';
import { useGame } from '../store';
import { Icon } from './Icon';
import { Empty } from './ui';

export function NewsList({ items }: { items: NewsItem[] }) {
  const { s } = useGame();
  if (!items.length) return <div className="panel"><Empty title="A quiet week" /></div>;
  return (
    <ul className="panel rows">
      {items.map((n) => {
        const to = n.filmId !== undefined && s.films[n.filmId] ? href('film', n.filmId) : n.talentId !== undefined ? href('person', n.talentId) : n.franchiseId !== undefined ? href('series', n.franchiseId) : n.studioId !== undefined ? (n.studioId === s.playerId ? href('studio') : href('rival', n.studioId)) : null;
        const inner = <><span className="num dimmer small" style={{ width: 50, flex: 'none' }}>{dateShort(s, n.week).replace(/, .+$/, '')}</span><span className="grow">{n.text}</span>{to && <Icon name="right" size={16} />}</>;
        return <li key={n.id}>{to ? <a className="item" href={to}>{inner}</a> : <div className="item">{inner}</div>}</li>;
      })}
    </ul>
  );
}
