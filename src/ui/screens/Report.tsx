import { openingReport } from '../../engine/insight/weekly';
import { showName } from '../../engine/systems/awards';
import { onSet } from '../../engine/insight/desk';
import { FirstReviews, ScriptIn } from './Moments';
import { decide, haggleExhibition } from '../../engine/commands';
import { player } from '../../engine/core';
import type { Decision, ExhibitionOffer, Film, GameState } from '../../engine/types';
import type { Stop } from '../../engine/tick';
import { Button, Facts, Note, Sheet, Slider } from '../components/ui';
import { Icon } from '../components/Icon';
import { Recap } from '../components/Recap';
import { BottomLine } from '../components/BottomLine';
import { Desk } from '../components/Desk';
import { Feat } from '../components/Opening';
import { Poster } from '../components/Poster';
import { dateShort, num, pct, plural, usd, weeks } from '../format';
import { FilmLink, nextStep, worldwide } from '../lib';
import { act, type Digest, useGame } from '../store';
import { href } from '../router';
import { useState } from 'react';
import { criticQuotes } from '../reviews';
import { AwardsTable } from './Awards';

const LOUD: Stop['kind'][] = ['milestone', 'decision', 'offers', 'talent', 'reviews', 'release', 'run', 'awards', 'over', 'money', 'expiring', 'production'];
/** An opening with results has its own screen. */
const shown = (s: GameState, x: Stop) => x.kind === 'release' && x.filmId !== undefined && !!s.films[x.filmId]?.release?.weeks.length;
/** Something the opening screen has already said about the same week. */
const told = (s: GameState, x: Stop) => {
  const f = x.kind === 'milestone' && x.filmId !== undefined ? s.films[x.filmId] : undefined;
  return !!f && (openingReport(s, f)?.feats.includes(x.text) ?? false);
};
export const worthReporting = (s: GameState, d: Digest) => d.stops.some((x) => LOUD.includes(x.kind) && !shown(s, x) && !told(s, x));

/** What just happened. Only appears when something did. */
export function ReportSheet({ digest, onClose, onDecide }: { digest: Digest; onClose: () => void; onDecide: () => void }) {
  const { s } = useGame();
  const [past, setPast] = useState(false);
  const has = (k: Stop['kind']) => digest.stops.filter((x) => x.kind === k);
  if (s.gameOver) return <Closed onClose={onClose} />;
  const awards = has('awards').length > 0;
  const night = s.awards[s.awards.length - 1];
  const reviews = has('reviews');
  const opened = has('release').filter((x) => !shown(s, x));
  const feats = has('milestone').filter((x) => !told(s, x));
  const ended = has('run');
  const rest = digest.stops.filter((x) => !['milestone', 'awards', 'reviews', 'release', 'decision', 'run'].includes(x.kind) && !(x.kind === 'offers' && reviews.some((r) => r.filmId === x.filmId)));
  const decisions = s.decisions.length;
  const films = (l: Stop[]) => [...new Set(l.map((x) => x.filmId))].filter((x): x is number => x !== undefined).map((id) => s.films[id]!);
  // One film's big moment gets the whole screen. Several at once, or a prize night, stay a list.
  const big = digest.stops.filter((x) => x.moment);
  const star = big.length === 1 && !awards ? s.films[big[0]!.filmId!] : undefined;
  if (star) {
    const list = rest.some((x) => x !== big[0]) || feats.length + ended.length + opened.length > 0 || reviews.some((x) => x !== big[0]);
    const props = { f: star, more: list || decisions > 0, onClose: list ? () => setPast(true) : decisions ? onDecide : onClose, leave: onClose };
    if (!past) return big[0]!.moment === 'script' ? <ScriptIn {...props} /> : <FirstReviews {...props} />;
    rest.splice(0, rest.length, ...rest.filter((x) => x !== big[0]));
    reviews.splice(0, reviews.length, ...reviews.filter((x) => x !== big[0]));
  }
  const title = awards && night ? showName(night.show) : reviews.length ? 'The reviews are in' : feats.length === 1 && rest.length === 0 ? 'A milestone' : has('run').length ? 'End of the run' : `Week of ${dateShort(s, digest.to)}`;
  return (
    <Sheet title={title} wide={awards} onClose={onClose} footer={<div className="actions">{decisions > 0 ? <Button kind="primary" tour="carry-on" onClick={onDecide}>See {decisions === 1 ? 'the decision' : `${decisions} decisions`}</Button> : <Button kind={reviews.length ? '' : 'primary'} tour="carry-on" onClick={onClose}>Continue</Button>}{decisions > 0 && <Button onClick={onClose}>Later</Button>}</div>}>
      <div className="stack s20">
        {awards && night && <AwardsTable rec={night} />}
        {films(reviews).map((f) => <Reviews key={f.id} f={f} onClose={onClose} />)}
        {opened.map((x) => <Note key={x.text} tone="warn">{x.text}</Note>)}
        {feats.map((x) => <div key={x.text} className="stack s8"><Feat text={x.text} />{x.filmId !== undefined && s.films[x.filmId]?.paidOff !== undefined && x.text.endsWith('paid for itself.') && !ended.some((e) => e.filmId === x.filmId) && <BottomLine f={s.films[x.filmId]!} />}</div>)}
        {films(ended).map((f) => <Ended key={f.id} f={f} onClose={onClose} />)}
        {rest.length > 0 && (
          <ul className="panel rows">
            {rest.map((x, i) => {
              const f = x.filmId !== undefined ? s.films[x.filmId] : undefined;
              const step = f && f.studioId === s.playerId ? nextStep(s, f) : null;
              const body = <><span className="grow"><span className="strong" style={{ display: 'block' }}>{x.text}</span>{step?.mine && <span className="small dim">{step.title}. {step.detail}</span>}</span></>;
              return <li key={i}>{f ? <a className="item" href={href('film', f.id, x.kind === 'offers' ? (f.stage === 'released' ? 'results' : f.stage === 'library' ? 'money' : 'release') : step?.tab ?? '')} onClick={onClose}>{body}<Icon name="right" size={18} /></a> : <div className="item">{body}</div>}</li>;
            })}
          </ul>
        )}
        <Recap slim />
        {has('decision').length > 0 && <div className="stack s4">{has('decision').map((x, i) => <Note key={i} tone="warn">{x.text}</Note>)}</div>}
      </div>
    </Sheet>
  );
}
/** The last week of a run: what the film took and whether that paid for it. */
function Ended({ f, onClose }: { f: Film; onClose: () => void }) {
  const { s } = useGame();
  const w = f.release!.weeks.length;
  return (
    <div className="stack">
      <div className="hero" style={{ marginBottom: 0 }}>
        <Poster f={f} />
        <div className="stack s8">
          <h1>{f.title}</h1>
          <p className="big-fact">It took {usd(worldwide(f))} worldwide in {plural(w, 'week')}.</p>
          <p className="dim">{usd(f.gross[0])} of that was in North America. {f.reception && `${f.reception.critics}% of critics recommend it, and audiences give it ${f.reception.audience.toFixed(1)} out of 10.`}</p>
        </div>
      </div>
      <BottomLine f={f} quiet={f.studioId !== s.playerId} />
      <div className="actions"><a className="btn" href={href('film', f.id, 'money')} onClick={onClose}>Profit and loss</a><a className="btn quiet" href={href('film', f.id, 'results')} onClick={onClose}>The whole run</a></div>
    </div>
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
      <a className="btn primary" data-tour="carry-on" href={href('film', f.id, 'release')} onClick={onClose}>Plan the release</a>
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
  if (!s.decisions.length) return <Sheet title="Decisions" onClose={onClose} footer={<Button kind="primary" tour="carry-on" onClick={onClose}>Done</Button>}><p className="dim">All settled.</p></Sheet>;
  const desk = s.decisions.find(onSet);
  if (desk) return <Desk key={desk.id} d={desk} more={s.decisions.length - 1} onClose={onClose} />;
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
      <div className="stack s8" data-tour="decide">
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
