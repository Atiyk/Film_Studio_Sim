import { useEffect, useRef, useState } from 'react';
import type { Goal } from '../../engine/advance';
import { blockers } from '../../engine/insight/inbox';
import { date, dateShort, STAGE_LABEL } from '../format';
import { myFilms, nextStep, waitingFilms } from '../lib';
import { advance, ask, stopAdvance, useApp, useGame } from '../store';
import { Icon } from './Icon';
import { Button, Section, Select, Sheet } from './ui';

const SPANS = [1, 2, 4, 8] as const;
/** One button for the week, and beside it how far to go. A question that time waits for opens first, whichever is pressed. */
export function Advance() {
  const { s } = useGame();
  const { busy } = useApp();
  const [menu, setMenu] = useState(false);
  const [more, setMore] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    box.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
    const out = (e: Event) => { if (!box.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener('pointerdown', out);
    return () => document.removeEventListener('pointerdown', out);
  }, [menu]);
  if (s.gameOver) return null;
  const jump = (goal: Goal) => () => {
    setMenu(false);
    setMore(false);
    if (blockers(s).length) ask();
    else void advance(goal);
  };
  if (busy) return (
    <div className="advance" role="group" aria-label="Time is moving">
      <button type="button" onClick={stopAdvance}><Icon name="close" size={18} /><span aria-live="polite">{busy.of ? `Week ${Math.min(busy.of, busy.done + 1)} of ${busy.of}` : `${busy.done} weeks`}. Stop</span></button>
    </div>
  );
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { setMenu(false); box.current?.querySelector<HTMLElement>('[aria-haspopup]')?.focus(); return; }
    const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const list = [...box.current!.querySelectorAll<HTMLElement>('[role=menuitem]')];
    list[(list.indexOf(document.activeElement as HTMLElement) + d + list.length) % list.length]?.focus();
  };
  return (
    <div className="advancing" ref={box}>
      <div className="advance" data-tour="advance">
        <button type="button" onClick={(e) => { if (e.detail < 2) jump({ kind: 'weeks', n: 1 })(); }}><Icon name="next" size={18} />Next week</button>
        <button type="button" aria-label="How many weeks" title="How many weeks" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon name={menu ? 'down' : 'up'} size={18} /></button>
      </div>
      {menu && (
        <div className="spans" role="menu" aria-label="How many weeks" onKeyDown={keys}>
          {SPANS.map((n) => <button key={n} type="button" role="menuitem" onClick={jump({ kind: 'weeks', n })}><span className="strong">{n === 1 ? '1 week' : `${n} weeks`}</span><span className="small dim">To {dateShort(s, s.week + n).replace(/, .+$/, '')}</span></button>)}
          <button type="button" role="menuitem" onClick={() => { setMenu(false); setMore(true); }}><span className="strong">Until something happens</span><Icon name="right" size={16} /></button>
        </div>
      )}
      {more && <Further jump={jump} onClose={() => setMore(false)} />}
    </div>
  );
}
/** Jumps that end at a thing and not at a distance. */
function Further({ jump, onClose }: { jump: (g: Goal) => () => void; onClose: () => void }) {
  const { s } = useGame();
  const moving = myFilms(s).filter((f) => !nextStep(s, f).mine);
  const stuck = waitingFilms(s);
  return (
    <Sheet title="Run until something happens" onClose={onClose}>
      <div className="stack s20">
        <div className="panel rows">
          <Choice title="Until there is news" note="Stops at news about your films, such as a finished script, reviews or an opening" onClick={jump({ kind: 'news' })} />
          <Choice title="Until I have to decide" note="Skips routine news. Stops for decisions, offers and money trouble" onClick={jump({ kind: 'decision' })} />
        </div>
        {moving.length > 0 && (
          <Section title="Until a film moves on">
            <div className="panel rows">
              {moving.map((f) => <Choice key={f.id} title={f.stage === 'scheduled' ? `Until ${f.title} opens` : `${f.title}: next stage`} note={nextStep(s, f).title === STAGE_LABEL[f.stage] ? nextStep(s, f).detail : `${nextStep(s, f).title}. ${nextStep(s, f).detail}`} onClick={jump(f.stage === 'scheduled' ? { kind: 'opening', filmId: f.id } : { kind: 'milestone', filmId: f.id })} />)}
            </div>
          </Section>
        )}
        <ToDate onGo={(week) => jump({ kind: 'date', week })()} />
        <p className="small dim">Time always stops for a question only you can answer, and for money trouble. These also stop for offers.{stuck.length > 0 && ` Not moving without you: ${stuck.map((f) => `${f.title} (${nextStep(s, f).title.toLowerCase()})`).join(', ')}.`}</p>
      </div>
    </Sheet>
  );
}
function ToDate({ onGo }: { onGo: (week: number) => void }) {
  const { s } = useGame();
  const [week, setWeek] = useState(s.week + 26);
  return (
    <Section title="Until a date">
      <div className="row">
        <div className="grow"><Select label="Date" hideLabel value={week} onChange={setWeek} options={Array.from({ length: 103 }, (_, i) => s.week + 2 + i).map((w) => ({ id: w, label: date(s, w) }))} /></div>
        <Button onClick={() => onGo(week)}>Go</Button>
      </div>
    </Section>
  );
}
const Choice = ({ title, note, onClick }: { title: string; note: string; onClick: () => void }) => (
  <button type="button" className="item" onClick={onClick}><span className="grow"><span className="strong" style={{ display: 'block' }}>{title}</span><span className="small dim">{note}</span></span><Icon name="right" size={18} /></button>
);
