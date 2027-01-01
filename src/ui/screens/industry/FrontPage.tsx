import { useMemo, useState } from 'react';
import { toggleFollow } from '../../../engine/commands';
import { activeFilms } from '../../../engine/core';
import { followedIn, followingNews, followName, frontPage, topOfWeek } from '../../../engine/insight/frontpage';
import type { NewsItem, NewsKind } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { NewsList, newsTo } from '../../components/NewsList';
import { Portrait } from '../../components/Portrait';
import { Poster } from '../../components/Poster';
import { cx, Empty, More, Section } from '../../components/ui';
import { dateShort, shift, usd } from '../../format';
import { FilmLink, genreName, isMine, isOut, StudioLink, worldwide } from '../../lib';
import { href } from '../../router';
import { act, useGame } from '../../store';

const KINDS: { id: string; label: string; kinds: NewsKind[] | null }[] = [
  { id: 'all', label: 'Everything', kinds: null }, { id: 'films', label: 'Hits and misses', kinds: ['hit', 'flop', 'record'] }, { id: 'releases', label: 'Release dates', kinds: ['release', 'delay', 'dates'] }, { id: 'people', label: 'People', kinds: ['breakout', 'career', 'trouble', 'deal'] }, { id: 'trends', label: 'Trends', kinds: ['trend'] }, { id: 'business', label: 'Business', kinds: ['distress', 'studio', 'franchise', 'award'] },
];
/** The news as a trade paper prints it: one story leads, a few follow, and the wire below has everything. */
export function News() {
  const { s, v } = useGame();
  const page = useMemo(() => frontPage(s), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="stack s28">
      <div className="front">
        <div className="stack s20">
          {page.lead ? <Lead n={page.lead} /> : <div className="lead"><h2>A quiet week in the business</h2><p className="dim">Nothing has made the front page lately. The wire below has everything that was printed.</p></div>}
          {page.seconds.length > 0 && <div className="seconds">{page.seconds.map((n) => <Second key={n.id} n={n} />)}</div>}
        </div>
        <aside className="front-side stack s28"><TopFive /><Next /></aside>
      </div>
      <Wire />
    </div>
  );
}
/** One sentence set as a headline has no full stop. Two sentences keep theirs. */
export const headline = (text: string): string => (/[.?!] /.test(text) ? text : text.replace(/\.$/, ''));
const Marked = ({ n }: { n: NewsItem }) => {
  const { s } = useGame();
  const names = followedIn(s, n);
  return names.length ? <span className="followed"><Icon name="flag" size={14} />{names.slice(0, 2).join(', ')}</span> : null;
};
function Lead({ n }: { n: NewsItem }) {
  const { s } = useGame();
  const f = n.filmId !== undefined ? s.films[n.filmId] : undefined;
  const t = !f && n.talentId !== undefined ? s.talent[n.talentId] : undefined;
  const to = newsTo(s, n);
  return (
    <article className={cx('lead', (f || t) && 'pictured')}>
      <div className="stack">
        <h2>{to ? <a href={to}>{headline(n.text)}</a> : headline(n.text)}</h2>
        <p className="row s6 wrap small dim"><span>{n.week >= s.week - 1 ? 'This week' : dateShort(s, n.week)}</span><Marked n={n} /></p>
        {f && (
          <p className="prose">
            <FilmLink f={f} /> is a {genreName(f).toLowerCase()} film from <StudioLink st={s.studios[f.studioId]!} />.
            {isOut(f) && f.release?.weeks.length ? <> So far it has taken {usd(worldwide(f))} worldwide in {f.release.weeks.length} week{f.release.weeks.length === 1 ? '' : 's'}{f.reception?.votes ? <>, with {f.reception.critics}% from critics and {f.reception.audience.toFixed(1)} out of 10 from audiences</> : null}.</> : f.release && !f.digitalOnly ? <> It opens {dateShort(s, f.release.week)}.</> : null}
          </p>
        )}
      </div>
      {f ? <a href={href('film', f.id)} aria-hidden="true" tabIndex={-1}><Poster f={f} width={210} /></a> : t ? <a href={href('person', t.id)} aria-hidden="true" tabIndex={-1}><Portrait s={s} t={t} size={190} /></a> : null}
    </article>
  );
}
function Second({ n }: { n: NewsItem }) {
  const { s } = useGame();
  const to = newsTo(s, n);
  return (
    <article>
      <h3>{to ? <a href={to}>{headline(n.text)}</a> : headline(n.text)}</h3>
      <p className="row s6 wrap small dim"><span>{dateShort(s, n.week)}</span><Marked n={n} /></p>
    </article>
  );
}
function TopFive() {
  const { s, v } = useGame();
  const rows = useMemo(() => topOfWeek(s), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!rows.length) return null;
  const top = rows[0]!.gross;
  return (
    <Section title="North America this week" action={<a className="link small" href={href('industry', 'boxoffice')}>Full chart</a>}>
      <ol className="standings plain">
        {rows.map(({ film, gross, before }, i) => (
          <li key={film.id} className={cx(isMine(s, film) && 'me')}>
            <span className="place num">{i + 1}</span>
            <a className="grow" href={href('film', film.id)}><span className="link">{film.title}</span><span className="small dim">{before === null ? 'New' : gross >= before * 10 ? `${shift(gross, before)} last week` : `${shift(gross, before)} on last week`}</span></a>
            <b className="num">{usd(gross)}</b>
            <span className="hbar"><i style={{ width: `${(gross / top) * 100}%` }} /></span>
          </li>
        ))}
      </ol>
      <p className="small dim" style={{ marginTop: 6 }}>Week of {dateShort(s, s.week - 1)}, all seven days.</p>
    </Section>
  );
}
function Next() {
  const { s } = useGame();
  const soon = activeFilms(s).filter((f) => f.stage === 'scheduled' && f.release && f.release.week >= s.week).sort((a, b) => a.release!.week - b.release!.week || b.budget.physical - a.budget.physical).slice(0, 4);
  if (!soon.length) return null;
  return (
    <Section title="Opening next" action={<a className="link small" href={href('industry', 'calendar')}>Calendar</a>}>
      <ul className="lines">{soon.map((f) => <li key={f.id}><span className="num dim">{dateShort(s, f.release!.week).replace(/, .+$/, '')}</span><span className="grow"><FilmLink f={f} /><span className="small dim" style={{ display: 'block' }}>{genreName(f)}, {s.studios[f.studioId]!.name}</span></span></li>)}</ul>
    </Section>
  );
}
function Wire() {
  const { s } = useGame();
  const [kind, setKind] = useState('all');
  const [n, setN] = useState(24);
  const mine = kind === 'following';
  const kinds = KINDS.find((x) => x.id === kind)?.kinds;
  const list = mine ? followingNews(s).map((x) => x.item) : s.news.filter((x) => !kinds || kinds.includes(x.kind)).reverse();
  return (
    <Section title="The wire">
      <div className="stack">
        <div className="chips" role="group" aria-label="Kind of news">
          <button type="button" className="chip" aria-pressed={mine} onClick={() => { setKind('following'); setN(24); }}><Icon name="flag" size={16} />Following{s.follows.length > 0 && ` (${s.follows.length})`}</button>
          {KINDS.map((x) => <button key={x.id} type="button" className="chip" aria-pressed={x.id === kind} onClick={() => { setKind(x.id); setN(24); }}>{x.label}</button>)}
        </div>
        {mine && s.follows.length > 0 && (
          <ul className="chips" aria-label="You follow">
            {s.follows.map((x) => { const name = followName(s, x); return <li key={x.kind + x.id} className="followee"><a className="link" href={href(x.kind === 'talent' ? 'person' : x.kind === 'studio' ? 'rival' : 'series', x.id)}>{name}</a><button type="button" aria-label={`Stop following ${name}`} onClick={() => act((g) => toggleFollow(g, x.kind, x.id))}><Icon name="close" size={14} /></button></li>; })}
          </ul>
        )}
        {mine && !s.follows.length ? <div className="panel"><Empty title="You are not following anyone">Press Follow on the page of an actor, director, writer, studio or franchise. What the papers print about them is collected here from then on.</Empty></div> : mine && !list.length ? <div className="panel"><Empty title="Nothing printed about them yet" /></div> : <NewsList items={list.slice(0, n)} by />}
        {list.length > n && <More left={list.length - n} onClick={() => setN(n + 40)} />}
      </div>
    </Section>
  );
}
