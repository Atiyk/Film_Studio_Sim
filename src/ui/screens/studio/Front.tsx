import { type ReactNode, useMemo } from 'react';
import { player } from '../../../engine/core';
import { type Call, deadlines, homePage, type Story } from '../../../engine/insight/home';
import { capacity, inProduction } from '../../../engine/systems/departments';
import { loanTerms } from '../../../engine/systems/loans';
import { RightsButton } from '../../components/BottomLine';
import { Icon } from '../../components/Icon';
import { newsTo } from '../../components/NewsList';
import { Portrait } from '../../components/Portrait';
import { Poster } from '../../components/Poster';
import { cx, LinkButton, Section } from '../../components/ui';
import { dateShort, plural, usd } from '../../format';
import { isOut, myCatalogue, myFilms, progressOf } from '../../lib';
import { href } from '../../router';
import { ask, useGame } from '../../store';
import { headline } from '../industry/FrontPage';

const when = (s: { week: number }, week: number, date: string) => (week >= s.week - 1 ? 'This week' : date);
const surname = (name: string) => name.split(' ').at(-1)!;

/** What a story calls for: one thing to press, in the words of the story. */
function CallLink({ call }: { call: Call }) {
  const { s } = useGame();
  const [to, label] = ((): [string, string] => {
    switch (call.kind) {
      case 'rights': return [href('film', call.filmId, 'money'), `Take ${usd(call.price)} for the home rights`];
      case 'job': return [href('film', call.filmId, 'cast'), `Offer ${surname(s.talent[call.talentId]!.name)} ${s.films[call.filmId]!.title}`];
      case 'agreement': return [href('person', call.talentId), `Offer ${surname(s.talent[call.talentId]!.name)} more films`];
      case 'film': return [href('film', call.filmId), `See ${s.films[call.filmId]!.title}`];
      case 'market': return [href('industry', 'market'), 'See what audiences want'];
      case 'awards': return [href('industry', 'awards'), 'See the awards race'];
      case 'series': return [href('series', call.id), `See the ${s.franchises[call.id]!.name} films`];
      case 'talent': return [href('person', call.id), `See ${s.talent[call.id]!.name}`];
      case 'studio': return [href('rival', call.id), `See ${s.studios[call.id]!.name}`];
    }
  })();
  return <a className="call" href={to}>{label}</a>;
}
const linkOf = (s: Parameters<typeof newsTo>[0], x: Story): string | null => (x.item ? newsTo(s, x.item) : x.filmId !== null ? href('film', x.filmId, 'money') : null);

function LeadStory({ x }: { x: Story }) {
  const { s } = useGame();
  const f = x.filmId !== null ? s.films[x.filmId] : undefined;
  const t = !f && x.talentId !== null ? s.talent[x.talentId] : undefined;
  const to = linkOf(s, x);
  const own = f?.studioId === s.playerId;
  const { call } = x;
  return (
    <article className={cx('lead', (f || t) && 'pictured')}>
      <div className="stack">
        <h2>{to ? <a href={to}>{headline(x.headline)}</a> : headline(x.headline)}</h2>
        <p className="small dim">{when(s, x.week, dateShort(s, x.week))}{x.own ? '' : ', in the business'}</p>
        {f && (
          <p className="prose">
            {f.title}{own ? '' : `, from ${s.studios[f.studioId]!.name},`} {isOut(f) && f.reception?.votes ? <>has {f.reception.critics}% from critics and {f.reception.audience.toFixed(1)} out of 10 from audiences.</> : own ? <>is yours. {progressOf(s, f)}</> : isOut(f) ? 'is out now.' : 'is on its way.'}
          </p>
        )}
        {call?.kind === 'rights' && f ? (
          <>
            <p className="prose"><b>A buyer has offered {usd(call.price)} for the home rights.</b> {call.net >= 0 ? `That would put the film ${usd(call.net)} ahead today.` : `That would leave it ${usd(-call.net)} short.`}</p>
            <div className="actions"><RightsButton f={f} price={call.price} /><LinkButton to={href('film', f.id, 'money')}>See what is still due</LinkButton></div>
          </>
        ) : call && <p><CallLink call={call} /></p>}
      </div>
      {f ? <a href={href('film', f.id)} aria-hidden="true" tabIndex={-1}><Poster f={f} width={210} /></a> : t ? <a href={href('person', t.id)} aria-hidden="true" tabIndex={-1}><Portrait s={s} t={t} size={190} /></a> : null}
    </article>
  );
}
/** The week's paper from where the studio sits: its own news first, and beside every story the thing it calls for. */
export function Stories() {
  const { s, v } = useGame();
  const page = useMemo(() => homePage(s), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const offers = s.propertyOffers.filter((o) => o.status === 'open' || o.status === 'final').length;
  const fresh = !myFilms(s).length && !myCatalogue(s).length;
  const seconds = fresh ? [page.lead, ...page.seconds].filter((x): x is Story => x !== null).slice(0, 3) : page.seconds;
  return (
    <div className="stack s20">
      {fresh ? (
        <article className="lead">
          <div className="stack">
            <h2>{player(s).name} opens its doors</h2>
            <p className="prose">Start with an idea of your own, or read what agents have sent. Nothing costs money until you hire someone.</p>
            <div className="actions"><LinkButton kind="primary" tour="new-film" to={href('new')}>Create a film</LinkButton>{offers > 0 && <LinkButton to={href('projects', 'incoming')}>Read {plural(offers, 'offer')}</LinkButton>}</div>
          </div>
        </article>
      ) : page.lead ? <LeadStory key={page.lead.key} x={page.lead} /> : <article className="lead"><h2>A quiet week in the business</h2></article>}
      {seconds.length > 0 && (
        <div className="seconds">
          {seconds.map((x) => {
            const to = linkOf(s, x);
            return <article key={x.key}><h3>{to ? <a href={to}>{headline(x.headline)}</a> : headline(x.headline)}</h3><p className="small dim">{when(s, x.week, dateShort(s, x.week))}</p>{x.call && <CallLink call={x.call} />}</article>;
          })}
        </div>
      )}
    </div>
  );
}
/** What runs out if it is left. It stands apart from the stories, so nothing is missed because the paper led with something else. */
export function Desk() {
  const { s, v } = useGame();
  const rows = useMemo(() => deadlines(s), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!rows.length) return null;
  const soon = rows.filter((r) => r.week - s.week <= 13);
  const list = (soon.length ? soon : rows).slice(0, 6);
  const left = (w: number) => (w <= s.week ? 'This week' : `By ${dateShort(s, w).replace(/, .+$/, '')}`);
  return (
    <Section title="Closing soon">
      <ul className="panel rows">
        {list.map((r) => {
          const inner = <><span className={cx('num small nowrap', r.week - s.week <= 1 ? 'bad strong' : 'dim')} style={{ width: 82, flex: 'none' }}>{left(r.week)}</span><span className="grow">{r.text}</span><Icon name="right" size={16} /></>;
          return <li key={r.key}>{r.to ? <a className="item" style={{ minHeight: 44 }} href={href(r.to[0], r.to[1], r.to[2] ?? '')}>{inner}</a> : <button type="button" className="item" style={{ minHeight: 44 }} onClick={() => ask()}>{inner}</button>}</li>;
        })}
      </ul>
    </Section>
  );
}
/** The small ads: openings that are always there, stated as facts. Only what applies is printed. */
export function SmallAds() {
  const { s, v } = useGame();
  const rows = useMemo(() => deadlines(s), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const films = myFilms(s);
  const offers = s.propertyOffers.filter((o) => o.status === 'open' || o.status === 'final').length;
  const bank = loanTerms(s);
  const room = capacity(s) - inProduction(s);
  const due = rows.filter((r) => r.week <= s.week + 1).length;
  const fresh = !films.length && !myCatalogue(s).length;
  const ads: [string, string, ReactNode][] = [
    ...(!films.length && !fresh ? [['Nothing in the works', `${player(s).name} has no film in development.`, <LinkButton key="a" kind="primary" tour="new-film" to={href('new')}>Create a film</LinkButton>] as [string, string, ReactNode]]
      : films.length && room > 0 ? [['Room for another film', `The studio can look after ${room} more in production.`, <a key="a" className="call" href={href('new')}>Start a film</a>] as [string, string, ReactNode]] : []),
    ...(offers && !fresh ? [['Scripts seeking a home', `Agents have sent ${plural(offers, 'script')}.`, <a key="b" className="call" href={href('projects', 'incoming')}>Read {offers === 1 ? 'it' : 'them'}</a>] as [string, string, ReactNode]] : []),
    ...(bank.most >= 100_000 ? [['Money to lend', `Up to ${usd(bank.most)} at ${(bank.rate * 5200).toFixed(1)}% a year.`, <a key="c" className="call" href={href('studio', 'cash')}>Ask the bank</a>] as [string, string, ReactNode]] : []),
    ['Next issue', `${dateShort(s, s.week + 1)}. ${due ? `${plural(due, 'answer')} due by then.` : 'Nothing needs an answer before then.'}`, null],
  ];
  return (
    <Section title="Small ads">
      <div className="ads">{ads.map(([title, text, go]) => <div key={title}><h3>{title}</h3><p>{text}</p>{go}</div>)}</div>
    </Section>
  );
}
