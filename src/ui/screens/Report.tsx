import { showName } from '../../engine/systems/awards';
import { FORECAST_LABEL, finalForecast, forecastRange } from '../../engine/systems/tracking';
import { decide, haggleExhibition } from '../../engine/commands';
import { player, sum } from '../../engine/core';
import type { Decision, ExhibitionOffer, Film } from '../../engine/types';
import type { Stop } from '../../engine/tick';
import { Button, Facts, Note, Sheet, Slider } from '../components/ui';
import { Icon } from '../components/Icon';
import { Poster } from '../components/Poster';
import { dateShort, num, pct, plural, usd, weeks } from '../format';
import { FilmLink, nextStep, worldwide } from '../lib';
import { act, type Digest, useGame } from '../store';
import { href } from '../router';
import { useState } from 'react';
import { criticQuotes } from '../reviews';
import { AwardsTable } from './Awards';

const LOUD: Stop['kind'][] = ['decision', 'offers', 'talent', 'reviews', 'release', 'run', 'awards', 'over', 'money', 'expiring', 'production'];
export const worthReporting = (d: Digest) => d.stops.some((x) => LOUD.includes(x.kind));

/** What just happened. Only appears when something did. */
export function ReportSheet({ digest, onClose, onDecide }: { digest: Digest; onClose: () => void; onDecide: () => void }) {
  const { s } = useGame();
  const has = (k: Stop['kind']) => digest.stops.filter((x) => x.kind === k);
  if (s.gameOver) return <Closed onClose={onClose} />;
  const awards = has('awards').length > 0;
  const night = s.awards[s.awards.length - 1];
  const reviews = has('reviews');
  const opened = has('release');
  const rest = digest.stops.filter((x) => !['awards', 'reviews', 'release', 'decision', 'offers'].includes(x.kind));
  const decisions = s.decisions.length;
  const films = (l: Stop[]) => [...new Set(l.map((x) => x.filmId))].filter((x): x is number => x !== undefined).map((id) => s.films[id]!);
  const title = awards && night ? showName(night.show) : reviews.length ? 'The reviews are in' : opened.length ? 'Opening results' : has('run').length ? 'End of the run' : `Week of ${dateShort(s, digest.to)}`;
  return (
    <Sheet title={title} wide={awards} onClose={onClose} footer={<div className="actions">{decisions > 0 ? <Button kind="primary" onClick={onDecide}>See {decisions === 1 ? 'the decision' : `${decisions} decisions`}</Button> : <Button kind={reviews.length ? '' : 'primary'} onClick={onClose}>Continue</Button>}{decisions > 0 && <Button onClick={onClose}>Later</Button>}</div>}>
      <div className="stack s20">
        {awards && night && <AwardsTable rec={night} />}
        {films(reviews).map((f) => <Reviews key={f.id} f={f} onClose={onClose} />)}
        {opened.map((x) => {
          const f = x.filmId !== undefined ? s.films[x.filmId] : undefined;
          return f?.release?.weeks.length ? <Opening key={f.id} f={f} onClose={onClose} /> : <Note key={x.text} tone="warn">{x.text}</Note>;
        })}
        {rest.length > 0 && (
          <ul className="panel rows">
            {rest.map((x, i) => {
              const f = x.filmId !== undefined ? s.films[x.filmId] : undefined;
              const step = f && f.studioId === s.playerId ? nextStep(s, f) : null;
              const body = <><span className="grow"><span className="strong" style={{ display: 'block' }}>{x.text}</span>{step?.mine && <span className="small dim">{step.title}. {step.detail}</span>}</span></>;
              return <li key={i}>{f ? <a className="item" href={href('film', f.id, step?.tab ?? '')} onClick={onClose}>{body}<Icon name="right" size={18} /></a> : <div className="item">{body}</div>}</li>;
            })}
          </ul>
        )}
        {has('decision').length > 0 && <div className="stack s4">{has('decision').map((x, i) => <Note key={i} tone="warn">{x.text}</Note>)}</div>}
      </div>
    </Sheet>
  );
}
function Reviews({ f, onClose }: { f: Film; onClose: () => void }) {
  const { s } = useGame();
  const offers = s.distributionOffers.filter((o) => o.filmId === f.id && o.status === 'open').length;
  return (
    <div className="stack">
      <div className="hero" style={{ marginBottom: 0 }}>
        <Poster f={f} />
        <div className="stack">
          <h1>{f.title}</h1>
          <Facts items={[['CriticWire', `${f.reception!.critics}%`], ['Reviews', num(f.reception!.reviews)]]} />
          <p className="dim">{offers ? `${plural(offers, 'distributor has made an offer', 'distributors have made offers')}.` : 'No distributor has made an offer. You can still release it yourself.'}</p>
        </div>
      </div>
      <Quotes list={criticQuotes(s, f, 4)} />
      <a className="btn primary" href={href('film', f.id, 'release')} onClick={onClose}>Plan the release</a>
    </div>
  );
}
export const Quotes = ({ list }: { list: { text: string; by: string; outlet: string; good: boolean }[] }) => (
  <div className="rows">
    {list.map((q, i) => (
      <figure key={i} className="quote">
        <blockquote style={{ margin: 0 }}><p>{q.text}</p></blockquote>
        <figcaption className="small dim">{q.by}{q.outlet && `, ${q.outlet}`} <span className={q.good ? 'good' : 'bad'}>{q.good ? 'recommends' : 'does not recommend'}</span></figcaption>
      </figure>
    ))}
  </div>
);
function Opening({ f, onClose }: { f: Film; onClose: () => void }) {
  const w = f.release!.weeks[0]!;
  const all = sum(w.gross);
  const fc = finalForecast(f);
  const [lo, hi] = fc ? forecastRange(fc) : [0, 0];
  const word = !fc ? '' : all > hi ? 'Above the forecast.' : all < lo ? 'Below the forecast.' : 'Within the forecast.';
  return (
    <div className="stack">
      <div className="hero" style={{ marginBottom: 0 }}>
        <Poster f={f} />
        <div className="stack">
          <h1>{f.title}</h1>
          <Facts items={[['Domestic opening day', usd(f.release!.openingDay)], ['Domestic weekend', usd(f.release!.openingWeekend)], ['Week, worldwide', usd(all)], ['Chart', w.rank ? `No. ${w.rank}` : 'Unranked']]} />
        </div>
      </div>
      {fc && <p><span className="strong">{word}</span> The {FORECAST_LABEL[fc.kind].toLowerCase()} was {usd(lo)} to {usd(hi)} for the first week, worldwide.</p>}
      <p>{w.screens[0]! > 0 ? `${num(w.screens[0]!)} North American screens. ` : ''}Audiences give it {f.reception!.audience.toFixed(1)} out of 10.</p>
      <a className="btn" href={href('film', f.id, 'results')} onClick={onClose}>See the full results</a>
    </div>
  );
}
function Closed({ onClose }: { onClose: () => void }) {
  const { s } = useGame();
  const st = player(s);
  const mine = Object.values(s.films).filter((f) => f.studioId === s.playerId && f.release?.weeks.length);
  const best = mine.sort((a, b) => worldwide(b) - worldwide(a))[0];
  return (
    <Sheet title="The studio has closed" onClose={onClose} footer={<Button kind="primary" onClick={onClose}>Look around</Button>}>
      <div className="stack">
        <p>{s.gameOver}</p>
        <Facts items={[['Films released', num(mine.length)], ['Awards', num(mine.reduce((a, f) => a + f.awards.filter((x) => x.won).length, 0))], ['Best run', best ? usd(worldwide(best)) : 'None']]} />
        <p className="dim prose">{st.name} leaves its films behind. You can browse the world it was part of, open an earlier save, or found a new studio from Settings.</p>
      </div>
    </Sheet>
  );
}

export function DecisionsSheet({ onClose }: { onClose: () => void }) {
  const { s } = useGame();
  if (!s.decisions.length) return <Sheet title="Decisions" onClose={onClose} footer={<Button kind="primary" onClick={onClose}>Done</Button>}><p className="dim">All settled.</p></Sheet>;
  return (
    <Sheet title={s.decisions.length === 1 ? 'A decision to make' : `${s.decisions.length} decisions to make`} onClose={onClose}>
      <div className="stack s28">{s.decisions.map((d) => <DecisionCard key={d.id} d={d} />)}</div>
    </Sheet>
  );
}
function DecisionCard({ d }: { d: Decision }) {
  const { s } = useGame();
  const f = d.filmId !== null ? s.films[d.filmId] : undefined;
  const offer = d.kind === 'extension' ? s.exhibitionOffers.find((o) => o.id === d.data.offerId) : undefined;
  return (
    <article className="stack">
      <div>
        <h3 style={{ fontSize: 18 }}>{d.title}</h3>
        {f && <div className="small"><FilmLink f={f} /></div>}
      </div>
      <p className="prose">{d.body}</p>
      <div className="stack s8">
        {d.options.map((o) => (
          <button key={o.id} type="button" className="pick" onClick={() => act((g) => decide(g, d.id, o.id))}>
            <span className="strong">{o.label}</span>
            <span className="small dim">{o.detail}</span>
          </button>
        ))}
      </div>
      {offer && offer.status === 'open' && <Counter o={offer} />}
      <p className="small dim">{d.expires <= s.week ? 'Needs an answer this week.' : `Answer by ${dateShort(s, d.expires)}.`} Without one: {d.options.find((o) => o.id === d.fallback)?.label.toLowerCase()}.</p>
    </article>
  );
}
/** One counteroffer on screens, share and length, for bookings and extensions alike. */
export function Counter({ o }: { o: ExhibitionOffer }) {
  const [open, setOpen] = useState(false);
  const [screens, setScreens] = useState(Math.round(o.screens * 1.1));
  const [share, setShare] = useState(Math.round(o.share * 100) + 1);
  const [wk, setWk] = useState(o.weeks);
  const [floor, setFloor] = useState(o.floor);
  const held = Math.min(floor, screens);
  if (!open) return <div><Button small icon="swap" onClick={() => setOpen(true)}>Make a counteroffer</Button></div>;
  return (
    <div className="stack">
      <Slider label="Screens" value={screens} min={Math.max(5, Math.round(o.screens * 0.5))} max={Math.round(o.screens * 1.8) + 5} step={o.screens > 400 ? 25 : 5} onChange={setScreens} show={num} />
      <Slider label="Your share of the gross" value={share} min={Math.round(o.share * 100) - 4} max={Math.round(o.share * 100) + 8} onChange={setShare} show={(v) => `${v}%`} />
      <Slider label="Guaranteed run" value={wk} min={1} max={o.weeks + 3} onChange={setWk} show={weeks} />
      <Slider label="Screens they cannot take back" value={held} min={0} max={Math.round(screens * 0.9)} step={o.screens > 400 ? 25 : 1} onChange={setFloor} show={num} note="The run and the screens are separate promises. This is the floor for every guaranteed week." />
      <p className="small dim">You get one counter. They may agree, hold firm, or walk away. Against {num(o.screens)} screens, {pct(o.share, 1)}, {weeks(o.weeks)}, and a floor of {num(o.floor)}.</p>
      <div className="actions"><Button kind="primary" onClick={() => { act((g) => haggleExhibition(g, o.id, { screens, share: share / 100, weeks: wk, floor: held }), (n) => n); setOpen(false); }}>Send counteroffer</Button><Button onClick={() => setOpen(false)}>Cancel</Button></div>
    </div>
  );
}
