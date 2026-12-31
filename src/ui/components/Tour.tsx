import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { setSettings } from '../../engine/commands';
import type { GameState } from '../../engine/types';
import { go, useRoute } from '../router';
import { act, useGame } from '../store';
import { interruptions, type Lesson, lessons, tourFilm } from '../tour';
import { Icon } from './Icon';
import { Button, cx, Sheet } from './ui';

export const setTour = (p: Partial<GameState['settings']['tour']>, done?: string) => act((g) => setSettings(g, { tour: { ...g.settings.tour, ...p } }), done);
export const startTour = (fresh: boolean) => setTour({ state: 'on', ...(fresh ? { seen: [], filmId: null } : {}) });

const note = (id: string) => act((g) => setSettings(g, { tour: { ...g.settings.tour, seen: g.settings.tour.seen.includes(id) ? g.settings.tour.seen : [...g.settings.tour.seen, id] } }));

/** Asked once, right after founding. */
export function TourOffer() {
  const { s } = useGame();
  if (s.settings.tour.state !== 'offer') return null;
  const skip = () => setTour({ state: 'off' });
  return (
    <Sheet title="Your studio is open" onClose={skip} footer={<div className="actions"><Button kind="primary" onClick={() => { startTour(true); go('studio'); }}>Learn by making your first film</Button><Button onClick={skip}>Skip tutorial</Button></div>}>
      <p>Every step is pointed out on the real screens, one press at a time, from the first idea to the opening weekend. The choices and the money are yours. You can stop at any point and pick it up again in Settings.</p>
    </Sheet>
  );
}
/** What to point at now. With a dialog open only what is inside it can be used, so nothing behind it is pointed at. */
interface Spot { el: HTMLElement; mark: string; say: string; id?: string | undefined; keep?: string | undefined; host: HTMLElement | null }
function find(s: GameState, l: Lesson | undefined): Spot | null {
  if (!l) return null;
  const sheets = document.querySelectorAll<HTMLElement>('.sheet');
  const host = sheets[sheets.length - 1] ?? null;
  for (const a of [...interruptions(s), ...l.at]) {
    // Some controls exist twice, for wide and narrow screens. Only one of them is showing.
    const el = [...(host ?? document).querySelectorAll<HTMLElement>(`[data-tour="${a.mark}"]`)].find((x) => x.offsetParent !== null);
    if (el) return { el, say: a.say ?? l.say, mark: a.mark, id: a.id, keep: a.keep, host };
  }
  if (host) {
    const el = host.querySelector<HTMLElement>('header .iconbtn');
    return el ? { el, mark: 'close', say: 'Finish here if you want to, or close this to carry on.', host } : null;
  }
  // On the right film with another part of it showing.
  const tab = l.tab && location.hash.startsWith(l.to.replace(/\/[a-z]+$/, '')) ? document.querySelector<HTMLElement>(`.subtabs [data-tour="tab-${l.tab}"][aria-selected="false"]`) : null;
  return tab ? { el: tab, mark: `tab-${l.tab}`, say: `Open ${tab.textContent}.`, host } : null;
}
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const GAP = 14;
type Place = [side: string, x: number, y: number, fits: boolean];
/** Beside the control where there is room, on the clear side of the screen where there is not. It never lies over what it points at. */
function place(box: HTMLElement, el: HTMLElement | null): void {
  box.style.cssText = '';
  delete box.dataset.side;
  if (!el || box.closest('.sheet')) return;
  const r = el.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return;
  if (innerWidth < 900) {
    if (r.bottom > b.top - 8 && r.top < b.bottom) box.dataset.side = 'top';
    return;
  }
  const y = Math.min(Math.max(12, r.top + Math.min(r.height, 60) / 2 - b.height / 2), innerHeight - b.height - 12);
  const x = Math.min(Math.max(12, r.left), innerWidth - b.width - 12);
  const right: Place = ['right', r.right + GAP, y, r.right + GAP + b.width < innerWidth - 8];
  const left: Place = ['left', r.left - GAP - b.width, y, r.left - GAP - b.width > 250];
  const below: Place = ['below', x, r.bottom + GAP, r.bottom + GAP + b.height < innerHeight - 8];
  const above: Place = ['above', x, r.top - GAP - b.height, r.top - GAP - b.height > 8];
  // What stands beside a button is often its alternative, so a button is explained from below.
  const spots = r.height < 70 ? [below, above, right, left] : [right, left, below, above];
  const at = spots.find((z) => z[3]);
  if (!at) return;
  box.dataset.side = at[0];
  Object.assign(box.style, { left: `${at[1]}px`, top: `${at[2]}px`, right: 'auto', bottom: 'auto' });
}
const same = (a: Spot | null, b: Spot | null) => a?.el === b?.el && a?.mark === b?.mark && a?.say === b?.say && a?.host === b?.host;
/** One step at a time, beside the work. It points at the real control and moves on when the game says the thing is done. */
export function Tour() {
  const { s, v } = useGame();
  useRoute();
  const on = s.settings.tour.state === 'on' && !s.gameOver;
  const all = on ? lessons(s) : [];
  const i = all.findIndex((l) => !l.done);
  const l = all[i];
  const [spot, setSpot] = useState<Spot | null>(null);
  const [small, setSmall] = useState(false);
  const [away, setAway] = useState(false);
  const box = useRef<HTMLElement>(null);
  const seen = s.settings.tour.seen.length;
  // Screens change without this component hearing of it, so it watches the page for the control it is looking for.
  useEffect(() => {
    if (!on) return;
    let frame = 0;
    let now: Spot | null = null;
    const look = () => {
      frame = 0;
      const x = find(s, l);
      if (!same(now, x)) {
        now?.el.classList.remove('coached');
        x?.el.classList.add('coached');
        // A new thing to press is brought into view once. After that the page is the reader's to scroll.
        if (x && x.el !== now?.el) {
          const r = x.el.getBoundingClientRect();
          if (r.top < (innerWidth < 900 && r.height > 300 ? 180 : 70) || r.bottom > innerHeight - (innerWidth < 900 ? 150 : 20)) x.el.scrollIntoView({ block: r.height > innerHeight * 0.6 ? 'start' : 'center', behavior: calm() ? 'auto' : 'smooth' });
        }
        now = x;
        setSpot(x);
      } else x?.el.classList.add('coached');
      if (box.current) place(box.current, x?.el ?? null);
      const at = x?.el.getBoundingClientRect();
      setAway(!!at && (at.bottom < 40 || at.top > innerHeight - 40));
    };
    // Changing something is an answer. A text field counts when it is left, and the page waits a moment so that nothing moves under the pointer.
    const answered = (e: Event) => {
      const x = now;
      const t = e.target as HTMLElement;
      if (!x?.id || !x.el.contains(t) || (e.type === 'click' && !t.closest('button,[role=radio]'))) return;
      setTimeout(() => note(x.id!), 350);
    };
    document.addEventListener('change', answered);
    document.addEventListener('click', answered);
    const soon = () => { frame ||= requestAnimationFrame(look); };
    soon();
    const watch = new MutationObserver((list) => { if (list.some((m) => !box.current?.contains(m.target))) soon(); });
    watch.observe(document.body, { childList: true, subtree: true });
    addEventListener('scroll', soon, true);
    addEventListener('resize', soon);
    return () => {
      watch.disconnect();
      document.removeEventListener('change', answered);
      document.removeEventListener('click', answered);
      removeEventListener('scroll', soon, true);
      removeEventListener('resize', soon);
      cancelAnimationFrame(frame);
      now?.el.classList.remove('coached');
    };
  }, [on, l?.id, l?.say, seen, v]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { if (box.current) place(box.current, spot?.el ?? null); }, [spot, small]);
  if (!on) return null;
  const f = tourFilm(s) ?? (s.settings.tour.filmId !== null ? s.films[s.settings.tour.filmId] : undefined);
  const open = !!spot?.host && spot.host.isConnected;
  // The last page explains itself and ends the tutorial in the same place.
  if (!open && (!l || (l.last && spot?.mark === l.at.at(-1)?.mark))) {
    const playing = f?.stage === 'released';
    return (
      <section ref={box} className="coach" aria-label="Tutorial">
        <h2>That is the whole business</h2>
        <p aria-live="polite">{l ? `${l.say} ` : ''}{playing ? 'The run goes on for weeks. Start the next film while it plays.' : 'Start the next film when you are ready.'}</p>
        <div className="actions"><Button small kind="primary" onClick={() => { setTour({ state: 'done' }); go('new'); }}>Start another film</Button><Button small onClick={() => setTour({ state: 'done' })}>Finish the tutorial</Button></div>
      </section>
    );
  }
  const show = () => {
    const x = find(s, l);
    if (!x) { if (l) location.hash = l.to.replace(/^#/, ''); return; }
    x.el.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
    (x.el.matches('button,a,input,select') ? x.el : x.el.querySelector<HTMLElement>('button:not(:disabled),a,input,select'))?.focus({ preventScroll: true });
  };
  const title = l?.title ?? 'See how it went';
  const where = l ? `${i + 1} of ${all.length}` : '';
  // A choice that can stay as it is, or a page to read, has one button that says so and goes on. Anything else is over when it has been done.
  // It waits until the page it is about is the one showing.
  const onward = spot?.id ? { id: spot.id, label: spot.keep ?? 'Go on', to: undefined } : l?.move && !open && !spot?.mark.startsWith('tab-') ? { id: l.id, ...l.move } : null;
  const next = () => { note(onward!.id); if (onward!.to) location.hash = onward!.to.replace(/^#/, ''); };
  const body = small && !open ? (
    <button type="button" className="coach small" onClick={() => setSmall(false)}><Icon name="help" size={18} /><span className="strong clip">{title}</span><span className="small dim nowrap">{where}</span></button>
  ) : (
    <section ref={box} className={cx('coach', open && 'inside')} aria-label="Tutorial">
      <div className="row between base"><h2>{title}</h2><span className="small dim nowrap">Tutorial{where && `, ${where}`}</span></div>
      <p aria-live="polite">{spot?.say ?? l?.say}</p>
      <div className="row s6 wrap">
        {onward && spot && <Button small kind="primary" onClick={next}>{onward.label}</Button>}
        {!spot && <Button small kind="primary" onClick={show}>Take me there</Button>}
        {spot && away && <Button small onClick={show}>Show me</Button>}
        <span className="grow" />
        {!open && <button type="button" className="iconbtn" aria-label="Make the tutorial smaller" title="Make smaller" onClick={() => setSmall(true)}><Icon name="down" size={18} /></button>}
        <button type="button" className="iconbtn" aria-label="Stop the tutorial" title="Stop the tutorial" onClick={() => setTour({ state: 'off' }, 'Tutorial stopped. Resume it in Settings.')}><Icon name="close" size={18} /></button>
      </div>
    </section>
  );
  // Inside a dialog it takes a row of its own above the buttons, so terms and buttons are never covered and the keyboard can reach it.
  return open ? createPortal(body, spot!.host!) : body;
}
/** The way back in, for anyone who stopped or skipped it. */
export function TourSetting() {
  const { s } = useGame();
  const { state, seen, filmId } = s.settings.tour;
  const begun = seen.length > 0 || filmId !== null;
  return (
    <div className={cx('row between wrap')} style={{ paddingBlock: 8 }}>
      <span className="grow" style={{ minWidth: 180 }}><span className="strong" style={{ display: 'block' }}>Tutorial</span><span className="small dim">{state === 'on' ? 'Following your first film.' : 'Learn the business by making a film. Your studio is not changed.'}</span></span>
      {state === 'on' ? <Button small onClick={() => setTour({ state: 'off' })}>Stop</Button> : <>{begun && state === 'off' && <Button small onClick={() => { startTour(false); go('studio'); }}>Resume</Button>}<Button small onClick={() => { startTour(true); go('studio'); }}>{begun ? 'Start again' : 'Start'}</Button></>}
    </div>
  );
}
