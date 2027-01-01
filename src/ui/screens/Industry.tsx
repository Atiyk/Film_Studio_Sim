import { useMemo, useState } from 'react';
import { COUNTRIES } from '../../engine/config/countries';
import { fridayLabel, HOLIDAYS, SEASON_DEMAND, weekOfYear } from '../../engine/config/calendar';
import { activeFilms, sum } from '../../engine/core';
import { reportedBudget } from '../../engine/insight/market';
import { nextDates, SHOWS } from '../../engine/systems/awards';
import { clashes, DATE_WINDOW, isTentpole } from '../../engine/systems/distribution';
import { expectedShare, releasedBy, shareTable } from '../../engine/systems/shares';
import type { Film, GameState, Studio } from '../../engine/types';
import { Columns, LineChart } from '../components/charts';
import { cx, Empty, More, Section, Segmented, Select, SubTabs, Table, type Column } from '../components/ui';
import { dateShort, num, pct, shift, usd, yearAt, yearOf, yearShort, yearText } from '../format';
import { type AtHome, atHome } from '../../engine/insight/athome';
import { DIGITAL_BUYERS } from '../../engine/config/digital';
import { FilmLink, genreName, isOut, Mark, StudioLink, worldwide } from '../lib';
import { href, swap } from '../router';
import { useGame } from '../store';
import { identityOf } from '../../engine/systems/brand';
import { Market } from './industry/Market';
import { YearbookScreen } from './industry/Yearbook';
import { AwardsRace, Anticipated, Recap, Trending } from './industry/Trades';
import { Rankings } from './industry/Rankings';
import { News } from './industry/FrontPage';
import { Awards } from './Awards';
import { predictions } from '../../engine/insight/trades';

const TABS = [{ id: 'news', label: 'News' }, { id: 'boxoffice', label: 'Box office' }, { id: 'calendar', label: 'Calendar' }, { id: 'market', label: 'Market research' }, { id: 'rankings', label: 'Rankings' }, { id: 'awards', label: 'Awards' }, { id: 'studios', label: 'Studios' }, { id: 'yearbook', label: 'Yearbook' }];
export function Industry({ tab, sub }: { tab: string; sub: string }) {
  const at = TABS.some((t) => t.id === tab) ? tab : 'news';
  return (
    <>
      <header className="pagehead"><h1 className="grow">Industry</h1></header>
      <SubTabs label="Industry" value={at} tabs={TABS} onChange={(t) => swap('industry', t)} />
      {at === 'news' && <News />}
      {at === 'boxoffice' && <BoxOffice sub={sub} />}
      {at === 'calendar' && <CalendarTab sub={sub} />}
      {at === 'market' && <Market sub={sub} />}
      {at === 'rankings' && <Rankings sub={sub} />}
      {at === 'awards' && <AwardsTab sub={sub} />}
      {at === 'studios' && <Studios />}
      {at === 'yearbook' && <YearbookScreen sub={sub} />}
    </>
  );
}
/** The race while there is one to follow, and every ceremony that has been held. */
function AwardsTab({ sub }: { sub: string }) {
  const { s } = useGame();
  const at = sub === 'race' || sub === 'ceremonies' ? sub : predictions(s) || !s.awards.length ? 'race' : 'ceremonies';
  return (
    <div className="stack">
      <div className="chips" role="group" aria-label="Awards view">{[{ id: 'race', label: 'The race' }, { id: 'ceremonies', label: 'Ceremonies' }].map((c) => <button key={c.id} type="button" className="chip" aria-pressed={c.id === at} onClick={() => swap('industry', 'awards', c.id)}>{c.label}</button>)}</div>
      {at === 'race' ? <AwardsRace /> : <Awards />}
    </div>
  );
}
// ---------------------------------------------------------------- Box Office Monitor

const CHARTS = [{ id: 'week', label: 'This week' }, { id: 'recap', label: 'Recap' }, { id: 'trending', label: 'Trending' }, { id: 'home', label: 'At home' }, { id: 'daily', label: 'Daily' }, { id: 'year', label: 'By year' }, { id: 'share', label: 'Market share' }];
const titleCol = (s: GameState): Column<Film> => ({ id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{s.studios[f.studioId]!.name}</div></> });
const money = (id: string, label: string, get: (f: Film) => number, hide = false): Column<Film> => ({ id, label, key: get, show: (f) => (get(f) ? usd(get(f)) : ''), hide });
function BoxOffice({ sub }: { sub: string }) {
  const at = CHARTS.some((c) => c.id === sub) ? sub : 'week';
  return (
    <div className="stack">
      <div className="chips" role="group" aria-label="Chart">{CHARTS.map((c) => <button key={c.id} type="button" className="chip" aria-pressed={c.id === at} onClick={() => swap('industry', 'boxoffice', c.id)}>{c.label}</button>)}</div>
      {at === 'week' && <ThisWeek />}
      {at === 'recap' && <Recap />}
      {at === 'trending' && <Trending />}
      {at === 'home' && <Home />}
      {at === 'daily' && <Daily />}
      {at === 'year' && <ByYear />}
      {at === 'share' && <Share />}
    </div>
  );
}
const lastWeek = (f: Film) => f.release?.weeks[f.release.weeks.length - 1];
function ThisWeek() {
  const { s } = useGame();
  const [where, setWhere] = useState<'ww' | 'dom' | 'int'>('dom');
  const val = (f: Film, k = 1) => { const w = f.release!.weeks[f.release!.weeks.length - k]; return w ? (where === 'ww' ? sum(w.gross) : where === 'dom' ? w.gross[0]! : sum(w.gross) - w.gross[0]!) : 0; };
  const scr = (f: Film) => { const w = lastWeek(f)!; return where === 'ww' ? sum(w.screens) : where === 'dom' ? w.screens[0]! : sum(w.screens) - w.screens[0]!; };
  const films = activeFilms(s).filter((f) => lastWeek(f)?.week === s.week - 1 && val(f) > 0);
  const most = Math.max(1, ...films.map((f) => val(f)));
  const h = s.market.totalHistory.slice(-52);
  const pick = (g: readonly number[]) => (where === 'ww' ? sum(g) : where === 'dom' ? g[0]! : sum(g) - g[0]!);
  const total = h.length ? pick(h[h.length - 1]!.gross) : 0;
  if (!h.some((x) => sum(x.gross) > 0)) return <Empty title="Nobody has opened a film yet">The first charts arrive once films reach theatres. The calendar shows what is on the way.</Empty>;
  return (
    <div className="stack s20">
      <Segmented label="Market" value={where} onChange={setWhere} options={[{ id: 'dom', label: 'Domestic' }, { id: 'int', label: 'International' }, { id: 'ww', label: 'Worldwide' }]} />
      <Section title={`Week of ${dateShort(s, s.week - 1)}`} action={<span className="dim small num">{usd(total)} in total</span>}>
        <div className="panel">
          {films.length ? <Table key={where} label="Weekly chart" rank rows={films} sort="g" id={(f) => f.id} me={(f) => f.studioId === s.playerId} columns={[
            { ...titleCol(s), show: (f) => <><FilmLink f={f} /><div className="small dim">{s.studios[f.studioId]!.name}</div><span className={cx('hbar chartbar', f.studioId === s.playerId && 'mine')} aria-hidden="true"><i style={{ width: `${(val(f) / most) * 100}%` }} /></span></> }, { id: 'g', label: 'Week', key: (f) => val(f), show: (f) => usd(val(f)) },
            { id: 'c', label: 'Change', key: (f) => (f.release!.weeks.length > 1 && val(f, 2) ? val(f) / val(f, 2) - 1 : 9), show: (f) => (f.release!.weeks.length > 1 && val(f, 2) ? <span className={val(f) > val(f, 2) ? 'good' : undefined}>{shift(val(f), val(f, 2))}</span> : <span className="tag accent">New</span>) },
            { id: 's', label: 'Screens', key: scr, show: (f) => num(scr(f)) }, { id: 'n', label: 'Week no.', hide: true, key: (f) => f.release!.weeks.length, show: (f) => f.release!.weeks.length }, { id: 'a', label: 'Total', key: (f) => pick(f.gross), show: (f) => usd(pick(f.gross)) },
          ]} /> : <Empty title="No films in this market" />}
        </div>
      </Section>
      {h.length > 8 && <Section title="The past year"><div className="panel pad"><LineChart label="Total weekly gross" show={usd} labels={h.map((x) => fridayLabel(x.week))} series={[{ name: 'Weekly total', color: 'var(--c0)', points: h.map((x) => pick(x.gross)) }]} /></div></Section>}
    </div>
  );
}
/** What people are talking about at home. No service says how many watched, so this counts the votes they leave. */
function Home() {
  const { s, v } = useGame();
  const list = useMemo(() => atHome(s), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const [way, setWay] = useState<'all' | AtHome['way']>('all');
  const rows = list.filter((x) => way === 'all' || x.way === way);
  return (
    <div className="stack s20">
      <Segmented label="Films" value={way} onChange={setWay} options={[{ id: 'all', label: 'All at home' }, { id: 'premiere', label: 'Straight to digital' }, { id: 'theatres', label: 'After theatres' }]} />
      <Section title="Most voted on at home, past four weeks">
        <p className="small dim" style={{ marginBottom: 10 }}>Ranked by new FilmIndex votes since {dateShort(s, s.week - 4)}. Digital services do not say how many people watched, so nobody outside them knows.</p>
        <div className="panel">
          {rows.length ? <Table key={way} label="Most voted on at home" rank rows={rows} sort="n" step={20} id={(x) => x.f.id} me={(x) => x.f.studioId === s.playerId} columns={[
            { id: 't', label: 'Film', left: true, main: true, show: (x) => <><FilmLink f={x.f} /><div className="small dim">{s.studios[x.f.studioId]!.name}. {x.way === 'premiere' ? 'Straight to digital' : 'After theatres'}{x.f.window && x.f.window.until > s.week ? `, on ${DIGITAL_BUYERS[x.f.window.buyer]!.name}` : ''}</div></> },
            { id: 'n', label: 'New votes', key: (x) => x.fresh, show: (x) => num(x.fresh) },
            { id: 'a', label: 'FilmIndex', key: (x) => x.f.reception!.audience, show: (x) => x.f.reception!.audience.toFixed(1) },
            { id: 'w', label: 'Came home', hide: true, key: (x) => x.from, show: (x) => <>{dateShort(s, x.from)}{x.weeks < 4 && <div className="small dim">{x.weeks === 1 ? 'First week' : `${x.weeks} weeks so far`}</div>}</> },
            { id: 'v', label: 'All votes', hide: true, key: (x) => x.f.reception!.votes, show: (x) => num(x.f.reception!.votes) },
          ]} /> : <Empty title="Nothing new at home">{way === 'theatres' ? 'Films arrive here some weeks after they leave theatres.' : way === 'all' ? 'No film at home has drawn new votes in the past four weeks.' : 'No film sold straight to a service has drawn new votes in the past four weeks.'}</Empty>}
        </div>
      </Section>
    </div>
  );
}
function Daily() {
  const { s } = useGame();
  const films = activeFilms(s).filter((f) => lastWeek(f)?.week === s.week - 1 && (f.release!.daily.length ?? 0) >= 7);
  const day = (f: Film, d: number) => f.release!.daily[f.release!.daily.length - 7 + d] ?? 0;
  return (
    <Section title={`Domestic, day by day, week of ${dateShort(s, s.week - 1)}`}>
      <div className="panel">
        {films.length ? <Table label="Daily chart" rank rows={films} sort="d0" id={(f) => f.id} me={(f) => f.studioId === s.playerId} columns={[titleCol(s), ...['Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'].map((d, i) => money(`d${i}`, d, (f) => day(f, i)))]} /> : <Empty title="No films in theatres" />}
      </div>
    </Section>
  );
}
function ByYear() {
  const { s, v } = useGame();
  const years = [...new Set([...s.years.map((y) => y.year), yearOf(s, s.week)])].sort((a, b) => b - a);
  const [year, setYear] = useState(years[0] ?? yearOf(s, s.week));
  const y = s.years.find((x) => x.year === year);
  const films = useMemo(() => Object.values(s.films).filter((f) => f.release && isOut(f) && yearOf(s, f.release.week) === year), [s, v, year]); // eslint-disable-line react-hooks/exhaustive-deps
  const span = s.years.slice(-15);
  return (
    <div className="stack s20">
      <div style={{ maxWidth: 200 }}><Select label="Year" value={year} onChange={setYear} options={years.map((x) => ({ id: x, label: yearText(x) }))} /></div>
      {y && <p className="dim">{num(y.films)} films opened. {usd(y.gross[0]!)} domestic and {usd(sum(y.gross) - y.gross[0]!)} international.</p>}
      <div className="panel"><Table label="Films of the year" rank rows={films} sort="w" step={30} id={(f) => f.id} me={(f) => f.studioId === s.playerId} columns={[titleCol(s), money('w', 'Worldwide', worldwide), money('d', 'Domestic', (f) => f.gross[0]!), money('i', 'International', (f) => worldwide(f) - f.gross[0]!, true), { id: 'g', label: 'Genre', hide: true, left: true, show: (f) => genreName(f) }]} /></div>
      {span.length > 1 && <Section title="Year on year"><div className="panel pad"><Columns label="Annual gross" show={usd} labels={span.map((x) => yearShort(x.year))} series={[{ name: 'Domestic', color: 'var(--c0)', points: span.map((x) => x.gross[0]!) }, { name: 'International', color: 'var(--c1)', points: span.map((x) => sum(x.gross) - x.gross[0]!) }]} /></div></Section>}
    </div>
  );
}
/** Domestic market share by the company that put each film in theatres. Until there are results, what the trade expects. */
function Share() {
  const [lens, setLens] = useState<'released' | 'made'>('released');
  return (
    <div className="stack">
      <div className="narrow"><Segmented label="Count films by" value={lens} onChange={setLens} options={[{ id: 'released', label: 'Who released it' }, { id: 'made', label: 'Who made it' }]} /></div>
      {lens === 'released' ? <Released /> : <Made />}
    </div>
  );
}
/** The same tickets credited to the studio that produced each film. A small company's hit shows up here even when a major released it. */
function Made() {
  const { s, v } = useGame();
  const years = s.years.filter((y) => sum(Object.values(y.distGross)) > 0).map((y) => y.year).reverse();
  const [year, setYear] = useState(0);
  const rows = useMemo(() => {
    const by = new Map<number, { gross: number; films: number; best: Film }>();
    for (const f of Object.values(s.films)) {
      if (!f.release || !isOut(f) || f.gross[0] <= 0 || (year && yearOf(s, f.release.week) !== year)) continue;
      const x = by.get(f.studioId) ?? { gross: 0, films: 0, best: f };
      by.set(f.studioId, { gross: x.gross + f.gross[0], films: x.films + 1, best: f.gross[0] > x.best.gross[0] ? f : x.best });
    }
    const all = sum([...by.values()].map((x) => x.gross)) || 1;
    return [...by].map(([id, x]) => ({ st: s.studios[id]!, share: x.gross / all, ...x }));
  }, [s, v, year]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!rows.length) return <div className="panel"><Empty title="Nobody has opened a film yet" /></div>;
  return (
    <div className="stack">
      <div style={{ maxWidth: 200 }}><Select label="Year" value={year} onChange={setYear} options={[{ id: 0, label: 'Since Year 1' }, ...years.map((x) => ({ id: x, label: yearText(x) }))]} /></div>
      <div className="panel"><Table label="Domestic gross by producer" rank sort="s" rows={rows} id={(x) => x.st.id} me={(x) => x.st.isPlayer} go={(x) => (x.st.isPlayer ? href('studio') : href('rival', x.st.id))} columns={[
        { id: 'n', label: 'Studio', left: true, main: true, show: (x) => <span className="row"><Mark st={x.st} size={24} /><StudioLink st={x.st} /></span> },
        { id: 's', label: 'Share', key: (x) => x.share, show: (x) => <b>{pct(x.share, 1)}</b> },
        { id: 'g', label: 'Domestic gross', key: (x) => x.gross, show: (x) => usd(x.gross) },
        { id: 'f', label: 'Films', key: (x) => x.films, show: (x) => x.films },
        { id: 'b', label: 'Biggest', hide: true, left: true, show: (x) => <FilmLink f={x.best} /> },
      ]} /></div>
      <p className="small dim">Production share: each film counts for the studio that made it, by the year it opened.</p>
    </div>
  );
}
function Released() {
  const { s } = useGame();
  const years = s.years.filter((y) => sum(Object.values(y.distGross)) > 0).map((y) => y.year).reverse();
  const [year, setYear] = useState(0);
  const rows = years.length ? shareTable(s, year ? [year] : years) : Object.values(s.studios).filter((x) => (x.ai?.share ?? 0) >= 2).map((x) => ({ key: x.distributorId ?? x.id, name: x.name, studioId: x.id as number | null, gross: 0, films: 0, share: expectedShare(s, x.id) ?? 0, expected: expectedShare(s, x.id) })).sort((a, b) => b.share - a.share);
  // Everyone too small for a line of their own, so that the column adds up.
  if (!years.length) rows.push({ key: -1, name: 'All other companies', studioId: null, gross: 0, films: 0, share: 1 - sum(rows.map((x) => x.share)), expected: null });
  return (
    <div className="stack">
      {years.length > 0 ? <div style={{ maxWidth: 200 }}><Select label="Year" value={year} onChange={setYear} options={[{ id: 0, label: 'Since Year 1' }, ...years.map((x) => ({ id: x, label: yearText(x) }))]} /></div> : <Empty title="Nobody has opened a film yet">These are the shares the trade expects in the first year. Real ones replace them as soon as tickets are sold.</Empty>}
      <div className="panel"><Table label="Domestic market share" rank sort="s" rows={rows} id={(x) => x.key} me={(x) => x.studioId === s.playerId} columns={[
        { id: 'n', label: 'Distributor', left: true, main: true, show: (x) => <span className="row">{x.studioId !== null && <Mark st={s.studios[x.studioId]!} size={24} />}{x.studioId !== null ? <StudioLink st={s.studios[x.studioId]!} /> : <span>{x.name}</span>}</span> },
        { id: 's', label: years.length ? 'Share' : 'Expected share', key: (x) => x.share, show: (x) => <b>{pct(x.share, 1)}</b> },
        ...(years.length ? [{ id: 'g', label: 'Domestic gross', key: (x: (typeof rows)[number]) => x.gross, show: (x: (typeof rows)[number]) => usd(x.gross) }, { id: 'f', label: 'Films', key: (x: (typeof rows)[number]) => x.films, show: (x: (typeof rows)[number]) => x.films }, { id: 'e', label: 'Expected at the start', hide: true, key: (x: (typeof rows)[number]) => x.expected ?? 0, show: (x: (typeof rows)[number]) => (x.expected ? pct(x.expected, 1) : '-') }] : []),
      ]} /></div>
      <p className="small dim">Distribution share: each film counts once, for the company that released it at home, whoever made it.</p>
    </div>
  );
}

// ---------------------------------------------------------------- calendar

function CalendarTab({ sub }: { sub: string }) {
  const at = sub === 'anticipated' ? sub : 'dates';
  return (
    <div className="stack">
      <div className="chips" role="group" aria-label="Calendar view">{[{ id: 'dates', label: 'Release dates' }, { id: 'anticipated', label: 'Most anticipated' }].map((c) => <button key={c.id} type="button" className="chip" aria-pressed={c.id === at} onClick={() => swap('industry', 'calendar', c.id === 'dates' ? '' : c.id)}>{c.label}</button>)}</div>
      {at === 'dates' ? <Calendar /> : <Anticipated />}
    </div>
  );
}
function Calendar() {
  const { s } = useGame();
  const [n, setN] = useState(16);
  const honours = nextDates(s.week);
  const byWeek = new Map<number, Film[]>();
  for (const f of activeFilms(s)) if (f.release && f.release.week >= s.week && f.stage === 'scheduled') byWeek.set(f.release.week, [...(byWeek.get(f.release.week) ?? []), f]);
  const plans = activeFilms(s).filter((f) => f.studioId === s.playerId && f.release && f.stage === 'finished');
  // Your own dated films, and rivals after the same people close enough to matter.
  const mine = activeFilms(s).filter((f) => f.studioId === s.playerId && f.release && f.release.week >= s.week && f.stage !== 'released');
  const near = (f: Film, w: number) => (f.studioId === s.playerId ? undefined : mine.find((m) => Math.abs(m.release!.week - w) <= DATE_WINDOW && clashes(s, m, f)));
  return (
    <div className="stack">
      <p className="small dim">Announced openings. Dates move, and most films are dated only a few months ahead.</p>
      <div className="panel">
        {Array.from({ length: n }, (_, i) => s.week + i).map((w) => {
          const woy = weekOfYear(w);
          const list = (byWeek.get(w) ?? []).sort((a, b) => reportedBudget(s, b) - reportedBudget(s, a));
          const d = SEASON_DEMAND[woy - 1]!;
          return (
            <div key={w} className="weekrow">
              <div><div className="strong num">{fridayLabel(w)}</div><div className="small dimmer">{d > 1.12 ? 'Busy' : d < 0.92 ? 'Quiet' : 'Average'}</div></div>
              <div className="stack s4">
                {HOLIDAYS[woy] && <div className="small strong warn">{HOLIDAYS[woy]}</div>}
                {COUNTRIES.flatMap((c) => c.holidays.filter((h) => h.from === woy).map((h) => <div key={c.id + h.name} className="small dim">{h.name} in {c.name}</div>))}
                {honours.filter((h) => h.week === w).map((h) => <div key={h.show + h.what} className="small strong">{SHOWS[h.show].name}{h.what === 'nominations' ? ' nominations' : ''}</div>)}
                {list.map((f) => <div key={f.id} className="row between"><span className="clip"><FilmLink f={f} /> <span className="small dim">{genreName(f)}</span>{isTentpole(s, f) && <span className="tag warn" style={{ marginLeft: 6 }}>Tentpole</span>}{near(f, w) && <span className="tag" style={{ marginLeft: 6 }}>Competes with {near(f, w)!.title}</span>}</span><span className="row s6 small dim nowrap"><span className="hide-s">{distName(s, f)}</span><Mark st={s.studios[f.studioId]!} size={18} /></span></div>)}
                {plans.filter((f) => f.release!.week === w).map((f) => <div key={f.id}><FilmLink f={f} /> <span className="tag accent">Your plan</span></div>)}
                {!list.length && <span className="small dimmer">Nothing announced</span>}
              </div>
            </div>
          );
        })}
        {n < 78 && <More left={78 - n} onClick={() => setN(Math.min(78, n + 20))} />}
      </div>
    </div>
  );
}
/** Who made it, and who is releasing it when that is somebody else. */
function distName(s: GameState, f: Film): string {
  const key = releasedBy(s, f);
  const maker = s.studios[f.studioId]!;
  return key === f.studioId || key === maker.distributorId ? maker.name : `${maker.name}, through ${s.distributors[key]?.name ?? 'a distributor'}`;
}
function KnownAs({ st }: { st: Studio }) {
  const { s } = useGame();
  const { main, second } = identityOf(s, st);
  return main ? <>{main}{second && <span className="small dim">, {second.toLowerCase()}</span>}</> : <span className="dimmer">{st.isPlayer ? 'Not known yet' : 'Independent'}</span>;
}
function Studios() {
  const { s } = useGame();
  const now = yearOf(s, s.week);
  const year = s.years.findLast((y) => y.year < now) ?? s.years.findLast((y) => sum(Object.values(y.studioGross)) > 0);
  const count = new Map<number, number>();
  for (const f of Object.values(s.films)) if (f.release && isOut(f) && f.release.week >= s.week - 52) count.set(f.studioId, (count.get(f.studioId) ?? 0) + 1);
  const open = Object.values(s.studios).filter((x) => x.closed === null);
  const gone = Object.values(s.studios).filter((x) => x.closed !== null);
  const g = (st: Studio) => year?.studioGross[st.id] ?? 0;
  return (
    <div className="stack s28">
      <div className="panel">
        <Table label="Studios" rows={open} sort="g" id={(x) => x.id} me={(x) => x.isPlayer} go={(x) => (x.isPlayer ? href('studio') : href('rival', x.id))} columns={[
          { id: 'n', label: 'Studio', left: true, main: true, show: (x) => <span className="row"><Mark st={x} size={26} /><span className="strong"><StudioLink st={x} /></span></span> },
          { id: 'k', label: 'Known as', left: true, hide: true, show: (x) => <KnownAs st={x} /> },
          { id: 'g', label: year ? `Gross, ${yearText(year.year)}` : 'Gross', key: g, show: (x) => (g(x) ? usd(g(x)) : '') },
          { id: 'c', label: 'Commercial', key: (x) => x.commercial, show: (x) => Math.round(x.commercial) }, { id: 'r', label: 'Films, past year', hide: true, key: (x) => count.get(x.id) ?? 0, show: (x) => count.get(x.id) ?? '-' }, { id: 'p', label: 'Prestige', key: (x) => x.prestige, show: (x) => Math.round(x.prestige) }, { id: 'f', label: 'Founded', hide: true, key: (x) => x.founded, show: (x) => yearAt(s, x.founded) },
        ]} />
      </div>
      {gone.length > 0 && <Section title="No longer with us"><div className="panel rows">{gone.map((x) => <a key={x.id} className="item" href={href('rival', x.id)}><Mark st={x} /><span className="grow">{x.name}</span><span className="small dim">Closed {yearAt(s, x.closed!)}</span></a>)}</div></Section>}
    </div>
  );
}
