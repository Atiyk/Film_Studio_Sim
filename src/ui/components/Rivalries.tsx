import { rivalriesOf, tally } from '../../engine/systems/rivalries';
import { useGame } from '../store';
import { dateShort } from '../format';
import { FilmLink, Mark, StudioLink } from '../lib';
import { Section } from './ui';

/** Companies this one keeps running into, and the meetings that say so. Left out when there are none. */
export function Rivalries({ id }: { id: number }) {
  const { s } = useGame();
  const list = rivalriesOf(s, id).slice(0, 3);
  if (!list.length) return null;
  return (
    <Section title={list.length === 1 ? 'Keeps meeting' : 'Studios it keeps meeting'}>
      <ul className="panel rows">
        {list.map((x) => {
          const other = s.studios[x.a === id ? x.b : x.a]!;
          const last = x.meetings.filter((m) => m.films).at(-1);
          const pair = last?.films?.map((f) => s.films[f]);
          const kind = last && { date: 'Opened on the same weekend', series: 'Two series on one weekend', award: 'Up for the same prize', talent: 'Wanted the same person' }[last.kind];
          return (
            <li key={other.id} className="pad stack s4">
              <span className="row s6"><Mark st={other} size={22} /><span className="strong"><StudioLink st={other} /></span></span>
              <span className="small">{tally(x, s.week)} in the last five years.</span>
              {last && pair?.[0] && pair[1] && <span className="small dim">{kind}, {dateShort(s, last.week)}: <FilmLink f={pair[0]} /> and <FilmLink f={pair[1]} />.</span>}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
