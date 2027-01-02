import { useEffect, useMemo, useRef, useState } from 'react';
import { onSet } from '../../engine/insight/desk';
import { type Need, offered } from '../../engine/insight/required';
import { deskRows, type DeskRow } from '../deskRows';
import { href } from '../router';
import { DecisionCard, Until } from '../screens/Report';
import { ask, openInbox, useApp, useGame } from '../store';
import { DESK, useWide } from '../wide';
import { dueText, Flag, useRequired } from './Attention';
import { Scene } from './Desk';
import { Quiet } from './Skip';
import { Button, cx, LinkButton, Section } from './ui';

/** What the studio head has to see to now: one short row each, all of them, the ones time waits for first. With room, a question opens and is answered under its own row. */
export function Needed() {
  const { s } = useGame();
  const { asking } = useApp();
  const wide = useWide(DESK);
  const rows = useRequired();
  const [open, setOpen] = useState<string | null>(null);
  const page = useRef<HTMLDivElement>(null);
  // A question opened from the bar above lands on its row, and not in a window over it.
  const wanted = !wide || asking === false ? undefined : (rows.find((r) => r.decisionId === asking) ?? rows.find((r) => r.decisionId !== null));
  useEffect(() => {
    if (!wanted) return;
    setOpen(wanted.key);
    ask(false);
  }, [wanted]);
  const at = rows.find((r) => r.key === open);
  // Once something is answered its row is gone, so the keyboard and the eye go on with the next question, if there is one.
  const next = rows.find((r) => r.level === 'action');
  useEffect(() => {
    if (open === null) return;
    if (!at) { setOpen(next?.key ?? null); return; }
    page.current?.scrollIntoView({ block: 'nearest' });
    page.current?.focus({ preventScroll: true });
  }, [open, at?.key, next?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const inbox = <button type="button" className="link small" onClick={() => openInbox('all')}>Inbox</button>;
  if (!rows.length) return <Section title="Needs you now" action={inbox}><Quiet /></Section>;
  const name = (m: Need) => (m.filmId !== null && !m.text.includes(s.films[m.filmId]!.title) ? `${s.films[m.filmId]!.title}. ` : '');
  return (
    <Section title={`Needs you now (${rows.length})`} action={inbox}>
      <ul className="panel rows needed">
        {rows.map((m) => (
          <li key={m.key}>
            <div className={cx('need', m === at && 'on')}>
              <span className="grow stack s4">
                <Flag level={m.level} />
                <span className="strong">{m.text}</span>
                <span className="small dim">{name(m)}{dueText(s, m.level, m.by)}</span>
              </span>
              {m.decisionId !== null
                ? <Button small kind={m === at ? '' : 'primary'} {...(wide ? { ariaExpanded: m === at } : {})} label={`${m === at ? 'Close' : m.go}: ${m.text}`} onClick={() => (wide ? setOpen(m === at ? null : m.key) : ask(m.decisionId!))}>{m === at ? 'Close' : m.go}</Button>
                : m.to && <LinkButton small to={href(m.to[0], m.to[1], m.to[2] ?? '')}>{m.go}</LinkButton>}
            </div>
            {wide && m === at && m.decisionId !== null && <div id="desk-page" className="board-page" ref={page} tabIndex={-1} role="region" aria-label={m.text}><Page m={m} /></div>}
          </li>
        ))}
      </ul>
    </Section>
  );
}
const SHOWN = 4;
/** What is on offer and can be left alone, in a few short lines. It asks for nothing. */
export function Offers() {
  const { s, v } = useGame();
  const rows = useMemo(() => deskRows(s, offered(s)), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  const shown = all ? rows : rows.slice(0, SHOWN);
  const line = (r: DeskRow) => {
    const inner = <><span className="grow">{r.text}</span><span className="small dim nowrap">{r.by !== null ? dueText(s, 'important', r.by) : ''}</span></>;
    const m = r.list[0]!;
    return m.decisionId !== null ? <button type="button" className="item" onClick={() => ask(m.decisionId!)}>{inner}</button> : m.to ? <a className="item" href={href(m.to[0], m.to[1], m.to[2] ?? '')}>{inner}</a> : <div className="item">{inner}</div>;
  };
  return (
    <Section title={`On offer (${rows.length})`}>
      <ul className="panel rows offers">{shown.map((r) => <li key={r.key}>{line(r)}</li>)}</ul>
      {rows.length > shown.length && <div style={{ marginTop: 10 }}><Button small onClick={() => setAll(true)}>Show {rows.length - shown.length} more</Button></div>}
    </Section>
  );
}
const stay = () => undefined;
function Page({ m }: { m: Need }) {
  const { s } = useGame();
  const d = s.decisions.find((x) => x.id === m.decisionId);
  if (!d) return null;
  return onSet(d) ? <div className="stack"><Scene d={d} /><Until d={d} here /></div> : <DecisionCard d={d} onLeave={stay} here />;
}
