import { useMemo } from 'react';
import { blockers } from '../../engine/insight/inbox';
import { received, results, studioWeek } from '../../engine/insight/weekly';
import { dateShort, pct, plural, usd, weekNo, yearAt } from '../format';
import { href } from '../router';
import { ask, type Digest, useApp, useGame } from '../store';
import { Icon } from './Icon';
import { Button, cx } from './ui';

/** The weeks the page is talking about: those just run, or the last one when a game has only just been opened. */
const spanOf = (week: number, d: Digest | null): { from: number; to: number } => (d && d.to === week && d.to > d.from ? d : { from: week - 1, to: week });
const WHAT = { opening: 'Opened', digital: 'Sold', end: 'End of the run', paid: 'Paid for itself', reviews: 'First reviews' } as const;
const TAB = { opening: 'results', digital: 'money', end: 'money', paid: 'money', reviews: 'release' } as const;

/** What the weeks just run brought the studio. Tickets and the studio's own money are always two figures, and a quiet week is one line. */
export function Recap() {
  const { s, v } = useGame();
  const { digest } = useApp();
  const span = spanOf(s.week, digest);
  const r = useMemo(() => studioWeek(s, span.from, span.to - 1), [s, v, span.from, span.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = useMemo(() => results(s, span.from, span.to - 1), [s, v, span.from, span.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const cash = useMemo(() => received(s, span.from, span.to - 1), [s, v, span.from, span.to]); // eslint-disable-line react-hooks/exhaustive-deps
  if (s.week <= s.playerStart) return null;
  const many = r.to > r.from;
  const change = r.gross !== null && r.before && !many ? r.gross / r.before - 1 : null;
  return (
    <section className="recap" aria-label={many ? 'The weeks just gone' : 'Last week'}>
      <h2>{many ? `${r.to - r.from + 1} weeks to ${dateShort(s, s.week)}` : `Week ${weekNo(r.to)}, ${yearAt(s, r.to)}`}</h2>
      {r.gross !== null && (
        <div className="recap-gross">
          <b className="num">{usd(r.gross)}</b>
          <span className="small dim">in tickets worldwide{many ? ', all weeks together' : ''}{change !== null && Math.abs(change) >= 0.02 && <>, {change > 0 ? 'up' : 'down'} {pct(Math.abs(change))} on the week before</>}{r.best && r.best.rank <= 20 && <>. <a className="link" href={href('film', r.best.film.id, 'results')}>{r.best.film.title}</a> was No. {r.best.rank}{many ? ' in the last of them' : ''}</>}.</span>
        </div>
      )}
      {cash >= 1000 && <p className="small"><b className="num">{usd(cash)}</b> <span className="dim">paid to the studio by its films.</span></p>}
      {list.length > 0 && (
        <ul className="recap-list">
          {list.slice(0, 6).map((x) => <li key={x.key}><a href={href('film', x.filmId, TAB[x.kind])}><span className="link">{s.films[x.filmId]!.title}</span> <span className="small dim">{WHAT[x.kind]}</span><span className="small" style={{ display: 'block' }}>{x.text}</span></a></li>)}
          {list.length > 6 && <li className="small dim">{plural(list.length - 6, 'more result')} in the inbox.</li>}
        </ul>
      )}
      {!list.length && r.gross === null && cash < 1000 && <p className="small dim">{many ? 'Nothing of yours opened or finished.' : 'A quiet week.'}</p>}
      {r.note && !list.some((x) => x.filmId === r.note!.filmId) && <p className="small">{r.note.talentId !== undefined ? <a className="link" href={href('person', r.note.talentId)}>{r.note.text}</a> : r.note.filmId !== undefined ? <a className="link" href={href('film', r.note.filmId)}>{r.note.text}</a> : r.note.text}</p>}
    </section>
  );
}
/** Why time stopped and what came of it, in one strip above whatever page is open. It never covers anything and goes when time moves again. */
export function Since({ digest, full, onClose }: { digest: Digest; full: boolean; onClose: () => void }) {
  const { s, v } = useGame();
  const list = useMemo(() => results(s, digest.from, digest.to - 1), [s, v, digest]); // eslint-disable-line react-hooks/exhaustive-deps
  const open = blockers(s);
  const ran = digest.to - digest.from;
  const early = digest.of !== null && ran < digest.of;
  const money = digest.stops.some((x) => x.kind === 'money');
  const awards = digest.stops.find((x) => x.kind === 'awards');
  const other = digest.stops.filter((x) => (['offers', 'talent', 'offer', 'expiring', 'milestone', 'reviews', 'release'] as string[]).includes(x.kind) && !(x.filmId !== undefined && list.some((r) => r.filmId === x.filmId && x.kind !== 'offers')) || x.draft);
  const lines: { key: string; text: string; to: string | null }[] = full ? [
    ...list.map((x) => ({ key: x.key, text: `${s.films[x.filmId]!.title}: ${x.text}`, to: href('film', x.filmId, TAB[x.kind]) })),
    ...(awards ? [{ key: 'awards', text: awards.text, to: href('industry', 'awards') }] : []),
    ...other.map((x, i) => ({ key: `s${i}`, text: x.text, to: x.filmId !== undefined ? href('film', x.filmId, x.kind === 'offers' ? (['finished', 'scheduled'].includes(s.films[x.filmId]!.stage) ? 'release' : 'results') : x.draft ? 'script' : '') : x.kind === 'offer' || x.kind === 'expiring' ? href('projects', 'incoming') : null })),
  ] : [];
  if (!lines.length && !open.length && !money && !early) return null;
  const why = open.length ? open[0]!.title : money ? 'The studio has run out of cash and is living on credit.' : null;
  return (
    <section className={cx('since', open.length > 0 && 'waiting')} role="status" aria-label="What happened">
      <div className="since-in">
        <div className="grow stack s4">
          <p><span className="strong">{ran === 1 ? '1 week' : `${ran} weeks`} {early ? `of ${digest.of} ` : ''}to {dateShort(s, digest.to).replace(/, .+$/, '')}.</span>{why ? <> Stopped: {why.replace(/[.?]$/, '')}.</> : early && ' Stopped where you asked.'}</p>
          {lines.slice(0, 3).map((x) => <p key={x.key} className="small">{x.to ? <a href={x.to}>{x.text}</a> : x.text}</p>)}
          {lines.length > 3 && <p className="small dim">{lines.length - 3} more in the inbox.</p>}
        </div>
        {open.length > 0 && <Button small kind="primary" tour="needs" onClick={() => ask(open[0]!.id)}>{open.length > 1 ? `Answer ${open.length} questions` : 'Answer it'}</Button>}
        {money && !open.length && <a className="btn sm" href={href('studio', 'cash')}>See the cash</a>}
        <button type="button" className="iconbtn" aria-label="Dismiss" title="Dismiss" onClick={onClose}><Icon name="close" size={18} /></button>
      </div>
    </section>
  );
}
