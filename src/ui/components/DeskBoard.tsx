import { useEffect, useRef, useState } from 'react';
import { onSet } from '../../engine/insight/desk';
import { blocks, type Message } from '../../engine/insight/inbox';
import { commitments } from '../../engine/insight/slate';
import type { Decision } from '../../engine/types';
import { deskRows, type DeskRow } from '../deskRows';
import { dateShort, usd } from '../format';
import { FilmLink, primaryStep, progressOf } from '../lib';
import { href } from '../router';
import { DecisionCard, Until } from '../screens/Report';
import { ask, openInbox, useApp, useGame } from '../store';
import { DESK, useWide } from '../wide';
import { dueText, MessageItem, useAttention } from './Attention';
import { Scene } from './Desk';
import { Flag } from './Attention';
import { Quiet } from './Skip';
import { Button, cx, LinkButton, Section } from './ui';

const SHOWN = 6;
/** Everything that needs the studio head. What time waits for comes first, then what runs out, soonest first. With room, the one picked is read and answered beside the list. */
export function DeskBoard() {
  const { s } = useGame();
  const rows = deskRows(s, useAttention());
  const wide = useWide(DESK);
  const [all, setAll] = useState(false);
  const inbox = <button type="button" className="link small" onClick={() => openInbox('all')}>Inbox</button>;
  const title = rows.length ? `On your desk (${rows.length})` : 'On your desk';
  if (!rows.length) return <Section title={title} action={inbox}><Quiet /></Section>;
  const stop = rows.filter((r) => r.level === 'action');
  const rest = rows.filter((r) => r.level !== 'action');
  // A question that stops time is never folded away.
  const shown = [...stop, ...(all ? rest : rest.slice(0, Math.max(2, SHOWN - stop.length)))];
  const more = rows.length > shown.length && <div><Button small onClick={() => setAll(true)}>Show {rows.length - shown.length} more</Button></div>;
  if (wide) return <Section title={title} action={inbox}><Board rows={rows} shown={shown} more={more} /></Section>;
  const list = (of: DeskRow[]) => <ul className="panel rows">{of.map((r) => <li key={r.key}><MessageItem m={{ ...r.list[0]!, text: r.text }} /></li>)}</ul>;
  return (
    <Section title={title} action={inbox}>
      {stop.length > 0 && list(stop)}
      {stop.length > 0 && rest.length > 0 && <h3 className="desk-rest">Can wait, but not for long</h3>}
      {rest.length > 0 && list(shown.slice(stop.length))}
      {more}
    </Section>
  );
}
function Board({ rows, shown, more }: { rows: DeskRow[]; shown: DeskRow[]; more: React.ReactNode }) {
  const { s } = useGame();
  const { asking } = useApp();
  const [pick, setPick] = useState<string | null>(null);
  const page = useRef<HTMLDivElement>(null);
  // A question opened from the bar above lands here, where it can be answered, and not in a window over it.
  const wanted = asking === false ? undefined : (rows.find((r) => r.list.some((m) => m.decisionId === asking)) ?? rows.find((r) => r.list.some((m) => m.decisionId !== null)));
  const at = wanted ?? rows.find((r) => r.key === pick) ?? shown[0]!;
  useEffect(() => {
    if (asking === false) return;
    setPick(at.key);
    ask(false);
    page.current?.scrollIntoView({ block: 'nearest' });
    page.current?.focus({ preventScroll: true });
  }, [asking, at.key]);
  // Once something is answered its button is gone, so the keyboard goes on with what comes next.
  const last = useRef(at.key);
  useEffect(() => {
    if (last.current !== at.key && (document.activeElement === document.body || !document.activeElement)) page.current?.focus({ preventScroll: true });
    last.current = at.key;
  }, [at.key]);
  const list = shown.includes(at) ? shown : [...shown, at];
  return (
    <div className="board">
      <div className="board-list stack">
        <ul className="rows" aria-label="Waiting for you">
          {list.map((r) => (
            <li key={r.key}>
              <button type="button" className={cx('item', r === at && 'on')} aria-current={r === at ? 'true' : undefined} aria-controls="desk-page" onClick={() => setPick(r.key)}>
                <span className="grow stack s4">
                  <Flag level={r.level} />
                  <span className="strong">{r.text}</span>
                  <span className="small dim">{dueText(s, r.level, r.by)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {more}
      </div>
      <div key={at.key} id="desk-page" className="board-page" ref={page} tabIndex={-1} role="region" aria-label={at.text}><Page row={at} /></div>
    </div>
  );
}
const stay = () => undefined;
function Page({ row }: { row: DeskRow }) {
  const { s } = useGame();
  const asked = row.list.flatMap((m) => { const d = s.decisions.find((x) => x.id === m.decisionId); return d ? [d] : []; });
  if (!asked.length) return row.list.length > 1 ? <Several row={row} /> : <Notice m={row.list[0]!} />;
  const d = asked[0]!;
  if (asked.length > 1) return <Alike row={row} list={asked} />;
  if (!onSet(d)) return <DecisionCard d={d} onLeave={stay} here />;
  return <div className="stack"><div><Flag level={blocks(d) ? 'action' : 'important'} /><h3>{d.title}</h3></div><Scene d={d} /><Until d={d} here /></div>;
}
/** Several questions of one kind. What they all say is said once, and each keeps its own answers. */
function Alike({ row, list }: { row: DeskRow; list: Decision[] }) {
  const same = list.every((d) => d.body === list[0]!.body);
  return (
    <div className="stack s20">
      <div><Flag level={row.level} /><h3>{row.text}</h3></div>
      {same && <p className="prose">{list[0]!.body}</p>}
      {list.map((d) => <DecisionCard key={d.id} d={d} onLeave={stay} brief={same} />)}
      {same && <Until d={list[0]!} here />}
    </div>
  );
}
const GO: Record<string, string> = { release: 'Read the offers', results: 'Read the offers', money: 'Read the offers', cast: 'Open casting', script: 'Open the script', budget: 'Open the production' };
const goTo = (m: Message): string => (m.to?.[0] === 'film' ? (GO[m.to[2] ?? ''] ?? 'Open the film') : m.to?.[0] === 'person' ? 'Open their page' : m.to?.[0] === 'series' ? 'Open the franchise' : 'See what is on offer');
/** Something that is dealt with on its own page: what it is, how long there is, and the way there. */
function Notice({ m }: { m: Message }) {
  const { s } = useGame();
  const f = m.filmId !== null ? s.films[m.filmId] : undefined;
  const mine = f?.studioId === s.playerId ? f : undefined;
  const step = mine && primaryStep(s, mine);
  const deal = commitments(s).find((c) => c.key === m.key);
  return (
    <div className="stack s20">
      <div><Flag level={m.level} /><h3>{m.text}</h3>{mine && <p className="small dim"><FilmLink f={mine} />. {progressOf(s, mine)}</p>}</div>
      {step && <p className="prose"><span className="strong">{step.title}.</span> {step.detail}</p>}
      {deal && <p className="prose">{deal.text}.{deal.amount > 0 && ` ${deal.kind === 'option' ? `Buying it takes ${usd(deal.amount)}` : `Owed if the films are never made: ${usd(deal.amount)}`}.`}</p>}
      <p className="small dim">{dueText(s, m.level, m.by)}</p>
      {m.to && <div><LinkButton kind="primary" to={href(m.to[0], m.to[1], m.to[2] ?? '')}>{goTo(m)}</LinkButton></div>}
    </div>
  );
}
function Several({ row }: { row: DeskRow }) {
  const { s } = useGame();
  const to = row.list[0]!.to!;
  const one = row.list.every((m) => m.to && m.to[0] === to[0] && m.to[1] === to[1]);
  return (
    <div className="stack s20">
      <div><Flag level={row.level} /><h3>{row.text}</h3></div>
      <ul className="lines">{row.list.map((m) => <li key={m.key}><span className="grow">{one || !m.to ? m.text : <a className="link" href={href(m.to[0], m.to[1], m.to[2] ?? '')}>{m.text}</a>}</span><span className="small dim nowrap">{m.by !== null && (m.by <= s.week ? 'This week' : `By ${dateShort(s, m.by)}`)}</span></li>)}</ul>
      {one && <div><LinkButton kind="primary" to={href(to[0], to[1], to[2] ?? '')}>{goTo(row.list[0]!)}</LinkButton></div>}
    </div>
  );
}
