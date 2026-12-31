import { debtRoom } from '../../engine/commands';
import { player } from '../../engine/core';
import { periods, statement } from '../../engine/insight/accounts';
import { outlook as project, trouble } from '../../engine/insight/finance';
import { deadlines } from '../../engine/insight/home';
import { milestones, regard } from '../../engine/insight/studio';
import { nextDates, SHOWS } from '../../engine/systems/awards';
import { weeklyPayroll, yearlyPayroll } from '../../engine/systems/departments';
import { Icon } from '../components/Icon';
import { Recap } from '../components/Recap';
import { Quiet } from '../components/Skip';
import { SlateList, slateRows, Stretched } from '../components/Slate';
import type { Film } from '../../engine/types';
import { identityOf } from '../../engine/systems/brand';
import { cx, Meter, Note, Section, SubTabs } from '../components/ui';
import { dateShort, plural, signed, usd } from '../format';
import { Mark, myFilms, profitTone } from '../lib';
import { href, swap } from '../router';
import { useGame } from '../store';
import { Cash, owedTotal } from './studio/Cash';
import { Desk, SmallAds, Stories } from './studio/Front';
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
  const burn = weeklyPayroll(s);
  const room = debtRoom(s);
  const h = films.length || burn || s.loans.length ? project(s) : null;
  const risk = h ? trouble(s, h) : null;
  const year = periods(s, 'year')[0];
  const result = year?.now ? statement(year)?.profit : undefined;
  const due = h ? h.production + h.marketing + h.retainers : 0;
  const owed = owedTotal(s.loans, st.cash);
  // Only what applies. A studio with no debt or departments is not shown empty boxes for them.
  const facts: [string, React.ReactNode][] = [
    ...(result !== undefined && Math.abs(result) >= 1000 ? [[result >= 0 ? 'Profit this year' : 'Loss this year', <span key="r" className={profitTone(result)}>{signed(Math.round(result))}</span>] as [string, React.ReactNode]] : []),
    ...(due > 0 ? [['Owed on films in progress', usd(due)] as [string, React.ReactNode]] : []),
    ...(burn > 0 ? [['Departments, a year', usd(yearlyPayroll(s))] as [string, React.ReactNode]] : []),
    ...(owed > 0 ? [['Debt', usd(owed)] as [string, React.ReactNode]] : []),
  ];
  // The quiet line would be wrong beside something that goes away this week.
  const pressing = deadlines(s).some((d) => d.week <= s.week + 1);
  const latest = milestones(s).slice(0, 3);
  return (
    <div className="stack s28">
      <div className="front home">
        <Stories />
        <div className="purse stack s20">
          <a className="cashline" href={href('studio', 'cash')}>
            <span>Cash</span>
            <span className={cx('num big', st.cash < 0 && 'bad')}>{usd(st.cash)}</span>
            <Icon name="right" size={18} />
          </a>
          {facts.length > 0 && <dl className="account">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>)}</dl>}
          <Desk />
        </div>
        <Recap />
      </div>
      {st.cash < -room.limit ? <Note tone="bad">Past the credit limit. The studio closes if this lasts ten weeks. <a className="link" href={href('studio', 'cash')}>See borrowing</a></Note> : st.cash < 0 ? <Note tone="warn">Living on credit at {(room.interest * 5200).toFixed(0)}% a year. <a className="link" href={href('studio', 'cash')}>See borrowing</a></Note> : risk && h ? <Note tone={risk === 'limit' ? 'bad' : 'warn'}>{risk === 'limit' ? 'On current plans you run out of credit' : 'On current plans you go into credit'} around {dateShort(s, h.low.week)}. <a className="link" href={href('studio', 'cash')}>See commitments</a></Note> : null}
      <div className="two">
        <div className="stack s28">
          {!pressing && <Quiet />}
          {films.length > 0 && <Pipeline films={films} />}
          <SmallAds />
        </div>
        <div className="stack s28">
          <Ahead />
          <Standing />
          <Section title="Milestones" action={<a className="link small" href={href('studio', 'history')}>History</a>}>
            <ul className="panel rows">{latest.map((m, i) => <li key={i}>{m.filmId !== undefined || m.talentId !== undefined ? <a className="item" href={m.talentId !== undefined ? href('person', m.talentId) : href('film', m.filmId!)}><span className="grow">{m.text}</span><span className="small dim nowrap">{dateShort(s, m.week)}</span></a> : <div className="item"><span className="grow">{m.text}</span><span className="small dim nowrap">{dateShort(s, m.week)}</span></div>}</li>)}</ul>
          </Section>
        </div>
      </div>
    </div>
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
  const rows = slateRows(s, films);
  // A long slate shows what is pressing here. The rest is one press away.
  const top = rows.length > 6 ? rows.slice(0, 6) : rows;
  return (
    <Section title="Films in work" action={<a className="link small" href={href('projects')}>{rows.length > top.length ? `All ${rows.length} projects` : 'All projects'}</a>}>
      <div className="stack"><Stretched /><SlateList rows={top} tools={false} /></div>
    </Section>
  );
}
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
