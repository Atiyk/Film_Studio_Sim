import { DIGITAL_BUYERS } from '../../engine/config/digital';
import { REGIONS } from '../../engine/config/regions';

import { type OpeningReport, openingFacts, openingReport } from '../../engine/insight/weekly';
import type { Film } from '../../engine/types';
import { date, dateShort, num, plural, usd } from '../format';
import { href } from '../router';
import { useGame } from '../store';
import { BottomLine } from './BottomLine';
import { Icon } from './Icon';
import { Button, cx, Sheet } from './ui';

/** An opening in a few lines, where the studio reads about its week. The largest figure is the weekend, with its place and its days beside it. */
export function OpeningCard({ film }: { film: Film }) {
  const { s } = useGame();
  const r = openingReport(s, film);
  if (!r) return null;
  const abroad = r.worldwide - r.domestic;
  const place = r.chart?.rank;
  const bright = r.feats.length > 0 || (place !== undefined && place <= 3);
  const score = (label: string, v: string | null, wait: string) => <div><dt>{label}</dt><dd>{v ?? <span className="dimmer small">{wait}</span>}</dd></div>;
  return (
    <article className={cx('opened', bright && 'bright')} aria-label={`${film.title}, opening`}>
      <p className="small">{r.days ? 'Opening weekend' : 'Opening week'}, {dateShort(s, r.week)}</p>
      <h3><a href={href('film', film.id, 'results')}>{film.title}</a></h3>
      {r.headline && <p className="opened-head">{r.headline}.</p>}
      <p className="opened-sum"><b className="num">{usd(r.days ? r.weekend : r.worldwide)}</b> <span className="small">{r.days ? 'in North America, Friday to Sunday' : 'outside North America, first seven days'}</span></p>
      <dl>
        {place !== undefined ? <div><dt>Weekend chart</dt><dd>No. {place} <span className="small">of {r.chart!.field}</span></dd></div> : r.rank > 0 && <div><dt>Worldwide that week</dt><dd>No. {r.rank}</dd></div>}
        {score('Critics', r.critics === null ? null : `${r.critics}%`, 'No reviews yet')}
        {score('Audience', r.audience === null ? null : `${r.audience.toFixed(1)}/10`, 'Too few votes')}
      </dl>
      <p className="small">{r.days ? `${usd(r.worldwide)} worldwide in its first seven days${abroad > 0 ? `, ${usd(abroad)} of it abroad` : ''}.` : ''}{r.later.length > 0 && ` Still to open in ${r.later.length === 1 ? REGIONS[r.later[0]!.region]!.name : `${r.later.length} more territories`}.`}{r.feats[0] ?? r.marks[0] ? ` ${r.feats[0] ?? r.marks[0]}` : ''}</p>
    </article>
  );
}
/** One film's opening, for anyone who opens it. Every figure is the one the weekly chart is built from. */
export function OpeningSheet({ film, onClose }: { film: Film; onClose: () => void }) {
  const { s } = useGame();
  const r = openingReport(s, film);
  if (!r) return <Licensed film={film} onClose={onClose} />;
  const abroad = r.worldwide - r.domestic;
  const facts = openingFacts(s, film, r);
  return (
    <Sheet title={r.days ? 'Opening weekend' : 'Opening week'} wide onClose={onClose} footer={<div className="actions"><Button kind="primary" onClick={onClose}>Done</Button><a className="btn quiet" href={href('industry', 'boxoffice')} onClick={onClose}>Box office chart</a><a className="btn quiet" href={href('film', film.id, 'money')} onClick={onClose}>Profit and loss</a></div>}>
      <div className={cx('opening', r.feats.length > 0 && 'bright')}>
        <span className="opening-lamp" />
        <div className="opening-top">
          <div className="stack s8">
            <h1>{film.title}</h1>
            {r.headline && <p className="strong">{r.headline}.</p>}
            <p>Opened {date(s, r.week)}{r.screens > 0 && ` on ${num(r.screens)} screens`}</p>
            <b className="opening-hero num">{usd(r.worldwide)}</b>
          </div>
        </div>
        <div className="opening-floor"><span>{r.days ? 'Worldwide' : 'Outside North America'}, in its first seven days</span></div>
      </div>
      <div className="stack s28" style={{ marginTop: 20 }}>
        {r.feats.length + r.marks.length > 0 && <ul className="records">{[...r.feats, ...r.marks].map((m) => <li key={m}><Icon name="award" size={18} /><span className="strong">{m}</span></li>)}</ul>}
        <div className="opening-cols">
          {r.days && <Standings r={r} film={film} onClose={onClose} />}
          <div className="stack s20">
            {r.days && <div className="stack s8"><h3>{usd(r.weekend)} in North America, Friday to Sunday</h3><Days days={r.days} /></div>}
              <dl className="ledger">
                {r.days && <div><dt>North America, seven days</dt><dd>{usd(r.domestic)}</dd></div>}
                {r.days && abroad > 0 && <div><dt>Everywhere else, seven days</dt><dd>{usd(abroad)}</dd></div>}
                {r.rank > 0 && <div><dt>Place on the worldwide chart</dt><dd>{r.rank}</dd></div>}
                {r.perScreen !== null && <div><dt>Weekend, for each North American screen</dt><dd>{usd(r.perScreen)}</dd></div>}
              </dl>
          </div>
        </div>
          <div className="opening-word">
            <dl className="scores">
              <div className="score"><dt>Critics</dt><dd>{r.critics === null ? <span className="dimmer">?</span> : <>{r.critics}<small>%</small></>}</dd></div>
              <div className="score"><dt>Audience</dt><dd>{r.audience === null ? <span className="dimmer">?</span> : <>{r.audience.toFixed(1)}<small>/10</small></>}</dd></div>
            </dl>
            <div className="stack s8">
              {facts.map((x) => <p key={x} className="prose">{x}</p>)}
              {r.places.length > 1 && <p className="small dim">{r.places.filter((p) => p.region !== 0).map((p) => `${REGIONS[p.region]!.name} ${usd(p.gross)}`).join(', ')}.</p>}
              {r.later.length > 0 && <p className="small dim">Opening later: {r.later.map((x) => `${REGIONS[x.region]!.name} on ${dateShort(s, x.week)}`).join(', ')}.</p>}
            </div>
          </div>
        {film.studioId === s.playerId && <BottomLine f={film} />}
      </div>
    </Sheet>
  );
}
/** Friday to Sunday, in proportion. */
function Days({ days }: { days: [number, number, number] }) {
  const top = Math.max(1, ...days);
  return (
    <div className="days" role="img" aria-label={`Friday ${usd(days[0])}, Saturday ${usd(days[1])}, Sunday ${usd(days[2])}`}>
      {['Friday', 'Saturday', 'Sunday'].map((d, i) => <div key={d}><span className="small dim">{d}</span><span className="hbar"><i style={{ width: `${(days[i]! / top) * 100}%`, animationDelay: `${i * 90}ms` }} /></span><b className="num">{usd(days[i]!)}</b></div>)}
    </div>
  );
}
/** The three films at the top of the same three days, and this one wherever it came. */
function Standings({ r, film, onClose }: { r: OpeningReport; film: Film; onClose: () => void }) {
  const { s } = useGame();
  if (!r.chart) return r.against.length ? (
    <div className="stack s8"><h3>Also opened that week</h3><ol className="standings">{r.against.slice(0, 3).map((a) => <li key={a.film.id}><span /><a className="grow" href={href('film', a.film.id)} onClick={onClose}><span className="link">{a.film.title}</span><span className="small dim">{s.studios[a.film.studioId]!.name}</span></a><b className="num">{usd(a.gross)}</b></li>)}</ol><p className="small dim">First seven days, worldwide.</p></div>
  ) : null;
  const { top, rank, field } = r.chart;
  const first = Math.max(1, top[0]?.gross ?? 1);
  const rows = [...top.map((x, i) => ({ ...x, place: top.findIndex((y) => y.gross === x.gross) + 1, key: i })), ...(top.some((x) => x.filmId === film.id) ? [] : [{ filmId: film.id, title: film.title, studioId: film.studioId, gross: Math.round(r.weekend), fresh: true, place: rank, key: 9 }])];
  return (
    <div className="stack s8">
      <h3>North American weekend, all films</h3>
      <ol className="standings">
        {rows.map((x) => (
          <li key={x.key} className={cx(x.filmId === film.id && 'me', x.key === 9 && 'below')}>
            <span className="place num">{x.place}</span>
            <a className="grow" href={href('film', x.filmId)} onClick={onClose}><span className="link">{x.title}</span><span className="small dim">{s.studios[x.studioId]?.name}{x.fresh ? ', new' : ''}</span></a>
            <b className="num">{usd(x.gross)}</b>
            <span className="hbar"><i style={{ width: `${(x.gross / first) * 100}%` }} /></span>
          </li>
        ))}
      </ol>
      <p className="small dim">Friday to Sunday. {plural(field, 'film')} played.</p>
    </div>
  );
}
/** A film that went straight to a service has a price and reviews, and no weekend. */
function Licensed({ film, onClose }: { film: Film; onClose: () => void }) {
  const { s } = useGame();
  const w = film.window;
  return (
    <Sheet title="On digital" onClose={onClose} footer={<div className="actions"><Button kind="primary" onClick={onClose}>Done</Button><a className="btn" href={href('film', film.id, 'money')} onClick={onClose}>Profit and loss</a></div>}>
      <div className="hero" style={{ marginBottom: 0 }}>
        <div className="stack">
          <h1>{film.title}</h1>
          <p>{w ? `${DIGITAL_BUYERS[w.buyer]!.name} has it until ${dateShort(s, w.until)}.` : 'It goes straight to homes.'}</p>
          <dl className="facts">{w && <div><dt>Paid for it</dt><dd>{usd(w.price)}</dd></div>}{film.reception && <div><dt>Critics</dt><dd>{film.reception.critics}%</dd></div>}{film.reception && film.reception.votes > 0 && <div><dt>Audience</dt><dd>{film.reception.audience.toFixed(1)}<small className="dim">/10</small></dd></div>}</dl>
          <p className="small dim">It has no theatrical box office.</p>
        </div>
      </div>
      {film.studioId === s.playerId && <div style={{ marginTop: 20 }}><BottomLine f={film} /></div>}
    </Sheet>
  );
}
