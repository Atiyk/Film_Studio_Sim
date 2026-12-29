import { useMemo, useState } from 'react';
import { WINDOWS, weekOfYear } from '../../../engine/config/calendar';
import { LEVEL_NAMES, RESEARCH } from '../../../engine/config/departments';
import { GENRE_DEFS, type Genre, GENRES } from '../../../engine/config/genres';
import { REGIONS } from '../../../engine/config/regions';
import { THEME_DEFS, THEMES } from '../../../engine/config/themes';
import { sum } from '../../../engine/core';
import { kindName, type Lens, LENSES, type Read, readMarket, research, scan, WORD } from '../../../engine/insight/intel';
import { reportedBudget } from '../../../engine/insight/market';
import { Back } from '../../components/Back';
import { MarketFacts, Reading, Source } from '../../components/MarketBrief';
import { type Column, Empty, LinkButton, Section, Segmented, Select, Table } from '../../components/ui';
import { dateShort, inText, inWeeks, usd } from '../../format';
import { FilmLink, isOut, worldwide } from '../../lib';
import { href } from '../../router';
import { useGame } from '../../store';

type View = 'genre' | 'theme' | 'pair';
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const nameOf = (x: Pick<Read, 'genre' | 'theme'>) => cap(kindName(x.genre, x.theme));
const slug = (x: Pick<Read, 'genre' | 'theme'>) => [x.genre, x.theme].filter(Boolean).join('-');
/** Reads #/industry/market/<genre>, <theme> or <genre>-<theme>. */
function parse(sub: string): { genre: Genre | null; theme: string | null } | null {
  const [a = '', b = ''] = sub.split('-');
  const genre = (GENRES as readonly string[]).includes(a) ? (a as Genre) : null;
  const theme = THEME_DEFS[genre ? b : a] ? (genre ? b : a) : null;
  return genre || theme ? { genre, theme } : null;
}
const ORDER = { strong: 2, steady: 1, weak: 0, growing: 2, declining: 0, favorable: 2, mixed: 1, light: 2, some: 1, crowded: 0, stronger: 2, typical: 1, weaker: 0 } as const;
const rank = (x: keyof typeof ORDER | null) => (x === null ? -1 : ORDER[x]);

/** What audiences seem to want and who is making it. */
export function Market({ sub }: { sub: string }) {
  const one = parse(sub);
  return one ? <Kind key={sub} genre={one.genre} theme={one.theme} /> : <Overview />;
}
function Overview() {
  const { s } = useGame();
  const level = s.departments.marketing.level;
  return (
    <div className="stack s28">
      <div className="stack s4">
        <p className="prose">{level === 0 ? 'Without a Marketing department you are reading the trade papers: genres only, in broad strokes, twice a year.' : level < 5 ? `Your ${LEVEL_NAMES[level]} Marketing department surveys the market every ${RESEARCH.refresh[level]} weeks.` : 'Your World-class Marketing department reads the market exactly as it is.'}</p>
        <Source r={{ confidence: RESEARCH.confidence[level]!, week: research(s).week, stale: s.week - research(s).week >= 10 }} />
      </div>
      <Opportunities />
      <Demand />
      <Seasons />
    </div>
  );
}
/** The two columns a phone has no room for, in a line under the name. */
const Also = ({ r }: { r: Read }) => <div className="small dim only-s">{[r.trend && r.trend !== 'steady' && WORD.trend[r.trend], r.competition && (r.competition === 'crowded' ? 'Crowded' : `${WORD.competition[r.competition]} competition`)].filter((x): x is string => !!x).map((x, i) => (i ? x.toLowerCase() : x)).join(', ')}</div>;
const words: Column<Read>[] = [
  { id: 'o', label: 'Opportunity', key: (r) => rank(r.outlook), show: (r) => <Reading of="outlook" value={r.outlook} /> },
  { id: 'd', label: 'Demand', key: (r) => rank(r.demand), show: (r) => <Reading of="demand" value={r.demand} /> },
  { id: 't', label: 'Trend', hide: true, key: (r) => rank(r.trend), show: (r) => <Reading of="trend" value={r.trend} /> },
  { id: 'c', label: 'Competition', hide: true, key: (r) => rank(r.competition), show: (r) => <Reading of="competition" value={r.competition} /> },
];
function Opportunities() {
  const { s, v } = useGame();
  const [lens, setLens] = useState<Lens>('open');
  const [area, setArea] = useState(0);
  const level = s.departments.marketing.level;
  const rows = useMemo(() => scan(s, lens, area), [s, v, lens, area]); // eslint-disable-line react-hooks/exhaustive-deps
  const lenses = (Object.keys(LENSES) as Lens[]).filter((l) => l !== 'regional' || level >= RESEARCH.regions);
  return (
    <Section title="What stands out">
      <div className="stack">
        <div className="chips" role="group" aria-label="View">{lenses.map((l) => <button key={l} type="button" className="chip" aria-pressed={l === lens} onClick={() => setLens(l)}>{LENSES[l].label}</button>)}</div>
        <div className="row wrap between" style={{ alignItems: 'end' }}>
          <p className="dim grow" style={{ minWidth: 220 }}>{LENSES[lens].note}</p>
          {lens === 'regional' && <div style={{ width: 190 }}><Select label="Region" value={area} onChange={setArea} options={REGIONS.map((r, i) => ({ id: i, label: r.name }))} /></div>}
        </div>
        <div className="panel">
          {rows.length ? <Table key={lens} label={LENSES[lens].label} rows={rows} id={slug} go={(r) => href('industry', 'market', slug(r))} columns={[{ id: 'n', label: 'Kind of film', left: true, main: true, show: (r) => <><a className="strong" href={href('industry', 'market', slug(r))}>{nameOf(r)}</a><Also r={r} /></> }, ...words.map((c) => ({ ...c, key: undefined }) as Column<Read>)]} /> : <Empty title="Nothing stands out right now" />}
        </div>
      </div>
    </Section>
  );
}
function Demand() {
  const { s, v } = useGame();
  const level = s.departments.marketing.level;
  const [view, setView] = useState<View>('genre');
  const [genre, setGenre] = useState<Genre>('comedy');
  const [area, setArea] = useState(-1);
  const list = useMemo(() => { const d = research(s); return view === 'genre' ? GENRES.map((g) => readMarket(s, g, null, null, d)) : THEMES.map((t) => readMarket(s, view === 'pair' ? genre : null, t.id, null, d)); }, [s, v, view, genre]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Section title="By genre and theme">
      <div className="stack">
        {level >= RESEARCH.themes ? <div className="narrow"><Segmented label="Look at" value={view} onChange={setView} options={[{ id: 'genre', label: 'Genres' }, { id: 'theme', label: 'Themes' }, { id: 'pair', label: 'Pairs' }]} /></div> : <p className="dim">Themes need a Marketing department.</p>}
        <div className="fields">
          {view === 'pair' && <Select label="Genre" value={genre} onChange={setGenre} options={GENRES.map((g) => ({ id: g, label: GENRE_DEFS[g].label }))} />}
          {level >= RESEARCH.regions && (view !== 'theme' || level >= RESEARCH.pairs) && <Select label="Compare a region" value={area} onChange={setArea} options={[{ id: -1, label: 'None' }, ...REGIONS.map((r, i) => ({ id: i, label: r.name }))]} />}
        </div>
        <div className="panel">
          <Table key={view} label="Demand" rows={list} sort="o" id={slug} go={(r) => href('industry', 'market', slug(r))} step={12} columns={[
            { id: 'n', label: view === 'genre' ? 'Genre' : 'Theme', left: true, up: true, key: (r) => nameOf(r), show: (r) => <><a className="strong" href={href('industry', 'market', slug(r))}>{view === 'genre' ? GENRE_DEFS[r.genre!].label : THEME_DEFS[r.theme!]!.label}</a><Also r={r} /></> },
            ...words,
            ...(area >= 0 ? [{ id: 'r', label: REGIONS[area]!.short, key: (r: Read) => rank(r.regions[area]!), show: (r: Read) => <Reading of="lean" value={r.regions[area]!} /> }] : []),
          ]} />
        </div>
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
      <div className="panel rows">{seasons.map(({ w, weeks }) => <div key={w.id} className="pad"><div className="row between base"><span className="strong">{w.name}</span><span className="small dim">{weeks === 0 ? 'On now' : `Starts ${inWeeks(weeks)}`}</span></div><div className="small dim">Suits {Object.entries(w.boosts).sort((a, b) => b[1]! - a[1]!).map(([k]) => inText(k in GENRE_DEFS ? GENRE_DEFS[k as Genre].label : (THEME_DEFS[k]?.label ?? k))).join(', ')}</div></div>)}</div>
    </Section>
  );
}
const SPANS = [{ id: 1, label: 'Past year' }, { id: 3, label: 'Three years' }, { id: 5, label: 'Five years' }, { id: 10, label: 'Ten years' }];
function Kind({ genre, theme }: { genre: Genre | null; theme: string | null }) {
  const { s } = useGame();
  const [years, setYears] = useState(5);
  const r = readMarket(s, genre, theme);
  const past = Object.values(s.films).filter((f) => isOut(f) && f.release && !f.digitalOnly && (!genre || f.genre === genre) && (!theme || f.theme === theme || f.theme2 === theme) && f.release.week >= s.week - years * 52);
  return (
    <div className="stack s28">
      <Back to="industry" title={nameOf(r)}>{genre && theme && <LinkButton small kind="primary" to={href('new', `${genre}-${theme}`)}>Develop one</LinkButton>}</Back>
      <div className="two even">
        <Section title="The market"><div className="panel pad"><MarketFacts r={r} /></div></Section>
        <Section title="By region"><div className="panel rows">{REGIONS.map((x, i) => <div key={x.id} className="item" style={{ minHeight: 42 }}><span className="grow">{x.name}</span><Reading of="lean" value={r.regions[i]!} /></div>)}{r.regions.every((x) => x === null) && <p className="pad small dim">{theme && s.departments.marketing.level >= RESEARCH.regions ? 'Comparing regions by theme needs an Advanced Marketing department.' : 'Comparing regions needs an Established Marketing department.'}</p>}</div></Section>
      </div>
      <Section title="Playing and on the way"><div className="panel">{r.rivals.length ? <Table label="Competing films" rows={r.rivals} step={12} id={(f) => f.id} go={(f) => href('film', f.id)} me={(f) => f.studioId === s.playerId} columns={[
        { id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{s.studios[f.studioId]!.name}</div></> },
        { id: 'w', label: 'Opens', show: (f) => (f.stage === 'released' ? 'In theatres' : f.release ? dateShort(s, f.release.week) : 'Undated') },
      ]} /> : <Empty title="Nobody has announced one" />}</div></Section>
      <Section title="What past ones took" action={<div style={{ width: 150 }}><Select label="Time range" hideLabel value={years} onChange={setYears} options={SPANS} /></div>}><div className="panel">{past.length ? <Table label="Past films" rows={past} sort="g" step={12} id={(f) => f.id} go={(f) => href('film', f.id)} me={(f) => f.studioId === s.playerId} columns={[
        { id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{s.studios[f.studioId]!.name}</div></> },
        { id: 'y', label: 'Opened', key: (f) => f.release!.week, show: (f) => dateShort(s, f.release!.week) },
        { id: 'c', label: 'Audience', hide: true, key: (f) => f.reception?.audience ?? 0, show: (f) => f.reception?.audience.toFixed(1) ?? '' },
        { id: 'b', label: 'Budget, est.', hide: true, key: (f) => reportedBudget(s, f), show: (f) => usd(reportedBudget(s, f)) },
        { id: 'g', label: 'Worldwide', key: worldwide, show: (f) => usd(sum(f.gross)) },
      ]} /> : <Empty title="None released in this time" />}</div><p className="small dim" style={{ marginTop: 8 }}>Actual box office. Budgets of other studios are trade estimates.</p></Section>
    </div>
  );
}
