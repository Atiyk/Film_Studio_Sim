import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { setSettings } from '../../engine/commands';
import type { GameState } from '../../engine/types';
import { go, useRoute } from '../router';
import { act, useGame } from '../store';
import { interruptions, type Lesson, lessons, tourFilm } from '../tour';
import { Icon } from './Icon';
import { Button, cx } from './ui';

export const setTour = (p: Partial<GameState['settings']['tour']>, done?: string) => act((g) => setSettings(g, { tour: { ...g.settings.tour, ...p } }), done);
export const startTour = (fresh: boolean) => setTour({ state: 'on', ...(fresh ? { seen: [], filmId: null } : {}) });

const note = (id: string) => act((g) => setSettings(g, { tour: { ...g.settings.tour, seen: g.settings.tour.seen.includes(id) ? g.settings.tour.seen : [...g.settings.tour.seen, id] } }));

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
/** The part of the page a control can be read in: below the guide, above the bar at the foot of a phone. */
function clear(box: HTMLElement | null): [top: number, bottom: number] {
  const dock = document.querySelector<HTMLElement>('.dock');
  const head = box && !box.closest('.sheet') ? box : document.querySelector<HTMLElement>('.deskbar');
  return [Math.max(0, head?.getBoundingClientRect().bottom ?? 0) + 14, (dock?.offsetParent !== null && dock ? dock.getBoundingClientRect().top : innerHeight) - 14];
}
/** Brings a control into that part of the page. Inside a dialog the dialog scrolls, and nothing lies over it. */
function bring(el: HTMLElement, box: HTMLElement | null, always = false): void {
  if (el.closest('.sheet')) {
    el.scrollIntoView({ block: el.offsetHeight > innerHeight * 0.5 ? 'start' : 'nearest', behavior: calm() ? 'auto' : 'smooth' });
    return;
  }
  // The week and its button never leave the screen.
  if (el.closest('.dock,.deskbar')) return;
  const [top, bottom] = clear(box);
  const r = el.getBoundingClientRect();
  if (!always && r.top >= top && r.bottom <= bottom) return;
  const room = bottom - top;
  const to = r.height > room * 0.8 ? top : top + (room - r.height) / 2;
  scrollBy({ top: r.top - to, behavior: calm() ? 'auto' : 'smooth' });
}
const same = (a: Spot | null, b: Spot | null) => a?.el === b?.el && a?.mark === b?.mark && a?.say === b?.say && a?.host === b?.host;
/** One step at a time, in a strip of its own above the work. It points at the real control and moves on when the game says the thing is done. */
export function Tour() {
  const { s, v } = useGame();
  useRoute();
  const on = s.settings.tour.state === 'on' && !s.gameOver;
  const all = on ? lessons(s) : [];
  const l = all.find((x) => !x.done);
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
    // What was pointed at before this ran may be gone, so the first look always counts.
    let first = true;
    const look = () => {
      frame = 0;
      const x = find(s, l);
      if (first || !same(now, x)) {
        first = false;
        now?.el.classList.remove('coached');
        x?.el.classList.add('coached');
        // A new thing to press is brought into view once. After that the page is the reader's to scroll.
        if (x && x.el !== now?.el) bring(x.el, box.current);
        now = x;
        setSpot(x);
      } else x?.el.classList.add('coached');
      const at = x?.el.getBoundingClientRect();
      const [top, bottom] = clear(box.current);
      setAway(!!at && !x!.host && !x!.el.closest('.dock,.deskbar') && (at.bottom < top + 20 || at.top > bottom - 20));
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
  if (!on) return null;
  const f = tourFilm(s) ?? (s.settings.tour.filmId !== null ? s.films[s.settings.tour.filmId] : undefined);
  const open = !!spot?.host && spot.host.isConnected;
  // The last page explains itself and ends the tutorial in the same place.
  if (!open && (!l || (l.last && spot?.mark === l.at.at(-1)?.mark))) {
    const playing = f?.stage === 'released';
    return (
      <section ref={box} className="coach" aria-label="Tutorial">
        <div className="coach-say"><h2>That is the whole business</h2><p aria-live="polite">{l ? `${l.say} ` : ''}{playing ? 'The run goes on for weeks. Start the next film while it plays.' : 'Start the next film when you are ready.'}</p></div>
        <div className="coach-do"><Button small kind="primary" onClick={() => { setTour({ state: 'done' }); go('new'); }}>Start another film</Button><Button small onClick={() => setTour({ state: 'done' })}>Finish the tutorial</Button></div>
      </section>
    );
  }
  const show = () => {
    const x = find(s, l);
    if (!x) { if (l) location.hash = l.to.replace(/^#/, ''); return; }
    bring(x.el, box.current, true);
    (x.el.matches('button,a,input,select') ? x.el : x.el.querySelector<HTMLElement>('button:not(:disabled),a,input,select'))?.focus({ preventScroll: true });
  };
  const title = l?.title ?? 'See how it went';
  // A choice that can stay as it is, or a page to read, has one button that says so and goes on. Anything else is over when it has been done.
  // It waits until the page it is about is the one showing.
  const onward = spot?.id ? { id: spot.id, label: spot.keep ?? 'Go on', to: undefined } : l?.move && !open && !spot?.mark.startsWith('tab-') ? { id: l.id, ...l.move } : null;
  const next = () => { note(onward!.id); if (onward!.to) location.hash = onward!.to.replace(/^#/, ''); };
  const body = small && !open ? (
    <section ref={box} className="coach small" aria-label="Tutorial"><h2 className="clip">{title}</h2><button type="button" className="link small" onClick={() => setSmall(false)}>Show the guide</button></section>
  ) : (
    <section ref={box} className={cx('coach', open && 'inside')} aria-label="Tutorial">
      <div className="coach-say"><h2>{title}</h2><p aria-live="polite">{spot?.say ?? l?.say}</p></div>
      <div className="coach-do">
        {onward && spot && <Button small kind="primary" onClick={next}>{onward.label}</Button>}
        {!spot && <Button small kind="primary" onClick={show}>Take me there</Button>}
        {spot && away && <Button small onClick={show}>Show me</Button>}
        {!open && <button type="button" className="iconbtn" aria-label="Make the tutorial smaller" title="Make smaller" onClick={() => setSmall(true)}><Icon name="up" size={18} /></button>}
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
