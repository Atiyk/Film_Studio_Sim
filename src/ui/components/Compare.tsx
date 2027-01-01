import type { ReactNode } from 'react';
import { toggleShortlist } from '../../engine/commands';
import { GENRE_DEFS, GENRES, genreIndex } from '../../engine/config/genres';
import { TRAITS } from '../../engine/config/story';
import { careerPhase } from '../../engine/insight/careers';
import { fitLabel, fitRank } from '../../engine/insight/fit';
import { career } from '../../engine/insight/people';
import { partnersOf } from '../../engine/systems/partners';
import { relOf } from '../../engine/core';
import { dateShort, short, usd } from '../format';
import { relationWord } from '../lib';
import { href } from '../router';
import { act, useGame } from '../store';
import { type Job, type Row, SKILLS } from '../talentTools';
import { Icon } from './Icon';
import { Portrait } from './Portrait';
import { Button, cx, Sheet } from './ui';

interface Line {
  label: string;
  show: (r: Row) => ReactNode;
  /** Present when one answer is better than another. */
  best?: (r: Row) => number;
}
/** Up to four people side by side. The strongest answer in each row stands out. */
export function CompareSheet({ rows, job, onPick, onClose }: { rows: Row[]; job: Job | null; onPick: (r: Row) => void; onClose: () => void }) {
  const { s } = useGame();
  const kind = rows[0]!.t.kind;
  const genre = job?.film.genre ?? null;
  const top = (r: Row) => GENRES[r.t.prof.indexOf(Math.max(...r.t.prof))]!;
  const director = job && job.film.directorId !== null ? s.talent[job.film.directorId]! : null;
  const done = new Map(rows.map((r) => [r.t.id, career(s, r.t)]));
  const c = (r: Row) => done.get(r.t.id)!;
  const n = (get: (r: Row) => number): Pick<Line, 'show' | 'best'> => ({ show: (r) => Math.round(get(r)), best: get });
  const crew = job ? [job.film.directorId, job.film.script.writerId, ...job.film.characters.map((x) => x.actorId)] : null;
  const teams = new Map(rows.map((r) => [r.t.id, partnersOf(s, r.t.id).filter((p) => s.talent[p.id] && (!crew || crew.includes(p.id))).slice(0, 2).map((p) => s.talent[p.id]!.name)]));
  const lines: Line[] = [
    { label: 'Career', show: (r) => careerPhase(s, r.t).label },
    ...(job ? [{ label: 'Fit', show: (r: Row) => fitLabel(r.fit), best: (r: Row) => -fitRank(r.fit) }] : []),
    { label: 'Commercial appeal', ...n((r) => r.t.fame) },
    { label: job ? 'Asking' : 'Usual fee', show: (r) => usd(r.ask), best: (r) => -r.ask },
    { label: 'Available', show: (r) => (r.free ? (job ? 'For the shoot' : 'Now') : dateShort(s, r.freeFrom)), best: (r) => -r.freeFrom },
    ...(job ? [{ label: 'Interest', show: (r: Row) => (r.dead ? 'Talks are over' : r.willing ? 'Will talk' : 'Not interested'), best: (r: Row) => (r.willing ? 1 : 0) }] : []),
    ...SKILLS[kind].map((label, i) => ({ label, ...n((r) => r.t.skills[i]!) })),
    genre ? { label: `${GENRE_DEFS[genre].label} ability`, ...n((r) => r.t.prof[genreIndex[genre]]!) } : { label: 'Best genre', show: (r) => `${GENRE_DEFS[top(r)].label}, ${Math.round(Math.max(...r.t.prof))}` },
    { label: 'Reputation', ...n((r) => r.t.reputation) },
    { label: 'Followers', show: (r) => short(r.t.followers), best: (r) => r.t.followers },
    { label: 'Age', show: (r) => r.age },
    { label: 'With your studio', show: (r) => relationWord(r.rel), best: (r) => Math.round(r.rel / 10) },
    ...(director && kind === 'actor' ? [{ label: `With ${director.name}`, show: (r: Row) => { const n = relOf(s, director.id, r.t.id)?.n ?? 0; return n ? `${n} film${n === 1 ? '' : 's'} together` : 'Never worked together'; } }] : []),
    ...([...teams.values()].some((x) => x.length) ? [{ label: crew ? 'Regular team here' : 'Regular team with', show: (r: Row) => teams.get(r.t.id)!.join(', ') || 'Nobody' }] : []),
    { label: 'Films released', show: (r) => c(r).films.length },
    { label: 'Best gross', show: (r) => (c(r).best ? usd(c(r).best!.gross.reduce((a, b) => a + b, 0)) : 'None'), best: (r) => (c(r).best ? c(r).best!.gross.reduce((a, b) => a + b, 0) : 0) },
    { label: 'Critics, on average', show: (r) => (c(r).critics === null ? 'None' : `${Math.round(c(r).critics!)}%`), best: (r) => c(r).critics ?? 0 },
    { label: 'Awards', show: (r) => c(r).wins, best: (r) => c(r).wins },
    { label: 'Known as', show: (r) => r.t.traits.map((x) => TRAITS[x].label).join(', ') },
  ];
  return (
    <Sheet title="Compare" wide onClose={onClose}>
      <div className="tablewrap" tabIndex={0} role="region" aria-label="Side by side">
        <table className="compare">
          <thead>
            <tr>
              <th className="l"><span className="vh">Measure</span></th>
              {rows.map((r) => <th key={r.t.id} scope="col"><Portrait s={s} t={r.t} size={52} /><a href={href('person', r.t.id)} className="strong">{r.t.name}</a></th>)}
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => {
              const scores = l.best ? rows.map(l.best) : [];
              const hi = Math.max(...scores);
              const spread = scores.some((x) => x !== hi);
              return <tr key={l.label}><th scope="row" className="l">{l.label}</th>{rows.map((r, i) => <td key={r.t.id} className={cx(spread && scores[i] === hi && 'strong good')}>{l.show(r)}</td>)}</tr>;
            })}
            <tr><th scope="row" className="l"><span className="vh">Actions</span></th>{rows.map((r) => <td key={r.t.id}><div className="stack s4">{job && <Button small kind="primary" disabled={r.dead || r.fit === 0} why="Not possible" onClick={() => { onClose(); onPick(r); }}>Talk</Button>}<StarButton id={r.t.id} name={r.t.name} /></div></td>)}</tr>
          </tbody>
        </table>
      </div>
    </Sheet>
  );
}
export function StarButton({ id, name }: { id: number; name: string }) {
  const { s } = useGame();
  const on = s.shortlist.includes(id);
  return <button type="button" className={cx('iconbtn', on && 'starred')} aria-pressed={on} aria-label={`${on ? 'Remove' : 'Add'} ${name} ${on ? 'from' : 'to'} your shortlist`} title={on ? 'On your shortlist' : 'Add to your shortlist'} onClick={() => act((g) => toggleShortlist(g, id))}><Icon name="star" /></button>;
}
