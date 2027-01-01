import { useMemo, useState } from 'react';
import { toggleFollow } from '../../../engine/commands';
import { activeFilms } from '../../../engine/core';
import { followedIn, followingNews, followName, frontPage, topOfWeek } from '../../../engine/insight/frontpage';
import { stories } from '../../../engine/insight/stories';
import { closeToHome, pastWeeks, pieces } from '../../../engine/insight/paper';
import { GENRE_DEFS, GENRES } from '../../../engine/config/genres';
import type { Follow, NewsItem, NewsKind } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { newsTo, StoryList } from '../../components/NewsList';
import { Portrait } from '../../components/Portrait';
import { cx, Empty, More, Section, Select } from '../../components/ui';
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
  const near = useMemo(() => closeToHome(s, page), [s, v, page]); // eslint-disable-line react-hooks/exhaustive-deps
  const due = useMemo(() => pieces(s), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="stack s28">
      <header className="paper"><p className="paper-name">The Friday Ledger</p><p className="small"><span>Covers the week of {dateShort(s, s.week - 1)}</span><span>No. {s.week - s.playerStart + 1}</span></p></header>
      <div className="front">
        <div className="stack s20">
          {page.lead ? <Lead n={page.lead} also={page.also} /> : <div className="lead"><h2>A quiet week in the business</h2><p className="dim">Nothing has made the front page lately. The wire below has everything that was printed.</p></div>}
          {page.seconds.length > 0 && <div className="seconds">{page.seconds.map((n) => <Second key={n.id} n={n} />)}</div>}
      {(near.length > 0 || due.length > 0) && (
        <div className="stack s28" style={{ marginTop: 8 }}>
          {near.length > 0 && (
            <Section title="Close to home">
              <ul className="lines near">{near.map(({ item, why }) => { const to = newsTo(s, item); return <li key={item.id}><span className="num dim">{dateShort(s, item.week).replace(/, .+$/, '')}</span><span className="grow">{to ? <a href={to}>{item.text}</a> : item.text}<span className="small dim">{why}</span></span></li>; })}</ul>
            </Section>
          )}
          {due.length > 0 && (
            <div className="stack s28">
              {due.map((p) => (
                <Section key={p.id} title={p.title} action={<a className="link small" href={href(p.more.page ?? 'industry', p.more.to)}>{p.more.label}</a>}>
                  <div className="piece">{p.lines.map((x) => <p key={x.text}>{x.film ? <a href={href('film', x.film.id)}>{x.text}</a> : x.person !== undefined ? <a href={href('person', x.person)}>{x.text}</a> : x.studio !== undefined ? <a href={x.studio === s.playerId ? href('studio', 'identity') : href('rival', x.studio)}>{x.text}</a> : x.text}</p>)}</div>
                </Section>
              ))}
            </div>
          )}
        </div>
      )}
        </div>
        <aside className="front-side stack s28"><TopFive /><Led /><Next /></aside>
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
function Lead({ n, also }: { n: NewsItem; also: NewsItem[] }) {
  const { s } = useGame();
  const f = n.filmId !== undefined ? s.films[n.filmId] : undefined;
  const t = !f && n.talentId !== undefined ? s.talent[n.talentId] : undefined;
  const to = newsTo(s, n);
  return (
    <article className={cx('lead', t && 'pictured')}>
      <div className="stack">
        <h2>{to ? <a href={to}>{headline(n.text)}</a> : headline(n.text)}</h2>
        <p className="row s6 wrap small dim"><span>{n.week >= s.week - 1 ? 'This week' : dateShort(s, n.week)}</span><Marked n={n} /></p>
        {f && (
          <p className="prose">
            <FilmLink f={f} /> is {/^[aeiou]/i.test(genreName(f)) ? 'an' : 'a'} {genreName(f).toLowerCase()} film from <StudioLink st={s.studios[f.studioId]!} />.
            {isOut(f) && f.release?.weeks.length ? <> So far it has taken {usd(worldwide(f))} worldwide in {f.release.weeks.length} week{f.release.weeks.length === 1 ? '' : 's'}{f.reception?.votes ? <>, with {f.reception.critics}% from critics and {f.reception.audience.toFixed(1)} out of 10 from audiences</> : null}.</> : f.release && !f.digitalOnly ? <> It opens {dateShort(s, f.release.week)}.</> : null}
          </p>
        )}
        {also.map((x) => <p key={x.id} className="prose">{x.text}</p>)}
      </div>
      {t ? <a href={href('person', t.id)} aria-hidden="true" tabIndex={-1}><Portrait s={s} t={t} size={190} /></a> : null}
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
/** Each of the last few weeks under its own date, for anyone who has skipped some. */
function Led() {
  const { s, v } = useGame();
  const rows = useMemo(() => pastWeeks(s).slice(1), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  if (rows.length < 2) return null;
  return (
    <Section title="Number one before that" action={<a className="link small" href={href('industry', 'boxoffice', 'recap')}>Recap</a>}>
      <ul className="lines">{rows.map((x) => <li key={x.week}><span className="num dim">{dateShort(s, x.week).replace(/, .+$/, '')}</span><span className="grow"><FilmLink f={x.film} />{x.fresh && <span className="small dim"> New</span>}</span><span className="num end">{usd(x.gross)}</span></li>)}</ul>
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
/** Where a followed name leads. A genre has no page of its own, so it goes to what is known about its audience. */
const followTo = (x: Follow) => (x.kind === 'genre' ? href('industry', 'market', GENRES[x.id]!) : href(x.kind === 'talent' ? 'person' : x.kind === 'studio' ? 'rival' : x.kind === 'film' ? 'film' : 'series', x.id));
function Wire() {
  const { s, v } = useGame();
  const [kind, setKind] = useState('all');
  const [n, setN] = useState(24);
  const mine = kind === 'following';
  const kinds = KINDS.find((x) => x.id === kind)?.kinds;
  const list = useMemo(() => stories(s, mine ? followingNews(s).map((x) => x.item).reverse() : s.news.filter((x) => !kinds || kinds.includes(x.kind))), [s, v, mine, kinds]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Section title="The wire">
      <div className="stack">
        <div className="chips" role="group" aria-label="Kind of news">
          <button type="button" className="chip" aria-pressed={mine} onClick={() => { setKind('following'); setN(24); }}><Icon name="flag" size={16} />Following{s.follows.length > 0 && ` (${s.follows.length})`}</button>
          {KINDS.map((x) => <button key={x.id} type="button" className="chip" aria-pressed={x.id === kind} onClick={() => { setKind(x.id); setN(24); }}>{x.label}</button>)}
        </div>
        {mine && s.follows.length > 0 && (
          <ul className="chips" aria-label="You follow">
            {s.follows.map((x) => { const name = followName(s, x); return <li key={x.kind + x.id} className="followee"><a className="link" href={followTo(x)}>{name}</a><button type="button" aria-label={`Stop following ${name}`} onClick={() => act((g) => toggleFollow(g, x.kind, x.id))}><Icon name="close" size={14} /></button></li>; })}
          </ul>
        )}
        {mine && <FollowGenre />}
        {mine && !s.follows.length ? <div className="panel"><Empty title="You are not following anyone">Press Follow on the page of a person, studio, franchise or another studio's film, or pick a genre above. What the papers print about them is collected here from then on.</Empty></div> : mine && !list.length ? <div className="panel"><Empty title="Nothing printed about them yet">It will be here when there is news. Everything else is still under Everything.</Empty></div> : <StoryList items={list.slice(0, n)} />}
        {list.length > n && <More left={list.length - n} onClick={() => setN(n + 40)} />}
      </div>
    </Section>
  );
}
function FollowGenre() {
  const { s } = useGame();
  const left = GENRES.map((g, i) => ({ id: String(i), label: GENRE_DEFS[g].label })).filter((x) => !s.follows.some((f) => f.kind === 'genre' && String(f.id) === x.id));
  if (!left.length) return null;
  return <div className="narrow"><Select label="Follow a genre" value="" onChange={(x) => { if (x) act((g) => toggleFollow(g, 'genre', Number(x)), 'Bigger stories about those films are marked from now on.'); }} options={[{ id: '', label: 'Choose one' }, ...left]} /></div>;
}
