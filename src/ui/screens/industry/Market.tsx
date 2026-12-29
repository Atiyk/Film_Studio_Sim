import { useMemo, useState } from 'react';
import { fridayLabel, WINDOWS, weekOfYear } from '../../../engine/config/calendar';
import { GENRE_DEFS, type Genre, GENRES } from '../../../engine/config/genres';
import { REGIONS } from '../../../engine/config/regions';
import { THEME_DEFS, THEMES } from '../../../engine/config/themes';
import { sum } from '../../../engine/core';
import { demandHistory, intel, type Intel, reportedBudget, tradeBooks } from '../../../engine/insight/market';
import { type Lens, LENSES, opportunity, type Opportunity, rivalWord, scan } from '../../../engine/insight/opportunity';
import { SCOPE_DEFS, SCOPES, type Scope } from '../../../engine/config/story';
import { Back } from '../../components/Back';
import { Bars, LineChart } from '../../components/charts';
import { DemandTag, seasonLine, Trend } from '../../components/MarketBrief';
import { Empty, Facts, LinkButton, Note, Section, Segmented, Select, Table } from '../../components/ui';
import { dateShort, inText, inWeeks, pct, short, signed, usd, yearOf, yearShort } from '../../format';
import { FilmLink, isOut, profitTone, worldwide } from '../../lib';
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

const RIVAL_TONE: Record<string, string> = { Light: 'good', Some: '', Heavy: 'warn', Crowded: 'bad' };
/** What an ordinary film of the kind tends to do for its producer, as a word first and a number second. */
export function backWord(x: number): { label: string; tone: '' | 'good' | 'warn' | 'bad' } {
  return x >= 0.6 ? { label: 'Strong', tone: 'good' } : x >= 0.15 ? { label: 'Good', tone: 'good' } : x >= -0.15 ? { label: 'Fair', tone: '' } : x >= -0.4 ? { label: 'Thin', tone: 'warn' } : { label: 'Poor', tone: 'bad' };
}
const Return = ({ x }: { x: number }) => { const w = backWord(x); return <span className={w.tone}><b>{w.label}</b> <span className="small dim">{x >= 0 ? '+' : ''}{pct(x)}</span></span>; };
const Rivals = ({ x }: { x: number }) => { const w = rivalWord(x); return <span className={RIVAL_TONE[w]}>{w}</span>; };

/** Research on what audiences want, who is making it and what it would pay. */
export function Market({ sub }: { sub: string }) {
  const one = parse(sub);
  return one ? <Kind key={sub} genre={one.genre} theme={one.theme} /> : <Overview />;
}
function Overview() {
  return (
    <div className="stack s28">
      <Opportunities />
      <Demand />
      <Seasons />
    </div>
  );
}
function Opportunities() {
  const { s, v } = useGame();
  const [lens, setLens] = useState<Lens>('budget');
  const def = LENSES[lens];
  const [size, setSize] = useState<Scope | null>(null);
  const [area, setArea] = useState(0);
  const scope = def.acclaimed ? def.scope : (size ?? def.scope);
  const region = lens === 'regional' ? area : null;
  const rows = useMemo(() => scan(s, lens, { scope, region }), [s, v, lens, scope, region]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Section title="Opportunities">
      <div className="stack">
        <div className="chips" role="group" aria-label="View">{(Object.keys(LENSES) as Lens[]).map((l) => <button key={l} type="button" className="chip" aria-pressed={l === lens} onClick={() => setLens(l)}>{LENSES[l].label}</button>)}</div>
        <div className="row wrap between" style={{ alignItems: 'end' }}>
          <p className="dim grow" style={{ minWidth: 220 }}>{def.note}</p>
          <div className="fields" style={{ flex: '0 1 auto' }}>
            {lens === 'regional' && <Select label="Region" value={area} onChange={setArea} options={REGIONS.map((r, i) => ({ id: i, label: r.name }))} />}
            {!def.acclaimed && <Select label="Size of film" value={scope} onChange={setSize} options={SCOPES.map((x) => ({ id: x, label: SCOPE_DEFS[x].label }))} />}
          </div>
        </div>
        <div className="panel">
          {rows.length ? <Table key={lens + scope} label={def.label} rank rows={rows} id={(o) => o.genre + o.theme} go={(o) => href('industry', 'market', `${o.genre}-${o.theme}`)} columns={[
            { id: 'n', label: 'Kind of film', left: true, main: true, show: (o) => <a className="strong" href={href('industry', 'market', `${o.genre}-${o.theme}`)}>{GENRE_DEFS[o.genre].label}, {inText(THEME_DEFS[o.theme]!.label)}</a> },
            { id: 'b', label: 'Return', key: (o) => o.back, show: (o) => <Return x={o.back} /> },
            { id: 'd', label: 'Demand', key: (o) => o.demand, show: (o) => <>{Math.round(o.demand)} <span className={o.change >= 1.5 ? 'good' : o.change <= -1.5 ? 'bad' : 'dimmer'}>{o.change >= 1.5 ? '\u25B2' : o.change <= -1.5 ? '\u25BC' : ''}</span></> },
            { id: 'r', label: 'Competition', key: (o) => o.rivals, show: (o) => <Rivals x={o.rivals} /> },
            { id: 'a', label: 'Audience', hide: true, key: (o) => o.audience, show: (o) => short(o.audience) },
            { id: 'c', label: 'Typical cost', hide: true, key: (o) => o.cost, show: (o) => usd(o.cost) },
            { id: 'g', label: region === null ? 'Likely gross' : 'Gross there', hide: true, key: (o) => o.gross, show: (o) => usd(o.gross) },
          ]} /> : <Empty title="Nothing stands out right now" />}
        </div>
        <details className="small dim"><summary>How to read this</summary><p className="prose" style={{ marginTop: 6 }}>Audience is everyone who would enjoy such a film. Demand is how much they want one now, where 100 is average. Competition is similar films in theatres or due within six months. Return is what a competent film with a decent cast tends to make on its production and marketing cost, home income included. A great film does far better and a poor one far worse.</p></details>
      </div>
    </Section>
  );
}
function Demand() {
  const { s, v } = useGame();
  const [view, setView] = useState<View>('genre');
  const [genre, setGenre] = useState<Genre>('comedy');
  const [area, setArea] = useState(-1);
  const [years, setYears] = useState(1);
  const list = useMemo(() => (view === 'genre' ? GENRES.map((g) => intel(s, g, null, years)) : THEMES.map((t) => intel(s, view === 'pair' ? genre : null, t.id, years))), [s, v, view, genre, years]); // eslint-disable-line react-hooks/exhaustive-deps
  const at = (x: Intel) => (area < 0 ? x.index : x.regions[area]!);
  return (
    <Section title="Demand by genre and theme">
      <div className="stack">
        <div className="narrow"><Segmented label="Look at" value={view} onChange={setView} options={[{ id: 'genre', label: 'Genres' }, { id: 'theme', label: 'Themes' }, { id: 'pair', label: 'Pairs' }]} /></div>
        <div className="fields">
          {view === 'pair' && <Select label="Genre" value={genre} onChange={setGenre} options={GENRES.map((g) => ({ id: g, label: GENRE_DEFS[g].label }))} />}
          <Select label="Audience" value={area} onChange={setArea} options={AREAS} />
          <Select label="Results from" value={years} onChange={setYears} options={SPANS} />
        </div>
        <div className="panel">
          <Table key={view} label="Demand" rows={list} sort="d" id={slug} go={(x) => href('industry', 'market', slug(x))} step={12} columns={[
            { id: 'n', label: view === 'genre' ? 'Genre' : 'Theme', left: true, up: true, key: (x) => nameOf(x), show: (x) => <a className="strong" href={href('industry', 'market', slug(x))}>{view === 'genre' ? GENRE_DEFS[x.genre!].label : THEME_DEFS[x.theme!]!.label}</a> },
            { id: 'd', label: 'Demand', key: at, show: (x) => <b>{Math.round(at(x))}</b> },
            { id: 'c', label: 'In a year', hide: true, key: (x) => x.change, show: (x) => change(x.change) },
            { id: 't', label: 'Trend', key: (x) => ['falling', 'edging down', 'steady', 'edging up', 'rising'].indexOf(x.direction), show: (x) => <Trend d={x.direction} /> },
            { id: 'p', label: 'Playing', hide: true, key: (x) => x.playing.length, show: (x) => x.playing.length || '-' },
            { id: 'u', label: 'Coming', key: (x) => x.upcoming.length, show: (x) => x.upcoming.length || '-' },
            { id: 'b', label: 'Usual budget', hide: true, key: (x) => x.budget ?? 0, show: (x) => (x.budget === null ? '-' : usd(x.budget)) },
            { id: 'g', label: 'Usual gross', hide: true, key: (x) => x.gross ?? 0, show: (x) => (x.gross === null ? '-' : usd(x.gross)) },
            { id: 'm', label: 'Made money', key: (x) => x.winners ?? -1, show: (x) => (x.winners === null ? '-' : pct(x.winners)) },
          ]} />
        </div>
        <p className="small dim">Results of other studios are trade estimates.</p>
      </div>
    </Section>
  );
}
function Seasons() {
  const { s } = useGame();
  const now = weekOfYear(s.week);
  const seasons = WINDOWS.map((w) => ({ w, weeks: now >= w.from && now <= w.to ? 0 : (w.from - now + 52) % 52 })).sort((a, b) => a.weeks - b.weeks).slice(0, 5);
  return (
    <Section title="Seasons ahead">
      <div className="panel rows">{seasons.map(({ w, weeks }) => <div key={w.id} className="pad"><div className="row between base"><span className="strong">{w.name}</span><span className="small dim">{weeks === 0 ? 'On now' : `Starts ${inWeeks(weeks)}`}</span></div><div className="small dim">{Object.entries(w.boosts).sort((a, b) => b[1]! - a[1]!).map(([k, x]) => `${k in GENRE_DEFS ? GENRE_DEFS[k as Genre].label : (THEME_DEFS[k]?.label ?? k)} +${pct(x!)}`).join(', ')}</div></div>)}</div>
    </Section>
  );
}
/** The same kind of film at three sizes, so scale can be weighed against return. */
function Sizes({ genre, theme }: { genre: Genre; theme: string }) {
  const { s, v } = useGame();
  const rows = useMemo<Opportunity[]>(() => SCOPES.map((scope) => opportunity(s, genre, theme, { scope })), [s, v, genre, theme]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Section title="What it could make">
      <div className="panel"><Table label="By size of film" rows={rows} id={(o) => o.scope} columns={[
        { id: 's', label: 'Size', left: true, show: (o) => <b>{SCOPE_DEFS[o.scope].label}</b> },
        { id: 'a', label: 'Audience', show: (o) => short(o.audience) },
        { id: 'c', label: 'Typical cost', show: (o) => usd(o.cost) },
        { id: 'g', label: 'Likely gross', show: (o) => usd(o.gross) },
        { id: 'n', label: 'Result', hide: true, show: (o) => <span className={profitTone(o.back)}>{signed(Math.round((o.back * o.cost) / 1e5) * 1e5)}</span> },
        { id: 'b', label: 'Return', show: (o) => <Return x={o.back} /> },
      ]} /></div>
      <p className="small dim" style={{ marginTop: 8 }}>For a competent film with a decent cast, released by the producer. Half of them do worse.</p>
    </Section>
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
      <Facts items={[['Demand', Math.round(x.index)], ['In North America', Math.round(x.regions[0]!)], ['In theatres', x.playing.length], ['On the way', x.upcoming.length], ['Usual gross', x.gross === null ? 'No results' : usd(x.gross)], ['Usual budget', x.budget === null ? 'No results' : usd(x.budget)]]} />
      <p className="prose"><DemandTag index={x.index} /> The underlying trend is <Trend d={x.direction} />, {Math.abs(x.change) < 1.5 ? 'about level with a year ago' : `${x.change > 0 ? 'up' : 'down'} ${Math.round(Math.abs(x.change))} points in a year`}. Best season: {seasonLine(x)}.{x.winners !== null && ` ${pct(x.winners)} of these films made money.`}</p>
      {x.fatigue > 3 && <Note tone="warn">Audiences have seen a lot of {GENRE_DEFS[genre!].label.toLowerCase()} lately. That costs about {Math.round(x.fatigue)} points until the supply eases.</Note>}
      {x.drag > 0.06 && <Note tone="warn">Recent films of exactly this kind have used up about {pct(x.drag)} of the audience for the next few months.</Note>}
      {genre && theme && <Sizes genre={genre} theme={theme} />}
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
        { id: 'm', label: 'Est. result', key: (f) => tradeBooks(s, f).net, show: (f) => <span className={profitTone(tradeBooks(s, f).net)}>{signed(tradeBooks(s, f).net)}</span> },
      ]} /> : <Empty title="None released in this time" />}</div></Section>
    </div>
  );
}
