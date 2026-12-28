import { useMemo, useState } from 'react';
import { GENRE_DEFS, GENRE_LIST, GENRES } from '../../engine/config/genres';
import { ARM_COST, debtRoom, openArm, optionsHeld } from '../../engine/commands';
import { player } from '../../engine/core';
import { THEME_DEFS } from '../../engine/config/themes';
import { outlook as project, trouble } from '../../engine/insight/finance';
import { nextDates, SHOWS } from '../../engine/systems/awards';
import { weeklyOverhead } from '../../engine/tick';
import type { NewsItem } from '../../engine/types';
import { Icon } from '../components/Icon';
import { Poster } from '../components/Poster';
import { Button, Confirm, Empty, Facts, LinkButton, Meter, Note, Section } from '../components/ui';
import { dateShort, plural, signed, usd, inText } from '../format';
import { FilmItem, Mark, myCatalogue, myFilms, nextStep, outlook, worldwide } from '../lib';
import { href } from '../router';
import { act, useGame } from '../store';

export function StudioScreen() {
  const { s, v } = useGame();
  const st = player(s);
  const films = myFilms(s);
  const waiting = films.map((f) => ({ f, step: nextStep(s, f) })).sort((a, b) => Number(b.step.mine) - Number(a.step.mine));
  const running = films.filter((f) => f.stage === 'released');
  const offers = s.propertyOffers.filter((o) => o.status === 'open' || o.status === 'final');
  const news = useMemo(() => s.news.filter((n) => n.studioId === s.playerId || (n.filmId !== undefined && s.films[n.filmId]?.studioId === s.playerId) || n.weight >= 3).slice(-6).reverse(), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const burn = weeklyOverhead(s, st);
  const room = debtRoom(s);
  const h = films.length ? project(s, burn) : null;
  const risk = h ? trouble(s, h) : null;
  const none = films.length === 0 && myCatalogue(s).length === 0;
  return (
    <>
      <header className="pagehead">
        <Mark st={st} size={44} />
        <h1 className="grow">{st.name}</h1>
        <a className="iconbtn" href={href('help')} aria-label="How to play"><Icon name="help" /></a>
        <a className="iconbtn" href={href('settings')} aria-label="Settings and saves"><Icon name="settings" /></a>
      </header>
      <div className="two">
        <div className="stack s28">
          {none && (
            <div className="nextup">
              <h2>Make your first film</h2>
              <p className="prose">{usd(st.cash)} will pay for one or two small films. Keep the first one contained: a few characters, one or two places, a genre with a loyal crowd.</p>
              <div className="actions"><LinkButton kind="primary" to={href('new')}>Create a film</LinkButton>{offers.length > 0 && <LinkButton to={href('projects', 'desk')}>Read {plural(offers.length, 'incoming script')}</LinkButton>}<LinkButton kind="quiet" to={href('help')}>How the business works</LinkButton></div>
            </div>
          )}
          {waiting.length > 0 && (
            <Section title="On the slate" action={<a className="link small" href={href('projects')}>All projects</a>}>
              <div className="panel rows">
                {waiting.map(({ f, step }) => (
                  <a key={f.id} className="item" href={href('film', f.id, step.tab ?? '')}>
                    <Poster f={f} width={40} />
                    <div className="grow">
                      <div className="strong clip">{f.title}</div>
                      <div className={step.mine ? 'small' : 'small dim'} style={step.mine ? { color: 'var(--accent)', fontWeight: 600 } : undefined}>{step.title}</div>
                      <div className="small dim clip hide-s">{step.detail}</div>
                    </div>
                    <Icon name="right" size={18} />
                  </a>
                ))}
              </div>
            </Section>
          )}
          {running.length > 0 && (
            <Section title="In theatres">
              <div className="panel rows">
                {running.map((f) => {
                  const w = f.release!.weeks[f.release!.weeks.length - 1];
                  const o = outlook(f);
                  return <FilmItem key={f.id} f={f} sub={w ? `No. ${w.rank || '-'} this week, ${usd(w.gross.reduce((a, b) => a + b, 0))}` : 'Opens this week'} right={<><div className="strong">{usd(worldwide(f))}</div><div className={`small ${o.now >= 0 ? 'good' : 'dim'}`}>{signed(o.now)} so far</div></>} />;
                })}
              </div>
            </Section>
          )}
          {films.length === 0 && !none && (
            <div className="nextup">
              <h2>Nothing in development</h2>
              <p>The studio costs {usd(burn)} a week whether or not a film is moving.</p>
              <div><LinkButton kind="primary" to={href('new')}>Create a film</LinkButton></div>
            </div>
          )}
          {offers.length > 0 && !none && <a className="panel item" href={href('projects', 'desk')}><Icon name="news" /><span className="grow"><span className="strong">{plural(offers.length, 'script', 'scripts')} on your desk</span>{optionsHeld(s).length > 0 && <span className="small dim"> and {plural(optionsHeld(s).length, 'option')} held</span>}</span><Icon name="right" size={18} /></a>}
          <Section title="Industry news" action={<a className="link small" href={href('industry')}>More</a>}>
            <NewsList items={news} />
          </Section>
        </div>
        <div className="stack s28">
          <Section title="Money" action={<a className="link small" href={href('finances')}>Finances</a>}>
            <div className="panel pad stack">
              <Facts items={[['Cash', <span key="c" className={st.cash < 0 ? 'bad' : undefined}>{usd(st.cash)}</span>], ['Credit line', usd(room.limit)], ['Running costs', `${usd(burn)}/wk`]]} />
              {st.cash < -room.limit ? <Note tone="bad">Past the credit limit. The studio closes if this lasts ten weeks.</Note> : st.cash < 0 ? <Note tone="warn">Running on credit at {(room.interest * 5200).toFixed(0)}% a year.</Note> : risk && h ? <Note tone={risk === 'limit' ? 'bad' : 'warn'}>{risk === 'limit' ? 'On current plans you run out of credit' : 'On current plans you go into credit'} around {dateShort(s, h.low.week)}. <a className="link" href={href('finances')}>See the projection</a></Note> : null}
            </div>
          </Section>
          <Ahead />
          <Standing />
          <Identity />
          <Arm />
        </div>
      </div>
    </>
  );
}
/** The next dates that matter: your openings and shoots, big rivals, and awards nights. */
function Ahead() {
  const { s } = useGame();
  const rows: { week: number; text: string; to: string | null }[] = [];
  for (const f of myFilms(s)) {
    if (f.release && f.release.week >= s.week) rows.push({ week: f.release.week, text: `${f.title} opens`, to: href('film', f.id, 'release') });
    if (f.stage === 'preproduction') rows.push({ week: f.plan.start, text: `${f.title} starts shooting`, to: href('film', f.id, 'budget') });
    else if (['writing', 'shooting', 'post'].includes(f.stage)) rows.push({ week: s.week + Math.max(1, f.weeksLeft), text: `${f.title}: ${f.stage === 'writing' ? 'script due' : f.stage === 'shooting' ? 'shoot wraps' : 'finished film'}`, to: href('film', f.id) });
  }
  for (const i of s.roadmap) if (i.status === 'planned' && s.franchises[i.franchiseId]?.ownerId === s.playerId && i.target - s.week < 70) rows.push({ week: i.target, text: `${i.title} is due. It needs to start soon`, to: href('series', i.franchiseId) });
  for (const d of nextDates(s.week).slice(0, 2)) if (d.week - s.week <= 26) rows.push({ week: d.week, text: `${SHOWS[d.show].name}${d.what === 'nominations' ? ' nominations' : ''}`, to: href('industry', 'awards') });
  rows.sort((a, b) => a.week - b.week);
  if (!rows.length) return null;
  return (
    <Section title="Coming up" action={<a className="link small" href={href('industry', 'calendar')}>Release calendar</a>}>
      <ul className="panel rows">{rows.slice(0, 7).map((r, i) => <li key={i}><a className="item" style={{ minHeight: 44 }} href={r.to ?? undefined}><span className="num dim" style={{ width: 62 }}>{dateShort(s, r.week).replace(/, .+$/, '')}</span><span className="grow">{r.text}</span></a></li>)}</ul>
    </Section>
  );
}
function Standing() {
  const { s } = useGame();
  const st = player(s);
  return (
    <Section title="Reputation">
      <div className="panel pad stack">
        <Meter label="Prestige, with critics and artists" value={st.prestige} />
        <Meter label="Commercial, with theatres and buyers" value={st.commercial} />
        <Meter label="Treatment of talent" value={st.talentStanding} />
        <Meter label="Reliability with partners" value={st.reliability} />
      </div>
    </Section>
  );
}
/** What the studio is known for: earned from releases, not chosen. */
export function Identity({ id }: { id?: number }) {
  const { s } = useGame();
  const st = s.studios[id ?? s.playerId]!;
  const top = GENRES.map((g, i) => ({ g, v: st.identity.genre[i]! })).filter((x) => x.v >= 0.05).sort((a, b) => b.v - a.v).slice(0, 4);
  const pairs = Object.entries(st.identity.pair).filter(([, v]) => v >= 0.05).sort((a, b) => b[1] - a[1]).slice(0, 3).flatMap(([k]) => { const [g, t] = k.split(/[:/|-]/); return g && t && g in GENRE_DEFS && THEME_DEFS[t] ? [`${inText(THEME_DEFS[t]!.label)} ${GENRE_DEFS[g as keyof typeof GENRE_DEFS].label.toLowerCase()}`] : []; });
  return (
    <Section title="Known for">
      <div className="panel pad stack">
        {top.length ? top.map((x) => <Meter key={x.g} label={GENRE_LIST[GENRES.indexOf(x.g)]!.label} value={x.v * 100} />) : <p className="dim">Nothing yet. Audiences form a view from what the studio releases.</p>}
        {pairs.length > 0 && <p className="small dim">Best known for {pairs.join(', ')}.</p>}
        {top.length > 0 && <p className="small dim">A reputation helps films of the same kind. It never limits what else the studio can make.</p>}
      </div>
    </Section>
  );
}
function Arm() {
  const { s } = useGame();
  const st = player(s);
  const [ask, setAsk] = useState(false);
  if (st.distributorId !== null) return <Note tone="good">Your distribution arm books theatres directly, with no booking fees.</Note>;
  if (st.commercial < 20) return null;
  const why = st.commercial < 30 ? 'Needs a commercial reputation of 30.' : st.cash < ARM_COST ? `Needs ${usd(ARM_COST)} in cash.` : undefined;
  return (
    <Section title="Distribution arm">
      <div className="panel pad stack">
        <p className="dim">A permanent sales and booking team. No booking fees and better terms from theatres, for $180K a week.</p>
        <div className="actions"><Button disabled={!!why} onClick={() => setAsk(true)}>Open for {usd(ARM_COST)}</Button></div>
        {why && <p className="small dim">{why}</p>}
      </div>
      {ask && <Confirm title="Open a distribution arm?" yes={`Pay ${usd(ARM_COST)}`} onClose={() => setAsk(false)} onYes={() => act(openArm, 'Your distribution arm is open.')}><p>It only pays for itself if you release several films a year yourself. The weekly cost continues whether or not you have a film out.</p></Confirm>}
    </Section>
  );
}
export function NewsList({ items }: { items: NewsItem[] }) {
  const { s } = useGame();
  if (!items.length) return <div className="panel"><Empty title="A quiet week" /></div>;
  return (
    <ul className="panel rows">
      {items.map((n) => {
        const to = n.filmId !== undefined && s.films[n.filmId] ? href('film', n.filmId) : n.talentId !== undefined ? href('person', n.talentId) : n.franchiseId !== undefined ? href('series', n.franchiseId) : n.studioId !== undefined ? (n.studioId === s.playerId ? href('studio') : href('rival', n.studioId)) : null;
        const inner = <><span className="grow">{n.text}<span className="small dimmer"> {dateShort(s, n.week)}</span></span>{to && <Icon name="right" size={16} />}</>;
        return <li key={n.id}>{to ? <a className="item" href={to}>{inner}</a> : <div className="item">{inner}</div>}</li>;
      })}
    </ul>
  );
}
