import { useState } from 'react';
import type { GameState, NewsItem } from '../../engine/types';
import { NewsList } from './NewsList';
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
export const notices = (s: GameState): NewsItem[] => s.news.filter((n) => n.week >= s.playerStart && (n.studioId === s.playerId || (n.filmId !== undefined && s.films[n.filmId]?.studioId === s.playerId) || (n.franchiseId !== undefined && s.franchises[n.franchiseId]?.ownerId === s.playerId) || (n.talentId !== undefined && s.shortlist.includes(n.talentId))));
export const unread = (s: GameState, career: string) => { const to = readTo(career); return notices(s).filter((n) => n.id > to && (to > 0 || n.week >= s.week - 4)).length; };

export function Inbox({ onClose }: { onClose: () => void }) {
  const { s } = useGame();
  const { career } = useApp();
  const list = notices(s);
  const [to] = useState(() => readTo(career));
  const fresh = list.filter((n) => n.id > to && (to > 0 || n.week >= s.week - 4));
  const old = list.filter((n) => !fresh.includes(n)).slice(-30);
  const done = () => { const last = list.at(-1); if (last) mark(career, last.id); onClose(); };
  return (
    <Sheet title="Notices" onClose={done} footer={<Button kind="primary" onClick={done}>Done</Button>}>
      <div className="stack s20" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) done(); }}>
        {fresh.length > 0 && <NewsList items={fresh.slice(-60).reverse()} />}
        {old.length > 0 && <div className="stack s8"><h3>Earlier</h3><NewsList items={old.reverse()} /></div>}
        {!list.length && <div className="panel"><Empty title="Nothing yet">News about your studio, your films and anyone on your shortlist collects here.</Empty></div>}
      </div>
    </Sheet>
  );
}
