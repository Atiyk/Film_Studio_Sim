import { useEffect, useMemo, useState } from 'react';
import { blockers, inbox as messages } from '../engine/insight/inbox';
import { player } from '../engine/core';
import { Icon } from './components/Icon';
import { SearchSheet } from './components/Search';
import { Advance } from './components/Advance';
import { useAttention } from './components/Attention';
import { Inbox, unread } from './components/Inbox';
import { Since } from './components/Recap';
import { Tour } from './components/Tour';
import { Wordmark } from './components/Wordmark';
import { balance, freeText } from './components/Purse';
import { cx } from './components/ui';
import { date, usd, weekNo } from './format';
import { Mark, waitingFilms } from './lib';
import { href, useRoute } from './router';
import { Closed, DecisionsSheet } from './screens/Report';
import { forgetHiring } from './hiring';
import { cue } from './sound';
import { ask, dismissToast, openInbox, useApp, useGame } from './store';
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
  const { s, v } = useGame();
  const { digest, career, asking, busy, inbox } = useApp();
  const route = useRoute();
  const [page = 'studio', arg = '', sub = ''] = route;
  const [find, setFind] = useState(false);
  useShortcut(() => setFind(true));
  useEffect(() => forgetHiring(page), [page]);
  // What the last jump brought. It belongs to that week, and is gone once it has been closed or time has moved again.
  const [seen, setSeen] = useState(digest);
  // Somebody who has gone to another page has read it. A question stays until it is answered.
  const [where, setWhere] = useState(page + arg);
  if (where !== page + arg) { setWhere(page + arg); if (!blockers(s).length) setSeen(digest); }
  const fresh = !busy && digest !== null && digest !== seen && digest.to === s.week ? digest : null;
  useEffect(() => {
    if (!digest) return;
    if (digest.stops.some((x) => x.kind === 'release')) cue('opening');
    else if (digest.stops.some((x) => x.kind === 'reviews')) cue('reviews');
  }, [digest]);
  const st = player(s);
  const f = page === 'film' ? s.films[Number(arg)] : undefined;
  const tab = page === 'film' ? (f?.studioId === s.playerId && f.stage !== 'library' ? 'projects' : 'library') : (TABS.find((t) => t.id === page || t.also.includes(page))?.id ?? 'studio');
  const count = useMemo(() => unread(s, career, messages(s)), [s, v, career, inbox]); // eslint-disable-line react-hooks/exhaustive-deps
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
        <a className="word" href={href('industry')} aria-label={`${TITLE}, trade news`}><Wordmark /></a>
        <a href={href('studio')} className="house">
          <span style={{ minWidth: 0 }}><span className="strong clip" style={{ display: 'block' }}>{st.name}</span><span className={cx('num', st.cash < 0 ? 'bad' : 'dim')}>{balance(s)}</span><span className="small dimmer" style={{ display: 'block' }}>{freeText(s)}</span></span>
          <Mark st={st} size={42} />
        </a>
      </header>
      <div className="deskbar" role="region" aria-label="This week">
        <div>
          <nav aria-label="Main">{nav(TABS)}</nav>
          <button type="button" className="searchbox" onClick={() => setFind(true)}><Icon name="search" size={18} /><span>Search</span><kbd>/</kbd></button>
          <button type="button" className="iconbtn" aria-label={count ? `Inbox, ${count} new` : 'Inbox'} title="Inbox" onClick={() => openInbox('all')}><Icon name="bell" />{count > 0 && <span className="dot" />}</button>
          <div className="when"><div className="strong">{date(s, s.week)}</div><Needs onInbox={() => openInbox('marked')} /></div>
          <Advance />
        </div>
      </div>
      <Tour />
      {fresh && !s.gameOver && <Since digest={fresh} full={!(page === 'studio' && !['cash', 'team', 'identity', 'relationships', 'history'].includes(arg))} onClose={() => setSeen(digest)} />}
      <main className="main" key={page + arg} inert={busy !== null}>
        <Screen page={page} arg={arg} sub={sub} />
      </main>
      <div className="dock">
        <div className="timebar" role="region" aria-label="This week">
          <div className="grow"><When /><Needs onInbox={() => openInbox('marked')} /></div>
          <button type="button" className="iconbtn" aria-label="Search" onClick={() => setFind(true)}><Icon name="search" /></button>
          <button type="button" className="iconbtn" aria-label={count ? `Inbox, ${count} new` : 'Inbox'} onClick={() => openInbox('all')}><Icon name="bell" />{count > 0 && <span className="dot" />}</button>
          <Advance />
        </div>
        <nav className="tabs5" aria-label="Main">
          {nav(TABS, 22)}
        </nav>
      </div>
      {s.gameOver && fresh && <Closed onClose={() => setSeen(digest)} />}
      {asking !== false && !s.gameOver && <DecisionsSheet first={asking} onClose={() => ask(false)} />}
      {find && <SearchSheet onClose={() => setFind(false)} />}
      {inbox && <Inbox only={inbox === 'marked'} onClose={() => openInbox(null)} />}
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
function Needs({ onInbox }: { onInbox: () => void }) {
  const { s } = useGame();
  const list = useAttention();
  const now = list.filter((m) => m.level === 'action').length;
  const soon = list.length - now;
  const w = waitingFilms(s).length;
  if (now) return <button type="button" className="needs" data-tour="needs" onClick={() => ask()}><Icon name="alert" size={16} />Action required{now > 1 && ` (${now})`}</button>;
  if (soon) return <button type="button" className="needs soon" onClick={onInbox}><Icon name="alert" size={16} />{soon} important</button>;
  if (w) return <a className="needs quiet" href={href('projects')}>{w} film{w === 1 ? '' : 's'} need{w === 1 ? 's' : ''} you</a>;
  return <span className="small dimmer">Nothing waiting</span>;
}
