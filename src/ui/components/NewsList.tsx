import { followedIn } from '../../engine/insight/frontpage';
import type { Story } from '../../engine/insight/stories';
import type { GameState, NewsItem } from '../../engine/types';
import { dateShort } from '../format';
import { href } from '../router';
import { useGame } from '../store';
import { Icon } from './Icon';
import { Empty } from './ui';

/** The page a story is about. */
export const newsTo = (s: GameState, n: NewsItem): string | null =>
  n.filmId !== undefined && s.films[n.filmId] ? href('film', n.filmId) : n.talentId !== undefined ? href('person', n.talentId) : n.franchiseId !== undefined ? href('series', n.franchiseId) : n.studioId !== undefined ? (n.studioId === s.playerId ? href('studio') : href('rival', n.studioId)) : null;

const Day = ({ week, again }: { week: number; again: boolean }) => { const { s } = useGame(); return <span className="num dimmer small story-day">{again ? <span className="sr">{dateShort(s, week)}</span> : dateShort(s, week).replace(/, .+$/, '')}</span>; };
/** The wire with each story told once. What else was filed about it stands under it, in the words and order it was printed. */
export function StoryList({ items }: { items: Story[] }) {
  const { s } = useGame();
  if (!items.length) return <div className="panel"><Empty title="A quiet week" /></div>;
  const line = (n: NewsItem) => { const to = newsTo(s, n); return to ? <a href={to}>{n.text}</a> : n.text; };
  return (
    <ul className="panel rows newswire">
      {items.map((x, i) => {
        const names = [...new Set([...(x.head ? [x.head] : []), ...x.rest].flatMap((n) => followedIn(s, n)))];
        const mark = names.length > 0 && <span className="followed"><Icon name="flag" size={14} />{names.slice(0, 2).join(', ')}</span>;
        return (
          <li key={x.key} className="story">
            <Day week={x.week} again={i > 0 && items[i - 1]!.week === x.week} />
            {x.head ? (
              <div className="grow">
                <p>{line(x.head)}{mark}</p>
                {x.rest.length > 0 && <ul className="story-more">{x.rest.map((n) => <li key={n.id}>{line(n)}</li>)}</ul>}
              </div>
            ) : <details className="grow"><summary>{x.title}{mark}</summary><ul className="story-more">{x.rest.map((n) => <li key={n.id}>{line(n)}</li>)}</ul></details>}
          </li>
        );
      })}
    </ul>
  );
}
