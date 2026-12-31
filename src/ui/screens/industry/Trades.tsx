import { useMemo, useState } from 'react';
import { anticipated, ownWeek, predictions, recap, standings, trending } from '../../../engine/insight/trades';
import { nextDates, SHOWS } from '../../../engine/systems/awards';
import type { Film } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { Poster } from '../../components/Poster';
import { Empty, Section, Segmented, Table } from '../../components/ui';
import { dateShort, num, pct, usd, yearText } from '../../format';
import { FilmLink, genreName, isMine, StudioLink, TalentLink } from '../../lib';
import { href } from '../../router';
import { useGame } from '../../store';

const Row = ({ f, line, right }: { f: Film; line: React.ReactNode; right?: React.ReactNode }) => {
  const { s } = useGame();
  return (
    <li><a className="item" href={href('film', f.id)}>
      <Poster f={f} width={40} />
      <span className="grow"><span className="strong clip" style={{ display: 'block' }}>{f.title}{isMine(s, f) && <span className="tag accent" style={{ marginLeft: 6 }}>Yours</span>}</span><span className="small dim" style={{ display: 'block' }}>{line}</span></span>
      {right}
    </a></li>
  );
};
/** Last week in sentences, for anyone who does not want the table. */
export function Recap() {
  const { s, v } = useGame();
  const [by, setBy] = useState<'made' | 'released'>('released');
  const board = useMemo(() => standings(s, by), [s, v, by]); // eslint-disable-line react-hooks/exhaustive-deps
  const own = useMemo(() => ownWeek(s), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const r = recap(s);
  if (!r) return <div className="panel"><Empty title="No box office yet">The first recap comes the week after a film opens.</Empty></div>;
  const change = r.before ? r.total / r.before - 1 : null;
  return (
    <Section title={`Week of ${dateShort(s, r.week)}`}>
      <div className="stack">
        <p className="prose">Theatres took {usd(r.total)} worldwide{change === null ? '' : Math.abs(change) < 0.02 ? ', level with the week before' : `, ${change > 0 ? 'up' : 'down'} ${pct(Math.abs(change))} on the week before`}.</p>
        {own.length > 0 && (
          <div className="stack s8">
            <h3>Your films</h3>
            <div className="panel"><Table label="Your films last week" rows={own} id={(x) => x.film.id} columns={[
              { id: 't', label: 'Film', left: true, main: true, show: (x) => <><FilmLink f={x.film} /><div className="small dim">Week {x.no}{x.rank > 0 && `, No. ${x.rank} worldwide`}</div></> },
              { id: 'e', label: 'Domestic weekend', hide: true, show: (x) => (x.weekend === null ? '' : usd(x.weekend)) },
              { id: 'w', label: 'Worldwide week', show: (x) => <>{usd(x.worldwide)}<div className="small dim">{x.change === null ? 'New' : `${x.change > 0 ? '+' : ''}${pct(x.change)}`}</div></> },
              { id: 's', label: 'Screens', hide: true, show: (x) => <>{num(x.screens)}{x.added ? <span className="small dim"> {x.added > 0 ? '+' : ''}{num(x.added)}</span> : null}</> },
              { id: 'a', label: 'Total', hide: true, show: (x) => usd(x.total) },
            ]} /></div>
          </div>
        )}
        <ul className="panel rows">{r.lines.map((l, i) => <li key={i}>{l.film ? <a className="item" href={href('film', l.film.id)}><span className="grow">{l.text}</span><Icon name="right" size={16} /></a> : <div className="item">{l.text}</div>}</li>)}</ul>
        <div className="stack s8">
          <div className="row between wrap"><h3>Studios this week</h3><div className="narrow"><Segmented label="Count films by" value={by} onChange={setBy} options={[{ id: 'released', label: 'Who released it' }, { id: 'made', label: 'Who made it' }]} /></div></div>
          <div className="panel"><Table label="Studios this week" rows={board} step={12} id={(x) => x.key} me={(x) => x.studioId === s.playerId} columns={[
            { id: 'n', label: '', left: true, show: (x) => <span className="num">{x.rank}<Moved by={x.moved} /></span> },
            { id: 't', label: 'Studio', left: true, main: true, show: (x) => (x.studioId !== null && s.studios[x.studioId] ? <StudioLink st={s.studios[x.studioId]!} /> : x.name) },
            { id: 'd', label: 'Domestic', show: (x) => (x.domestic ? usd(x.domestic) : '') },
            { id: 'w', label: 'Worldwide', show: (x) => usd(x.worldwide) },
            { id: 'f', label: 'Films', hide: true, show: (x) => x.films },
          ]} /></div>
        </div>
      </div>
    </Section>
  );
}
/** Places won or lost since the week before, in a sign and a number. */
const Moved = ({ by }: { by: number | null }) => (by === null ? <span className="small dim"> new</span> : by === 0 ? null : <span className={`small ${by > 0 ? 'good' : 'dim'}`}> {by > 0 ? '+' : ''}{by}<span className="sr"> places</span></span>);
export function Trending() {
  const { s } = useGame();
  const list = trending(s);
  const up = list.filter((x) => x.way === 'up');
  const down = list.filter((x) => x.way === 'down');
  if (!list.length) return <div className="panel"><Empty title="Nothing is trending">Films show up here once they have been in theatres for a week.</Empty></div>;
  return (
    <div className="stack s28">
      {up.length > 0 && <Section title="Catching on"><ul className="panel rows">{up.map((x) => <Row key={x.film.id} f={x.film} line={x.why} right={<span className="read good">{x.label}</span>} />)}</ul></Section>}
      {down.length > 0 && <Section title="Losing people"><ul className="panel rows">{down.map((x) => <Row key={x.film.id} f={x.film} line={x.why} right={<span className="read bad">{x.label}</span>} />)}</ul></Section>}
    </div>
  );
}
export function Anticipated() {
  const { s } = useGame();
  const list = anticipated(s);
  if (!list.length) return <div className="panel"><Empty title="Nothing has a date yet" /></div>;
  const small = anticipated(s, 5, 'small').filter((x) => !list.includes(x) && !list.some((y) => y.film === x.film));
  const rows = (of: typeof list) => <ul className="panel rows">{of.map((x) => <Row key={x.film.id} f={x.film} line={<>{x.much && <span className="strong">Much anticipated. </span>}{x.why.join('. ')}. <span className="nowrap">{genreName(x.film)}.</span></>} right={<span className="small dim nowrap" style={{ textAlign: 'right' }}>{dateShort(s, x.film.release!.week)}{x.film.release!.moves > 0 && <span className="small" style={{ display: 'block' }}>Date moved</span>}</span>} />)}</ul>;
  return (
    <Section title="Most anticipated">
      <div className="stack s8">
        {rows(list)}
        {small.length > 0 && <><h3>Smaller films</h3>{rows(small)}</>}
        <p className="small dim">From names, series, dates and advertising that anyone can see. Nobody has seen these films, so nobody knows if they are good.</p>
      </div>
    </Section>
  );
}
export function AwardsRace() {
  const { s } = useGame();
  const p = predictions(s);
  const next = nextDates(s.week).find((d) => d.what === 'nominations' && (!p || d.show === p.show));
  if (!p) return <div className="panel"><Empty title="Too early to call">Predictions start once a dozen films of the year have opened.</Empty></div>;
  return (
    <div className="stack">
      <p className="prose">Early talk about the {yearText(p.year)} {SHOWS[p.show].name}. {next && `Nominees are named ${dateShort(s, next.week)}. `}This is a guess from reviews, box office and reputation, and voters often disagree.{p.settled ? '' : ' Films still to open this year are not counted.'}</p>
      <div className="two even">
        {p.races.map((r) => (
          <Section key={r.category} title={r.category}>
            <ul className="panel rows race">{r.picks.map((x) => (
              <li key={`${x.film.id}-${x.talentId}`} className="item"><span className="grow">{x.talentId !== null && s.talent[x.talentId] ? <><TalentLink t={s.talent[x.talentId]!} /><a className="small dim clip" style={{ display: 'block' }} href={href('film', x.film.id)}>{x.film.title}</a></> : <a className="strong" href={href('film', x.film.id)}>{x.film.title}</a>}</span><span className={`small nowrap ${x.word === 'Front runner' ? 'strong' : 'dim'}`}>{x.word}</span></li>
            ))}</ul>
          </Section>
        ))}
      </div>
    </div>
  );
}
