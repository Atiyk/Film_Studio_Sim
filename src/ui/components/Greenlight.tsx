import { greenlight, greenlightCost, investorCash } from '../../engine/commands';
import { activeFilms, player, spendable, sum } from '../../engine/core';
import { exposure } from '../../engine/systems/budget';
import { shootWindow } from '../../engine/systems/casting';
import type { Film } from '../../engine/types';
import { dateShort, exact, pct, usd } from '../format';
import { genreName, themeName } from '../lib';
import { cue } from '../sound';
import { act, useGame } from '../store';
import { Portrait } from './Portrait';
import { Poster } from './Poster';
import { Button, KV, Sheet } from './ui';

/** The one press that turns a plan into a film. It lays out who, how much and how much of everything the studio has, and then asks. */
export function Greenlight({ f, onClose }: { f: Film; onClose: () => void }) {
  const { s } = useGame();
  const cost = greenlightCost(f);
  const theirs = investorCash(f);
  const own = cost - theirs;
  const room = spendable(s, player(s));
  const risk = own / Math.max(1, room);
  const [a, z] = shootWindow(f);
  const others = activeFilms(s).filter((x) => x.studioId === s.playerId && x.id !== f.id && ['preproduction', 'shooting', 'post'].includes(x.stage));
  const left = sum(others.map((x) => Math.max(0, exposure(x).committed)));
  const fr = f.franchiseId !== null ? s.franchises[f.franchiseId] : null;
  const people = [
    ...(f.script.writerId !== null ? [{ t: s.talent[f.script.writerId]!, job: 'Written by' }] : []),
    ...(f.directorId !== null ? [{ t: s.talent[f.directorId]!, job: 'Directed by' }] : []),
    ...f.characters.filter((c) => c.actorId !== null && c.importance !== 'minor').map((c) => ({ t: s.talent[c.actorId!]!, job: c.name })),
  ];
  const yes = () => { onClose(); if (act((g) => greenlight(g, f.id), `${f.title} is a go.`)) cue('greenlight'); };
  return (
    <Sheet wide title={`Greenlight ${f.title}?`} onClose={onClose} footer={<div className="actions"><Button kind="primary" tour="sure" once onClick={yes}>Greenlight</Button><Button onClick={onClose}>Cancel</Button></div>}>
      <div className="hero" style={{ marginBottom: 0 }}>
        <Poster f={f} />
        <div className="stack s8">
          <p className="dim">{genreName(f)}. {themeName(f)}.</p>
          <p className="big-fact"><b className="num">{usd(own)}</b> of your money, {pct(risk)} of everything you can reach.</p>
          <div className="risk" role="img" aria-label={`${pct(risk)} of what you can reach`}><i style={{ width: `${Math.min(100, risk * 100)}%` }} /></div>
        </div>
      </div>
      <div className="two" style={{ marginTop: 24 }}>
        <div className="stack">
          <h3>Who is making it</h3>
          <ul className="people">{people.map((p) => <li key={`${p.t.id}-${p.job}`}><Portrait s={s} t={p.t} size={52} /><span><span className="small dim">{p.job}</span><span className="strong" style={{ display: 'block' }}>{p.t.name}</span></span></li>)}</ul>
        </div>
        <div className="stack">
          <KV items={[['To commit now', exact(cost)], theirs > 0 && ['Investors pay', exact(theirs)], ['You pay', exact(own), 'total'], ['Cameras roll', dateShort(s, a)], ['Finished about', dateShort(s, z + f.plan.postWeeks)]]} />
          <p>It is paid out week by week. {risk > 0.5 ? 'If nobody comes, it is gone.' : 'Marketing comes on top if you release the film yourself.'}{left > 0 && ` You still have ${usd(left)} to pay on ${others.length === 1 ? 'another film' : `${others.length} other films`}.`}</p>
          <p className="dim">What people want{fr ? `, and what they think of ${fr.name},` : ''} may have changed by the time it is ready. Stopping later loses whatever has been spent and hurts your name with everyone involved.</p>
        </div>
      </div>
    </Sheet>
  );
}
