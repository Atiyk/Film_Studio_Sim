import { useEffect, useRef, useState } from 'react';
import { newGame } from '../../engine/game';
import type { GameState } from '../../engine/types';
import { Portrait } from '../components/Portrait';
import { FilmPoster } from '../components/Poster';
import { cx } from '../components/ui';
import { date } from '../format';
import { begin, type Card, type Choice, deal, type Gauge, gauges, type Run } from './run';

const NAMES: [Gauge, string][] = [['cash', 'Cash'], ['public', 'Public'], ['critics', 'Critics'], ['talent', 'Talent']];
interface Table { s: GameState; r: Run; card: Card }
function open(): Table {
  const seed = [...crypto.getRandomValues(new Uint8Array(6))].map((x) => x.toString(36)).join('');
  const s = newGame({ seed, studioName: 'Pocket Pictures', color: '#74223a', mark: 0, difficulty: 'normal' });
  // Nobody reads a guide or a weekly stop here.
  s.settings.tour.state = 'off';
  // The choice of how to release it has been made by the time the team takes over.
  s.settings.signoff = false;
  const r = begin();
  return { s, r, card: deal(s, r) };
}
/** The whole prototype: four gauges, somebody with a question, and two answers. Nothing is saved, and no other game is touched. */
export function Pocket() {
  const [t, setT] = useState(open);
  const [busy, setBusy] = useState(false);
  const head = useRef<HTMLHeadingElement>(null);
  const turn = useRef(0);
  useEffect(() => { if (turn.current) head.current?.focus({ preventScroll: true }); }, [t]);
  const { s, r, card } = t;
  const now = gauges(s);
  const can = (g: Gauge) => card.choices.some((c) => c.moves.includes(g));
  const take = (c: Choice) => {
    if (busy) return;
    setBusy(true);
    // The button shows it was pressed before the weeks go by.
    requestAnimationFrame(() => setTimeout(() => {
      turn.current++;
      if (s.gameOver) setT(open());
      else { c.do(); setT({ s, r, card: deal(s, r) }); }
      setBusy(false);
    }, 0));
  };
  const two = card.choices.length === 2;
  return (
    <main className="pocket">
      <div className="pk-gauges" role="group" aria-label="How the studio is doing">
        {NAMES.map(([g, name]) => (
          <div key={g}>
            <div className="pk-bar" role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(now[g] * 100)}><i style={{ width: `${now[g] * 100}%` }} /></div>
            <span>{name}{can(g) && <b className="pk-dot" role="img" aria-label="may change" />}</span>
          </div>
        ))}
      </div>
      <section className={cx('pk-card', card.id === 'end' && 'pk-end')} aria-live="polite">
        <div className="pk-art">
          {card.who && 'talent' in card.who ? <div className="pk-two"><Portrait s={s} t={card.who.talent} size={card.who.or ? 140 : 168} />{card.who.or && <Portrait s={s} t={card.who.or} size={140} />}</div> : card.who ? <FilmPoster f={card.who.film} width={150} /> : null}
        </div>
        <div className="pk-say">
          <h1 ref={head} tabIndex={-1}>{card.name}</h1>
          <p className="pk-line">{card.line}</p>
          {card.facts.map((x) => <p key={x} className="pk-fact">{x}</p>)}
        </div>
      </section>
      <div className={cx('pk-do', !two && 'one')}>
        {card.choices.map((c, i) => <button key={`${card.id}-${i}`} type="button" className={cx('btn', !two && 'primary')} disabled={busy} onClick={() => take(c)}>{c.label}</button>)}
      </div>
      <p className="pk-foot">{two ? 'A dot marks what this choice can move.' : 'Prototype. Nothing here is saved.'} <span>{date(s, s.week)}</span></p>
    </main>
  );
}
