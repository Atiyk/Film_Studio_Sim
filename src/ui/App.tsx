import { useEffect, useState } from 'react';
import type { Goal } from '../engine/advance';
import { player } from '../engine/core';
import { Icon } from './components/Icon';
import { SearchSheet } from './components/Search';
import { Inbox, unread } from './components/Inbox';
import { Button, cx, Section, Select, Sheet } from './components/ui';
import { date, dateShort, STAGE_LABEL, usd, weekNo } from './format';
import { Mark, myFilms, nextStep, waitingFilms } from './lib';
import { href, useRoute } from './router';
import { DecisionsSheet, ReportSheet, worthReporting } from './screens/Report';
import { advance, dismissToast, useApp, useGame } from './store';
import { Start } from './screens/Start';
import { StudioScreen } from './screens/Studio';
import { Finances } from './screens/Finances';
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
  { id: 'finances', label: 'Finances', icon: 'money', also: [] as string[] },
];
/** What fits along the bottom of a phone. The rest is one tap further, under More. */
const PHONE = ['studio', 'projects', 'talent', 'industry'];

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
  const { digest, career } = useApp();
  const route = useRoute();
  const [page = 'studio', arg = '', sub = ''] = route;
  const [ask, setAsk] = useState(false);
  const [find, setFind] = useState(false);
  useShortcut(() => setFind(true));
  const [seen, setSeen] = useState(digest);
  const showReport = digest !== null && digest !== seen && worthReporting(digest);
  const st = player(s);
  const f = page === 'film' ? s.films[Number(arg)] : undefined;
  const tab = page === 'film' ? (f?.studioId === s.playerId && f.stage !== 'library' ? 'projects' : 'library') : (TABS.find((t) => t.id === page || t.also.includes(page))?.id ?? 'studio');
  const [more, setMore] = useState(false);
  const [inbox, setInbox] = useState(false);
  const fresh = unread(s, career);
  const nav = (tabs: typeof TABS, size: number) =>
    tabs.map((t) => (
      <a key={t.id} href={href(t.id)} aria-current={t.id === tab ? 'page' : undefined}>
        <Icon name={t.icon} size={size} />
        {t.label}
      </a>
    ));
  return (
    <div className="shell">
      <aside className="side">
        <a href={href('studio')} className="row">
          <Mark st={st} size={36} />
          <span className="grow"><span className="strong clip" style={{ display: 'block' }}>{st.name}</span><span className={cx('num small', st.cash < 0 ? 'bad' : 'dim')}>{usd(st.cash)}</span></span>
        </a>
        <button type="button" className="searchbox" onClick={() => setFind(true)}><Icon name="search" size={18} /><span className="grow">Search</span><kbd>/</kbd></button>
        <nav aria-label="Main">{nav(TABS, 20)}</nav>
        <button type="button" className="sidebtn" onClick={() => setInbox(true)}><Icon name="bell" size={20} /><span className="grow">Notices</span>{fresh > 0 && <span className="count">{fresh > 99 ? '99+' : fresh}</span>}</button>
        <div className="stack s8" style={{ marginTop: 'auto' }}>
          <When />
          <Needs onOpen={() => setAsk(true)} />
          <Advance onAsk={() => setAsk(true)} />
        </div>
      </aside>
      <main className="main" key={page + arg}>
        <Screen page={page} arg={arg} sub={sub} />
      </main>
      <div className="dock">
        <div className="timebar">
          <div className="grow"><When cash /><Needs onOpen={() => setAsk(true)} /></div>
          <button type="button" className="iconbtn" aria-label={fresh ? `Notices, ${fresh} new` : 'Notices'} onClick={() => setInbox(true)}><Icon name="bell" />{fresh > 0 && <span className="dot" />}</button>
          <Advance onAsk={() => setAsk(true)} />
        </div>
        <nav className="tabs5" aria-label="Main">
          {nav(TABS.filter((t) => PHONE.includes(t.id)), 22)}
          <button type="button" aria-haspopup="dialog" aria-current={PHONE.includes(tab) ? undefined : 'page'} onClick={() => setMore(true)}><Icon name="more" size={22} />More</button>
        </nav>
      </div>
      {showReport && <ReportSheet digest={digest} onClose={() => setSeen(digest)} onDecide={() => { setSeen(digest); setAsk(true); }} />}
      {ask && !showReport && <DecisionsSheet onClose={() => setAsk(false)} />}
      {find && !showReport && <SearchSheet onClose={() => setFind(false)} />}
      {inbox && !showReport && <Inbox onClose={() => setInbox(false)} />}
      {more && (
        <Sheet title="More" onClose={() => setMore(false)}>
          <div className="panel rows">
            {[...TABS.filter((t) => !PHONE.includes(t.id)).map((t) => ({ ...t, note: t.id === 'library' ? 'Films, franchises, rankings and awards' : `${usd(st.cash)} in the bank` })), { id: 'settings', label: 'Settings and saves', icon: 'settings', note: 'Save, export, theme' }, { id: 'help', label: 'How the business works', icon: 'help', note: 'A short guide' }].map((t) => (
              <a key={t.id} className="item" href={href(t.id)} onClick={() => setMore(false)}><Icon name={t.icon} /><span className="grow"><span className="strong" style={{ display: 'block' }}>{t.label}</span><span className="small dim">{t.note}</span></span><Icon name="right" size={18} /></a>
            ))}
            <button type="button" className="item" onClick={() => { setMore(false); setFind(true); }}><Icon name="search" /><span className="grow strong">Search</span></button>
          </div>
        </Sheet>
      )}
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
    case 'library': return <Library tab={arg} sub={sub} />;
    case 'series': return s.franchises[Number(arg)] ? <FranchiseScreen fr={s.franchises[Number(arg)]!} /> : <Lost />;
    case 'finances': return <Finances tab={arg} />;
    case 'settings': return <SettingsScreen />;
    case 'help': return <Help />;
    default: return <StudioScreen tab={arg} />;
  }
}
const Lost = () => (
  <div className="stack"><h1>Not in this world</h1><p className="dim">That page does not exist in the game you have open.</p><a className="link" href={href('studio')}>Back to the studio</a></div>
);

function When({ cash }: { cash?: boolean }) {
  const { s } = useGame();
  const c = player(s).cash;
  return <div className="when"><div className="strong clip">{date(s, s.week)}{cash && <span className={cx('num', c < 0 ? 'bad' : 'dim')}>, {usd(c)}</span>}</div><div className="small dimmer hide-s">Week {weekNo(s.week)} of 52</div></div>;
}
function Needs({ onOpen }: { onOpen: () => void }) {
  const { s } = useGame();
  const d = s.decisions.length;
  const w = waitingFilms(s).length;
  if (d) return <button type="button" className="needs" onClick={onOpen}><Icon name="alert" size={16} />{d} decision{d === 1 ? '' : 's'} waiting</button>;
  if (w) return <a className="needs" style={{ color: 'var(--accent)' }} href={href('projects')}>{w} film{w === 1 ? '' : 's'} need{w === 1 ? 's' : ''} you</a>;
  return <span className="small dimmer">Nothing is waiting</span>;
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
      <div className="advance">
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
