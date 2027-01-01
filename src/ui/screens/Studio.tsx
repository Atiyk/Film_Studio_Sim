import { useState } from 'react';
import { debtRoom } from '../../engine/commands';
import { player } from '../../engine/core';
import { outlook as project, promised } from '../../engine/insight/finance';
import { regard } from '../../engine/insight/studio';
import { nextDates, SHOWS } from '../../engine/systems/awards';
import { weeklyPayroll, yearlyPayroll } from '../../engine/systems/departments';
import { MessageItem, useAttention } from '../components/Attention';
import { Icon } from '../components/Icon';
import { Recap } from '../components/Recap';
import { Quiet } from '../components/Skip';
import { SlateList, slateRows, Stretched, useKept } from '../components/Slate';
import type { Film } from '../../engine/types';
import { identityOf } from '../../engine/systems/brand';
import { Button, cx, LinkButton, Meter, Note, Section, SubTabs } from '../components/ui';
import { dateShort, plural, usd } from '../format';
import { Mark, myFilms } from '../lib';
import { href, swap } from '../router';
import { openInbox, useGame } from '../store';
import { Cash, owedTotal } from './studio/Cash';
import { History } from './studio/History';
import { Identity } from './studio/Identity';
import { Relationships } from './studio/Relationships';
import { Team } from './studio/Team';

const TABS = [{ id: 'overview', label: 'Overview' }, { id: 'cash', label: 'Cash' }, { id: 'team', label: 'Departments' }, { id: 'identity', label: 'Identity' }, { id: 'relationships', label: 'Relationships' }, { id: 'history', label: 'History' }];
export function StudioScreen({ tab, sub = '' }: { tab: string; sub?: string }) {
  const { s } = useGame();
  const st = player(s);
  const at = TABS.some((t) => t.id === tab) ? tab : 'overview';
  return (
    <>
      <header className="pagehead">
        <Mark st={st} size={44} />
        <div className="grow" style={{ minWidth: 0 }}><h1>{st.name}</h1><Known /></div>
        <a className="iconbtn" href={href('help')} aria-label="How the business works"><Icon name="help" /></a>
        <a className="iconbtn" href={href('settings')} aria-label="Settings and saves"><Icon name="settings" /></a>
      </header>
      <SubTabs label="Studio" value={at} tabs={TABS} onChange={(t) => swap('studio', t)} />
      {at === 'overview' && <Overview />}
      {at === 'cash' && <Cash />}
      {at === 'identity' && <Identity />}
      {at === 'relationships' && <Relationships />}
      {at === 'team' && <Team />}
      {at === 'history' && <History year={Number(sub)} />}
    </>
  );
}

function Overview() {
  const { s } = useGame();
  const st = player(s);
  const films = myFilms(s);
  // A reputation is made by films people have seen.
  const out = Object.values(s.films).some((f) => f.studioId === s.playerId && (f.digitalOnly || (f.release?.weeks.length ?? 0) > 0));
  const burn = weeklyPayroll(s);
  const room = debtRoom(s);
  const h = films.length || burn || s.loans.length ? project(s) : null;
  const ahead = h ? promised(s) : 0;
  const short = ahead > Math.max(0, st.cash) + room.limit;
  const due = h ? h.production + h.marketing + h.retainers : 0;
  const owed = owedTotal(s.loans, st.cash);
  // Only what applies. A studio with no debt or departments is not shown empty boxes for them.
  const facts: [string, React.ReactNode][] = [
    ...(due > 0 ? [['Owed on films in progress', usd(due)] as [string, React.ReactNode]] : []),
    ...(burn > 0 ? [['Departments, a year', usd(yearlyPayroll(s))] as [string, React.ReactNode]] : []),
    ...(owed > 0 ? [['Debt', usd(owed)] as [string, React.ReactNode]] : []),
  ];
  return (
    <div className="stack s28">
      <Errands first={!films.length} />
      {st.cash < -room.limit ? <Note tone="bad">Past the credit limit. The studio closes if this lasts ten weeks. <a className="link" href={href('studio', 'cash')}>See borrowing</a></Note> : st.cash < 0 ? <Note tone="warn">Living on credit at {(room.interest * 5200).toFixed(0)}% a year. <a className="link" href={href('studio', 'cash')}>See borrowing</a></Note> : short ? <Note tone="warn">{usd(ahead)} is already promised over the next six months, which is more than your cash and credit together. <a className="link" href={href('studio', 'cash')}>See commitments</a></Note> : null}
      <div className="desktop">
        <div className="stack s28">
          <Waiting />
          <Pipeline films={films} />
        </div>
        <div className="stack s28">
          <div className="purse">
            <a className="cashline" href={href('studio', 'cash')}>
              <span>Cash</span>
              <span className={cx('num big', st.cash < 0 && 'bad')}>{usd(st.cash)}</span>
              <Icon name="right" size={18} />
            </a>
            {facts.length > 0 && <dl className="account">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>)}</dl>}
          </div>
          <Recap />
          <Ahead />
          {out && films.length < 10 && <Standing />}
        </div>
      </div>
    </div>
  );
}
/** The places a studio head goes most, all one press from the desk. */
function Errands({ first }: { first: boolean }) {
  const { s } = useGame();
  const scripts = s.propertyOffers.filter((o) => o.status === 'open' || o.status === 'final').length;
  return (
    <nav className="errands" aria-label="Start something">
      <LinkButton kind={first ? 'primary' : ''} tour="new-film" to={href('new')}>Create a film</LinkButton>
      <LinkButton to={href('projects', 'incoming')}>Browse scripts{scripts > 0 && ` (${scripts})`}</LinkButton>
      <LinkButton to={href('projects', 'schedule')}>Schedule</LinkButton>
    </nav>
  );
}
/** Everything that needs the studio head, all of it here. What time waits for comes first, then what runs out, soonest first. */
const SHOWN = 8;
function Waiting() {
  const list = useAttention();
  const [all, setAll] = useState(false);
  const stop = list.filter((m) => m.level === 'action');
  const rest = list.filter((m) => m.level !== 'action');
  // A question that stops time is never folded away.
  const shown = all ? rest : rest.slice(0, Math.max(2, SHOWN - stop.length));
  const rows = (of: typeof list) => <ul className="panel rows">{of.map((m) => <li key={m.key}><MessageItem m={m} /></li>)}</ul>;
  return (
    <Section title={list.length ? `On your desk (${list.length})` : 'On your desk'} action={<button type="button" className="link small" onClick={() => openInbox('all')}>Inbox</button>}>
      {!list.length && <Quiet />}
      {stop.length > 0 && rows(stop)}
      {stop.length > 0 && rest.length > 0 && <h3 className="desk-rest">Can wait, but not for long</h3>}
      {rest.length > 0 && rows(shown)}
      {shown.length < rest.length && <div><Button small onClick={() => setAll(true)}>Show {rest.length - shown.length} more</Button></div>}
    </Section>
  );
}

/** What the trade calls the studio. Nothing until there are films to say it about. */
function Known() {
  const { s } = useGame();
  const x = identityOf(s, player(s));
  const reach = x.reach === 'Unknown' ? 'Not widely known yet' : x.reach;
  return <p className="small dim clip">{x.main ? `${x.main}${x.second ? `, ${x.second.toLowerCase()}` : ''}. ${reach}` : x.films ? `${reach}. ${plural(x.films, 'film')} so far` : 'A new name nobody knows yet'}</p>;
}
/** Every film in work: where it is, how far along, and the one thing to do about it. */
function Pipeline({ films }: { films: Film[] }) {
  const { s } = useGame();
  const rows = useKept(slateRows(s, films));
  if (!rows.length) return <Section title="Films in work"><div className="panel pad"><p className="dim">No film in work. Start from an idea of your own, a script an agent has sent, or somebody you want to work with. Nothing is paid until you hire.</p></div></Section>;
  return (
    <Section title={rows.length > 1 ? `Films in work (${rows.length})` : 'Your film'} action={<a className="link small" href={href('projects')}>All projects</a>}>
      <div className="stack"><Stretched /><SlateList rows={rows} tools={rows.length > 5} lead={rows.length === 1} /></div>
    </Section>
  );
}
/** The next dates that matter: your openings and shoots, and awards nights. */
function Ahead() {
  const { s } = useGame();
  const rows: { week: number; text: string; to: string }[] = [];
  for (const f of myFilms(s)) {
    if (f.release && f.release.week >= s.week) rows.push({ week: f.release.week, text: `${f.title} opens`, to: href('film', f.id, 'release') });
    if (!f.release && f.pencil !== undefined && f.pencil >= s.week) rows.push({ week: f.pencil, text: `${f.title}, hoped for`, to: href('film', f.id, 'release') });
    if (f.stage === 'preproduction') rows.push({ week: f.plan.start, text: `${f.title} starts shooting`, to: href('film', f.id, 'budget') });
    else if (['writing', 'shooting', 'post'].includes(f.stage)) rows.push({ week: s.week + Math.max(1, f.weeksLeft), text: `${f.title}: ${f.stage === 'writing' ? 'script due' : f.stage === 'shooting' ? 'shoot wraps' : 'finished film'}`, to: href('film', f.id) });
  }
  for (const i of s.roadmap) if (i.status === 'planned' && s.franchises[i.franchiseId]?.ownerId === s.playerId && i.target - s.week < 70) rows.push({ week: i.target, text: `${i.title} is due. It needs to start soon`, to: href('series', i.franchiseId) });
  const won = s.years.some((y) => y.films > 0);
  if (won) for (const d of nextDates(s.week).slice(0, 2)) if (d.week - s.week <= 26) rows.push({ week: d.week, text: `${SHOWS[d.show].name}${d.what === 'nominations' ? ' nominations' : ''}`, to: href('library', 'awards') });
  rows.sort((a, b) => a.week - b.week);
  if (!rows.length) return null;
  return (
    <Section title="Coming up" action={<a className="link small" href={href('projects', 'schedule')}>Schedule</a>}>
      <ul className="panel rows">{rows.slice(0, 6).map((r, i) => <li key={i}><a className="item" style={{ minHeight: 44 }} href={r.to}><span className="num dim" style={{ width: 58 }}>{dateShort(s, r.week).replace(/, .+$/, '')}</span><span className="grow">{r.text}</span></a></li>)}</ul>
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
