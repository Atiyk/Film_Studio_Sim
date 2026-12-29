import { useState } from 'react';
import { debtRoom } from '../../engine/commands';
import { player, sum } from '../../engine/core';
import { outlook as project, trouble } from '../../engine/insight/finance';
import { milestones, regard } from '../../engine/insight/studio';
import { nextDates, SHOWS } from '../../engine/systems/awards';
import { weeklyPayroll } from '../../engine/systems/staff';
import type { Film } from '../../engine/types';
import { Icon } from '../components/Icon';
import { NewsList } from '../components/NewsList';
import { Poster } from '../components/Poster';
import { Facts, LinkButton, Meter, Note, Section, SubTabs } from '../components/ui';
import { dateShort, plural, signed, usd, yearAt, yearOf } from '../format';
import { FilmItem, Mark, myCatalogue, myFilms, nextStep, outlook, worldwide } from '../lib';
import { href, swap } from '../router';
import { useApp, useGame } from '../store';
import { History } from './studio/History';
import { Identity } from './studio/Identity';
import { Relationships } from './studio/Relationships';
import { Team } from './studio/Team';

const TABS = [{ id: 'overview', label: 'Overview' }, { id: 'identity', label: 'Identity' }, { id: 'relationships', label: 'Relationships' }, { id: 'team', label: 'Team' }, { id: 'history', label: 'History' }];
export function StudioScreen({ tab }: { tab: string }) {
  const { s } = useGame();
  const st = player(s);
  const at = TABS.some((t) => t.id === tab) ? tab : 'overview';
  return (
    <>
      <header className="pagehead">
        <Mark st={st} size={44} />
        <h1 className="grow clip">{st.name}</h1>
        <a className="iconbtn hide-s" href={href('help')} aria-label="How the business works"><Icon name="help" /></a>
        <a className="iconbtn hide-s" href={href('settings')} aria-label="Settings and saves"><Icon name="settings" /></a>
      </header>
      <SubTabs label="Studio" value={at} tabs={TABS} onChange={(t) => swap('studio', t)} />
      {at === 'overview' && <Overview />}
      {at === 'identity' && <Identity />}
      {at === 'relationships' && <Relationships />}
      {at === 'team' && <Team />}
      {at === 'history' && <History />}
    </>
  );
}

function Overview() {
  const { s } = useGame();
  const st = player(s);
  const films = myFilms(s);
  const steps = films.map((f) => ({ f, step: nextStep(s, f) }));
  const mine = steps.filter((x) => x.step.mine);
  const moving = steps.filter((x) => !x.step.mine && x.f.stage !== 'released');
  const running = films.filter((f) => f.stage === 'released');
  const out = myCatalogue(s);
  const offers = s.propertyOffers.filter((o) => o.status === 'open' || o.status === 'final');
  const burn = weeklyPayroll(s);
  const room = debtRoom(s);
  const h = films.length || burn || s.loans.length ? project(s) : null;
  const risk = h ? trouble(s, h) : null;
  const year = st.yearly.find((y) => y.year === yearOf(s, s.week));
  const opened = Object.values(s.films).filter((f) => f.studioId === s.playerId && f.release?.weeks.length && yearOf(s, f.release.week) === yearOf(s, s.week));
  const latest = milestones(s).slice(0, 3);
  const heads = s.news.filter((n) => n.weight >= 3 && n.studioId !== s.playerId && s.week - n.week < 26).slice(-4).reverse();
  return (
    <div className="stack s28">
      <Facts items={[
        ['Cash', <span key="c" className={st.cash < 0 ? 'bad' : undefined}>{usd(st.cash)}</span>],
        ['In production', films.filter((f) => ['preproduction', 'shooting', 'post'].includes(f.stage)).length],
        [`Released, ${yearAt(s, s.week)}`, opened.length],
        ['Worldwide gross', usd(sum(opened.map(worldwide)))],
        ['Income less spending', <span key="n" className={(year?.revenue ?? 0) >= (year?.costs ?? 0) ? undefined : 'bad'}>{signed((year?.revenue ?? 0) - (year?.costs ?? 0))}</span>],
      ]} />
      {st.cash < -room.limit ? <Note tone="bad">Past the credit limit. The studio closes if this lasts ten weeks. <a className="link" href={href('finances', 'financing')}>See financing</a></Note> : st.cash < 0 ? <Note tone="warn">Living on credit at {(room.interest * 5200).toFixed(0)}% a year. <a className="link" href={href('finances', 'financing')}>See financing</a></Note> : risk && h ? <Note tone={risk === 'limit' ? 'bad' : 'warn'}>{risk === 'limit' ? 'On current plans you run out of credit' : 'On current plans you go into credit'} around {dateShort(s, h.low.week)}. <a className="link" href={href('finances', 'forecast')}>See the forecast</a></Note> : null}
      <div className="two">
        <div className="stack s28">
          {!out.some((f) => f.release?.weeks.length || f.digitalOnly) && <FirstFilm films={films} offers={offers.length} />}
          {mine.length > 0 && (
            <Section title="Waiting for you">
              <div className="panel rows">
                {mine.map(({ f, step }) => (
                  <a key={f.id} className="item" href={href('film', f.id, step.tab ?? '')}>
                    <Poster f={f} width={40} />
                    <div className="grow"><div className="strong clip">{f.title}</div><div className="small" style={{ color: 'var(--accent)', fontWeight: 600 }}>{step.title}</div><div className="small dim clip hide-s">{step.detail}</div></div>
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
                  const w = f.release!.weeks.at(-1);
                  const o = outlook(f);
                  return <FilmItem key={f.id} f={f} sub={w ? `No. ${w.rank || '-'} this week, ${usd(sum(w.gross))}` : 'Opens this week'} right={<><div className="strong">{usd(worldwide(f))}</div><div className={`small ${o.now >= 0 ? 'good' : 'dim'}`}>{signed(o.now)} so far</div></>} />;
                })}
              </div>
            </Section>
          )}
          {moving.length > 0 && (
            <Section title="Moving along" action={<a className="link small" href={href('projects')}>All projects</a>}>
              <div className="panel rows">{moving.map(({ f, step }) => <FilmItem key={f.id} f={f} sub={<>{step.title}. {step.detail}</>} />)}</div>
            </Section>
          )}
          {films.length === 0 && out.length > 0 && (
            <div className="nextup"><h2>Nothing in development</h2><p className="dim">{burn ? `Payroll costs ${usd(burn)} a week whether or not a film is moving.` : 'Nothing is costing you money either. Take your time.'}</p><div className="actions"><LinkButton kind="primary" to={href('new')}>Create a film</LinkButton>{offers.length > 0 && <LinkButton to={href('projects', 'incoming')}>Read {plural(offers.length, 'offer')}</LinkButton>}</div></div>
          )}
          {heads.length > 0 && <Section title="In the trades" action={<a className="link small" href={href('industry')}>All news</a>}><NewsList items={heads} /></Section>}
        </div>
        <div className="stack s28">
          <Ahead />
          <Standing />
          <Section title="Milestones" action={<a className="link small" href={href('studio', 'history')}>History</a>}>
            <ul className="panel rows">{latest.map((m, i) => <li key={i}>{m.filmId !== undefined ? <a className="item" href={href('film', m.filmId)}><span className="grow">{m.text}</span><span className="small dim nowrap">{dateShort(s, m.week)}</span></a> : <div className="item"><span className="grow">{m.text}</span><span className="small dim nowrap">{dateShort(s, m.week)}</span></div>}</li>)}</ul>
          </Section>
        </div>
      </div>
    </div>
  );
}

const HIDE = (career: string) => `above-the-line:guide:${career}`;
/** Five steps to a first release, ticked off by what has actually happened. Can be put away. */
function FirstFilm({ films, offers }: { films: Film[]; offers: number }) {
  const { career } = useApp();
  const [gone, setGone] = useState(() => { try { return localStorage.getItem(HIDE(career)) !== null; } catch { return false; } });
  const f = [...films].sort((a, b) => ORDER.indexOf(b.stage) - ORDER.indexOf(a.stage))[0];
  if (gone && f) return null;
  const at = f ? ORDER.indexOf(f.stage) : -1;
  const steps = [
    { done: at >= 0, text: 'Find a story', note: 'Shape your own, or buy a script somebody sends you.' },
    { done: at >= 2, text: 'Get it written', note: 'A writer turns the idea into a screenplay over a few months.' },
    { done: at >= 3, text: 'Sign a director and cast, then greenlight', note: 'Small films work well at $1M to $3M.' },
    { done: at >= 6, text: 'Shoot and edit it', note: 'It takes most of a year. You only step in if something goes wrong.' },
    { done: at >= 7, text: 'Sell it, or release it yourself', note: 'Distributors bid once critics have seen it.' },
  ];
  const now = steps.findIndex((x) => !x.done);
  return (
    <div className="nextup">
      <div className="row between"><h2>{f ? 'Your first film' : 'Make your first film'}</h2>{f && <button type="button" className="link small" onClick={() => { try { localStorage.setItem(HIDE(career), '1'); } catch { /* hidden for this visit only */ } setGone(true); }}>Hide</button>}</div>
      <ol className="steplist">{steps.map((x, i) => <li key={x.text} className={x.done ? 'done' : i === now ? 'now' : undefined}><span className="tick">{x.done ? <Icon name="check" size={14} /> : i + 1}</span><span><span className="strong">{x.text}</span>{i === now && <span className="small dim" style={{ display: 'block' }}>{x.note}</span>}</span></li>)}</ol>
      {!f && <div className="actions"><LinkButton kind="primary" to={href('new')}>Create a film</LinkButton>{offers > 0 && <LinkButton to={href('projects', 'incoming')}>Read {plural(offers, 'incoming script')}</LinkButton>}<LinkButton kind="quiet" to={href('help')}>How the business works</LinkButton></div>}
    </div>
  );
}
const ORDER: Film['stage'][] = ['concept', 'writing', 'packaging', 'preproduction', 'shooting', 'post', 'finished', 'scheduled', 'released'];

/** The next dates that matter: your openings and shoots, and awards nights. */
function Ahead() {
  const { s } = useGame();
  const rows: { week: number; text: string; to: string }[] = [];
  for (const f of myFilms(s)) {
    if (f.release && f.release.week >= s.week) rows.push({ week: f.release.week, text: `${f.title} opens`, to: href('film', f.id, 'release') });
    if (f.stage === 'preproduction') rows.push({ week: f.plan.start, text: `${f.title} starts shooting`, to: href('film', f.id, 'budget') });
    else if (['writing', 'shooting', 'post'].includes(f.stage)) rows.push({ week: s.week + Math.max(1, f.weeksLeft), text: `${f.title}: ${f.stage === 'writing' ? 'script due' : f.stage === 'shooting' ? 'shoot wraps' : 'finished film'}`, to: href('film', f.id) });
  }
  for (const i of s.roadmap) if (i.status === 'planned' && s.franchises[i.franchiseId]?.ownerId === s.playerId && i.target - s.week < 70) rows.push({ week: i.target, text: `${i.title} is due. It needs to start soon`, to: href('series', i.franchiseId) });
  const won = s.years.some((y) => y.films > 0);
  if (won) for (const d of nextDates(s.week).slice(0, 2)) if (d.week - s.week <= 26) rows.push({ week: d.week, text: `${SHOWS[d.show].name}${d.what === 'nominations' ? ' nominations' : ''}`, to: href('library', 'awards') });
  rows.sort((a, b) => a.week - b.week);
  if (!rows.length) return null;
  return (
    <Section title="Coming up" action={<a className="link small" href={href('industry', 'calendar')}>Release calendar</a>}>
      <ul className="panel rows">{rows.slice(0, 6).map((r, i) => <li key={i}><a className="item" style={{ minHeight: 44 }} href={r.to}><span className="num dim" style={{ width: 50 }}>{dateShort(s, r.week).replace(/, .+$/, '')}</span><span className="grow">{r.text}</span></a></li>)}</ul>
    </Section>
  );
}
/** A score nobody has formed yet is shown as unknown, never as a middling number. */
export const Regard = ({ label, value }: { label: string; value: number | null }) => (value === null ? <div className="meter"><span className="dim">{label}</span><span className="dimmer">Unknown</span><div className="bar unknown" /></div> : <Meter label={label} value={value} />);
export function Standing() {
  const { s } = useGame();
  const st = player(s);
  const r = regard(s);
  return (
    <Section title="Reputation" action={<a className="link small" href={href('studio', 'identity')}>Identity</a>}>
      <div className="panel pad stack">
        <Meter label="Recognition, with the public" value={st.recognition} />
        <Meter label="Prestige, with critics and artists" value={st.prestige} />
        <Meter label="Commercial, with theatres and buyers" value={st.commercial} />
        <Regard label="Treatment of talent" value={r.talent} />
        <Regard label="Reliability with partners" value={r.reliability} />
      </div>
    </Section>
  );
}
