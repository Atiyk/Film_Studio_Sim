import { useMemo, useState } from 'react';
import { GENRE_DEFS, GENRES } from '../../engine/config/genres';
import { fridayLabel, HOLIDAYS, SEASON_DEMAND, weekOfYear, WINDOWS } from '../../engine/config/calendar';
import { REGIONS } from '../../engine/config/regions';
import { THEMES } from '../../engine/config/themes';
import { activeFilms, sum } from '../../engine/core';
import { CEREMONY } from '../../engine/systems/awards';
import type { Film, GameState, NewsKind, Studio } from '../../engine/types';
import { Bars, Columns, LineChart } from '../components/charts';
import { Empty, More, Section, Segmented, Select, SubTabs, Table, type Column } from '../components/ui';
import { dateShort, num, pct, usd, weekNo, yearOf } from '../format';
import { FilmLink, genreName, isOut, Mark, StudioLink, worldwide } from '../lib';
import { href, swap } from '../router';
import { useGame } from '../store';
import { AwardsTable } from './Awards';
import { NewsList } from './Studio';

const TABS = [{ id: 'news', label: 'News' }, { id: 'boxoffice', label: 'Box Office Monitor' }, { id: 'calendar', label: 'Calendar' }, { id: 'market', label: 'Demand' }, { id: 'studios', label: 'Studios' }, { id: 'awards', label: 'Awards' }];
export function Industry({ tab, sub }: { tab: string; sub: string }) {
  const at = TABS.some((t) => t.id === tab) ? tab : 'news';
  return (
    <>
      <header className="pagehead"><h1 className="grow">Industry</h1></header>
      <SubTabs label="Industry" value={at} tabs={TABS} onChange={(t) => swap('industry', t)} />
      {at === 'news' && <News />}
      {at === 'boxoffice' && <BoxOffice sub={sub} />}
      {at === 'calendar' && <Calendar />}
      {at === 'market' && <Demand />}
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

const CHARTS = [{ id: 'week', label: 'This week' }, { id: 'daily', label: 'Daily' }, { id: 'openings', label: 'Biggest openings' }, { id: 'year', label: 'By year' }, { id: 'alltime', label: 'All time' }, { id: 'share', label: 'Studio share' }, { id: 'series', label: 'Series' }, { id: 'rated', label: 'Top rated' }];
const titleCol = (s: GameState): Column<Film> => ({ id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{s.studios[f.studioId]!.name}</div></> });
const money = (id: string, label: string, get: (f: Film) => number, hide = false): Column<Film> => ({ id, label, key: get, show: (f) => (get(f) ? usd(get(f)) : ''), hide });
function BoxOffice({ sub }: { sub: string }) {
  const at = CHARTS.some((c) => c.id === sub) ? sub : 'week';
  return (
    <div className="stack">
      <div className="chips" role="group" aria-label="Chart">{CHARTS.map((c) => <button key={c.id} type="button" className="chip" aria-pressed={c.id === at} onClick={() => swap('industry', 'boxoffice', c.id)}>{c.label}</button>)}</div>
      {at === 'week' && <ThisWeek />}
      {at === 'daily' && <Daily />}
      {(at === 'openings' || at === 'alltime' || at === 'rated') && <AllTime kind={at} />}
      {at === 'year' && <ByYear />}
      {at === 'share' && <Share />}
      {at === 'series' && <SeriesChart />}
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
function AllTime({ kind }: { kind: string }) {
  const { s, v } = useGame();
  const [genre, setGenre] = useState('');
  const [theme, setTheme] = useState('');
  const [by, setBy] = useState<'critics' | 'audience' | 'fans'>('audience');
  const films = useMemo(() => Object.values(s.films).filter((f) => isOut(f) && f.reception && !f.digitalOnly), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = films.filter((f) => (!genre || f.genre === genre || f.genre2 === genre) && (!theme || f.theme === theme || f.theme2 === theme) && (kind !== 'rated' || f.reception!.votes > 200));
  const rate = (f: Film) => f.reception![by];
  const get = kind === 'openings' ? (f: Film) => f.release?.openingWeekend ?? 0 : kind === 'rated' ? rate : worldwide;
  const top = [...list].sort((a, b) => get(b) - get(a) || worldwide(b) - worldwide(a)).slice(0, 200);
  return (
    <div className="stack">
      <div className="fields">
        {kind === 'rated' && <div className="field"><span className="flabel">Platform</span><Segmented label="Platform" value={by} onChange={setBy} options={[{ id: 'audience', label: 'FilmIndex' }, { id: 'critics', label: 'CriticWire' }, { id: 'fans', label: 'Framebook' }]} /></div>}
        <Select label="Genre" value={genre} onChange={setGenre} options={[{ id: '', label: 'All genres' }, ...GENRES.map((g) => ({ id: g as string, label: GENRE_DEFS[g].label }))]} />
        <Select label="Theme" value={theme} onChange={setTheme} options={[{ id: '', label: 'All themes' }, ...THEMES.map((t) => ({ id: t.id as string, label: t.label })).sort((a, b) => a.label.localeCompare(b.label))]} />
      </div>
      <div className="panel">
        {top.length ? <Table key={kind + by} label="Chart" rank rows={top} id={(f) => f.id} me={(f) => f.studioId === s.playerId} columns={[
          titleCol(s), { id: 'y', label: 'Year', show: (f) => (f.release ? yearOf(s, f.release.week) : '') },
          ...(kind === 'openings' ? [money('o', 'Opening weekend', (f) => f.release?.openingWeekend ?? 0)] : []),
          ...(kind === 'rated' ? [{ id: 'r', label: 'Score', show: (f: Film) => <b>{by === 'critics' ? `${rate(f)}%` : rate(f).toFixed(1)}</b> }, { id: 'v', label: 'Votes', hide: true, show: (f: Film) => num(by === 'critics' ? f.reception!.reviews : by === 'fans' ? f.reception!.fanVotes : f.reception!.votes) }] : []),
          { id: 'w', label: 'Worldwide', show: (f) => usd(worldwide(f)) }, ...(kind === 'alltime' ? [{ id: 'd', label: 'Domestic', hide: true, show: (f: Film) => usd(f.gross[0]!) }] : []),
        ]} /> : <Empty title="Nothing matches" />}
      </div>
    </div>
  );
}
function ByYear() {
  const { s, v } = useGame();
  const years = [...new Set(s.years.map((y) => y.year))].reverse();
  const [year, setYear] = useState(years[0] ?? yearOf(s, s.week));
  const y = s.years.find((x) => x.year === year);
  const films = useMemo(() => Object.values(s.films).filter((f) => f.release && isOut(f) && yearOf(s, f.release.week) === year), [s, v, year]); // eslint-disable-line react-hooks/exhaustive-deps
  const span = s.years.slice(-15);
  return (
    <div className="stack s20">
      <div style={{ maxWidth: 200 }}><Select label="Year" value={year} onChange={setYear} options={years.map((x) => ({ id: x, label: String(x) }))} /></div>
      {y && <p className="dim">{num(y.films)} films opened. {usd(y.gross[0]!)} domestic and {usd(sum(y.gross) - y.gross[0]!)} international.</p>}
      <div className="panel"><Table label="Films of the year" rank rows={films} sort="w" step={30} id={(f) => f.id} me={(f) => f.studioId === s.playerId} columns={[titleCol(s), money('w', 'Worldwide', worldwide), money('d', 'Domestic', (f) => f.gross[0]!), money('i', 'International', (f) => worldwide(f) - f.gross[0]!, true), { id: 'g', label: 'Genre', hide: true, left: true, show: (f) => genreName(f) }]} /></div>
      {span.length > 1 && <Section title="Year on year"><div className="panel pad"><Columns label="Annual gross" show={usd} labels={span.map((x) => String(x.year))} series={[{ name: 'Domestic', color: 'var(--c0)', points: span.map((x) => x.gross[0]!) }, { name: 'International', color: 'var(--c1)', points: span.map((x) => sum(x.gross) - x.gross[0]!) }]} /></div></Section>}
    </div>
  );
}
function Share() {
  const { s } = useGame();
  const years = s.years.map((y) => y.year).reverse();
  const [year, setYear] = useState(years[0] ?? 0);
  const y = s.years.find((x) => x.year === year);
  if (!y) return <div className="panel"><Empty title="No results yet" /></div>;
  const total = sum(Object.values(y.studioGross)) || 1;
  const rows = Object.entries(y.studioGross).map(([id, g]) => ({ st: s.studios[Number(id)]!, g })).sort((a, b) => b.g - a.g);
  return (
    <div className="stack">
      <div style={{ maxWidth: 200 }}><Select label="Year" value={year} onChange={setYear} options={years.map((x) => ({ id: x, label: String(x) }))} /></div>
      <div className="panel pad"><Bars show={(x) => pct(x, 1)} items={rows.map(({ st, g }) => ({ key: st.id, label: <StudioLink st={st} />, value: g / total, title: `${st.name}: ${usd(g)}`, color: st.isPlayer ? 'var(--accent)' : 'var(--c0)' }))} /></div>
      <p className="small dim">Share of worldwide gross. Your studio is in the accent color.</p>
    </div>
  );
}
function SeriesChart() {
  const { s } = useGame();
  const rows = Object.values(s.franchises).map((fr) => ({ fr, g: fr.films.reduce((a, id) => a + (s.films[id] ? worldwide(s.films[id]!) : 0), 0) })).filter((x) => x.fr.films.length > 0);
  return (
    <div className="panel">
      {rows.length ? <Table label="Series" rank rows={rows} sort="g" id={(x) => x.fr.id} me={(x) => x.fr.ownerId === s.playerId} go={(x) => href('series', x.fr.id)} columns={[
        { id: 'n', label: 'Series', left: true, main: true, show: (x) => <><a className="strong" href={href('series', x.fr.id)}>{x.fr.name}</a><div className="small dim">{s.studios[x.fr.ownerId]!.name}</div></> }, { id: 'f', label: 'Films', key: (x) => x.fr.films.length, show: (x) => x.fr.films.length }, { id: 'g', label: 'Worldwide', key: (x) => x.g, show: (x) => usd(x.g) }, { id: 'a', label: 'Per film', hide: true, key: (x) => x.g / x.fr.films.length, show: (x) => usd(x.g / x.fr.films.length) }, { id: 'p', label: 'Popularity', key: (x) => x.fr.popularity, show: (x) => Math.round(x.fr.popularity) },
      ]} /> : <Empty title="No series yet" />}
    </div>
  );
}

// ---------------------------------------------------------------- calendar and demand

function Calendar() {
  const { s } = useGame();
  const [n, setN] = useState(16);
  const byWeek = new Map<number, Film[]>();
  for (const f of activeFilms(s)) if (f.release && f.release.week >= s.week && f.stage === 'scheduled') byWeek.set(f.release.week, [...(byWeek.get(f.release.week) ?? []), f]);
  const plans = activeFilms(s).filter((f) => f.studioId === s.playerId && f.release && f.stage === 'finished');
  return (
    <div className="stack">
      <p className="small dim">Announced openings. Dates move, and most films are dated only a few months ahead.</p>
      <div className="panel">
        {Array.from({ length: n }, (_, i) => s.week + i).map((w) => {
          const woy = weekOfYear(w);
          const list = (byWeek.get(w) ?? []).sort((a, b) => b.budget.physical - a.budget.physical);
          const d = SEASON_DEMAND[woy - 1]!;
          return (
            <div key={w} className="weekrow">
              <div><div className="strong num">{fridayLabel(w)}</div><div className="small dimmer">{d > 1.12 ? 'Busy' : d < 0.92 ? 'Quiet' : 'Average'}</div></div>
              <div className="stack s4">
                {HOLIDAYS[woy] && <div className="small strong warn">{HOLIDAYS[woy]}</div>}
                {list.map((f) => <div key={f.id} className="row between"><span className="clip"><FilmLink f={f} /> <span className="small dim">{genreName(f)}</span></span><span className="row s6 small dim nowrap"><span className="hide-s">{s.studios[f.studioId]!.name}</span><Mark st={s.studios[f.studioId]!} size={18} /></span></div>)}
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
const heatTag = (x: number) => (x >= 1.12 ? ['good', 'High'] : x >= 1.04 ? ['good', 'Good'] : x > 0.94 ? ['', 'Steady'] : x > 0.85 ? ['warn', 'Soft'] : ['bad', 'Low']);
function Demand() {
  const { s } = useGame();
  const m = s.market;
  const [g, setG] = useState(0);
  const h = m.history.slice(-65);
  const themes = THEMES.map((t, i) => ({ t, v: m.theme[i]! })).sort((a, b) => b.v - a.v);
  const back = h[Math.max(0, h.length - 7)]?.genre;
  const woy = weekNo(s.week);
  const soon = WINDOWS.filter((w) => w.from >= woy ? w.from - woy <= 20 : w.to >= woy);
  return (
    <div className="stack s28">
      <Section title="Genres">
        <div className="panel">
          <Table label="Genre demand" rows={GENRES.map((id, i) => ({ id, i }))} sort="d" id={(x) => x.id} columns={[
            { id: 'g', label: 'Genre', left: true, show: (x) => GENRE_DEFS[x.id].label },
            { id: 'd', label: 'Demand', key: (x) => m.genre[x.i]!, show: (x) => { const [tone, word] = heatTag(m.genre[x.i]!); return <span className={`tag ${tone}`}>{word}, {Math.round(m.genre[x.i]! * 100)}</span>; } },
            { id: 't', label: 'Six months', key: (x) => m.genre[x.i]! - (back?.[x.i] ?? 1), show: (x) => { const c = Math.round((m.genre[x.i]! - (back?.[x.i] ?? m.genre[x.i]!)) * 100); return <span className={c > 1 ? 'good' : c < -1 ? 'bad' : 'dim'}>{c > 0 ? '+' : ''}{c}</span>; } },
            { id: 'l', label: 'Recent supply', key: (x) => m.genreLoad[x.i]!, show: (x) => (m.genreLoad[x.i]! > 4.5 ? 'Heavy' : m.genreLoad[x.i]! > 2 ? 'Normal' : 'Light') },
          ]} />
          <p className="small dim pad" style={{ paddingTop: 6 }}>100 is the long-run average. Demand sags when a genre is oversupplied and recovers when it is missed.</p>
        </div>
      </Section>
      {h.length > 3 && (
        <Section title="Five-year demand" action={<div style={{ width: 170 }}><Select label="Genre" hideLabel value={g} onChange={setG} options={GENRES.map((x, i) => ({ id: i, label: GENRE_DEFS[x].label }))} /></div>}>
          <div className="panel pad"><LineChart floor={60} base={100} label={`Demand for ${GENRES[g]}`} show={(x) => String(Math.round(x))} labels={h.map((x) => `${fridayLabel(x.week).slice(0, 3)} ${yearOf(s, x.week)}`)} series={[{ name: GENRE_DEFS[GENRES[g]!].label, color: 'var(--c0)', points: h.map((x) => x.genre[g]! * 100) }]} /></div>
        </Section>
      )}
      <div className="two even">
        <Section title="Themes people want"><div className="panel pad"><Bars max={1.5} show={(x) => String(Math.round(x * 100))} items={themes.slice(0, 8).map((x) => ({ key: x.t.id, label: x.t.label, value: x.v }))} /></div></Section>
        <Section title="Themes they are tired of"><div className="panel pad"><Bars max={1.5} show={(x) => String(Math.round(x * 100))} items={themes.slice(-8).reverse().map((x) => ({ key: x.t.id, label: x.t.label, value: x.v }))} /></div></Section>
      </div>
      <Section title="Regional taste">
        <div className="panel"><Table label="Regional taste by genre" rows={REGIONS.map((r, i) => ({ r, i }))} id={(x) => x.r.id} columns={[{ id: 'r', label: 'Region', left: true, show: (x) => x.r.name }, ...GENRES.map((gn, k) => ({ id: gn, label: GENRE_DEFS[gn].label, key: (x: { i: number }) => m.taste[x.i]![k]!, show: (x: { i: number }) => { const t = m.taste[x.i]![k]!; return <span className={t > 1.12 ? 'good strong' : t < 0.88 ? 'bad' : undefined}>{Math.round(t * 100)}</span>; } }))]} /></div>
      </Section>
      {soon.length > 0 && <Section title="Seasons ahead"><div className="panel rows">{soon.map((w) => <div key={w.id} className="pad"><div className="strong">{w.name}</div><div className="small dim">{Object.keys(w.boosts).map((k) => (k in GENRE_DEFS ? GENRE_DEFS[k as keyof typeof GENRE_DEFS].label : THEMES.find((t) => t.id === k)?.label)).filter(Boolean).join(', ')} do better than usual. Weeks {w.from} to {w.to}.</div></div>)}</div></Section>}
    </div>
  );
}
function Studios() {
  const { s } = useGame();
  const year = s.years[s.years.length - 1];
  const open = Object.values(s.studios).filter((x) => x.closed === null);
  const gone = Object.values(s.studios).filter((x) => x.closed !== null);
  const g = (st: Studio) => year?.studioGross[st.id] ?? 0;
  return (
    <div className="stack s28">
      <div className="panel">
        <Table label="Studios" rows={open} sort="g" id={(x) => x.id} me={(x) => x.isPlayer} go={(x) => (x.isPlayer ? href('studio') : href('rival', x.id))} columns={[
          { id: 'n', label: 'Studio', left: true, main: true, show: (x) => <span className="row"><Mark st={x} size={26} /><span className="strong"><StudioLink st={x} /></span></span> },
          { id: 'g', label: `Gross, ${year?.year ?? ''}`, key: g, show: (x) => (g(x) ? usd(g(x)) : '') },
          { id: 'c', label: 'Commercial', key: (x) => x.commercial, show: (x) => Math.round(x.commercial) }, { id: 'p', label: 'Prestige', key: (x) => x.prestige, show: (x) => Math.round(x.prestige) }, { id: 'f', label: 'Founded', hide: true, key: (x) => x.founded, show: (x) => yearOf(s, x.founded) },
        ]} />
      </div>
      {gone.length > 0 && <Section title="No longer with us"><div className="panel rows">{gone.map((x) => <a key={x.id} className="item" href={href('rival', x.id)}><Mark st={x} /><span className="grow">{x.name}</span><span className="small dim">Closed {yearOf(s, x.closed!)}</span></a>)}</div></Section>}
    </div>
  );
}
function Awards() {
  const { s } = useGame();
  const [i, setI] = useState(s.awards.length - 1);
  const rec = s.awards[i] ?? s.awards[s.awards.length - 1];
  if (!rec) return <div className="panel"><Empty title={`${CEREMONY} have not been held yet`}>Nominations come out in January for the previous year's films.</Empty></div>;
  return (
    <Section title={`${CEREMONY}, films of ${rec.year}`} action={<div style={{ width: 120 }}><Select label="Year" hideLabel value={i} onChange={setI} options={s.awards.map((a, k) => ({ id: k, label: String(a.year) })).reverse()} /></div>}>
      <AwardsTable rec={rec} />
    </Section>
  );
}
