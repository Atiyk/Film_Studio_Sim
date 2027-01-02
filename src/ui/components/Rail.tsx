import { required } from '../../engine/insight/required';
import type { Film } from '../../engine/types';
import { STAGE_LABEL } from '../format';
import { myFilms, primaryStep } from '../lib';
import { go, href } from '../router';
import { partsOf } from '../screens/film/Parts';
import { useGame } from '../store';
import { Icon } from './Icon';

/** The other films in work, in the order they were begun, each opening on the part being read now when it has one. */
export function useSlate(f: Film, tab: string): { list: { f: Film; to: string[]; mine: boolean }[]; at: number } {
  const { s } = useGame();
  const films = myFilms(s).sort((a, b) => a.id - b.id);
  const open = new Set(required(s).map((m) => m.filmId));
  const list = films.map((x) => ({ f: x, to: partsOf(s, x).some((p) => p.id === tab) ? ['film', String(x.id), tab] : ['film', String(x.id)], mine: open.has(x.id) || primaryStep(s, x).mine }));
  return { list, at: films.indexOf(f) };
}
const Waits = () => <><Icon name="alert" size={14} /><span className="sr">Needs you. </span></>;
/** Down the side of a wide window. */
export function Rail({ f, tab }: { f: Film; tab: string }) {
  const { list } = useSlate(f, tab);
  return (
    <nav className="rail" aria-label="Your films">
      <p className="small strong">Your films</p>
      <ul>
        {list.map((x) => (
          <li key={x.f.id}>
            <a href={href(...x.to)} aria-current={x.f === f ? 'page' : undefined}>
              <span className="strong">{x.f.title}</span>
              <span className="small row s4">{x.mine && <span className="warn row"><Waits /></span>}<span className="dim">{STAGE_LABEL[x.f.stage]}</span></span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
/** One film to the next on a narrow window. The same move is made by swiping across the title. */
export function Pager({ f, tab }: { f: Film; tab: string }) {
  const { list, at } = useSlate(f, tab);
  const before = list[at - 1];
  const after = list[at + 1];
  return (
    <nav className="pager small" aria-label="Your films">
      {before ? <a href={href(...before.to)} aria-label={`Previous film, ${before.f.title}`}><Icon name="left" size={18} /><span className="clip">{before.f.title}</span></a> : <span />}
      <span className="dim num nowrap">{at + 1} of {list.length}</span>
      {after ? <a href={href(...after.to)} aria-label={`Next film, ${after.f.title}`}><span className="clip">{after.f.title}</span><Icon name="right" size={18} /></a> : <span />}
    </nav>
  );
}
/** A sideways swipe over the title. One that starts at the edge of the screen belongs to the browser. */
export function useSwipe(f: Film, tab: string, on: boolean) {
  const { list, at } = useSlate(f, tab);
  let from: { x: number; y: number } | null = null;
  if (!on) return {};
  return {
    onTouchStart: (e: React.TouchEvent) => { const t = e.touches[0]!; from = e.touches.length === 1 && t.clientX > 28 && t.clientX < innerWidth - 28 ? { x: t.clientX, y: t.clientY } : null; },
    onTouchEnd: (e: React.TouchEvent) => {
      const t = e.changedTouches[0]!;
      const dx = from ? t.clientX - from.x : 0;
      if (!from || Math.abs(dx) < 60 || Math.abs(t.clientY - from.y) > 40) return;
      const next = list[at + (dx < 0 ? 1 : -1)];
      if (next) go(...next.to);
    },
  };
}
