import { decide } from '../../engine/commands';
import { player } from '../../engine/core';
import { voices } from '../../engine/insight/desk';
import { exposure } from '../../engine/systems/budget';
import type { Decision } from '../../engine/types';
import { usd } from '../format';
import { FilmLink, progressOf, TalentLink } from '../lib';
import { Counsel, Until } from '../screens/Report';
import { act, useGame } from '../store';
import { Portrait } from './Portrait';
import { Button, Sheet } from './ui';

/** A problem from the set, brought to the producer by the people who have it. */
export function Desk({ d, more, onClose }: { d: Decision; more: number; onClose: () => void }) {
  return (
    <Sheet wide title={d.title} onClose={onClose} footer={<div className="row wrap between"><Until d={d} /><Button onClick={onClose}>{more ? `Later, ${more} more waiting` : 'Later'}</Button></div>}>
      <Scene d={d} />
    </Sheet>
  );
}
/** Both sides speak, and every answer says what it costs. */
export function Scene({ d }: { d: Decision }) {
  const { s } = useGame();
  const f = s.films[d.filmId!]!;
  const people = voices(s, d);
  const x = exposure(f);
  return (
    <div className="desk">
      <div className="stack s20 desk-ask">
        <p className="small dim">From the unit manager, <FilmLink f={f} />. {progressOf(s, f)}.</p>
        <p className="big-fact">{d.body}</p>
      </div>
      {people.length > 0 && (
        <div className="stack desk-people">
          {people.map((v) => (
            <figure key={v.t.id} className="voice">
              <Portrait s={s} t={v.t} size={64} />
              <div>
                <figcaption><TalentLink t={v.t} /><span className="small dim" style={{ display: 'block' }}>{v.job}</span></figcaption>
                <blockquote>“{v.line}”</blockquote>
                <p className="small dim">{v.about}</p>
              </div>
            </figure>
          ))}
        </div>
      )}
      <div className="stack s20 desk-answer">
        <Counsel d={d} />
        <div className="stack s8" data-tour="decide">
          {d.options.map((o) => (
            <button key={o.id} type="button" className="pick" onClick={() => act((g) => decide(g, d.id, o.id))}>
              <span className="strong">{o.label}</span>
              <span className="small dim">{o.detail}</span>
            </button>
          ))}
        </div>
        <p className="small dim">{usd(Math.max(0, x.room))} is still free inside this film’s budget. You have {usd(player(s).cash)} in the bank.</p>
      </div>
    </div>
  );
}
