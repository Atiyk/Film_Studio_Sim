import { useMemo } from 'react';
import { standings } from '../../engine/insight/trades';
import { studioWeek } from '../../engine/insight/weekly';
import { player } from '../../engine/core';
import { dateShort, pct, usd, weekNo, yearAt } from '../format';
import { href } from '../router';
import { useApp, useGame } from '../store';
import { waitingFilms } from '../lib';
import { cx } from './ui';

/** The week just gone, or the stretch of weeks just skipped, in one card. It never asks for anything. */
export function Recap({ slim }: { slim?: boolean }) {
  const { s, v } = useGame();
  const { digest } = useApp();
  const span = digest && digest.to === s.week && digest.to > digest.from ? digest : { from: s.week - 1, to: s.week };
  const r = useMemo(() => studioWeek(s, span.from, span.to - 1), [s, v, span.from, span.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const place = useMemo(() => (slim ? undefined : standings(s, 'made').find((x) => x.studioId === s.playerId)), [s, v, slim]); // eslint-disable-line react-hooks/exhaustive-deps
  if (s.week <= s.playerStart) return null;
  const many = r.to > r.from;
  const change = r.gross !== null && r.before ? r.gross / r.before - 1 : null;
  const counts: [number, string][] = [[r.development, 'in development'], [r.production, 'in production'], [r.ready, 'ready or dated'], [r.playing, 'in theatres']];
  const busy = counts.filter(([n]) => n > 0);
  const mine = s.decisions.length ? null : waitingFilms(s)[0];
  return (
    <section className={cx('recap', slim && 'slim')} aria-label={many ? 'The weeks just gone' : 'Last week'}>
      <div className="row between base">
        <span className="strong">{many ? `${r.to - r.from + 1} weeks to ${dateShort(s, s.week)}` : `Week ${weekNo(r.to)}, ${yearAt(s, r.to)}`}</span>
        {!slim && <span className="small dim clip">{player(s).name}</span>}
      </div>
      {r.gross !== null && (
        <div className="recap-gross">
          <b className="num">{usd(r.gross)}</b>
          <span className="small dim">at the box office worldwide{many ? ', all weeks together' : ''}{change !== null && !many && Math.abs(change) >= 0.02 && <>, <span className={change > 0 ? 'good' : undefined}>{change > 0 ? 'up' : 'down'} {pct(Math.abs(change))}</span></>}{r.best && r.best.rank <= 20 && <>. <a className="link" href={href('film', r.best.film.id, 'results')}>{r.best.film.title}</a> is No. {r.best.rank}</>}</span>
        </div>
      )}
      {place && <p className="small"><a className="link" href={href('industry', 'boxoffice', 'recap')}>No. {place.rank} of the studios with films in theatres</a> last week{place.moved ? `, ${place.moved > 0 ? 'up' : 'down'} ${Math.abs(place.moved)}` : ''}. {usd(place.domestic)} domestic, {usd(place.worldwide)} worldwide.</p>}
      <p className="small">{busy.length ? busy.map(([n, w]) => `${n} ${w}`).join(', ') : 'No films in work'}.</p>
      {r.note && <p className="small">{r.note.talentId !== undefined ? <a className="link" href={href('person', r.note.talentId)}>{r.note.text}</a> : r.note.filmId !== undefined ? <a className="link" href={href('film', r.note.filmId)}>{r.note.text}</a> : r.note.text}</p>}
      {!slim && mine && <p className="small dim">Next: <a className="link" href={href('film', mine.id)}>{mine.title}</a></p>}
    </section>
  );
}
