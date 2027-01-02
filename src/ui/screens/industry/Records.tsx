import { useMemo, useState } from 'react';
import { awardRecords, recordBook, type RecordRow } from '../../../engine/insight/records';
import { outWeek, player } from '../../../engine/core';
import { succession } from '../../../engine/systems/records';
import { Icon } from '../../components/Icon';
import { Empty, Section, Select } from '../../components/ui';
import { usd, yearAt, yearOf, yearText } from '../../format';
import { FilmLink, isOut } from '../../lib';
import { href } from '../../router';
import { useGame } from '../../store';

export const showRecord = (r: Pick<RecordRow, 'key' | 'money'>, x: number) => (r.money ? usd(x) : r.key === 'critics' ? `${Math.round(x)}%` : x.toFixed(1));
/** The industry's records beside the studio's own best, with everyone who held them before. */
export function RecordBook() {
  const { s, v } = useGame();
  const [year, setYear] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const rows = useMemo(() => recordBook(s, year || null), [s, v, year]); // eslint-disable-line react-hooks/exhaustive-deps
  const years = useMemo(() => [...new Set(Object.values(s.films).filter((f) => isOut(f) && f.release && !f.digitalOnly).map((f) => yearOf(s, f.release!.week)))].sort((a, b) => b - a), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const series = succession(s, 'series')[0];
  const awards = awardRecords(s);
  if (!rows.length) return <div className="panel"><Empty title="No records yet">The first openings set them.</Empty></div>;
  return (
    <div className="stack s28">
      <div className="stack">
        <div className="narrow"><Select label="Films released in" value={year} onChange={setYear} options={[{ id: 0, label: 'All time' }, ...years.map((y) => ({ id: y, label: yearText(y) }))]} /></div>
        <div className="panel rows">
          <div className="record record-head small dim" aria-hidden="true"><span>Record</span><span>Industry</span><span>{player(s).name}</span></div>
          {rows.map((r) => (
            <div key={r.key} className="record">
              <div className="record-name">{r.label}</div>
              <div><span className="small dimmer only-s">Industry </span>{r.industry && <><b className="num">{showRecord(r, r.industry.value)}</b> <FilmLink f={r.industry.film} /><span className="small dim" style={{ display: 'block' }}>{s.studios[r.industry.film.studioId]!.name}, {yearAt(s, outWeek(r.industry.film))}</span></>}</div>
              <div><span className="small dimmer only-s">Yours </span>{r.own ? r.own.film === r.industry?.film ? <span className="tag good"><Icon name="check" size={13} />You hold it</span> : <><b className="num">{showRecord(r, r.own.value)}</b> <FilmLink f={r.own.film} /></> : <span className="small dimmer">None yet</span>}</div>
              {r.before.length > 0 && <button type="button" className="link small" aria-expanded={open === r.key} onClick={() => setOpen(open === r.key ? null : r.key)}>{open === r.key ? 'Hide' : 'Held before'}</button>}
              {open === r.key && <ol className="record-past small">{r.before.slice(0, 8).map((x) => { const f = x.filmId !== null ? s.films[x.filmId] : undefined; return f && <li key={x.week}><span className="num">{showRecord(r, x.value)}</span> <FilmLink f={f} /> <span className="dim">{s.studios[f.studioId]!.name}, from {yearAt(s, x.week)}</span></li>; })}</ol>}
            </div>
          ))}
        </div>
        <p className="small dim">Best reviewed and best liked count finished runs with enough reviews and ticket buyers to judge.{year > 0 && ' One year shows what its films have taken in all.'}</p>
      </div>
      {(series || awards.length > 0) && year === 0 && (
        <Section title="Franchises and awards">
          <ul className="panel rows">
            {series && series.franchiseId !== null && s.franchises[series.franchiseId] && <li className="pad">Highest-grossing franchise: <a className="strong" href={href('series', series.franchiseId)}>{s.franchises[series.franchiseId]!.name}</a>, {usd(series.value)} from all its films. <span className="small dim">A film shared by two franchises counts in both.</span></li>}
            {awards.map((x) => <li key={x.text} className="pad">{x.filmId !== undefined || x.talentId !== undefined ? <a href={x.filmId !== undefined ? href('film', x.filmId) : href('person', x.talentId!)}>{x.text}</a> : x.text}</li>)}
          </ul>
        </Section>
      )}
    </div>
  );
}
