import { type ReactNode, useMemo, useState } from 'react';
import { WINDOWS, weekOfYear } from '../../../engine/config/calendar';
import { LEVEL_NAMES } from '../../../engine/config/departments';
import { GENRE_DEFS, type Genre, GENRES } from '../../../engine/config/genres';
import { REGIONS } from '../../../engine/config/regions';
import { THEME_DEFS } from '../../../engine/config/themes';
import { sum } from '../../../engine/core';
import { comparable, crowdTier, divergence, kindName, tierWord, marketList, needs, past as filed, pastYears, type Read, regionProfile, type Scope } from '../../../engine/insight/intel';
import { reportedBudget } from '../../../engine/insight/market';
import { Back } from '../../components/Back';
import { article, CrowdWord, SeasonNote, Source, TierWord, TradeSays, TwoReads } from '../../components/MarketBrief';
import { Button, Empty, Field, KV, LinkButton, Section, Segmented, Select, Table } from '../../components/ui';
import { dateShort, inText, inWeeks, usd, yearText } from '../../format';
import { FilmLink, isOut, worldwide } from '../../lib';
import { href } from '../../router';
import { useGame } from '../../store';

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
/** What audiences seem to want and who is making it. */
export function Market({ sub }: { sub: string }) {
  const one = parse(sub);
  return one ? <Kind key={sub} genre={one.genre} theme={one.theme} /> : <Overview />;
}
const SCOPES: { id: Scope; label: string; subject: string }[] = [{ id: 'genre', label: 'Genres', subject: 'genres' }, { id: 'theme', label: 'Themes', subject: 'themes' }];
const PLACES = [{ id: -1, label: 'Worldwide' }, ...REGIONS.map((r, i) => ({ id: i, label: r.name }))];
/** The list keeps its settings while the player looks at one entry and comes back. */
let last: { scope: Scope; place: number } = { scope: 'genre', place: -1 };
function Overview() {
  const { s, v } = useGame();
  const [{ scope, place }, set0] = useState(last);
  const [q, setQ] = useState('');
  const set = (p: Partial<typeof last>) => set0((x) => (last = { ...x, ...p }));
  const at = place < 0 ? null : place;
  const all = useMemo(() => marketList(s, scope, at), [s, v, scope, at]); // eslint-disable-line react-hooks/exhaustive-deps
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const rows = all.filter((r) => { const text = `${nameOf(r)} ${r.genre ? GENRE_DEFS[r.genre].label : ''} ${r.theme ? THEME_DEFS[r.theme]!.label : ''}`.toLowerCase(); return words.every((w) => text.includes(w)); });
  const years = pastYears(s);
  const [then, setThen] = useState(0);
  const year = years.includes(then) ? then : (years[0] ?? 0);
  const unread = all.every((r) => r.tier === null && r.crowd === null);
  const level = needs(all[0]!.genre, all[0]!.theme, at);
  return (
    <div className="stack s28">
      <Section title="Demand and competition">
        <div className="stack">
          <p className="dim">Demand is how many people go out for such films. Competition is what is playing or announced for the same people. They are separate questions, and a small audience nobody is serving is still a small audience.</p>
          <Source />
          <div className="narrow"><Segmented label="Show" value={scope} onChange={(x) => set({ scope: x })} options={SCOPES} /></div>
          <div className="fields">
            {years.length > 1 && <Select label="Compare with" value={year} onChange={setThen} options={years.map((y) => ({ id: y, label: yearText(y) }))} />}
            <Select label="Where" value={place} onChange={(x) => set({ place: x })} options={PLACES} />
            <Field label="Search"><input className="input" type="search" value={q} placeholder={scope === 'genre' ? 'Horror' : 'Heist'} aria-label="Search" onChange={(e) => setQ(e.target.value)} /></Field>
          </div>
          <div className="panel">
            {unread ? (
              <Empty title="Not studied yet" action={<LinkButton to={href('studio', 'team')}>See departments</LinkButton>}>{`Your studio has not looked into ${SCOPES.find((x) => x.id === scope)!.subject}${at === null ? '' : ' by region'}. ${article(LEVEL_NAMES[level]!)} Marketing department does.`}</Empty>
            ) : rows.length ? (
              <Table key={scope} label="Audience demand" rows={rows} sort="d" step={30} id={slug} go={(r) => href('industry', 'market', slug(r))} columns={[
                { id: 'n', label: 'Kind of film', left: true, main: true, up: true, key: (r) => nameOf(r), show: (r) => <a className="strong" href={href('industry', 'market', slug(r))}>{nameOf(r)}</a> },
                { id: 'd', label: 'Demand', key: (r) => r.tier ?? 0, show: (r) => { const d = divergence(s, r.genre, r.theme, at); return <><TierWord tier={r.tier} /><TradeSays word={d?.tier ? tierWord(d.tier) : null} /></>; } },
                { id: 'c', label: 'Competition', key: (r) => r.crowd ?? 0, show: (r) => { const d = divergence(s, r.genre, r.theme, at); return <><CrowdWord tier={r.crowd} /><TradeSays word={d?.crowd ? crowdTier(d.crowd) : null} /></>; } },
                ...(year ? [{ id: 'p', label: yearText(year), hide: true, key: (r: Read) => filed(s, year, r.genre, r.theme, at).tier ?? 0, show: (r: Read) => <Then x={filed(s, year, r.genre, r.theme, at)} /> }] : []),
              ]} />
            ) : <Empty title="Nothing matches" action={<Button onClick={() => setQ('')}>Clear the search</Button>} />}
          </div>
          {year > 0 && <p className="small dim">{yearText(year)} is what your research said at the end of that year. It is kept as it was, right or wrong.</p>}
        </div>
      </Section>
      <Regions />
      <Seasons />
    </div>
  );
}
/** An old reading in the same words, set back a little from today's. */
const Then = ({ x }: { x: Pick<Read, 'tier' | 'crowd'> }) => (x.tier === null ? <span className="small dimmer">Not studied</span> : <span className="then"><TierWord tier={x.tier} />{x.crowd !== null ? <CrowdWord tier={x.crowd} /> : <span className="small dimmer">Competition unknown</span>}</span>);
/** Who lives where, in words. It describes audiences and leaves what to do about them to the player. */
function Regions() {
  const { s } = useGame();
  const [r, setR] = useState(0);
  const p = regionProfile(s, r);
  const films = (list: readonly Genre[] | null) => (list === null ? null : list.length ? cap(list.map((g) => kindName(g, null)).join(', ')) : 'Nothing in particular');
  const about = (list: string[] | null) => (list === null ? null : list.length ? cap(list.map((t) => inText(THEME_DEFS[t]!.label)).join(', ')) : 'Nothing in particular');
  const rows: [string, string | null, number][] = [['Goes out more for', films(p.likes), needs('drama', null, r)], ['Goes out less for', films(p.cool), needs('drama', null, r)], ['Warms to', about(p.themes), needs(null, 'war', r)], ['Cooler on', about(p.coolThemes), needs(null, 'war', r)]];
  return (
    <Section title="Audiences by region">
      <div className="panel pad stack">
        <div className="narrow"><Select label="Region" value={r} onChange={setR} options={PLACES.slice(1)} /></div>
        <KV items={[['Size', p.size], ['Calendar', p.season], ...rows.map(([k, v, l]): [string, ReactNode] => [k, v ?? <span className="dimmer">Unknown. {article(LEVEL_NAMES[l]!)} Marketing department studies this</span>])]} />
        <p className="small dim">Compared with the rest of the world.</p>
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
const SPANS = [{ id: 1, label: 'Past year' }, { id: 3, label: 'Past three years' }, { id: 5, label: 'Past five years' }, { id: 10, label: 'Past ten years' }];
/** Sizes a studio thinks in, by what the film is known or thought to have cost. */
const SIZES = [{ id: 'all', label: 'Any budget', from: 0, to: Infinity }, { id: 's', label: 'Under $15M', from: 0, to: 15e6 }, { id: 'm', label: '$15M to $40M', from: 15e6, to: 40e6 }, { id: 'l', label: '$40M to $100M', from: 40e6, to: 100e6 }, { id: 'x', label: 'Over $100M', from: 100e6, to: Infinity }];
function Kind({ genre, theme }: { genre: Genre | null; theme: string | null }) {
  const { s } = useGame();
  const [years, setYears] = useState(5);
  const [size, setSize] = useState('all');
  const span = SIZES.find((x) => x.id === size)!;
  const rivals = comparable(s, genre, theme);
  const [at, setAt] = useState(-1);
  const kinds = [genre && { genre, theme: null }, theme && { genre: null, theme }].filter((x) => !!x);
  const place = at < 0 ? null : at;
  const lacks = Math.max(0, ...kinds.map((x) => needs(x.genre, x.theme, place)));
  const ever = Object.values(s.films).filter((f) => isOut(f) && f.release && !f.digitalOnly && (!genre || f.genre === genre) && (!theme || f.theme === theme || f.theme2 === theme));
  const past = ever.filter((f) => f.release!.week >= s.week - years * 52 && reportedBudget(s, f) >= span.from && reportedBudget(s, f) < span.to);
  return (
    <div className="stack s28">
      <Back to="industry" title={nameOf({ genre, theme })}>{genre && theme && <LinkButton small kind="primary" to={href('new', `${genre}-${theme}`)}>Develop one</LinkButton>}</Back>
      <Section title="Demand and competition"><div className="panel pad stack">
        <div className="narrow"><Select label="Where" value={at} onChange={setAt} options={PLACES} /></div>
        <TwoReads genre={genre} theme={theme} place={place} />
        {lacks > s.departments.marketing.level && <p className="small dim">Unknown means your studio has not studied it. {article(LEVEL_NAMES[lacks]!)} Marketing department does.</p>}
        {pastYears(s).length > 0 && <div className="stack s4"><h3>What you thought before</h3>{pastYears(s).slice(0, 6).map((y) => <div key={y} className="row between base wrap"><span className="dim">{yearText(y)}</span><span className="stack s4">{kinds.map((x) => <Then key={x.genre ?? x.theme} x={filed(s, y, x.genre, x.theme, place)} />)}</span></div>)}</div>}
        <SeasonNote genre={genre} theme={theme} />
        <Source />
      </div></Section>
      <Section title="Playing and on the way"><div className="panel">{rivals.length ? <Table label="Competing films" rows={rivals} step={12} id={(f) => f.id} go={(f) => href('film', f.id)} me={(f) => f.studioId === s.playerId} columns={[
        { id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{s.studios[f.studioId]!.name}</div></> },
        { id: 'w', label: 'Opens', show: (f) => (f.stage === 'released' ? 'In theatres' : f.release ? dateShort(s, f.release.week) : 'Undated') },
      ]} /> : <Empty title="Nobody has announced one" />}</div></Section>
      <Section title="What past ones took" >{ever.length > 0 && <div className="fields" style={{ marginBottom: 12 }}><Select label="Released in the" value={years} onChange={setYears} options={SPANS} /><Select label="Budget" value={size} onChange={setSize} options={SIZES} /></div>}<div className="panel">{past.length ? <Table label="Past films" rows={past} sort="g" step={12} id={(f) => f.id} go={(f) => href('film', f.id)} me={(f) => f.studioId === s.playerId} columns={[
        { id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{s.studios[f.studioId]!.name}</div></> },
        { id: 'y', label: 'Opened', key: (f) => f.release!.week, show: (f) => dateShort(s, f.release!.week) },
        { id: 'k', label: 'Critics', key: (f) => f.reception?.critics ?? 0, show: (f) => (f.reception ? `${Math.round(f.reception.critics)}%` : '') },
        { id: 'c', label: 'Audience', key: (f) => f.reception?.audience ?? 0, show: (f) => f.reception?.audience.toFixed(1) ?? '' },
        { id: 'b', label: 'Budget, est.', hide: true, key: (f) => reportedBudget(s, f), show: (f) => usd(reportedBudget(s, f)) },
        { id: 'g', label: 'Worldwide', key: worldwide, show: (f) => usd(sum(f.gross)) },
      ]} /> : <Empty title="None like that in this time" />}</div><p className="small dim" style={{ marginTop: 8 }}>Actual box office and scores. Budgets of other studios are trade estimates.</p></Section>
    </div>
  );
}
