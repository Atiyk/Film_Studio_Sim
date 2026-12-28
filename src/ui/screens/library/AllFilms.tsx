import { useMemo, useState } from 'react';
import { GENRE_DEFS, GENRES } from '../../../engine/config/genres';
import { THEMES } from '../../../engine/config/themes';
import { releasedBy } from '../../../engine/systems/shares';
import type { Film } from '../../../engine/types';
import { Button, type Column, Empty, Select, Table } from '../../components/ui';
import { dateShort, plural, short, usd, yearAt, yearOf, yearText } from '../../format';
import { FilmLink, genreName, isOut, isPublic, worldwide } from '../../lib';
import { href } from '../../router';
import { useGame } from '../../store';

type Status = 'out' | 'playing' | 'coming';
const BLANK = { q: '', status: 'out' as Status, genre: '', theme: '', year: 0, studio: -1, series: 0, awards: '', person: 0, critics: 0 };
/** Every film the public knows about, searchable by any fact on its page. */
export function AllFilms() {
  const { s, v } = useGame();
  const [f, setF] = useState(BLANK);
  const [more, setMore] = useState(false);
  const set = (x: Partial<typeof BLANK>) => setF({ ...f, ...x });
  const films = useMemo(() => Object.values(s.films).filter((x) => isPublic(x)), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const text = f.q.trim().toLowerCase();
  const year = (x: Film) => yearOf(s, x.release?.week ?? x.created);
  const people = (x: Film) => [x.directorId, x.script.writerId, ...x.characters.map((c) => c.actorId)].flatMap((id) => (id !== null && s.talent[id] ? [s.talent[id]!] : []));
  const has = (x: Film) =>
    (f.status === 'out' ? isOut(x) : f.status === 'playing' ? x.stage === 'released' && !!x.release?.weeks.length : !isOut(x)) &&
    (!f.genre || x.genre === f.genre || x.genre2 === f.genre) && (!f.theme || x.theme === f.theme || x.theme2 === f.theme) && (!f.year || year(x) === f.year) && (f.studio < 0 || x.studioId === f.studio) &&
    (!f.series || (f.series < 0 ? x.franchiseId !== null : x.franchiseId === f.series)) && (!f.awards || x.awards.some((a) => f.awards === 'nominated' || a.won)) && (!f.critics || (x.reception?.critics ?? 0) >= f.critics) &&
    (!text || x.title.toLowerCase().includes(text) || people(x).some((t) => t.name.toLowerCase().includes(text)));
  const list = films.filter(has);
  const years = [...new Set(films.filter(isOut).map(year))].sort((a, b) => b - a);
  const studios = Object.values(s.studios).sort((a, b) => Number(b.isPlayer) - Number(a.isPlayer) || a.name.localeCompare(b.name));
  const series = Object.values(s.franchises).filter((x) => x.films.length).sort((a, b) => a.name.localeCompare(b.name));
  const out = f.status !== 'coming';
  const on = [f.theme, f.studio >= 0, f.series, f.awards, f.critics].filter(Boolean).length;
  const rated = (x: Film) => isOut(x) && x.reception !== null;
  const columns: Column<Film>[] = [
    { id: 't', label: 'Film', left: true, main: true, up: true, key: (x) => x.title, show: (x) => <><FilmLink f={x} /><div className="small dim clip">{genreName(x)}, {s.studios[x.studioId]!.name}</div></> },
    { id: 'y', label: out ? 'Released' : 'Opens', key: (x) => x.release?.week ?? (out ? x.created : 0), show: (x) => (x.release ? (out ? yearAt(s, x.release.week) : dateShort(s, x.release.week)) : out ? yearText(year(x)) : 'Undated') },
    ...(out ? [
      { id: 'c', label: 'CriticWire', key: (x: Film) => (rated(x) ? x.reception!.critics : -1), show: (x: Film) => (rated(x) ? `${x.reception!.critics}%` : '') },
      { id: 'a', label: 'FilmIndex', key: (x: Film) => (x.reception?.votes ? x.reception.audience : -1), show: (x: Film) => (x.reception?.votes ? x.reception.audience.toFixed(1) : '') },
      { id: 'f', label: 'Framebook', hide: true, key: (x: Film) => (x.reception?.votes ? x.reception.fans : -1), show: (x: Film) => (x.reception?.votes ? x.reception.fans.toFixed(1) : '') },
      { id: 'p', label: 'Votes', hide: true, key: (x: Film) => x.reception?.votes ?? 0, show: (x: Film) => (x.reception?.votes ? short(x.reception.votes) : '') },
      { id: 'w', label: 'Worldwide', key: worldwide, show: (x: Film) => (worldwide(x) ? usd(worldwide(x)) : x.digitalOnly ? 'Digital' : '') },
    ] : [{ id: 'd', label: 'Distributor', left: true, hide: true, show: (x: Film) => (x.release ? (s.studios[releasedBy(s, x)]?.name ?? s.distributors[releasedBy(s, x)]?.name ?? '') : '') }]),
  ];
  return (
    <div className="stack">
      <input className="input" type="search" placeholder="Title, actor, director or writer" aria-label="Search films and people" value={f.q} onChange={(e) => set({ q: e.target.value })} />
      <div className="fields">
        <Select label="Show" value={f.status} onChange={(status) => set({ status })} options={[{ id: 'out', label: 'Released' }, { id: 'playing', label: 'In theatres now' }, { id: 'coming', label: 'Upcoming' }]} />
        <Select label="Genre" value={f.genre} onChange={(genre) => set({ genre })} options={[{ id: '', label: 'All genres' }, ...GENRES.map((g) => ({ id: g as string, label: GENRE_DEFS[g].label }))]} />
        {f.status === 'out' && <Select label="Year" value={f.year} onChange={(y) => set({ year: y })} options={[{ id: 0, label: 'All years' }, ...years.map((y) => ({ id: y, label: yearText(y) }))]} />}
        {more && <>
          <Select label="Theme" value={f.theme} onChange={(theme) => set({ theme })} options={[{ id: '', label: 'All themes' }, ...THEMES.map((t) => ({ id: t.id as string, label: t.label })).sort((a, b) => a.label.localeCompare(b.label))]} />
          <Select label="Studio" value={f.studio} onChange={(studio) => set({ studio })} options={[{ id: -1, label: 'All studios' }, ...studios.map((x) => ({ id: x.id, label: x.name }))]} />
          <Select label="Franchise" value={f.series} onChange={(x) => set({ series: x })} options={[{ id: 0, label: 'Any' }, { id: -1, label: 'Part of a franchise' }, ...series.map((x) => ({ id: x.id, label: x.name }))]} />
          <Select label="Awards" value={f.awards} onChange={(awards) => set({ awards })} options={[{ id: '', label: 'Any' }, { id: 'nominated', label: 'Nominated' }, { id: 'won', label: 'Won' }]} />
          <Select label="Critics" value={f.critics} onChange={(critics) => set({ critics })} options={[{ id: 0, label: 'Any score' }, { id: 60, label: '60% or more' }, { id: 75, label: '75% or more' }, { id: 90, label: '90% or more' }]} />
        </>}
      </div>
      <div className="row between"><span className="small dim">{plural(list.length, 'film')}</span><span className="row s6">{(on > 0 || f.q || f.genre || f.year > 0) && <Button small kind="quiet" onClick={() => setF({ ...BLANK, status: f.status })}>Clear</Button>}<Button small kind="quiet" onClick={() => setMore(!more)}>{more ? 'Fewer filters' : `More filters${on ? ` (${on})` : ''}`}</Button></span></div>
      <div className="panel">
        {list.length ? <Table key={f.status} label="Films" rows={list} sort="y" id={(x) => x.id} go={(x) => href('film', x.id)} me={(x) => x.studioId === s.playerId} columns={columns} /> : <Empty title={films.length ? 'No films match' : 'No films yet'}>{films.length ? undefined : 'Every studio starts this world without a back catalogue. The first films open in a few weeks.'}</Empty>}
      </div>
    </div>
  );
}
