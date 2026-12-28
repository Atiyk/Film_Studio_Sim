import { useMemo, useState } from 'react';
import { fridayLabel, WINDOWS, weekOfYear } from '../../../engine/config/calendar';
import { GENRE_DEFS, type Genre, GENRES } from '../../../engine/config/genres';
import { REGIONS } from '../../../engine/config/regions';
import { THEME_DEFS, THEMES } from '../../../engine/config/themes';
import { sum } from '../../../engine/core';
import { BREAK_EVEN, demandHistory, intel, type Intel, reportedBudget, underserved } from '../../../engine/insight/market';
import { Back } from '../../components/Back';
import { Bars, LineChart } from '../../components/charts';
import { DemandTag, seasonLine, Trend } from '../../components/MarketBrief';
import { Empty, Facts, LinkButton, Note, Section, Segmented, Select, Table } from '../../components/ui';
import { dateShort, inWeeks, pct, plural, usd, yearOf, yearShort, inText } from '../../format';
import { FilmLink, isOut, worldwide } from '../../lib';
import { href } from '../../router';
import { useGame } from '../../store';

type View = 'genre' | 'theme' | 'pair';
const nameOf = (x: Pick<Intel, 'genre' | 'theme'>) => [x.genre && GENRE_DEFS[x.genre].label, x.theme && THEME_DEFS[x.theme]!.label].filter(Boolean).join(', ');
const slug = (x: Pick<Intel, 'genre' | 'theme'>) => [x.genre, x.theme].filter(Boolean).join('-');
/** Reads #/industry/market/<genre>, <theme> or <genre>-<theme>. */
function parse(sub: string): { genre: Genre | null; theme: string | null } | null {
  const [a = '', b = ''] = sub.split('-');
  const genre = (GENRES as readonly string[]).includes(a) ? (a as Genre) : null;
  const theme = THEME_DEFS[genre ? b : a] ? (genre ? b : a) : null;
  return genre || theme ? { genre, theme } : null;
}
const AREAS = [{ id: -1, label: 'Worldwide' }, ...REGIONS.map((r, i) => ({ id: i, label: r.name }))];
const SPANS = [{ id: 1, label: 'Past year' }, { id: 3, label: 'Three years' }, { id: 5, label: 'Five years' }];
const change = (x: number) => <span className={x >= 1.5 ? 'good' : x <= -1.5 ? 'bad' : 'dim'}>{Math.round(x) > 0 ? '+' : ''}{Math.round(x) || 0}</span>;

/** Research on what audiences want, who is making it and what it earned. */
export function Market({ sub }: { sub: string }) {
  const one = parse(sub);
  return one ? <Kind key={sub} genre={one.genre} theme={one.theme} /> : <Overview />;
}
function Overview() {
  const { s, v } = useGame();
  const [view, setView] = useState<View>('genre');
  const [genre, setGenre] = useState<Genre>('comedy');
  const [area, setArea] = useState(-1);
  const [years, setYears] = useState(1);
  const [only, setOnly] = useState<'all' | 'up' | 'open'>('all');
  const rows = useMemo(() => (view === 'genre' ? GENRES.map((g) => intel(s, g, null, years)) : THEMES.map((t) => intel(s, view === 'pair' ? genre : null, t.id, years))), [s, v, view, genre, years]); // eslint-disable-line react-hooks/exhaustive-deps
  const gaps = useMemo(() => underserved(s, 6, area < 0 ? null : area), [s, v, area]); // eslint-disable-line react-hooks/exhaustive-deps
  const at = (x: Intel) => (area < 0 ? x.index : x.regions[area]!);
  const list = rows.filter((x) => only === 'all' || (only === 'up' ? x.direction === 'rising' || x.direction === 'edging up' : x.playing.length + x.upcoming.length <= 2));
  const now = weekOfYear(s.week);
  const seasons = WINDOWS.map((w) => ({ w, weeks: now >= w.from && now <= w.to ? 0 : (w.from - now + 52) % 52 })).sort((a, b) => a.weeks - b.weeks).slice(0, 5);
  return (
    <div className="stack s28">
      <Section title="Wanted, and rarely made">
        <div className="cards">
          {gaps.map((o) => <a key={o.genre + o.theme} className="panel pad stack s4" href={href('industry', 'market', `${o.genre}-${o.theme}`)}><span className="row between base"><span className="strong">{GENRE_DEFS[o.genre].label}, {inText(THEME_DEFS[o.theme]!.label)}</span><b className="num">{Math.round(o.index)}</b></span><span className="small dim">{o.rivals ? `${plural(o.rivals, 'film')} on the way` : 'Nothing on the way'}{o.drag > 0.06 && ', though audiences saw one recently'}</span></a>)}
          {!gaps.length && <p className="dim">Every kind of film people want is being made.</p>}
        </div>
      </Section>
      <Section title="Demand">
        <div className="stack">
          <Segmented label="Look at" value={view} onChange={setView} options={[{ id: 'genre', label: 'Genres' }, { id: 'theme', label: 'Themes' }, { id: 'pair', label: 'Pairs' }]} />
          <div className="fields">
            {view === 'pair' && <Select label="Genre" value={genre} onChange={setGenre} options={GENRES.map((g) => ({ id: g, label: GENRE_DEFS[g].label }))} />}
            <Select label="Audience" value={area} onChange={setArea} options={AREAS} />
            <Select label="Results from" value={years} onChange={setYears} options={SPANS} />
            <Select label="Show" value={only} onChange={setOnly} options={[{ id: 'all', label: 'Everything' }, { id: 'up', label: 'Rising only' }, { id: 'open', label: 'Little competition' }]} />
          </div>
          <div className="panel">
            {list.length ? <Table key={view} label="Demand" rows={list} sort="d" id={slug} go={(x) => href('industry', 'market', slug(x))} columns={[
              { id: 'n', label: view === 'genre' ? 'Genre' : 'Theme', left: true, up: true, key: (x) => nameOf(x), show: (x) => <a className="strong" href={href('industry', 'market', slug(x))}>{view === 'genre' ? GENRE_DEFS[x.genre!].label : THEME_DEFS[x.theme!]!.label}</a> },
              { id: 'd', label: 'Demand', key: at, show: (x) => <b>{Math.round(at(x))}</b> },
              { id: 'c', label: 'In a year', key: (x) => x.change, show: (x) => change(x.change) },
              { id: 't', label: 'Trend', key: (x) => ['falling', 'edging down', 'steady', 'edging up', 'rising'].indexOf(x.direction), show: (x) => <Trend d={x.direction} /> },
              { id: 'p', label: 'Playing', key: (x) => x.playing.length, show: (x) => x.playing.length || '-' },
              { id: 'u', label: 'Coming', key: (x) => x.upcoming.length, show: (x) => x.upcoming.length || '-' },
              { id: 'r', label: 'Released', hide: true, key: (x) => x.released, show: (x) => x.released || '-' },
              { id: 'b', label: 'Usual budget', hide: true, key: (x) => x.budget ?? 0, show: (x) => (x.budget === null ? '-' : usd(x.budget)) },
              { id: 'g', label: 'Usual gross', key: (x) => x.gross ?? 0, show: (x) => (x.gross === null ? '-' : usd(x.gross)) },
              { id: 'm', label: 'Gross over budget', hide: true, key: (x) => x.multiple ?? 0, show: (x) => (x.multiple === null ? '-' : <span className={x.multiple >= BREAK_EVEN ? 'good' : ''}>{x.multiple.toFixed(1)}x</span>) },
            ]} /> : <Empty title="Nothing fits those filters" />}
          </div>
          <p className="small dim">An index of 100 is an average film with nobody else making the same thing. Budgets and results of other studios are trade estimates. A film usually breaks even near {BREAK_EVEN} times its production budget.</p>
        </div>
      </Section>
      <Section title="Seasons ahead">
        <div className="panel rows">{seasons.map(({ w, weeks }) => <div key={w.id} className="pad"><div className="row between base"><span className="strong">{w.name}</span><span className="small dim">{weeks === 0 ? 'On now' : `Starts ${inWeeks(weeks)}`}</span></div><div className="small dim">{Object.entries(w.boosts).sort((a, b) => b[1]! - a[1]!).map(([k, x]) => `${k in GENRE_DEFS ? GENRE_DEFS[k as Genre].label : (THEME_DEFS[k]?.label ?? k)} +${pct(x!)}`).join(', ')}</div></div>)}</div>
      </Section>
    </div>
  );
}
function Kind({ genre, theme }: { genre: Genre | null; theme: string | null }) {
  const { s } = useGame();
  const [years, setYears] = useState(5);
  const x = intel(s, genre, theme, Math.min(years, 5));
  const h = demandHistory(s, genre, theme, years);
  const past = Object.values(s.films).filter((f) => isOut(f) && f.release && !f.digitalOnly && (!genre || f.genre === genre) && (!theme || f.theme === theme || f.theme2 === theme) && f.release.week >= s.week - years * 52);
  return (
    <div className="stack s28">
      <Back to="industry" title={nameOf(x)}>{genre && theme && <LinkButton small kind="primary" to={href('new', `${genre}-${theme}`)}>Develop one</LinkButton>}</Back>
      <Facts items={[['Demand index', Math.round(x.index)], ['North America', Math.round(x.regions[0]!)], ['In theatres', x.playing.length], ['On the way', x.upcoming.length], ['Usual gross', x.gross === null ? 'No results' : usd(x.gross)], ['Usual budget', x.budget === null ? 'No results' : usd(x.budget)]]} />
      <p className="prose"><DemandTag index={x.index} /> The underlying trend is <Trend d={x.direction} />, {Math.abs(x.change) < 1.5 ? 'about level with a year ago' : `${x.change > 0 ? 'up' : 'down'} ${Math.round(Math.abs(x.change))} points in a year`}. Best season: {seasonLine(x)}.{x.winners !== null && ` ${pct(x.winners)} of these films took more than ${BREAK_EVEN} times their budget.`}</p>
      {x.fatigue > 3 && <Note tone="warn">Audiences have seen a lot of {GENRE_DEFS[genre!].label.toLowerCase()} lately. That costs about {Math.round(x.fatigue)} points until the supply eases.</Note>}
      {x.drag > 0.06 && <Note tone="warn">Recent films of exactly this kind have used up about {pct(x.drag)} of the audience for the next few months.</Note>}
      <div className="two even">
        {h.length > 2 && <Section title="Demand over time" action={<div style={{ width: 150 }}><Select label="Time range" hideLabel value={years} onChange={setYears} options={[...SPANS, { id: 10, label: 'Ten years' }]} /></div>}><div className="panel pad"><LineChart label="Demand index over time" floor={Math.min(60, ...h.map((p) => p.value))} base={100} show={(p) => String(Math.round(p))} labels={h.map((p) => `${fridayLabel(p.week).slice(0, 3)} ${yearShort(yearOf(s, p.week))}`)} series={[{ name: 'Demand index', color: 'var(--c0)', points: h.map((p) => p.value) }]} /></div></Section>}
        <Section title="By region"><div className="panel pad"><Bars show={(p) => String(Math.round(p))} items={REGIONS.map((r, i) => ({ key: r.id, label: r.name, value: x.regions[i]! }))} /></div></Section>
      </div>
      <Section title="On the way"><div className="panel">{x.playing.length + x.upcoming.length ? <Table label="Competing films" rows={[...x.playing, ...x.upcoming]} step={12} id={(f) => f.id} go={(f) => href('film', f.id)} me={(f) => f.studioId === s.playerId} columns={[
        { id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{s.studios[f.studioId]!.name}</div></> },
        { id: 'w', label: 'Opens', show: (f) => (f.stage === 'released' ? 'In theatres' : f.release ? dateShort(s, f.release.week) : 'Undated') },
        { id: 'b', label: 'Reported budget', show: (f) => usd(reportedBudget(s, f)) },
      ]} /> : <Empty title="Nobody has announced one" />}</div></Section>
      <Section title="How they have done"><div className="panel">{past.length ? <Table label="Past films" rows={past} sort="g" step={12} id={(f) => f.id} go={(f) => href('film', f.id)} me={(f) => f.studioId === s.playerId} columns={[
        { id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{s.studios[f.studioId]!.name}</div></> },
        { id: 'y', label: 'Opened', key: (f) => f.release!.week, show: (f) => dateShort(s, f.release!.week) },
        { id: 'b', label: 'Budget', hide: true, key: (f) => reportedBudget(s, f), show: (f) => usd(reportedBudget(s, f)) },
        { id: 'g', label: 'Worldwide', key: worldwide, show: (f) => usd(sum(f.gross)) },
        { id: 'm', label: 'Over budget', key: (f) => worldwide(f) / reportedBudget(s, f), show: (f) => `${(worldwide(f) / reportedBudget(s, f)).toFixed(1)}x` },
      ]} /> : <Empty title="None released in this time" />}</div></Section>
    </div>
  );
}
