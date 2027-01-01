import { useMemo, useState } from 'react';
import { inbox, type Message } from '../../engine/insight/inbox';
import type { GameState } from '../../engine/types';
import { dateShort } from '../format';
import { useApp, useGame } from '../store';
import { MessageItem } from './Attention';
import { newsTo } from './NewsList';
import { Button, Empty, More, Sheet } from './ui';

const KEY = (career: string) => `above-the-line:inbox:${career}`;
/** The last week whose messages have been looked at, per career. A reading position, so it lives beside the theme and not in the save. */
const memory = new Map<string, number>();
function readTo(s: GameState, career: string): number {
  if (!memory.has(career)) {
    let x: string | null = null;
    try { x = localStorage.getItem(KEY(career)); } catch { /* private windows may refuse; messages then count from this visit */ }
    memory.set(career, x === null ? s.week - 2 : Number(x));
  }
  // A save from before the last visit has its own past.
  return Math.min(memory.get(career)!, s.week - 1);
}
const mark = (career: string, week: number) => {
  memory.set(career, week);
  try { localStorage.setItem(KEY(career), String(week)); } catch { /* as above */ }
};
export const unread = (s: GameState, career: string, list: Message[]): number => { const to = readTo(s, career); return list.filter((m) => m.week > to && m.week < s.week).length; };

/** Everything the studio has been told, newest first. What needs an answer is marked where it stands. */
export function Inbox({ onClose, only = false }: { onClose: () => void; only?: boolean }) {
  const { s, v } = useGame();
  const { career } = useApp();
  const all = useMemo(() => inbox(s), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const [to] = useState(() => readTo(s, career));
  const marked = all.filter((m) => m.level !== 'info');
  const [show, setShow] = useState<'all' | 'marked'>(only && marked.length ? 'marked' : 'all');
  const [n, setN] = useState(40);
  const list = (show === 'marked' ? marked : all).slice(0, n);
  const size = show === 'marked' ? marked.length : all.length;
  const done = () => { mark(career, s.week - 1); onClose(); };
  const weeks = [...new Set(list.map((m) => m.week))];
  return (
    <Sheet title="Inbox" onClose={done} footer={<Button kind="primary" onClick={done}>Done</Button>}>
      <div className="stack s20">
        <div className="chips" role="group" aria-label="Show">
          <button type="button" className="chip" aria-pressed={show === 'all'} onClick={() => setShow('all')}>Everything</button>
          <button type="button" className="chip" aria-pressed={show === 'marked'} onClick={() => setShow('marked')}>Needs attention ({marked.length})</button>
        </div>
        {weeks.map((w) => (
          <section key={w} className="stack s8">
            <h3>{w >= s.week ? 'Now' : dateShort(s, w)}{w > to && w < s.week && <span className="small dim"> New</span>}</h3>
            <ul className="panel rows">{list.filter((m) => m.week === w).map((m) => <li key={m.key}><MessageItem m={m.news ? { ...m, ...leads(s, m) } : m} onGo={done} /></li>)}</ul>
          </section>
        ))}
        {!list.length && <div className="panel"><Empty title={show === 'marked' ? 'Nothing needs you' : 'Nothing yet'}>{show === 'marked' ? 'Questions and deadlines are marked here when there are any.' : 'News about your studio, your films and anyone you follow collects here.'}</Empty></div>}
        {size > n && <More left={size - n} onClick={() => setN(n + 60)} />}
      </div>
    </Sheet>
  );
}
/** Printed news already has a page it is about. */
function leads(s: GameState, m: Message): Pick<Message, 'to'> {
  const x = newsTo(s, m.news!)?.replace(/^#\//, '').split('/');
  return { to: x && x.length > 1 ? (x as unknown as Message['to']) : null };
}
