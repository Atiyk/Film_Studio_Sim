import { useState } from 'react';
import { followedSince } from '../../engine/insight/frontpage';
import type { GameState, NewsItem } from '../../engine/types';
import { nextStep, waitingFilms } from '../lib';
import { href } from '../router';
import { Icon } from './Icon';
import { Poster } from './Poster';
import { NewsList, newsTo } from './NewsList';
import { useApp, useGame } from '../store';
import { Button, Empty, Sheet } from './ui';

const KEY = (career: string) => `above-the-line:read:${career}`;
/** Newest notice already looked at, per career. A reading position, so it lives beside the theme and not in the save. */
const memory = new Map<string, number>();
function readTo(career: string): number {
  if (!memory.has(career)) {
    let x = 0;
    try {
      x = Number(localStorage.getItem(KEY(career))) || 0;
    } catch {
      /* private windows may refuse; notices then count from this visit */
    }
    memory.set(career, x);
  }
  return memory.get(career)!;
}
const mark = (career: string, id: number) => {
  memory.set(career, id);
  try {
    localStorage.setItem(KEY(career), String(id));
  } catch {
    /* as above */
  }
};
/** News about the player's own studio, films and series. */
export const notices = (s: GameState): NewsItem[] => s.news.filter((n) => n.week >= s.playerStart && (n.studioId === s.playerId || (n.filmId !== undefined && s.films[n.filmId]?.studioId === s.playerId) || (n.concernsId !== undefined && s.films[n.concernsId]?.studioId === s.playerId) || (n.franchiseId !== undefined && s.franchises[n.franchiseId]?.ownerId === s.playerId) || (n.talentId !== undefined && s.shortlist.includes(n.talentId))));
export const unread = (s: GameState, career: string) => { const to = readTo(career); return notices(s).filter((n) => n.id > to && (to > 0 || n.week >= s.week - 4)).length + followedSince(s, to).length; };

export function Inbox({ onClose }: { onClose: () => void }) {
  const { s } = useGame();
  const { career } = useApp();
  const list = notices(s);
  const [to] = useState(() => readTo(career));
  const fresh = list.filter((n) => n.id > to && (to > 0 || n.week >= s.week - 4));
  const names = followedSince(s, to);
  const old = list.filter((n) => !fresh.includes(n)).slice(-30);
  const todo = waitingFilms(s).map((f) => ({ f, step: nextStep(s, f) }));
  const done = () => { const last = Math.max(list.at(-1)?.id ?? 0, ...names.map((x) => x.latest.id)); if (last > to) mark(career, last); onClose(); };
  return (
    <Sheet title="Notices" onClose={done} footer={<Button kind="primary" onClick={done}>Done</Button>}>
      <div className="stack s20" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) done(); }}>
        {todo.length > 0 && <div className="stack s8"><h3>Needs you</h3><ul className="panel rows">{todo.map(({ f, step }) => <li key={f.id}><a className="item" href={href('film', f.id, step.tab ?? '')}><Poster f={f} width={34} /><span className="grow"><span className="strong clip" style={{ display: 'block' }}>{f.title}</span><span className="small dim">{step.title}</span></span><Icon name="right" size={16} /></a></li>)}</ul></div>}
        {fresh.length > 0 && <NewsList items={fresh.slice(-60).reverse()} />}
        {names.length > 0 && <div className="stack s8"><h3>You follow</h3><ul className="panel rows">{names.slice(0, 8).map((x) => <li key={x.name}><a className="item" href={newsTo(s, x.latest) ?? href('industry')}><span className="grow"><span className="strong" style={{ display: 'block' }}>{x.name}</span><span className="small dim">{x.latest.text}{x.more > 0 && ` ${x.more} more since you last looked.`}</span></span><Icon name="right" size={16} /></a></li>)}</ul><p className="small dim">Everything about them is in the news under Following.</p></div>}
        {old.length > 0 && <div className="stack s8"><h3>Earlier</h3><NewsList items={old.reverse()} /></div>}
        {!list.length && !todo.length && !names.length && <div className="panel"><Empty title="Nothing yet">News about your studio, your films and anyone on your shortlist collects here.</Empty></div>}
      </div>
    </Sheet>
  );
}
