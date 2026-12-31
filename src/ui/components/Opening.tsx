import { type ReactNode, useEffect, useState } from 'react';
import { closeOpenings } from '../../engine/commands';
import { DIGITAL_BUYERS } from '../../engine/config/digital';
import { REGIONS } from '../../engine/config/regions';
import { sum } from '../../engine/core';
import { type OpeningReport, openingFacts, openingReport } from '../../engine/insight/weekly';
import { FORECAST_LABEL, finalForecast, forecastRange } from '../../engine/systems/tracking';
import type { Film } from '../../engine/types';
import { date, dateShort, num, plural, usd } from '../format';
import { href } from '../router';
import { act, ask, moments, useGame } from '../store';
import { BottomLine } from './BottomLine';
import { Halftone } from './Halftone';
import { cue } from '../sound';
import { Icon } from './Icon';
import { Shorter } from './Moment';
import { Poster } from './Poster';
import { Button, cx, Sheet } from './ui';

/** A first or a record, said once and plainly. */
export const Feat = ({ text }: { text: string }) => <p className="feat"><Icon name="award" size={20} /><span className="strong">{text}</span></p>;

/** Counts up to a figure in under a second. The real figure is what assistive technology reads. `still` shows it at once. */
function CountUp({ to, still }: { to: number; still: boolean }) {
  const [at, setAt] = useState(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    let id = 0;
    const from = performance.now();
    const tick = (now: number) => {
      const x = Math.min(1, (now - from) / 850);
      setAt(1 - (1 - x) ** 3);
      if (x < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    // A tab in the background gets no frames, so the figure never waits on them.
    const done = setTimeout(() => setAt(1), 1100);
    return () => { cancelAnimationFrame(id); clearTimeout(done); };
  }, [still]);
  return <b className="num"><span aria-hidden="true">{usd(still || at >= 1 ? to : to * at)}</span><span className="sr">{usd(to)}</span></b>;
}

/**
 * The parts of an opening arrive in the order the weekend did: the days, the chart, the world, then what people thought and what is on the desk. It only
 * decides what is visible. Every figure was settled before the page was drawn, and closing it early or never changes nothing.
 */
const BEATS = [350, 1500, 2700, 3700, 4500];
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function useReveal(whole: boolean): [at: number, finish: () => void] {
  const [at, setAt] = useState(whole ? BEATS.length : 0);
  useEffect(() => {
    if (whole) return;
    const timers = BEATS.map((ms, i) => setTimeout(() => setAt((x) => Math.max(x, i + 1)), ms));
    return () => timers.forEach(clearTimeout);
  }, [whole]);
  return [at, () => setAt(BEATS.length)];
}

/** One film's opening, as an event. Every figure is the one the weekly chart is built from. `again` is a second look, which has no reveal. */
export function OpeningEvent({ film, onClose, more = 0, again }: { film: Film; onClose: () => void; more?: number; again?: boolean }) {
  const { s } = useGame();
  const r = openingReport(s, film);
  const [whole] = useState(() => !!again || moments() !== 'full' || calm());
  const [at, finish] = useReveal(whole);
  useEffect(() => { if (!again) cue('opening'); }, [again]);
  if (!r) return <Licensed film={film} onClose={onClose} more={more} />;
  const done = at >= BEATS.length;
  const Beat = (n: number, children: ReactNode, name?: string) => <div className={cx('beat', at >= n && 'in', name)}>{children}</div>;
  const abroad = r.worldwide - r.domestic;
  const mine = film.studioId === s.playerId;
  const forecast = mine ? finalForecast(film) : null;
  const facts = openingFacts(s, film, r);
  return (
    <Sheet full={!again && moments() !== 'off'} title={r.days ? 'Opening weekend' : 'Opening week'} wide onClose={onClose} footer={
      <div className="actions">
        {done
          ? <Button kind="primary" onClick={onClose}>{more ? 'Next opening' : 'Continue'}</Button>
          : <><Button kind="primary" tour="opening-all" onClick={finish}>Show everything</Button><Button onClick={onClose}>{more ? 'Next opening' : 'Continue'}</Button></>}
        {done && <a className="btn" data-tour="opening-more" href={href('film', film.id, 'results')} onClick={onClose}>Full results</a>}
        {done && <a className="btn quiet" href={href('industry', 'boxoffice')} onClick={onClose}>Box office chart</a>}
        {done && <a className="btn quiet" href={href('film', film.id, 'money')} onClick={onClose}>Profit and loss</a>}
      </div>
    }>
      <div className={cx('opening', r.feats.length > 0 && 'bright')}>
        <Halftone />
        <div className="opening-top">
          <Poster f={film} width={148} />
          <div className="stack s8">
            <h1>{film.title}</h1>
            <p>Opened {date(s, r.week)}{r.screens > 0 && ` on ${num(r.screens)} screens`}</p>
            {Beat(1, <div className="opening-hero"><CountUp key={at >= 1 ? 'on' : 'off'} to={r.worldwide} still={whole || done} /><span>{r.days ? 'worldwide' : 'outside North America'}, in its first seven days</span></div>)}
            {Beat(1, forecast && <p className="big-fact">The {FORECAST_LABEL[forecast.kind].toLowerCase()} said {usd(forecastRange(forecast)[0])} to {usd(forecastRange(forecast)[1])}.</p>)}
          </div>
        </div>
      </div>
      <div className="stack s28" style={{ marginTop: 20 }}>
        {r.feats.length + r.marks.length > 0 && Beat(2, <ul className="records">{[...r.feats, ...r.marks].map((m) => <li key={m}><Icon name="award" size={18} /><span className="strong">{m}</span></li>)}</ul>)}
        <div className="opening-cols">
          {r.days && Beat(2, <Standings r={r} film={film} onClose={onClose} />)}
          <div className="stack s20">
            {r.days && Beat(2, <div className="stack s8"><h3>{usd(r.weekend)} in North America, Friday to Sunday</h3><Days days={r.days} /></div>)}
            {Beat(3, (
              <dl className="ledger">
                {r.days && <div><dt>North America, seven days</dt><dd>{usd(r.domestic)}</dd></div>}
                {r.days && abroad > 0 && <div><dt>Everywhere else, seven days</dt><dd>{usd(abroad)}</dd></div>}
                {r.rank > 0 && <div><dt>Place on the worldwide chart</dt><dd>{r.rank}</dd></div>}
                {r.perScreen !== null && <div><dt>Weekend, for each North American screen</dt><dd>{usd(r.perScreen)}</dd></div>}
              </dl>
            ))}
          </div>
        </div>
        {Beat(4, (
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
        ))}
        {mine && Beat(5, <BottomLine f={film} />)}
        {Beat(5, <><Desk f={film} onClose={onClose} />{!again && <Shorter />}</>)}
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
/** What is really waiting because of this film. Often there is nothing, and then nothing is said. */
function Desk({ f, onClose }: { f: Film; onClose: () => void }) {
  const { s } = useGame();
  const asks = s.decisions.filter((d) => d.filmId === f.id);
  const bids = s.distributionOffers.filter((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final'));
  if (!asks.length && !bids.length) return null;
  return (
    <div className="stack s8">
      <h3>On your desk</h3>
      <ul className="panel rows">
        {asks.map((d) => <li key={d.id}><button type="button" className="item" onClick={() => { onClose(); ask(); }}><span className="grow"><span className="strong" style={{ display: 'block' }}>{d.title}</span><span className="small dim">Answer by {dateShort(s, d.expires)}</span></span><Icon name="right" size={18} /></button></li>)}
        {bids.length > 0 && <li><a className="item" href={href('film', f.id, 'results')} onClick={onClose}><span className="grow"><span className="strong" style={{ display: 'block' }}>{plural(bids.length, 'offer')} for places you have not sold</span><span className="small dim">{[...new Set(bids.map((o) => s.distributors[o.distributorId]!.name))].join(', ')}</span></span><Icon name="right" size={18} /></a></li>}
      </ul>
    </div>
  );
}
/** A film that went straight to a service has a price and reviews, and no weekend. */
function Licensed({ film, onClose, more }: { film: Film; onClose: () => void; more: number }) {
  const { s } = useGame();
  const w = film.window;
  return (
    <Sheet title="On digital" onClose={onClose} footer={<div className="actions"><Button kind="primary" onClick={onClose}>{more ? 'Next' : 'Continue'}</Button><a className="btn" data-tour="opening-paid" href={href('film', film.id, 'money')} onClick={onClose}>Profit and loss</a></div>}>
      <div className="hero" style={{ marginBottom: 0 }}>
        <Poster f={film} />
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
/** Openings nobody has shown the player yet, one after another. Each is delivered once, and the save remembers. */
export function Openings() {
  const { s } = useGame();
  const list = s.openings.map((id) => s.films[id]).filter((f): f is Film => !!f && (f.digitalOnly || !!f.release?.weeks.length));
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  const shut = (ids: number[]) => act((g) => closeOpenings(g, ids));
  // More than two at once becomes a list, so a long jump is not a queue of dialogs.
  if (list.length > 2 && !all) {
    return (
      <Sheet title={`${list.length} openings`} onClose={() => shut(s.openings)} footer={<div className="actions"><Button kind="primary" onClick={() => shut(s.openings)}>Continue</Button><Button onClick={() => setAll(true)}>Go through them</Button></div>}>
        <div className="panel rows">{list.map((f) => { const r = openingReport(s, f); return <a key={f.id} className="item" href={href('film', f.id, r ? 'results' : 'money')} onClick={() => shut(s.openings)}><Poster f={f} width={40} /><span className="grow"><span className="strong" style={{ display: 'block' }}>{f.title}</span><span className="small dim">{r ? `Opened ${dateShort(s, r.week)}${r.rank ? `, No. ${r.rank} worldwide` : ''}` : 'On digital'}</span></span><span className="num strong" style={{ textAlign: 'right' }}>{r ? <>{usd(sum(f.release!.weeks[0]!.gross))}<span className="small dim" style={{ display: 'block', fontWeight: 400 }}>first week</span></> : ''}</span></a>; })}</div>
      </Sheet>
    );
  }
  return <OpeningEvent key={list[0]!.id} film={list[0]!} more={list.length - 1} onClose={() => shut([list[0]!.id])} />;
}
