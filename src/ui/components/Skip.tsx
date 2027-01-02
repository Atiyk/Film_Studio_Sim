import type { Goal } from '../../engine/advance';
import { blockers } from '../../engine/insight/inbox';
import type { Film, GameState } from '../../engine/types';
import { dateShort, inWeeks } from '../format';
import { myFilms, waitingFilms } from '../lib';
import { advance, ask, useGame } from '../store';
import { Button } from './ui';

/** Runs time to the next thing that needs the player. It stops for everything the advance menu stops for, and never answers a question for them. */
export function SkipButton({ goal = { kind: 'decision' }, label = 'Go to the next decision', kind = '', small, tour }: { goal?: Goal; label?: string; kind?: '' | 'primary'; small?: boolean; tour?: string }) {
  const { s } = useGame();
  if (s.gameOver) return null;
  const due = blockers(s).length > 0;
  // On a film's own page the button opens the question. In a list it would only repeat itself on every row.
  if (due && !small) return <Button kind="primary" icon="alert" tour={tour} onClick={() => ask()}>Answer a question first</Button>;
  return <Button kind={kind} icon="next" tour={tour} disabled={due} why="A question needs your answer first" {...(small ? { small } : {})} onClick={() => void advance(goal)} once>{label}</Button>;
}
/** The soonest thing any film in work will bring, for a studio with nothing to do until then. */
export function comingUp(s: GameState): { film: Film; text: string } | null {
  const at = (f: Film): [number, string] | null => {
    switch (f.stage) {
      case 'writing': return [f.weeksLeft, `the screenplay is due ${inWeeks(f.weeksLeft)}`];
      case 'preproduction': return [f.plan.start - s.week, `cameras roll ${inWeeks(f.plan.start - s.week)}`];
      case 'shooting': return [f.weeksLeft, `the shoot ends ${inWeeks(f.weeksLeft)}`];
      case 'post': return [f.weeksLeft, `the edit is done ${inWeeks(f.weeksLeft)}`];
      case 'finished': return [1, 'critics see it next week'];
      case 'scheduled': return [f.release!.week - s.week, `it opens ${dateShort(s, f.release!.week)}`];
      default: return null;
    }
  };
  const list = myFilms(s).flatMap((f) => { const x = at(f); return x ? [{ film: f, week: x[0], text: `${f.title}: ${x[1]}` }] : []; }).sort((a, b) => a.week - b.week);
  return list[0] ?? null;
}
/** Shown only when every film is waiting on time. */
export function Quiet() {
  const { s } = useGame();
  const next = comingUp(s);
  const mine = waitingFilms(s).length;
  if (!next || mine || s.gameOver) return <div className="panel pad"><p className="dim">{mine > 0 && !s.gameOver ? `No question is open. ${mine === 1 ? 'One film is' : `${mine} films are`} waiting for your next step.` : 'Nothing needs you now.'}</p></div>;
  return (
    <div className="panel pad row between wrap quiet">
      <p className="grow" style={{ minWidth: 200 }}>Nothing needs you now. <span className="dim">Next, {next.text}.</span></p>
      <SkipButton small tour="skip" />
    </div>
  );
}
