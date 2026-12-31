import type { ReactNode } from 'react';
import { GENRE_DEFS, type Genre } from '../../../engine/config/genres';
import { THEME_DEFS } from '../../../engine/config/themes';
import { sum } from '../../../engine/core';
import { showName } from '../../../engine/systems/awards';
import { reviewLines } from '../../../engine/insight/review';
import type { Film } from '../../../engine/types';
import { Bars } from '../../components/charts';
import { Icon } from '../../components/Icon';
import { Portrait } from '../../components/Portrait';
import { Poster } from '../../components/Poster';
import { Empty, Facts, LinkButton, Section, Select } from '../../components/ui';
import { num, pct, plural, usd, yearText } from '../../format';
import { FilmItem, FilmLink, genreName, TalentLink, worldwide } from '../../lib';
import { href, swap } from '../../router';
import { useGame } from '../../store';

/** The trade's review of a year, put together from what happened in it. */
export function YearbookScreen({ sub }: { sub: string }) {
  const { s } = useGame();
  if (!s.yearbooks.length) return <div className="panel"><Empty title="The first yearbook is still being written">It comes out as each year ends, with the biggest films, the breakthroughs and who took what share.</Empty></div>;
  const b = s.yearbooks.find((x) => x.year === Number(sub)) ?? s.yearbooks[s.yearbooks.length - 1]!;
  const before = s.yearbooks.find((x) => x.year === b.year - 1);
  const list = (ids: number[]) => ids.flatMap((id) => (s.films[id] ? [s.films[id]!] : []));
  const took = new Map(b.top.map((id, i) => [id, b.took[i]]));
  const top = list(b.top).sort((a, b) => (took.get(b.id) ?? worldwide(b)) - (took.get(a.id) ?? worldwide(a)));
  const lead = top[0];
  const film = (id: number | null) => (id !== null ? s.films[id] : undefined);
  const person = (id: number | null) => (id !== null ? s.talent[id] : undefined);
  const had = (f: Film) => took.get(f.id) ?? worldwide(f);
  const miss = film(b.miss);
  // Only shifts big enough to notice, and only when there is a year to compare with.
  const part = (x: typeof b, id: string) => (x.genres.find((g) => g.id === id)?.gross ?? 0) / Math.max(1, sum(x.genres.map((g) => g.gross)));
  const shifts = before ? b.genres.map((g) => ({ id: g.id, now: part(b, g.id), was: part(before, g.id) })).filter((x) => Math.abs(x.now - x.was) >= 0.025).sort((x, y) => Math.abs(y.now - y.was) - Math.abs(x.now - x.was)).slice(0, 3) : [];
  const [surprise, breakout, director] = [film(b.surprise), person(b.breakout), person(b.director)];
  const won = s.awards.filter((a) => a.year === b.year).flatMap((a) => a.categories.flatMap((c) => { const n = c.nominees[c.winner]; return n && c === a.categories[0] && s.films[n.filmId] ? [{ show: showName(a.show), c: c.name, f: s.films[n.filmId]! }] : []; }));
  const facts = reviewLines(s, b);
  const grew = before ? b.worldwide / Math.max(1, before.worldwide) - 1 : null;
  return (
    <div className="stack s28">
      <div className="row between wrap" style={{ alignItems: 'end' }}>
        <h2 className="yearbook-title">{yearText(b.year)} in film</h2>
        <div style={{ width: 160 }}><Select label="Yearbook" hideLabel value={b.year} onChange={(y) => swap('industry', 'yearbook', y)} options={[...s.yearbooks].reverse().map((x) => ({ id: x.year, label: yearText(x.year) }))} /></div>
      </div>
      {lead && (
        <a className="cover panel" href={href('film', lead.id)}>
          <Poster f={lead} width={128} />
          <div className="stack s8"><span className="small dim">Biggest film of the year. {genreName(lead)}</span><span className="cover-title">{lead.title}</span><span>{s.studios[lead.studioId]!.name} took {usd(had(lead))} worldwide{b.took.length > 0 && ' by the end of the year'}{top[1] && `, ahead of ${top[1].title} on ${usd(had(top[1]))}`}.</span></div>
        </a>
      )}
      <Facts items={[['Worldwide', <>{usd(b.worldwide)}{grew !== null && <span className={`small ${grew >= 0 ? 'good' : 'bad'}`}> &nbsp;{grew >= 0 ? '+' : ''}{pct(grew)}</span>}</>], ['Domestic', usd(b.domestic)], ['Tickets sold', `${(b.tickets / 1e9).toFixed(2)}B`], ['Films in theatres', num(b.films)]]} />
      {(b.over.length > 0 || shifts.length > 0 || facts.length > 0) && (
        <Section title="What stood out"><ul className="panel rows">
          {facts.map((x) => { const to = x.film !== undefined ? href('film', x.film) : x.series !== undefined ? href('series', x.series) : x.studio !== undefined ? (x.studio === s.playerId ? href('studio') : href('rival', x.studio)) : null; return <li key={x.text}>{to ? <a className="item" href={to}><span className="grow">{x.text}</span><Icon name="right" size={16} /></a> : <div className="item">{x.text}</div>}</li>; })}
          {b.over.length > 0 && <li className="item"><span className="grow">{b.over[0] ? `${plural(b.over[0], 'film')} of the year passed $100M worldwide${b.over[2] ? `, ${num(b.over[2])} passed $500M` : ''}${b.over[3] ? ` and ${num(b.over[3])} passed $1B` : ''}.` : 'No film of the year passed $100M worldwide.'}</span></li>}
          {shifts.map((x) => <li key={x.id} className="item"><span className="grow">{GENRE_DEFS[x.id as Genre].label} films took {pct(x.now)} of domestic ticket money, {x.now > x.was ? 'up' : 'down'} from {pct(x.was)} the year before.</span></li>)}
        </ul></Section>
      )}
      {b.player && (
        <Section title="Your year" action={b.studio ? <a className="link small" href={href('studio', 'history', b.year)}>Your year in review</a> : undefined}>
          <p className="panel pad">{b.player.films ? <>You released {plural(b.player.films, 'film')} that took {usd(b.player.gross)} worldwide.{film(b.player.best) && <> The biggest was <FilmLink f={film(b.player.best)!} />.</>}</> : 'You did not release a film this year.'} The studio ended the year with {usd(b.player.cash)}.</p>
        </Section>
      )}
      <div className="two even">
        <Ranked title="Top ten worldwide" films={top} value={(f) => usd(had(f))} />
        <div className="stack s28">
          <Ranked title="Best reviewed" films={list(b.critics)} value={(f) => `${f.reception!.critics}%`} />
          <Ranked title="Most loved" films={list(b.audience)} value={(f) => f.reception!.audience.toFixed(1)} />
        </div>
      </div>
      <Section title="Names to remember">
        <div className="cards">
          {surprise && <Honor title="Surprise of the year" art={<Poster f={surprise} width={52} />}><FilmLink f={surprise} /> opened far above what the trade expected.</Honor>}
          {miss && <Honor title="Disappointment of the year" art={<Poster f={miss} width={52} />}><FilmLink f={miss} /> opened far below what the trade expected.</Honor>}
          {breakout && <Honor title="Breakthrough" art={<Portrait s={s} t={breakout} size={52} />}><TalentLink t={breakout} /> became a name this year.</Honor>}
          {director && <Honor title="Director of the year" art={<Portrait s={s} t={director} size={52} />}><TalentLink t={director} /> made the strongest film.</Honor>}
          {won.map((x) => <Honor key={x.show + x.c} title={x.c} art={<span className="warn"><Icon name="award" size={28} /></span>}><FilmLink f={x.f} />, {x.show}</Honor>)}
        </div>
      </Section>
      <div className="two even">
        <Section title="Where the money went"><div className="panel pad"><Bars show={usd} items={b.genres.filter((g) => g.gross > 0).map((g) => ({ key: g.id, label: `${GENRE_DEFS[g.id as Genre].label} (${g.films})`, value: g.gross }))} /></div></Section>
        <Section title="Market share, domestic"><div className="panel pad"><Bars show={(x) => pct(x, 1)} items={b.shares.map((x) => ({ key: x.name, label: x.name, value: x.share }))} /></div></Section>
        <Section title="Themes"><div className="panel pad"><Bars show={usd} items={b.themes.map((t) => ({ key: t.id, label: `${THEME_DEFS[t.id]?.label ?? t.id} (${t.films})`, value: t.gross }))} /></div></Section>
        {b.franchises.length > 0 && <Section title="Franchises"><div className="panel rows">{b.franchises.map((x) => s.franchises[x.id] && <a key={x.id} className="item" href={href('series', x.id)}><span className="grow strong">{s.franchises[x.id]!.name}</span><span className="num">{usd(x.gross)}</span></a>)}</div></Section>}
      </div>
      <div><LinkButton to={href('industry', 'boxoffice', 'year')}>Full chart of the year</LinkButton></div>
    </div>
  );
}
function Ranked({ title, films, value }: { title: string; films: Film[]; value: (f: Film) => string }) {
  const { s } = useGame();
  return <Section title={title}><div className="panel rows">{films.map((f) => <FilmItem key={f.id} f={f} sub={s.studios[f.studioId]!.name} right={<b>{value(f)}</b>} />)}{!films.length && <p className="pad dim">None qualified.</p>}</div></Section>;
}
const Honor = ({ title, art, children }: { title: string; art: ReactNode; children: ReactNode }) => <div className="panel pad row" style={{ gap: 14 }}>{art}<div className="grow"><div className="small dim">{title}</div><div>{children}</div></div></div>;
