import { Fragment, useMemo, useState } from 'react';
import { GENRE_DEFS, GENRES } from '../../../engine/config/genres';
import { THEMES } from '../../../engine/config/themes';
import { ANY, filmography, inOrder, only, type Order, type Row, type Standing, type Wanted } from '../../../engine/insight/library';
import { sum } from '../../../engine/core';
import { Icon } from '../../components/Icon';
import { Button, cx, Empty, Facts, LinkButton, More, Select } from '../../components/ui';
import { dateShort, plural, signed, usd, yearAt, yearOf, yearText } from '../../format';
import { genreName, myFilms, profitTone } from '../../lib';
import { href } from '../../router';
import { useGame } from '../../store';

/** How the list was left, so that coming back from a film finds it the same. Another studio starts with a clean one. */
interface View { of: string; want: Wanted; by: Order; up: boolean; more: boolean; n: number }
const STEP = 80;
let held: View = { of: '', want: ANY, by: 'week', up: false, more: false, n: STEP };
const COLUMNS: { id: Order; label: string; head: string; hide?: boolean; show: (r: Row) => React.ReactNode }[] = [
  { id: 'critics', label: 'Critics', head: 'Critics', hide: true, show: (r) => (r.critics === null ? null : `${r.critics}%`) },
  { id: 'audience', label: 'Audience', head: 'Audience', show: (r) => (r.audience === null ? null : r.audience.toFixed(1)) },
  { id: 'gross', label: 'Theatrical gross', head: 'Theatrical', show: (r) => (r.gross === null ? null : usd(r.gross)) },
  { id: 'profit', label: 'Profit', head: 'Profit', show: (r) => <span className={profitTone(r.profit)}>{usd(r.profit)}</span> },
];
const STATUS: Record<Standing, string> = { playing: 'In theatres', ended: 'Run ended', home: 'Straight to digital', shelved: 'Not released' };

/** Everything the studio has finished. Any column puts the list in its order, and pressing it again turns it round. */
export function Mine() {
  const { s, v } = useGame();
  const of = `${s.seed}/${s.playerId}/${s.playerStart}`;
  const [view, setView] = useState<View>(() => (held.of === of ? held : { ...held, of, want: ANY, by: 'week', up: false, more: false, n: STEP }));
  const set = (x: Partial<View>) => { held = { ...view, ...x, of }; setView(held); };
  const want = (x: Partial<Wanted>) => set({ want: { ...view.want, ...x }, n: STEP });
  const all = useMemo(() => filmography(s), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = useMemo(() => inOrder(only(s, all, view.want, (w) => yearOf(s, w)), view.by, view.up), [s, all, view.want, view.by, view.up]);
  if (!all.length) return <div className="panel"><Empty title="Your first film goes here" action={<LinkButton kind="primary" to={myFilms(s).length ? href('projects') : href('new')}>{myFilms(s).length ? 'See your projects' : 'Create a film'}</LinkButton>}>Everything the studio releases stays in the library and keeps earning for years.</Empty></div>;
  const turn = (by: Order) => set(by === view.by ? { up: !view.up } : { by, up: by === 'title' });
  const w = view.want;
  const on = [w.genre, w.theme, w.from, w.to, w.series, w.director, w.status].filter(Boolean).length;
  const years = [...new Set(all.flatMap((r) => (r.week === null ? [] : [yearOf(s, r.week)])))].sort((a, b) => a - b);
  const directors = [...new Set(all.map((r) => r.f.directorId))].flatMap((id) => (id !== null && s.talent[id] ? [{ id, label: s.talent[id]!.name }] : [])).sort((a, b) => a.label.localeCompare(b.label));
  const series = Object.values(s.franchises).filter((x) => all.some((r) => r.f.franchiseId === x.id || r.f.crossId === x.id));
  const genres = GENRES.filter((g) => all.some((r) => r.f.genre === g || r.f.genre2 === g));
  const themes = THEMES.filter((t) => all.some((r) => r.f.theme === t.id || r.f.theme2 === t.id));
  const byYear = view.by === 'week';
  const shown = list.slice(0, view.n);
  const yearOfRow = (r: Row | undefined) => (r ? (r.week === null ? 'Not released' : yearAt(s, r.week)) : null);
  const head = (id: Order, label: string, left = false, hide = false) => (
    <th key={id} scope="col" className={cx(left && 'l', hide && 'hide-s')} aria-sort={view.by === id ? (view.up ? 'ascending' : 'descending') : undefined}>
      <button type="button" onClick={() => turn(id)}>{label}{view.by === id && <Icon name={view.up ? 'up' : 'down'} size={14} />}</button>
    </th>
  );
  return (
    <div className="stack s20">
      <Facts items={[['Films', all.length], ['Worldwide theatrical gross', all.some((r) => r.gross !== null) ? usd(sum(all.map((r) => r.gross ?? 0))) : <span key="none" className="dim">No theatrical releases</span>], ...(all.some((r) => r.licence) ? [['Paid by digital services', usd(sum(all.map((r) => r.licence)))] as [string, string]] : []), ['Profit so far', signed(sum(all.map((r) => r.profit)))], ['Awards', sum(all.map((r) => r.f.awards.filter((x) => x.won).length))]]} />
      {all.length > 3 && (
        <div className="stack s8">
          <div className="filmbar">
            <input className="input" type="search" placeholder="Title, person or series" aria-label="Search your films" value={w.q} onChange={(e) => want({ q: e.target.value })} />
            <div className="only-s"><Select label="Order" hideLabel value={`${view.by}${view.up ? '+' : '-'}`} onChange={(x) => set({ by: x.slice(0, -1) as Order, up: x.endsWith('+') })} options={[{ id: 'week-', label: 'Newest first' }, { id: 'week+', label: 'Oldest first' }, { id: 'title+', label: 'Title, A to Z' }, { id: 'title-', label: 'Title, Z to A' }, ...COLUMNS.flatMap((c) => [{ id: `${c.id}-`, label: `${c.label}, highest first` }, { id: `${c.id}+`, label: `${c.label}, lowest first` }])]} /></div>
            <Button kind="quiet" onClick={() => set({ more: !view.more })}>{view.more ? 'Hide filters' : on ? `Filters (${on})` : 'Filters'}</Button>
            {(on > 0 || w.q) && <Button kind="quiet" onClick={() => set({ want: ANY, n: STEP })}>Clear</Button>}
          </div>
          {view.more && (
            <div className="fields">
              <Select label="Genre" value={w.genre} onChange={(genre) => want({ genre })} options={[{ id: '', label: 'All genres' }, ...genres.map((g) => ({ id: g as string, label: GENRE_DEFS[g].label }))]} />
              <Select label="Theme" value={w.theme} onChange={(theme) => want({ theme })} options={[{ id: '', label: 'All themes' }, ...themes.map((t) => ({ id: t.id as string, label: t.label })).sort((a, b) => a.label.localeCompare(b.label))]} />
              <Select label="From" value={w.from} onChange={(from) => want({ from, ...(w.to && from > w.to ? { to: from } : {}) })} options={[{ id: 0, label: 'The first year' }, ...years.map((y) => ({ id: y, label: yearText(y) }))]} />
              <Select label="To" value={w.to} onChange={(to) => want({ to, ...(to && w.from > to ? { from: to } : {}) })} options={[{ id: 0, label: 'Now' }, ...years.map((y) => ({ id: y, label: yearText(y) }))]} />
              <Select label="Director" value={w.director} onChange={(director) => want({ director })} options={[{ id: 0, label: 'Anybody' }, ...directors]} />
              {series.length > 0 && <Select label="Franchise" value={w.series} onChange={(x) => want({ series: x })} options={[{ id: 0, label: 'Any film' }, { id: -1, label: 'Part of a franchise' }, ...series.map((x) => ({ id: x.id, label: x.name }))]} />}
              <Select label="Status" value={w.status} onChange={(status) => want({ status })} options={[{ id: '' as Wanted['status'], label: 'Any' }, ...(Object.keys(STATUS) as Standing[]).filter((x) => all.some((r) => r.status === x)).map((id) => ({ id: id as Wanted['status'], label: STATUS[id] }))]} />
            </div>
          )}
          {(on > 0 || w.q) && <p className="small dim" role="status">{plural(list.length, 'film')} of {all.length}</p>}
        </div>
      )}
      <div className="panel">
        {list.length ? (
          <div className="tablewrap" tabIndex={0} role="region" aria-label="Your films">
            <table className="films">
              <thead><tr>{head('title', 'Film', true)}{head('week', 'Released', false, true)}{COLUMNS.map((c) => head(c.id, c.head, false, !!c.hide))}</tr></thead>
              <tbody>
                {shown.map((r, i) => (
                  <Fragment key={r.f.id}>
                    {byYear && yearOfRow(r) !== yearOfRow(shown[i - 1]) && <tr className="year"><th scope="colgroup" colSpan={6}>{yearOfRow(r)}</th></tr>}
                    <tr data-go="" onClick={(e) => { if (!(e.target as HTMLElement).closest('a,button')) window.location.hash = href('film', r.f.id); }}>
                      <td className="l main-col">
                        <a className="strong" href={href('film', r.f.id)}>{r.f.title}</a>
                        <div className="small dim">{r.week !== null && <span className="only-s">{byYear ? dateShort(s, r.week).replace(/, .+$/, '') : dateShort(s, r.week)}. </span>}{genreName(r.f)}{r.status !== 'ended' && <span className={cx(r.status === 'playing' && 'accent')}>. {STATUS[r.status]}{r.status === 'home' && r.licence > 0 && `, sold for ${usd(r.licence)}`}</span>}</div>
                        {r.word && <div className="small word">{r.word}</div>}
                      </td>
                      <td className="hide-s">{r.week === null ? <None /> : byYear ? dateShort(s, r.week).replace(/, .+$/, '') : dateShort(s, r.week)}</td>
                      {COLUMNS.map((c) => <td key={c.id} className={cx(c.hide && 'hide-s')}>{c.show(r) ?? <None />}</td>)}
                    </tr>
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty title="No films match" />}
        {list.length > view.n && <More left={list.length - view.n} onClick={() => set({ n: view.n + STEP * 2 })} />}
      </div>
      <p className="small dim">Profit is what has come in less what was spent, to date. Home income keeps adding to it.</p>
    </div>
  );
}
/** There is no figure, which is not the same as nought. */
const None = () => <span className="dimmer"><span aria-hidden="true">–</span><span className="sr">None</span></span>;
