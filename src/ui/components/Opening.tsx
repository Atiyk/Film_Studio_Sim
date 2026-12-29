import { useState } from 'react';
import { DIGITAL_BUYERS } from '../../engine/config/digital';
import { REGIONS } from '../../engine/config/regions';
import { closeOpenings } from '../../engine/commands';
import { type Opening, openingReport } from '../../engine/insight/weekly';
import type { Film } from '../../engine/types';
import { date, dateShort, num, usd } from '../format';
import { criticQuotes } from '../reviews';
import { href } from '../router';
import { act, useGame } from '../store';
import { Icon } from './Icon';
import { Poster } from './Poster';
import { Button, cx, Sheet } from './ui';

const LINE: Record<Opening, string> = {
  huge: 'Far beyond what anyone expected.',
  strong: 'Better than expected.',
  steady: 'About what was expected.',
  soft: 'Softer than expected. The weeks ahead depend on what people say about it.',
  poor: 'Well short of what was expected. Good word of mouth is what it needs now.',
};
/** One film's opening, as an event. Every figure is the one the weekly chart is built from. */
export function OpeningEvent({ film, onClose, more = 0 }: { film: Film; onClose: () => void; more?: number }) {
  const { s } = useGame();
  const r = openingReport(s, film);
  if (!r) return <Licensed film={film} onClose={onClose} more={more} />;
  const top = Math.max(1, ...(r.days ?? [1]));
  const quote = criticQuotes(s, film, 1)[0];
  const away = r.places.filter((p) => p.region !== 0);
  return (
    <Sheet title="Opening weekend" wide onClose={onClose} footer={<Foot film={film} more={more} onClose={onClose} />}>
      <div className="opening">
        <div className="opening-top">
          <Poster f={film} width={132} />
          <div className="stack s8">
            <p className="small">Opened {date(s, r.week)}</p>
            <h1>{film.title}</h1>
            <div className="opening-hero"><b className="num">{usd(r.days ? r.weekend : r.worldwide)}</b><span>{r.days ? 'Friday to Sunday in North America' : 'in the first seven days'}</span></div>
            <p className="strong">{LINE[r.result]}</p>
          </div>
        </div>
      </div>
      <div className="stack s20" style={{ marginTop: 18 }}>
        {r.days && (
          <div className="days" role="img" aria-label={`Friday ${usd(r.days[0])}, Saturday ${usd(r.days[1])}, Sunday ${usd(r.days[2])}`}>
            {['Friday', 'Saturday', 'Sunday'].map((d, i) => <div key={d}><span className="bar-up"><i style={{ height: `${(r.days![i]! / top) * 100}%`, animationDelay: `${i * 90}ms` }} /></span><b className="num">{usd(r.days![i]!)}</b><span className="small dim">{d}</span></div>)}
          </div>
        )}
        <dl className="facts">
          <div><dt>First week, worldwide</dt><dd>{usd(r.worldwide)}</dd></div>
          {r.days && <div><dt>First week, domestic</dt><dd>{usd(r.domestic)}</dd></div>}
          {r.rank > 0 && <div><dt>Worldwide chart</dt><dd>No. {r.rank}</dd></div>}
          <div><dt>Screens</dt><dd>{num(r.screens)}</dd></div>
          {r.perScreen !== null && <div><dt>Weekend, per domestic screen</dt><dd>{usd(r.perScreen)}</dd></div>}
          {film.reception && <div><dt>Critics</dt><dd>{film.reception.critics}%</dd></div>}
          {film.reception && film.reception.votes > 0 && <div><dt>Audience</dt><dd>{film.reception.audience.toFixed(1)}<small className="dim">/10</small></dd></div>}
        </dl>
        {r.marks.length > 0 && <ul className="stack s4">{r.marks.map((m) => <li key={m} className="row s6"><span className="warn"><Icon name="star" size={18} /></span><span className="strong">{m}</span></li>)}</ul>}
        {away.length > 0 && <p className="small dim">Outside North America it opened in {away.map((p) => `${REGIONS[p.region]!.name} (${usd(p.gross)})`).join(', ')}.</p>}
        {quote && <figure className="quote" style={{ padding: 0 }}><blockquote style={{ margin: 0 }}><p>{quote.text}</p></blockquote><figcaption className="small dim">{quote.by}{quote.outlet && `, ${quote.outlet}`}</figcaption></figure>}
        {r.against.length > 0 && (
          <div className="stack s8"><h3>Also opened that week</h3><div className="panel rows">{r.against.map((a) => <a key={a.film.id} className="item" style={{ minHeight: 44 }} href={href('film', a.film.id)} onClick={onClose}><span className="grow clip">{a.film.title} <span className="small dim">{s.studios[a.film.studioId]!.name}</span></span><span className="num">{usd(a.gross)}</span></a>)}</div></div>
        )}
      </div>
    </Sheet>
  );
}
function Foot({ film, more, onClose }: { film: Film; more: number; onClose: () => void }) {
  return (
    <div className="actions">
      <Button kind="primary" onClick={onClose}>{more ? 'Next opening' : 'Continue'}</Button>
      <a className="btn" href={href('film', film.id, 'results')} onClick={onClose}>Full results</a>
      <a className="btn quiet" href={href('industry', 'boxoffice')} onClick={onClose}>Box office chart</a>
      <a className="btn quiet" href={href('film', film.id, 'money')} onClick={onClose}>Profit and loss</a>
    </div>
  );
}
/** A film that went straight to a service has a price and reviews, and no weekend. */
function Licensed({ film, onClose, more }: { film: Film; onClose: () => void; more: number }) {
  const { s } = useGame();
  const w = film.window;
  return (
    <Sheet title="On digital" onClose={onClose} footer={<div className="actions"><Button kind="primary" onClick={onClose}>{more ? 'Next' : 'Continue'}</Button><a className="btn" href={href('film', film.id, 'money')} onClick={onClose}>Profit and loss</a></div>}>
      <div className="hero" style={{ marginBottom: 0 }}>
        <Poster f={film} />
        <div className="stack">
          <h1>{film.title}</h1>
          <p>{w ? `${DIGITAL_BUYERS[w.buyer]!.name} has it until ${dateShort(s, w.until)}.` : 'It goes straight to homes.'}</p>
          <dl className="facts">{w && <div><dt>Paid for it</dt><dd>{usd(w.price)}</dd></div>}{film.reception && <div><dt>Critics</dt><dd>{film.reception.critics}%</dd></div>}{film.reception && film.reception.votes > 0 && <div><dt>Audience</dt><dd>{film.reception.audience.toFixed(1)}<small className="dim">/10</small></dd></div>}</dl>
          <p className="small dim">It has no theatrical box office.</p>
        </div>
      </div>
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
        <div className="panel rows">{list.map((f) => { const r = openingReport(s, f); return <a key={f.id} className="item" href={href('film', f.id, r ? 'results' : 'money')} onClick={() => shut(s.openings)}><Poster f={f} width={40} /><span className="grow"><span className="strong" style={{ display: 'block' }}>{f.title}</span><span className={cx('small dim')}>{r ? `${LINE[r.result].split('.')[0]}. Opened ${dateShort(s, r.week)}` : 'On digital'}</span></span><span className="num strong">{r ? usd(r.worldwide) : ''}</span></a>; })}</div>
      </Sheet>
    );
  }
  return <OpeningEvent key={list[0]!.id} film={list[0]!} more={list.length - 1} onClose={() => shut([list[0]!.id])} />;
}
