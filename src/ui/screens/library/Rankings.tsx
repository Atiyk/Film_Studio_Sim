import { type ReactNode, useMemo, useState } from 'react';
import { GENRE_DEFS, type Genre, GENRES } from '../../../engine/config/genres';
import { THEMES } from '../../../engine/config/themes';
import { ageOf } from '../../../engine/core';
import { career, studioRecord } from '../../../engine/insight/people';
import { reportedBudget, tradeBooks } from '../../../engine/insight/market';
import type { Film, Talent, TalentKind } from '../../../engine/types';
import { Check, type Column, Empty, Segmented, Select, Table } from '../../components/ui';
import { num, pct, signed, usd, yearAt, yearOf, yearText } from '../../format';
import { FilmLink, isOut, Mark, StudioLink, TalentLink, worldwide } from '../../lib';
import { href, swap } from '../../router';
import { useGame } from '../../store';
import { KIND_NAME } from '../../talentTools';

const GROUPS = [{ id: 'films', label: 'Films' }, { id: 'people', label: 'People' }, { id: 'studios', label: 'Studios' }, { id: 'series', label: 'Franchises' }];
export function Rankings({ sub }: { sub: string }) {
  const at = GROUPS.some((g) => g.id === sub) ? sub : 'films';
  return (
    <div className="stack">
      <Segmented label="Rankings of" value={at} onChange={(x) => swap('library', 'rankings', x)} options={GROUPS} />
      {at === 'films' && <Films />}
      {at === 'people' && <People />}
      {at === 'studios' && <StudioRecords />}
      {at === 'series' && <SeriesRecords />}
    </div>
  );
}
const EST = 'Trade estimate: the producers\' and distributors\' share of tickets plus home income, less production and marketing. Everyone who shared in the film is counted together. Budgets of other studios are rounded.';
interface Rank {
  label: string;
  get: (f: Film) => number;
  show: (f: Film) => ReactNode;
  /** Keeps tiny samples out of ratings and ratios. */
  keep?: (f: Film) => boolean;
  low?: boolean;
  note?: string;
}
function Films() {
  const { s, v } = useGame();
  const [by, setBy] = useState('worldwide');
  const [genre, setGenre] = useState('');
  const [theme, setTheme] = useState('');
  const [year, setYear] = useState(0);
  const [series, setSeries] = useState(false);
  const money = (label: string, get: (f: Film) => number): Rank => ({ label, get, show: (f) => usd(get(f)), keep: (f) => get(f) > 0 });
  const ended = (f: Film) => f.stage === 'library' && reportedBudget(s, f) > 250_000;
  const RANKS: Record<string, Rank> = {
    worldwide: money('Worldwide', worldwide), domestic: money('Domestic', (f) => f.gross[0]), international: money('International', (f) => worldwide(f) - f.gross[0]), opening: money('Opening weekend', (f) => f.release?.openingWeekend ?? 0),
    critics: { label: 'Best reviewed', get: (f) => f.reception!.critics, show: (f) => `${f.reception!.critics}%` },
    audience: { label: 'Best loved', get: (f) => f.reception!.audience, show: (f) => f.reception!.audience.toFixed(1), keep: (f) => f.reception!.votes > 200 },
    fans: { label: 'Top on Framebook', get: (f) => f.reception!.fans, show: (f) => f.reception!.fans.toFixed(1), keep: (f) => f.reception!.votes > 200 },
    profit: { label: 'Most profitable', get: (f) => tradeBooks(s, f).net, show: (f) => <span className="good">{signed(tradeBooks(s, f).net)}</span>, keep: (f) => ended(f) && tradeBooks(s, f).net > 0, note: EST },
    roi: { label: 'Best return on cost', get: (f) => tradeBooks(s, f).back, show: (f) => `+${pct(tradeBooks(s, f).back)}`, keep: (f) => ended(f) && tradeBooks(s, f).net > 0, note: EST },
    flops: { label: 'Biggest losses', get: (f) => tradeBooks(s, f).net, show: (f) => <span className="bad">{usd(tradeBooks(s, f).net)}</span>, keep: (f) => ended(f) && tradeBooks(s, f).net < 0, low: true, note: EST },
  };
  const rank = RANKS[by]!;
  const films = useMemo(() => Object.values(s.films).filter((f) => isOut(f) && f.reception && !!f.release?.weeks.length && !f.digitalOnly), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const years = [...new Set(films.map((f) => yearOf(s, f.release!.week)))].sort((a, b) => b - a);
  const list = films.filter((f) => (rank.keep?.(f) ?? true) && (!genre || f.genre === genre || f.genre2 === genre) && (!theme || f.theme === theme || f.theme2 === theme) && (!year || yearOf(s, f.release!.week) === year) && (!series || f.franchiseId !== null)).sort((a, b) => (rank.low ? rank.get(a) - rank.get(b) : rank.get(b) - rank.get(a)) || worldwide(b) - worldwide(a)).slice(0, 200);
  const columns: Column<Film>[] = [
    { id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{s.studios[f.studioId]!.name}</div></> },
    { id: 'v', label: rank.label, show: (f) => <b>{rank.show(f)}</b> },
    { id: 'y', label: 'Opened', show: (f) => yearAt(s, f.release!.week) },
    ...(by === 'worldwide' ? [] : [{ id: 'w', label: 'Worldwide', show: (f: Film) => usd(worldwide(f)) }]),
    { id: 'b', label: 'Budget', hide: true, show: (f) => usd(reportedBudget(s, f)) },
  ];
  return (
    <div className="stack">
      <div className="fields">
        <Select label="Ranked by" value={by} onChange={setBy} options={Object.entries(RANKS).map(([id, r]) => ({ id, label: r.label }))} />
        <Select label="Genre" value={genre} onChange={setGenre} options={[{ id: '', label: 'All genres' }, ...GENRES.map((g) => ({ id: g as string, label: GENRE_DEFS[g].label }))]} />
        <Select label="Theme" value={theme} onChange={setTheme} options={[{ id: '', label: 'All themes' }, ...THEMES.map((t) => ({ id: t.id as string, label: t.label })).sort((a, b) => a.label.localeCompare(b.label))]} />
        <Select label="Year" value={year} onChange={setYear} options={[{ id: 0, label: 'All years' }, ...years.map((y) => ({ id: y, label: yearText(y) }))]} />
      </div>
      <Check label="Franchise films only" checked={series} onChange={setSeries} />
      <div className="panel">{list.length ? <Table label={rank.label} rank rows={list} id={(f) => f.id} me={(f) => f.studioId === s.playerId} go={(f) => href('film', f.id)} columns={columns} /> : <Empty title={films.length ? 'Nothing matches' : 'No films have been released yet'}>{films.length ? undefined : 'Everyone starts this world with an empty record book. The first openings are a few weeks away.'}</Empty>}</div>
      {rank.note && <p className="small dim">{rank.note}</p>}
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
        ...(kind === 'actor' ? [] : [{ id: 'b', label: 'Usual budget', hide: true, key: (x: R) => x.c.budget ?? 0, show: (x: R) => (x.c.budget ? usd(x.c.budget) : '-') }]),
        { id: 'w', label: 'Awards', key: (x) => x.c.wins * 100 + x.c.nominations, show: (x) => (x.c.nominations ? `${x.c.wins} of ${x.c.nominations}` : '-') },
      ]} /> : <Empty title="No careers yet">Records fill up as films are released.</Empty>}</div>
      <p className="small dim">Awards are wins out of nominations.</p>
    </div>
  );
}
const who = (t: Talent, age: number) => (t.retired !== null ? 'Retired' : String(age));
function StudioRecords() {
  const { s, v } = useGame();
  const rows = useMemo(() => { const all = Object.values(s.films); return Object.values(s.studios).map((st) => ({ st, r: studioRecord(s, st, all) })).filter((x) => x.r.films.length > 0); }, [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="stack">
      <div className="panel">{rows.length ? <Table label="Studio records" rank sort="g" rows={rows} id={(x) => x.st.id} me={(x) => x.st.isPlayer} go={(x) => (x.st.isPlayer ? href('studio') : href('rival', x.st.id))} columns={[
        { id: 'n', label: 'Studio', left: true, main: true, show: (x) => <span className="row"><Mark st={x.st} size={26} /><span className="strong"><StudioLink st={x.st} />{x.st.closed !== null && <span className="small dim"> closed</span>}</span></span> },
        { id: 'g', label: 'Gross, all films', key: (x) => x.r.gross, show: (x) => usd(x.r.gross) },
        { id: 'f', label: 'Films', key: (x) => x.r.films.length, show: (x) => num(x.r.films.length) },
        { id: 'h', label: 'Hits', key: (x) => x.r.hits / x.r.films.length, show: (x) => pct(x.r.hits / x.r.films.length) },
        { id: 'c', label: 'Critics', key: (x) => x.r.critics ?? 0, show: (x) => `${Math.round(x.r.critics ?? 0)}%` },
        { id: 'w', label: 'Awards', key: (x) => x.r.wins, show: (x) => x.r.wins || '-' },
      ]} /> : <Empty title="No releases yet" />}</div>
      <p className="small dim">Counts films a studio made, whoever released them. A hit made money by the trade's estimate, home income included.</p>
    </div>
  );
}
function SeriesRecords() {
  const { s } = useGame();
  const rows = Object.values(s.franchises).map((fr) => { const films = fr.films.flatMap((id) => (s.films[id] ? [s.films[id]!] : [])); return { fr, films, g: films.reduce((a, f) => a + worldwide(f), 0), w: films.reduce((a, f) => a + f.awards.filter((x) => x.won).length, 0) }; }).filter((x) => x.films.length > 0);
  return (
    <div className="panel">
      {rows.length ? <Table label="Franchises" rank rows={rows} sort="g" id={(x) => x.fr.id} me={(x) => x.fr.ownerId === s.playerId} go={(x) => href('series', x.fr.id)} columns={[
        { id: 'n', label: 'Franchise', left: true, main: true, show: (x) => <><a className="strong" href={href('series', x.fr.id)}>{x.fr.name}</a><div className="small dim">{s.studios[x.fr.ownerId]!.name}</div></> }, { id: 'g', label: 'Worldwide', key: (x) => x.g, show: (x) => usd(x.g) }, { id: 'f', label: 'Films', key: (x) => x.films.length, show: (x) => x.films.length }, { id: 'a', label: 'Per film', hide: true, key: (x) => x.g / x.films.length, show: (x) => usd(x.g / x.films.length) }, { id: 'p', label: 'Awareness', key: (x) => x.fr.awareness, show: (x) => Math.round(x.fr.awareness) }, { id: 't', label: 'Fatigue', hide: true, key: (x) => x.fr.fatigue, show: (x) => Math.round(x.fr.fatigue) }, { id: 'w', label: 'Awards', key: (x) => x.w, show: (x) => x.w || '-' },
      ]} /> : <Empty title="No franchises yet">A film becomes a franchise once its studio decides there is more to tell.</Empty>}
    </div>
  );
}
