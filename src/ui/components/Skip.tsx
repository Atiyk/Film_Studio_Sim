import type { Goal } from '../../engine/advance';
import type { Film, GameState } from '../../engine/types';
import { dateShort, inWeeks } from '../format';
import { myFilms, waitingFilms } from '../lib';
import { advance, useGame } from '../store';
import { Button } from './ui';

/** Runs time to the next thing that needs the player. It stops for everything the advance menu stops for, and never answers a question for them. */
export function SkipButton({ goal = { kind: 'decision' }, label = 'Go to the next decision', kind = '', small, tour }: { goal?: Goal; label?: string; kind?: '' | 'primary'; small?: boolean; tour?: string }) {
  const { s } = useGame();
  if (s.gameOver) return null;
  const due = s.decisions.some((d) => d.expires <= s.week);
  return <Button kind={kind} icon="next" tour={tour} disabled={due} why="A decision needs an answer this week" {...(small ? { small } : {})} onClick={() => advance(goal)} once>{label}</Button>;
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
  if (s.decisions.length || waitingFilms(s).length || s.gameOver) return null;
  const next = comingUp(s);
  if (!next) return null;
  return (
    <div className="panel pad row between wrap quiet">
      <p className="grow" style={{ minWidth: 200 }}>Nothing needs you now. <span className="dim">Next, {next.text}.</span></p>
      <SkipButton small tour="skip" />
    </div>
  );
}
