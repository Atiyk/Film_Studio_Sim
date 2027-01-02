import { useMemo } from 'react';
import { blockers } from '../../engine/insight/inbox';
import { followed, type Line, steps } from '../../engine/insight/period';
import type { GameState } from '../../engine/types';
import { received, results, studioWeek } from '../../engine/insight/weekly';
import { dateShort, plural, usd, versus, weeks } from '../format';
import { href } from '../router';
import { ask, type Digest, useGame } from '../store';
import { Icon } from './Icon';
import { OpeningCard } from './Opening';
import { Button, cx } from './ui';

/** The weeks the page is talking about: those last run, or the last one when nothing was written down about them. */
const spanOf = (s: GameState): { from: number; to: number } => (s.lastRun && s.lastRun.to === s.week ? s.lastRun : { from: s.week - 1, to: s.week });
const WHAT = { opening: 'Opened', abroad: 'Opened abroad', digital: 'Sold', end: 'End of the run', paid: 'Paid for itself', reviews: 'First reviews' } as const;
const TAB = { opening: 'results', abroad: 'results', digital: 'money', end: 'money', paid: 'money', reviews: 'release' } as const;

const goTo = (x: Line): string | null =>
  x.to === 'incoming' ? href('projects', 'incoming') : x.to === 'person' ? href('person', x.talentId!) : x.to === 'studio' ? href('rival', x.studioId!) : x.filmId !== undefined ? href('film', x.filmId, x.to === 'offers' ? 'release' : '') : null;
/** What the weeks just run brought the studio: cash, tickets and what moved, each under its own name. A quiet stretch is one line. */
export function Recap() {
  const { s, v } = useGame();
  const span = spanOf(s);
  const run = s.lastRun?.to === s.week ? s.lastRun : null;
  const x = useMemo(() => ({ r: studioWeek(s, span.from, span.to - 1), list: results(s, span.from, span.to - 1), paid: received(s, span.from, span.to - 1), moves: run ? steps(s, run) : [], others: followed(s, span) }), [s, v, span.from, span.to]); // eslint-disable-line react-hooks/exhaustive-deps
  if (s.week <= s.playerStart) return null;
  const { r, list, paid, moves, others } = x;
  const n = span.to - span.from;
  const many = n > 1;
  const change = r.gross !== null && r.before && !many ? r.gross / r.before - 1 : null;
  const net = run ? run.cash[1] - run.cash[0] : 0;
  // An opening has a place of its own above the rest. With many at once the others are lines like everything else.
  const openings = list.filter((y) => y.kind === 'opening').slice(0, 3);
  const rows = [
    ...list.filter((y) => !openings.includes(y)).map((y) => ({ key: y.key, to: href('film', y.filmId, TAB[y.kind]) as string | null, name: s.films[y.filmId]!.title, tag: WHAT[y.kind] as string, text: y.text })),
    ...moves.map((y) => ({ key: y.key, to: goTo(y), name: y.filmId !== undefined ? s.films[y.filmId]!.title : '', tag: '', text: y.text })),
  ];
  const quiet = !rows.length && !openings.length && !others.length && r.gross === null && paid < 1000;
  return (
    <section className="recap" aria-label={many ? 'The weeks just gone' : 'Last week'}>
      <h2>{dateShort(s, span.from)} to {dateShort(s, span.to)}</h2>
      <p className="small dim">{weeks(n)}{run?.of != null && run.of > n ? ` of the ${run.of} you asked for` : ''}</p>
      {openings.map((y) => <OpeningCard key={y.key} film={s.films[y.filmId]!} />)}
      {run && <dl className="recap-sums">
        <div><dt>Cash</dt><dd><b className="num">{usd(run.cash[1])}</b>{Math.abs(net) >= 1000 && <span className={cx('small num', net > 0 ? 'good' : 'warn')}>{net > 0 ? 'up' : 'down'} {usd(Math.abs(net))}</span>}</dd></div>
        {paid >= 1000 && <div><dt>Paid in by your films</dt><dd><b className="num">{usd(paid)}</b></dd></div>}
        {r.gross !== null && <div><dt>Tickets sold, worldwide</dt><dd><b className="num">{usd(r.gross)}</b>{change !== null && Math.abs(change) >= 0.02 && <span className="small dim">{versus(r.gross, r.before!)}</span>}</dd></div>}
      </dl>}
      {!run && r.gross !== null && <p className="small"><b className="num">{usd(r.gross)}</b> <span className="dim">in tickets worldwide.</span></p>}
      {r.best && r.best.rank <= 20 && <p className="small"><a className="link" href={href('film', r.best.film.id, 'results')}>{r.best.film.title}</a> was No. {r.best.rank} worldwide{many ? ' in the last of these weeks' : ''}.</p>}
      {rows.length > 0 && (
        <ul className="recap-list">
          {rows.slice(0, 6).map((y) => <li key={y.key}><a href={y.to ?? href('studio')}>{y.name && <><span className="link">{y.name}</span> <span className="small dim">{y.tag}</span></>}<span className={cx('small', !y.name && 'link')} style={{ display: 'block' }}>{y.text}</span></a></li>)}
          {rows.length > 6 && <li className="small dim">{plural(rows.length - 6, 'more change')} in the inbox and under Projects.</li>}
        </ul>
      )}
      {others.length > 0 && <div className="stack s4"><h3>You follow</h3><ul className="stack s4 small">{others.map((y) => { const to = goTo(y); return <li key={y.key}>{to ? <a className="link" href={to}>{y.text}</a> : y.text}</li>; })}</ul></div>}
      {quiet && <p className="small dim">{many ? 'Quiet weeks. Nothing of yours opened, finished or moved on.' : 'A quiet week.'}</p>}
      {r.note && !rows.some((y) => y.to?.includes(`film/${r.note!.filmId}`)) && <p className="small">{r.note.talentId !== undefined ? <a className="link" href={href('person', r.note.talentId)}>{r.note.text}</a> : r.note.filmId !== undefined ? <a className="link" href={href('film', r.note.filmId)}>{r.note.text}</a> : r.note.text}</p>}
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
  const moves = full && s.lastRun?.to === s.week ? steps(s, s.lastRun).filter((x) => !other.some((y) => y.filmId !== undefined && y.filmId === x.filmId)) : [];
  const lines: { key: string; text: string; to: string | null }[] = full ? [
    ...list.map((x) => ({ key: x.key, text: `${s.films[x.filmId]!.title}: ${x.text}`, to: href('film', x.filmId, TAB[x.kind]) })),
    ...(awards ? [{ key: 'awards', text: awards.text, to: href('industry', 'awards', 'ceremonies') }] : []),
    ...moves.map((x) => ({ key: x.key, text: x.filmId !== undefined ? `${s.films[x.filmId]!.title}: ${x.text}` : x.text, to: goTo(x) })),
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
