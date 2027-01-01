import { useEffect, useState } from 'react';
import type { Goal } from '../engine/advance';
import { player } from '../engine/core';
import { Icon } from './components/Icon';
import { Openings } from './components/Opening';
import { SearchSheet } from './components/Search';
import { Inbox, unread } from './components/Inbox';
import { Tour } from './components/Tour';
import { balance, freeText } from './components/Purse';
import { Button, cx, Section, Select, Sheet } from './components/ui';
import { date, dateShort, STAGE_LABEL, usd, weekNo } from './format';
import { Mark, myFilms, nextStep, waitingFilms } from './lib';
import { href, useRoute } from './router';
import { DecisionsSheet, ReportSheet, worthReporting } from './screens/Report';
import { advance, ask, dismissToast, useApp, useGame } from './store';
import { Start } from './screens/Start';
import { TITLE } from './title';
import { StudioScreen } from './screens/Studio';
import { SettingsScreen } from './screens/Settings';
import { Projects } from './screens/Projects';
import { Create } from './screens/Create';
import { FilmScreen } from './screens/Film';
import { TalentScreen } from './screens/Talent';
import { Person } from './screens/Person';
import { Industry } from './screens/Industry';
import { Rival } from './screens/Rival';
import { FranchiseScreen, Library } from './screens/Library';
import { Help } from './screens/Help';

const TABS = [
  { id: 'studio', label: 'Studio', icon: 'studio', also: ['settings', 'help'] },
  { id: 'projects', label: 'Projects', icon: 'projects', also: ['new'] },
  { id: 'talent', label: 'Talent', icon: 'talent', also: ['person'] },
  { id: 'industry', label: 'Industry', icon: 'industry', also: ['rival'] },
  { id: 'library', label: 'Library', icon: 'library', also: ['series'] },
];

export function App() {
  const a = useApp();
  return (
    <>
      {a.game ? <Game /> : <Start />}
      <div className="toasts" role="status" aria-live="polite">
        {a.toasts.map((t) => (
          <button key={t.id} type="button" className={cx('toast', t.tone)} onClick={() => dismissToast(t.id)}>
            {t.tone !== 'plain' && <Icon name={t.tone === 'good' ? 'check' : 'alert'} size={18} />}
            {t.text}
          </button>
        ))}
      </div>
    </>
  );
}

function Game() {
  const { s } = useGame();
  const { digest, career, asking } = useApp();
  const route = useRoute();
  const [page = 'studio', arg = '', sub = ''] = route;
  const [find, setFind] = useState(false);
  useShortcut(() => setFind(true));
  const [seen, setSeen] = useState(digest);
  // An opening is an event of its own and comes first. The rest of the news waits behind it.
  const opening = !s.gameOver && s.openings.some((id) => s.films[id]?.digitalOnly || s.films[id]?.release?.weeks.length);
  const showReport = !opening && digest !== null && digest !== seen && worthReporting(s, digest);
  const st = player(s);
  const f = page === 'film' ? s.films[Number(arg)] : undefined;
  const tab = page === 'film' ? (f?.studioId === s.playerId && f.stage !== 'library' ? 'projects' : 'library') : (TABS.find((t) => t.id === page || t.also.includes(page))?.id ?? 'studio');
  const [inbox, setInbox] = useState(false);
  const fresh = unread(s, career);
  const nav = (tabs: typeof TABS, size?: number) =>
    tabs.map((t) => (
      <a key={t.id} href={href(t.id)} aria-current={t.id === tab ? 'page' : undefined}>
        {size !== undefined && <Icon name={t.icon} size={size} />}
        {t.label}
      </a>
    ));
  return (
    <div className="shell">
      <header className="masthead">
        <div className="folio"><b>{date(s, s.week)}</b>Week {weekNo(s.week)} of 52</div>
        <a className="word" href={href('industry')} aria-label={`${TITLE}, trade news`}>{TITLE}</a>
        <a href={href('studio')} className="house">
          <span style={{ minWidth: 0 }}><span className="strong clip" style={{ display: 'block' }}>{st.name}</span><span className={cx('num', st.cash < 0 ? 'bad' : 'dim')}>{balance(s)}</span><span className="small dimmer" style={{ display: 'block' }}>{freeText(s)}</span></span>
          <Mark st={st} size={42} />
        </a>
      </header>
      <div className="deskbar" role="region" aria-label="This week">
        <div>
          <nav aria-label="Main">{nav(TABS)}</nav>
          <button type="button" className="searchbox" onClick={() => setFind(true)}><Icon name="search" size={18} /><span>Search</span><kbd>/</kbd></button>
          <button type="button" className="iconbtn" aria-label={fresh ? `Notices, ${fresh} new` : 'Notices'} title="Notices" onClick={() => setInbox(true)}><Icon name="bell" />{fresh > 0 && <span className="dot" />}</button>
          <div className="when"><div className="strong">{date(s, s.week)}</div><Needs onOpen={() => ask()} /></div>
          <Advance onAsk={() => ask()} />
        </div>
      </div>
      <Tour />
      <main className="main" key={page + arg}>
        <Screen page={page} arg={arg} sub={sub} />
      </main>
      <div className="dock">
        <div className="timebar" role="region" aria-label="This week">
          <div className="grow"><When /><Needs onOpen={() => ask()} /></div>
          <button type="button" className="iconbtn" aria-label="Search" onClick={() => setFind(true)}><Icon name="search" /></button>
          <button type="button" className="iconbtn" aria-label={fresh ? `Notices, ${fresh} new` : 'Notices'} onClick={() => setInbox(true)}><Icon name="bell" />{fresh > 0 && <span className="dot" />}</button>
          <Advance onAsk={() => ask()} />
        </div>
        <nav className="tabs5" aria-label="Main">
          {nav(TABS, 22)}
        </nav>
      </div>
      {showReport && <ReportSheet digest={digest} onClose={() => setSeen(digest)} onDecide={() => { setSeen(digest); ask(); }} />}
      {opening && <Openings />}
      {asking && !showReport && !opening && <DecisionsSheet onClose={() => ask(false)} />}
      {find && !showReport && <SearchSheet onClose={() => setFind(false)} />}
      {inbox && !showReport && <Inbox onClose={() => setInbox(false)} />}
    </div>
  );
}
/** "/" or Ctrl+K opens search, except while typing or answering something. */
function useShortcut(open: () => void) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const slash = e.key === '/' && !(e.target as HTMLElement).closest('input,textarea,select');
      if (!slash && !(e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) return;
      if (document.querySelector('.sheet')) return;
      e.preventDefault();
      open();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  });
}

function Screen({ page, arg, sub }: { page: string; arg: string; sub: string }) {
  const { s } = useGame();
  switch (page) {
    case 'projects': return <Projects tab={arg} />;
    case 'new': return <Create mode={arg} />;
    case 'film': return s.films[Number(arg)] ? <FilmScreen f={s.films[Number(arg)]!} tab={sub} /> : <Lost />;
    case 'talent': return <TalentScreen tab={arg} />;
    case 'person': return s.talent[Number(arg)] ? <Person t={s.talent[Number(arg)]!} /> : <Lost />;
    case 'industry': return <Industry tab={arg} sub={sub} />;
    case 'rival': return s.studios[Number(arg)] ? <Rival st={s.studios[Number(arg)]!} /> : <Lost />;
    case 'library': return arg === 'rankings' ? <Industry tab="rankings" sub={sub} /> : <Library tab={arg} />;
    case 'series': return s.franchises[Number(arg)] ? <FranchiseScreen fr={s.franchises[Number(arg)]!} /> : <Lost />;
    case 'finances': return <StudioScreen tab="cash" />;
    case 'settings': return <SettingsScreen />;
    case 'help': return <Help />;
    default: return <StudioScreen tab={arg} sub={sub} />;
  }
}
const Lost = () => (
  <div className="stack"><h1>Not in this world</h1><p className="dim">That page does not exist in the game you have open.</p><a className="link" href={href('studio')}>Back to the studio</a></div>
);

function When() {
  const { s } = useGame();
  const c = player(s).cash;
  return <div className="when"><div className={cx('strong num', c < 0 && 'bad')}>{usd(c)} <span className="small dim">{freeText(s, true)}</span></div><div className="small dim clip">{date(s, s.week)}</div></div>;
}
function Needs({ onOpen }: { onOpen: () => void }) {
  const { s } = useGame();
  const d = s.decisions.length;
  const w = waitingFilms(s).length;
  if (d) return <button type="button" className="needs" data-tour="needs" onClick={onOpen}><Icon name="alert" size={16} />{d} decision{d === 1 ? '' : 's'}<span className="tail"> waiting</span></button>;
  if (w) return <a className="needs" style={{ color: 'var(--accent)' }} href={href('projects')}>{w} film{w === 1 ? '' : 's'} need{w === 1 ? 's' : ''} you</a>;
  return <span className="small dimmer">Nothing waiting</span>;
}
function Advance({ onAsk }: { onAsk: () => void }) {
  const { s } = useGame();
  const [menu, setMenu] = useState(false);
  if (s.gameOver) return null;
  // An open question is answered before time moves, unless the player insists.
  const run = (go: () => void) => () => {
    setMenu(false);
    if (s.decisions.some((d) => d.expires <= s.week)) onAsk();
    else go();
  };
  const mine = myFilms(s);
  const moving = mine.filter((f) => !nextStep(s, f).mine);
  const stuck = waitingFilms(s);
  const jump = (goal: Goal) => run(() => advance(goal));
  return (
    <>
      <div className="advance" data-tour="advance">
        <button type="button" onClick={jump({ kind: 'weeks', n: 1 })}><Icon name="next" size={18} />Next week</button>
        <button type="button" aria-label="More ways to advance" aria-haspopup="dialog" onClick={() => setMenu(true)}><Icon name="up" size={18} /></button>
      </div>
      {menu && (
        <Sheet title="Advance time" onClose={() => setMenu(false)}>
          <div className="stack s20">
            <div className="panel rows">
              <Choice title="Four weeks" note={`To ${dateShort(s, s.week + 4)}`} onClick={jump({ kind: 'weeks', n: 4 })} />
              <Choice title="Thirteen weeks" note={`To ${dateShort(s, s.week + 13)}`} onClick={jump({ kind: 'weeks', n: 13 })} />
              <Choice title="Until something happens" note="Stops at news about your films, such as a finished script, reviews or an opening" onClick={jump({ kind: 'news' })} />
              <Choice title="Until I have to decide" note="Skips routine news. Stops for decisions, offers and money trouble" onClick={jump({ kind: 'decision' })} />
            </div>
            {moving.length > 0 && (
              <Section title="Until a film moves on">
                <div className="panel rows">
                  {moving.map((f) => <Choice key={f.id} title={f.stage === 'scheduled' ? `Until ${f.title} opens` : `${f.title}: next stage`} note={nextStep(s, f).title === STAGE_LABEL[f.stage] ? nextStep(s, f).detail : `${nextStep(s, f).title}. ${nextStep(s, f).detail}`} onClick={jump(f.stage === 'scheduled' ? { kind: 'opening', filmId: f.id } : { kind: 'milestone', filmId: f.id })} />)}
                </div>
              </Section>
            )}
            <ToDate onGo={(week) => jump({ kind: 'date', week })()} />
            <p className="small dim">Every jump stops early for a decision, a distribution offer or money trouble.{stuck.length > 0 && ` Not moving without you: ${stuck.map((f) => `${f.title} (${nextStep(s, f).title.toLowerCase()})`).join(', ')}.`}</p>
          </div>
        </Sheet>
      )}
    </>
  );
}
function ToDate({ onGo }: { onGo: (week: number) => void }) {
  const { s } = useGame();
  const [week, setWeek] = useState(s.week + 26);
  return (
    <Section title="Until a date">
      <div className="row">
        <div className="grow"><Select label="Date" hideLabel value={week} onChange={setWeek} options={Array.from({ length: 103 }, (_, i) => s.week + 2 + i).map((w) => ({ id: w, label: date(s, w) }))} /></div>
        <Button onClick={() => onGo(week)}>Go</Button>
      </div>
    </Section>
  );
}
const Choice = ({ title, note, onClick }: { title: string; note: string; onClick: () => void }) => (
  <button type="button" className="item" onClick={onClick}><span className="grow"><span className="strong" style={{ display: 'block' }}>{title}</span><span className="small dim">{note}</span></span><Icon name="right" size={18} /></button>
);
