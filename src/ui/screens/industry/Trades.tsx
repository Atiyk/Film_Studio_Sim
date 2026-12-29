import { anticipated, predictions, recap, trending } from '../../../engine/insight/trades';
import { nextDates, SHOWS } from '../../../engine/systems/awards';
import type { Film } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { Poster } from '../../components/Poster';
import { Empty, Section } from '../../components/ui';
import { dateShort, pct, usd, yearText } from '../../format';
import { genreName, isMine, TalentLink } from '../../lib';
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
  const { s } = useGame();
  const r = recap(s);
  if (!r) return <div className="panel"><Empty title="No box office yet">The first recap comes the week after a film opens.</Empty></div>;
  const change = r.before ? r.total / r.before - 1 : null;
  return (
    <Section title={`Week of ${dateShort(s, r.week)}`}>
      <div className="stack">
        <p className="prose">Theatres took {usd(r.total)} worldwide{change === null ? '' : Math.abs(change) < 0.02 ? ', level with the week before' : `, ${change > 0 ? 'up' : 'down'} ${pct(Math.abs(change))} on the week before`}.</p>
        <ul className="panel rows">{r.lines.map((l, i) => <li key={i}>{l.film ? <a className="item" href={href('film', l.film.id)}><span className="grow">{l.text}</span><Icon name="right" size={16} /></a> : <div className="item">{l.text}</div>}</li>)}</ul>
      </div>
    </Section>
  );
}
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
  return (
    <Section title="Most anticipated">
      <div className="stack s8">
        <ul className="panel rows">{list.map((x) => <Row key={x.film.id} f={x.film} line={<>{x.why.join('. ')}. <span className="nowrap">{genreName(x.film)}.</span></>} right={<span className="small dim nowrap">{dateShort(s, x.film.release!.week)}</span>} />)}</ul>
        <p className="small dim">Based on names, franchises and advertising. Nobody has seen these films, so nobody knows if they are good.</p>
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
            <ul className="panel rows">{r.picks.map((x) => (
              <li key={`${x.film.id}-${x.talentId}`} className="item"><span className="grow">{x.talentId !== null && s.talent[x.talentId] ? <><TalentLink t={s.talent[x.talentId]!} /><a className="small dim clip" style={{ display: 'block' }} href={href('film', x.film.id)}>{x.film.title}</a></> : <a className="strong" href={href('film', x.film.id)}>{x.film.title}</a>}</span><span className={`small nowrap ${x.word === 'Front runner' ? 'strong' : 'dim'}`}>{x.word}</span></li>
            ))}</ul>
          </Section>
        ))}
      </div>
    </div>
  );
}
