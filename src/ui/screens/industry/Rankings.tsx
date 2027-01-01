import { type ReactNode, useMemo, useState } from 'react';
import { GENRE_DEFS, type Genre, GENRES } from '../../../engine/config/genres';
import { THEMES } from '../../../engine/config/themes';
import { ageOf } from '../../../engine/core';
import { togglePin } from '../../../engine/commands';
import { career } from '../../../engine/insight/people';
import { MEASURE_IDS, MEASURES, pinName, places, samePin, SPANS } from '../../../engine/insight/standing';
import { identityOf } from '../../../engine/systems/brand';
import { seriesStatus } from '../../../engine/systems/series';
import { isOriginal } from '../../../engine/insight/review';
import { reportedBudget } from '../../../engine/insight/market';
import type { Film, Pin, Talent, TalentKind } from '../../../engine/types';
import { Check, type Column, Empty, Segmented, Select, Table } from '../../components/ui';
import { num, usd, yearAt, yearOf, yearText } from '../../format';
import { FilmLink, isOut, Mark, StudioLink, TalentLink, worldwide } from '../../lib';
import { href, swap } from '../../router';
import { act, useGame } from '../../store';
import { Icon } from '../../components/Icon';
import { RecordBook } from './Records';
import { KIND_NAME } from '../../talentTools';

const GROUPS = [{ id: 'films', label: 'Films' }, { id: 'people', label: 'People' }, { id: 'studios', label: 'Studios' }, { id: 'series', label: 'Franchises' }, { id: 'records', label: 'Records' }];
export function Rankings({ sub }: { sub: string }) {
  const at = GROUPS.some((g) => g.id === sub) ? sub : 'films';
  return (
    <div className="stack">
      <Segmented label="Rankings of" value={at} onChange={(x) => swap('industry', 'rankings', x)} options={GROUPS} />
      {at === 'films' && <Films />}
      {at === 'people' && <People />}
      {at === 'studios' && <StudioRecords />}
      {at === 'series' && <SeriesRecords />}
      {at === 'records' && <RecordBook />}
    </div>
  );
}
interface Rank {
  label: string;
  get: (f: Film) => number;
  show: (f: Film) => ReactNode;
  /** Keeps tiny samples out of ratings and ratios. */
  keep?: (f: Film) => boolean;
  note?: string;
}
function Films() {
  const { s, v } = useGame();
  const [by, setBy] = useState('worldwide');
  const [genre, setGenre] = useState('');
  const [theme, setTheme] = useState('');
  const [year, setYear] = useState(0);
  const [kind, setKind] = useState<'' | 'original' | 'series'>('');
  const [own, setOwn] = useState(false);
  const money = (label: string, get: (f: Film) => number): Rank => ({ label, get, show: (f) => usd(get(f)), keep: (f) => get(f) > 0 });
  const RANKS: Record<string, Rank> = {
    worldwide: money('Worldwide', worldwide), domestic: money('Domestic', (f) => f.gross[0]), international: money('International', (f) => worldwide(f) - f.gross[0]), opening: money('Opening weekend', (f) => f.release?.openingWeekend ?? 0),
    critics: { label: 'Best reviewed', get: (f) => f.reception!.critics, show: (f) => `${f.reception!.critics}%` },
    audience: { label: 'Best loved', get: (f) => f.reception!.audience, show: (f) => f.reception!.audience.toFixed(1), keep: (f) => f.reception!.votes > 200 },
    fans: { label: 'Top on Framebook', get: (f) => f.reception!.fans, show: (f) => f.reception!.fans.toFixed(1), keep: (f) => f.reception!.votes > 200 },
    awards: { label: 'Awards won', get: (f) => f.awards.filter((a) => a.won).length + f.awards.length / 1000, show: (f) => `${f.awards.filter((a) => a.won).length} of ${f.awards.length}`, keep: (f) => f.awards.some((a) => a.won), note: 'Wins out of nominations, at both ceremonies.' },
    legs: { label: 'Longest legs', get: (f) => f.gross[0] / Math.max(1, f.release!.openingWeekend), show: (f) => `${(f.gross[0] / Math.max(1, f.release!.openingWeekend)).toFixed(1)}x`, keep: (f) => f.stage === 'library' && f.release!.openingWeekend > 1e6, note: 'Domestic total against the opening weekend. Films that opened in at least $1M.' },
  };
  const rank = RANKS[by]!;
  const films = useMemo(() => Object.values(s.films).filter((f) => isOut(f) && f.reception && !!f.release?.weeks.length && !f.digitalOnly), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const years = [...new Set(films.map((f) => yearOf(s, f.release!.week)))].sort((a, b) => b - a);
  const list = films.filter((f) => (rank.keep?.(f) ?? true) && (!genre || f.genre === genre || f.genre2 === genre) && (!theme || f.theme === theme || f.theme2 === theme) && (!year || yearOf(s, f.release!.week) === year) && (!kind || (kind === 'original' ? isOriginal(f) : f.franchiseId !== null)) && (!own || f.studioId === s.playerId)).sort((a, b) => rank.get(b) - rank.get(a) || worldwide(b) - worldwide(a)).slice(0, 200);
  const columns: Column<Film>[] = [
    { id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{s.studios[f.studioId]!.name}{f.stage === 'released' && ', in theatres now'}</div></> },
    { id: 'v', label: rank.label, show: (f) => <b>{rank.show(f)}</b> },
    { id: 'y', label: 'Opened', show: (f) => yearAt(s, f.release!.week) },
    ...(by === 'worldwide' ? [] : [{ id: 'w', label: 'Worldwide', show: (f: Film) => usd(worldwide(f)) }]),
    { id: 'b', label: 'Budget, est.', hide: true, show: (f) => usd(reportedBudget(s, f)) },
  ];
  return (
    <div className="stack">
      <div className="fields">
        <Select label="Ranked by" value={by} onChange={setBy} options={Object.entries(RANKS).map(([id, r]) => ({ id, label: r.label }))} />
        <Select label="Genre" value={genre} onChange={setGenre} options={[{ id: '', label: 'All genres' }, ...GENRES.map((g) => ({ id: g as string, label: GENRE_DEFS[g].label }))]} />
        <Select label="Theme" value={theme} onChange={setTheme} options={[{ id: '', label: 'All themes' }, ...THEMES.map((t) => ({ id: t.id as string, label: t.label })).sort((a, b) => a.label.localeCompare(b.label))]} />
        <Select label="Kind of story" value={kind} onChange={setKind} options={[{ id: '', label: 'Any' }, { id: 'original', label: 'Original stories' }, { id: 'series', label: 'Franchise films' }]} />
        <Select label="Released in" value={year} onChange={setYear} options={[{ id: 0, label: 'All years' }, ...years.map((y) => ({ id: y, label: yearText(y) }))]} />
      </div>
      <Check label="My films only" checked={own} onChange={setOwn} />
      <div className="panel">{list.length ? <Table label={rank.label} rank rows={list} id={(f) => f.id} me={(f) => f.studioId === s.playerId} go={(f) => href('film', f.id)} columns={columns} /> : <Empty title={films.length ? 'Nothing matches' : 'No films have been released yet'}>{films.length ? undefined : 'Everyone starts this world with an empty record book. The first openings are a few weeks away.'}</Empty>}</div>
      {(rank.note || year > 0 || kind === 'original') && <p className="small dim">{[rank.note, year > 0 && `Films that opened in ${yearText(year)}, with everything they have taken since.`, kind === 'original' && 'Original stories are not based on anything and do not continue anything. The first film of a series counts.'].filter(Boolean).join(' ')}</p>}
    </div>
  );
}
function People() {
  const { s, v } = useGame();
  const [kind, setKind] = useState<TalentKind>('actor');
  const [genre, setGenre] = useState('');
  const rows = useMemo(() => Object.values(s.talent).filter((t) => t.kind === kind && t.films.length > 0).map((t) => ({ t, c: career(s, t) })).filter((x) => x.c.films.length > 0), [s, v, kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = rows.filter((x) => !genre || x.c.genres[0]?.genre === genre);
  type R = (typeof rows)[number];
  return (
    <div className="stack">
      <div className="fields">
        <Select label="Profession" value={kind} onChange={setKind} options={(['actor', 'director', 'writer'] as const).map((k) => ({ id: k, label: KIND_NAME[k][1] }))} />
        <Select label="Mostly makes" value={genre} onChange={setGenre} options={[{ id: '', label: 'Any genre' }, ...GENRES.map((g) => ({ id: g as string, label: GENRE_DEFS[g as Genre].label }))]} />
      </div>
      <div className="panel">{list.length ? <Table key={kind} label="Career records" rank sort="g" rows={list} id={(x) => x.t.id} go={(x) => href('person', x.t.id)} columns={[
        { id: 'n', label: 'Name', left: true, main: true, up: true, key: (x) => x.t.name, show: (x) => <><TalentLink t={x.t} /><div className="small dim">{who(x.t, ageOf(s, x.t))}{x.c.genres[0] && `, mostly ${GENRE_DEFS[x.c.genres[0].genre].label.toLowerCase()}`}</div></> },
        { id: 'g', label: 'Career gross', key: (x) => x.c.gross, show: (x) => usd(x.c.gross) },
        { id: 'f', label: 'Films', key: (x) => x.c.films.length, show: (x) => x.c.films.length },
        ...(kind === 'actor' ? [{ id: 'l', label: 'Leads', hide: true, key: (x: R) => x.c.leads, show: (x: R) => x.c.leads }] : []),
        { id: 'c', label: 'Critics', key: (x) => x.c.critics ?? 0, show: (x) => (x.c.critics === null ? '-' : `${Math.round(x.c.critics)}%`) },
        { id: 'a', label: 'Audience', hide: true, key: (x) => x.c.audience ?? 0, show: (x) => x.c.audience?.toFixed(1) ?? '-' },
        ...(kind === 'actor' ? [] : [{ id: 'b', label: 'Usual budget, est.', hide: true, key: (x: R) => x.c.budget ?? 0, show: (x: R) => (x.c.budget ? usd(x.c.budget) : '-') }]),
        { id: 'w', label: 'Awards', key: (x) => x.c.wins * 100 + x.c.nominations, show: (x) => (x.c.nominations ? `${x.c.wins} of ${x.c.nominations}` : '-') },
      ]} /> : <Empty title="No careers yet">Records fill up as films are released.</Empty>}</div>
      <p className="small dim">Awards are wins out of nominations.</p>
    </div>
  );
}
const who = (t: Talent, age: number) => (t.retired !== null ? 'Retired' : String(age));
/** The same companies by several measures, so that a small one can be the best at something without being the biggest. */
function StudioRecords() {
  const { s, v } = useGame();
  const [q, setQ] = useState<Question>({ measure: 'gross', genre: null, span: 3, small: false });
  const set = (p: Partial<Question>) => setQ({ ...q, ...p });
  const rows = useMemo(() => places(s, q), [s, v, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const on = (s.pins ?? []).some((x) => samePin(x, q));
  const m = MEASURES[q.measure];
  return (
    <div className="stack">
      <div className="fields">
        <Select label="Ranked by" value={q.measure} onChange={(measure) => set({ measure })} options={MEASURE_IDS.map((id) => ({ id, label: MEASURES[id].label }))} />
        <Select label="Genre" value={q.genre ?? ''} onChange={(g: Genre | '') => set({ genre: g || null })} options={[{ id: '', label: 'All genres' }, ...GENRES.map((g) => ({ id: g, label: GENRE_DEFS[g].label }))]} />
        <Select label="Films from" value={q.span} onChange={(span) => set({ span })} options={SPANS.map((x) => ({ id: x.id, label: x.label }))} />
        <Select label="Companies" value={q.small ? 'small' : 'all'} onChange={(x) => set({ small: x === 'small' })} options={[{ id: 'all', label: 'Everybody' }, { id: 'small', label: 'Outside the majors' }]} />
      </div>
      <div className="row wrap between"><p className="small dim grow">{m.note}</p><button type="button" className="btn sm follow" aria-pressed={on} onClick={() => act((g) => togglePin(g, q), on ? 'No longer on your Identity page.' : 'Your place in this table is on your Identity page.')}><Icon name={on ? 'check' : 'plus'} size={16} />{on ? 'Tracking' : 'Track this table'}</button></div>
      <div className="panel">{rows.length ? <Table key={pinName(q)} label={pinName(q)} rows={rows} id={(x) => x.st.id} me={(x) => x.st.isPlayer} go={(x) => (x.st.isPlayer ? href('studio') : href('rival', x.st.id))} columns={[
        { id: 'p', label: 'No.', left: true, show: (x) => x.place },
        { id: 'n', label: 'Studio', left: true, main: true, show: (x) => <span className="row"><Mark st={x.st} size={26} /><span className="stack" style={{ gap: 0 }}><span className="strong"><StudioLink st={x.st} /></span>{x.st.closed !== null && <span className="small dim"> closed</span>}<span className="small dim hide-s">{identityOf(s, x.st).main ?? 'No settled reputation'}</span></span></span> },
        { id: 'v', label: m.label, show: (x) => <b>{x.show}</b> },
        { id: 'f', label: 'Films', hide: true, show: (x) => num(x.films) },
        { id: 'b', label: q.measure === 'gross' || q.measure === 'series' ? 'Biggest' : q.measure === 'awards' ? 'Most honored' : 'Best', left: true, hide: true, show: (x) => <FilmLink f={x.best} /> },
      ]} /> : <Empty title="Nobody qualifies yet">{m.least > 1 ? `A studio needs ${m.least} films of this kind from these years.` : 'Nothing of this kind has come out in these years.'}</Empty>}</div>
      <p className="small dim">Films count for the studio that made them, whoever released them.</p>
    </div>
  );
}
type Question = Pick<Pin, 'measure' | 'genre' | 'span' | 'small'>;
function SeriesRecords() {
  const { s } = useGame();
  const rows = Object.values(s.franchises).map((fr) => { const films = fr.films.flatMap((id) => (s.films[id] ? [s.films[id]!] : [])); return { fr, films, g: films.reduce((a, f) => a + worldwide(f), 0), w: films.reduce((a, f) => a + f.awards.filter((x) => x.won).length, 0) }; }).filter((x) => x.films.length > 0);
  return (
    <div className="panel">
      {rows.length ? <Table label="Franchises" rank rows={rows} sort="g" id={(x) => x.fr.id} me={(x) => x.fr.ownerId === s.playerId} go={(x) => href('series', x.fr.id)} columns={[
        { id: 'n', label: 'Franchise', left: true, main: true, show: (x) => <><a className="strong" href={href('series', x.fr.id)}>{x.fr.name}</a><div className="small dim">{s.studios[x.fr.ownerId]!.name}</div></> }, { id: 'g', label: 'Worldwide', key: (x) => x.g, show: (x) => usd(x.g) }, { id: 'f', label: 'Films', key: (x) => x.films.length, show: (x) => x.films.length }, { id: 'a', label: 'Per film', hide: true, key: (x) => x.g / x.films.length, show: (x) => usd(x.g / x.films.length) }, { id: 'p', label: 'Audience', left: true, hide: true, show: (x) => seriesStatus(s, x.fr).word }, { id: 'w', label: 'Awards', key: (x) => x.w, show: (x) => x.w || '-' },
      ]} /> : <Empty title="No franchises yet">A film becomes a franchise once its studio decides there is more to tell.</Empty>}
    </div>
  );
}
