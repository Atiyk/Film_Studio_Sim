import { useMemo } from 'react';
import type { Level, Message } from '../../engine/insight/inbox';
import { type Need, required } from '../../engine/insight/required';
import type { GameState } from '../../engine/types';
import { dateShort } from '../format';
import { href } from '../router';
import { ask, useGame } from '../store';
import { Icon } from './Icon';
import { cx } from './ui';

export const LEVEL: Record<Exclude<Level, 'info'>, string> = { action: 'Action required', important: 'Important' };
/** The mark that something matters. It says which kind in words, so the color only repeats it. */
export const Flag = ({ level }: { level: Level }) => (level === 'info' ? null : <span className={cx('flag', level)}><Icon name="alert" size={15} />{LEVEL[level]}</span>);

/** What has to be settled now. Every count, mark and button in the game takes it from here. */
export function useRequired(): Need[] {
  const { s, v } = useGame();
  return useMemo(() => required(s), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
}
/** How long is left, in the words of a desk diary. */
const left = (week: number, now: number, on: string) => (week <= now ? 'This week' : `By ${on}`);
/** How long something can wait, in one short phrase. */
export const dueText = (s: GameState, level: Level, by: number | null): string => (level === 'action' ? 'Time waits for your answer' : by !== null ? left(by, s.week, dateShort(s, by)) : 'No date on it');
/** One message with the way to whatever it is about. */
export function MessageItem({ m, onGo, when }: { m: Message; onGo?: () => void; when?: boolean }) {
  const { s } = useGame();
  const day = (w: number) => dateShort(s, w);
  const inner = (
    <>
      <span className="grow stack s4">
        {m.level !== 'info' && <Flag level={m.level} />}
        <span className={m.level === 'info' ? undefined : 'strong'}>{m.text}</span>
        {(m.end || m.by !== null || when) && <span className="small dim">{[when ? day(m.week) : null, m.level === 'action' ? 'Time waits for your answer' : m.by !== null ? left(m.by, s.week, day(m.by)) : null, m.end].filter(Boolean).join('. ')}</span>}
      </span>
      <Icon name="right" size={16} />
    </>
  );
  if (m.decisionId !== null) return <button type="button" className="item" onClick={() => { onGo?.(); ask(m.decisionId!); }}>{inner}</button>;
  if (m.to) return <a className="item" href={href(m.to[0], m.to[1], m.to[2] ?? '')} onClick={onGo}>{inner}</a>;
  return <div className="item"><span className="grow stack s4"><span>{m.text}</span>{when && <span className="small dim">{day(m.week)}</span>}</span></div>;
}
