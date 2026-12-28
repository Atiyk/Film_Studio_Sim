import { useMemo, useState } from 'react';
import { COUNTRIES } from '../../engine/config/countries';
import { fridayLabel, HOLIDAYS, SEASON_DEMAND, weekOfYear } from '../../engine/config/calendar';
import { activeFilms, sum } from '../../engine/core';
import { reportedBudget } from '../../engine/insight/market';
import { nextDates, SHOWS, showName } from '../../engine/systems/awards';
import { expectedShare, releasedBy, shareTable } from '../../engine/systems/shares';
import type { Film, GameState, NewsKind, Studio } from '../../engine/types';
import { Columns, LineChart } from '../components/charts';
import { Empty, More, Section, Segmented, Select, SubTabs, Table, type Column } from '../components/ui';
import { dateShort, num, pct, usd, yearAt, yearOf, yearShort, yearText } from '../format';
import { FilmLink, genreName, isOut, Mark, StudioLink, worldwide } from '../lib';
import { href, swap } from '../router';
import { useGame } from '../store';
import { AwardsTable } from './Awards';
import { Deals } from './industry/Deals';
import { Market } from './industry/Market';
import { Records } from './industry/Records';
import { NewsList } from './Studio';

const TABS = [{ id: 'news', label: 'News' }, { id: 'boxoffice', label: 'Box office' }, { id: 'calendar', label: 'Calendar' }, { id: 'market', label: 'Market' }, { id: 'deals', label: 'Deals' }, { id: 'records', label: 'Records' }, { id: 'studios', label: 'Studios' }, { id: 'awards', label: 'Awards' }];
export function Industry({ tab, sub }: { tab: string; sub: string }) {
  const at = TABS.some((t) => t.id === tab) ? tab : 'news';
  return (
    <>
      <header className="pagehead"><h1 className="grow">Industry</h1></header>
      <SubTabs label="Industry" value={at} tabs={TABS} onChange={(t) => swap('industry', t)} />
      {at === 'news' && <News />}
      {at === 'boxoffice' && <BoxOffice sub={sub} />}
      {at === 'calendar' && <Calendar />}
      {at === 'market' && <Market sub={sub} />}
      {at === 'deals' && <Deals />}
      {at === 'records' && <Records sub={sub} />}
      {at === 'studios' && <Studios />}
      {at === 'awards' && <Awards />}
    </>
  );
}
const NEWS: { id: string; label: string; kinds: NewsKind[] | null }[] = [
  { id: 'all', label: 'Everything', kinds: null }, { id: 'films', label: 'Hits and misses', kinds: ['hit', 'flop', 'record'] }, { id: 'releases', label: 'Release dates', kinds: ['release', 'delay'] }, { id: 'people', label: 'People', kinds: ['breakout', 'career', 'trouble', 'deal'] }, { id: 'trends', label: 'Trends', kinds: ['trend'] }, { id: 'business', label: 'Business', kinds: ['distress', 'studio', 'franchise', 'award'] },
];
function News() {
  const { s } = useGame();
  const [kind, setKind] = useState('all');
  const [n, setN] = useState(30);
  const kinds = NEWS.find((x) => x.id === kind)!.kinds;
  const list = s.news.filter((x) => !kinds || kinds.includes(x.kind)).reverse();
  return (
    <div className="stack">
      <div className="chips" role="group" aria-label="Kind of news">{NEWS.map((x) => <button key={x.id} type="button" className="chip" aria-pressed={x.id === kind} onClick={() => { setKind(x.id); setN(30); }}>{x.label}</button>)}</div>
      <NewsList items={list.slice(0, n)} />
      {list.length > n && <More left={list.length - n} onClick={() => setN(n + 40)} />}
    </div>
  );
}

// ---------------------------------------------------------------- Box Office Monitor

const CHARTS = [{ id: 'week', label: 'This week' }, { id: 'daily', label: 'Daily' }, { id: 'year', label: 'By year' }, { id: 'share', label: 'Market share' }];
const titleCol = (s: GameState): Column<Film> => ({ id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{s.studios[f.studioId]!.name}</div></> });
const money = (id: string, label: string, get: (f: Film) => number, hide = false): Column<Film> => ({ id, label, key: get, show: (f) => (get(f) ? usd(get(f)) : ''), hide });
function BoxOffice({ sub }: { sub: string }) {
  const at = CHARTS.some((c) => c.id === sub) ? sub : 'week';
  return (
    <div className="stack">
      <div className="chips" role="group" aria-label="Chart">{CHARTS.map((c) => <button key={c.id} type="button" className="chip" aria-pressed={c.id === at} onClick={() => swap('industry', 'boxoffice', c.id)}>{c.label}</button>)}</div>
      {at === 'week' && <ThisWeek />}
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
            titleCol(s), { id: 'g', label: 'Week', key: (f) => val(f), show: (f) => usd(val(f)) },
            { id: 'c', label: 'Change', key: (f) => (f.release!.weeks.length > 1 && val(f, 2) ? val(f) / val(f, 2) - 1 : 9), show: (f) => (f.release!.weeks.length > 1 && val(f, 2) ? <span className={val(f) > val(f, 2) ? 'good' : undefined}>{val(f) > val(f, 2) ? '+' : ''}{pct(val(f) / val(f, 2) - 1)}</span> : <span className="tag accent">New</span>) },
            { id: 's', label: 'Screens', key: scr, show: (f) => num(scr(f)) }, { id: 'n', label: 'Week no.', hide: true, key: (f) => f.release!.weeks.length, show: (f) => f.release!.weeks.length }, { id: 'a', label: 'Total', key: (f) => pick(f.gross), show: (f) => usd(pick(f.gross)) },
          ]} /> : <Empty title="No films in this market" />}
        </div>
      </Section>
      {h.length > 8 && <Section title="The past year"><div className="panel pad"><LineChart label="Total weekly gross" show={usd} labels={h.map((x) => fridayLabel(x.week))} series={[{ name: 'Weekly total', color: 'var(--c0)', points: h.map((x) => pick(x.gross)) }]} /></div></Section>}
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
      <p className="small dim">Each film counts once, for the company that released it at home, whoever made it.</p>
    </div>
  );
}

// ---------------------------------------------------------------- calendar

function Calendar() {
  const { s } = useGame();
  const [n, setN] = useState(16);
  const honours = nextDates(s.week);
  const byWeek = new Map<number, Film[]>();
  for (const f of activeFilms(s)) if (f.release && f.release.week >= s.week && f.stage === 'scheduled') byWeek.set(f.release.week, [...(byWeek.get(f.release.week) ?? []), f]);
  const plans = activeFilms(s).filter((f) => f.studioId === s.playerId && f.release && f.stage === 'finished');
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
                {list.map((f) => <div key={f.id} className="row between"><span className="clip"><FilmLink f={f} /> <span className="small dim">{genreName(f)}</span></span><span className="row s6 small dim nowrap"><span className="hide-s">{distName(s, f)}</span><Mark st={s.studios[f.studioId]!} size={18} /></span></div>)}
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
function Studios() {
  const { s } = useGame();
  const year = s.years.findLast((y) => sum(Object.values(y.studioGross)) > 0);
  const open = Object.values(s.studios).filter((x) => x.closed === null);
  const gone = Object.values(s.studios).filter((x) => x.closed !== null);
  const g = (st: Studio) => year?.studioGross[st.id] ?? 0;
  return (
    <div className="stack s28">
      <div className="panel">
        <Table label="Studios" rows={open} sort="g" id={(x) => x.id} me={(x) => x.isPlayer} go={(x) => (x.isPlayer ? href('studio') : href('rival', x.id))} columns={[
          { id: 'n', label: 'Studio', left: true, main: true, show: (x) => <span className="row"><Mark st={x} size={26} /><span className="strong"><StudioLink st={x} /></span></span> },
          { id: 'g', label: year ? `Gross, ${yearText(year.year)}` : 'Gross', key: g, show: (x) => (g(x) ? usd(g(x)) : '') },
          { id: 'c', label: 'Commercial', key: (x) => x.commercial, show: (x) => Math.round(x.commercial) }, { id: 'r', label: 'Films a year', hide: true, show: (x) => (x.ai ? `${x.ai.releases[0]} to ${x.ai.releases[1]}` : '-') }, { id: 'p', label: 'Prestige', key: (x) => x.prestige, show: (x) => Math.round(x.prestige) }, { id: 'f', label: 'Founded', hide: true, key: (x) => x.founded, show: (x) => yearAt(s, x.founded) },
        ]} />
      </div>
      {gone.length > 0 && <Section title="No longer with us"><div className="panel rows">{gone.map((x) => <a key={x.id} className="item" href={href('rival', x.id)}><Mark st={x} /><span className="grow">{x.name}</span><span className="small dim">Closed {yearAt(s, x.closed!)}</span></a>)}</div></Section>}
    </div>
  );
}
function Awards() {
  const { s } = useGame();
  const [i, setI] = useState(-1);
  const rec = s.awards[i] ?? s.awards[s.awards.length - 1];
  const dates = nextDates(s.week);
  return (
    <div className="two">
      {rec ? (
        <Section title={`${showName(rec.show)}, films of ${yearText(rec.year)}`} action={<div style={{ width: 210 }}><Select label="Ceremony" hideLabel value={s.awards.indexOf(rec)} onChange={setI} options={s.awards.map((a, k) => ({ id: k, label: `${a.show === 'lanterns' ? 'Lanterns' : SHOWS[a.show].short}, ${yearText(a.year)}` })).reverse()} /></div>}>
          <AwardsTable rec={rec} />
        </Section>
      ) : <div className="panel"><Empty title="No ceremony has been held yet">Awards honor the year before, so the first come after a full year of releases.</Empty></div>}
      <Section title="Awards season">
        <div className="panel rows">{dates.map((d) => <div key={d.show + d.what} className="item"><span className="grow"><span className="strong" style={{ display: 'block' }}>{SHOWS[d.show].name}</span><span className="small dim">{d.what === 'nominations' ? 'Nominations' : 'Ceremony'}</span></span><span className="num">{dateShort(s, d.week)}</span></div>)}</div>
        <p className="small dim" style={{ marginTop: 8 }}>The Meridians like films people saw. The Laurels like daring ones. When a film of yours is in the running you will be asked whether to campaign.</p>
      </Section>
    </div>
  );
}
