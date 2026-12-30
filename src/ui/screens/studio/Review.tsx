import type { ReactNode } from 'react';
import { showName } from '../../../engine/systems/awards';
import { recordLabel } from '../../../engine/systems/records';
import type { Film, Yearbook } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { Poster } from '../../components/Poster';
import { Empty, Facts, Section, Select } from '../../components/ui';
import { pct, plural, usd, yearText } from '../../format';
import { FilmLink, TalentLink, worldwide } from '../../lib';
import { href, swap } from '../../router';
import { useGame } from '../../store';

/** One year of the studio, as it stood on the last day of it. Says nothing about what did not happen. */
export function YearInReview({ year }: { year: number }) {
  const { s } = useGame();
  const books = s.yearbooks.filter((b): b is Yearbook & { studio: NonNullable<Yearbook['studio']> } => b.studio !== null);
  if (!books.length) return <Section title="Year in review"><div className="panel"><Empty title="The first one comes at the end of this year">Releases, awards, records and the people you kept working with, gathered once a year.</Empty></div></Section>;
  const b = books.find((x) => x.year === year) ?? books.at(-1)!;
  const y = b.studio;
  const was = books.find((x) => x.year === b.year - 1)?.studio;
  const film = (id: number | null) => (id !== null ? (s.films[id] ?? null) : null);
  const opened = y.opened.flatMap((id) => film(id) ?? []);
  const digital = y.digital.flatMap((id) => film(id) ?? []);
  const best = [...opened].sort((p, q) => worldwide(q) - worldwide(p))[0];
  const [up, down] = [film(y.breakout), film(y.letdown)];
  const feats = (s.feats ?? []).filter((x) => !x.old && y.feats.includes(x.key));
  const quiet = !opened.length && !digital.length;
  const lines: [string, ReactNode][] = [
    ...(up ? [['Best return', <><FilmLink key="u" f={up} /> made back the most for what it cost</>] as [string, ReactNode]] : []),
    ...(down ? [['Biggest miss', <><FilmLink key="d" f={down} /> fell furthest short</>] as [string, ReactNode]] : []),
    ...(y.records.length ? [['Industry records', y.records.map((k) => recordLabel(k)).join('. ')] as [string, ReactNode]] : []),
    ...y.teams.slice(0, 3).flatMap(([a, c]) => (s.talent[a] && s.talent[c] ? [['A new team', <><TalentLink key="a" t={s.talent[a]!} /> and <TalentLink key="c" t={s.talent[c]!} /></>] as [string, ReactNode]] : [])),
  ];
  return (
    <Section title="Year in review" action={books.length > 1 ? <div style={{ width: 130 }}><Select label="Year" hideLabel value={b.year} onChange={(x) => swap('studio', 'history', x)} options={[...books].reverse().map((x) => ({ id: x.year, label: yearText(x.year) }))} /></div> : <span className="small dim">{yearText(b.year)}</span>}>
      <div className="stack s20">
        {best && (
          <a className="cover panel" href={href('film', best.id)}>
            <Poster f={best} width={96} />
            <div className="stack s8"><span className="small dim">Your biggest release of {yearText(b.year)}</span><span className="cover-title">{best.title}</span><span>{usd(worldwide(best))} worldwide{best.reception && `, ${best.reception.critics}% with critics`}</span></div>
          </a>
        )}
        {quiet && <p className="dim">No releases in {yearText(b.year)}. {y.making ? `${plural(y.making, 'project was', 'projects were')} under way when it ended.` : 'Nothing was in the works when it ended.'}</p>}
        {(y.gross > 0 || !quiet) && (
          <Facts items={[
            ['In theatres that year', <>{usd(y.gross)}{was && was.gross > 0 && <span className="small dim"> from {usd(was.gross)}</span>}</>],
            ...(y.rank !== null ? [['Worldwide rank', <>{y.rank}<span className="small dim"> of {y.companies}{was?.rank ? `, from ${was.rank}` : ''}</span></>] as [string, ReactNode], ['Worldwide share', y.share >= 0.001 ? pct(y.share, 1) : 'Under 0.1%'] as [string, ReactNode]] : []),
            ['Releases', opened.length + digital.length],
            ['In the works at year end', y.making],
            ...(y.nominations ? [['Awards', `${y.wins.length} of ${y.nominations}`] as [string, ReactNode]] : []),
          ]} />
        )}
        {(lines.length > 0 || y.wins.length > 0 || feats.length > 0 || opened.length > 1 || digital.length > 0) && (
          <ul className="panel rows">
            {(opened.length > 1 || digital.length > 0) && <li className="pad"><div className="small dim">Released</div><Titles films={[...opened, ...digital]} /></li>}
            {lines.map(([k, v], i) => <li key={i} className="pad"><div className="small dim">{k}</div><div>{v}</div></li>)}
            {y.wins.map((w, i) => { const f = film(w.filmId); return f && <li key={`w${i}`} className="item" style={{ minHeight: 44 }}><span className="warn"><Icon name="award" size={18} /></span><span className="grow">{w.category}, {showName(w.show)}<span className="small dim" style={{ display: 'block' }}>{w.talentId !== null && s.talent[w.talentId] ? `${s.talent[w.talentId]!.name}, ${f.title}` : f.title}</span></span></li>; })}
            {feats.length > 0 && <li className="pad"><div className="small dim">{feats.length === 1 ? 'Milestone' : 'Milestones'}</div>{feats.slice(0, 5).map((x) => <div key={x.key}>{x.filmId !== null ? <a href={href('film', x.filmId)}>{x.text}</a> : x.text}</div>)}{feats.length > 5 && <div className="small dim">And {feats.length - 5} more, listed below.</div>}</li>}
          </ul>
        )}
      </div>
    </Section>
  );
}
const Titles = ({ films }: { films: Film[] }) => <div>{films.map((f, i) => <span key={f.id}>{i > 0 && ', '}<FilmLink f={f} />{f.digitalOnly && <span className="small dim"> (digital)</span>}</span>)}</div>;
