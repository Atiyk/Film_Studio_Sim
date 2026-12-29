import { useEffect, useState } from 'react';
import { setSettings } from '../../engine/commands';
import type { GameState } from '../../engine/types';
import { go, useRoute } from '../router';
import { act, useGame } from '../store';
import { type Lesson, lessons, tourFilm } from '../tour';
import { Icon } from './Icon';
import { Button, cx, Sheet } from './ui';

export const setTour = (p: Partial<GameState['settings']['tour']>, done?: string) => act((g) => setSettings(g, { tour: { ...g.settings.tour, ...p } }), done);
export const startTour = (fresh: boolean) => setTour({ state: 'on', ...(fresh ? { seen: [], filmId: null } : {}) });

/** Asked once, right after founding. */
export function TourOffer() {
  const { s } = useGame();
  if (s.settings.tour.state !== 'offer') return null;
  const skip = () => setTour({ state: 'off' });
  return (
    <Sheet title="Your studio is open" onClose={skip} footer={<div className="actions"><Button kind="primary" onClick={() => { startTour(true); go('studio'); }}>Learn by making your first film</Button><Button onClick={skip}>Skip tutorial</Button></div>}>
      <p>The tutorial points at the next thing to do and gets out of the way when you have done it. It uses your own money and your own choices, and you can stop or restart it in Settings.</p>
    </Sheet>
  );
}
const find = (l: Lesson | undefined) => {
  if (!l) return null;
  for (const a of l.at) {
    // Some controls exist twice, for wide and narrow screens. Only one of them is showing.
    const el = [...document.querySelectorAll<HTMLElement>(`[data-tour="${a.mark}"]`)].find((x) => x.offsetParent !== null);
    if (el) return { el, say: a.say ?? l.say, mark: a.mark };
  }
  return null;
};
/** One lesson at a time, beside the work. It points at the real control and moves on when the game says the thing is done. */
export function Tour() {
  const { s, v } = useGame();
  useRoute();
  const on = s.settings.tour.state === 'on';
  const all = on ? lessons(s) : [];
  const i = all.findIndex((l) => !l.done);
  const l = all[i];
  const [spot, setSpot] = useState<{ mark: string; say: string } | null>(null);
  const [small, setSmall] = useState(false);
  // Screens change without this component hearing of it, so it watches the page for the control it is looking for.
  useEffect(() => {
    if (!l) return;
    let frame = 0;
    let lit: HTMLElement | null = null;
    const look = () => {
      frame = 0;
      const x = find(l);
      if (x?.el !== lit) {
        lit?.classList.remove('coached');
        lit = x?.el ?? null;
        lit?.classList.add('coached');
      }
      setSpot((old) => (old?.mark === x?.mark && old?.say === x?.say ? old : x ? { mark: x.mark, say: x.say } : null));
    };
    const soon = () => { frame ||= requestAnimationFrame(look); };
    look();
    const watch = new MutationObserver(soon);
    watch.observe(document.body, { childList: true, subtree: true });
    return () => { watch.disconnect(); cancelAnimationFrame(frame); lit?.classList.remove('coached'); };
  }, [l?.id, l?.say, v]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!on) return null;
  if (!l) {
    const f = tourFilm(s) ?? (s.settings.tour.filmId !== null ? s.films[s.settings.tour.filmId] : undefined);
    return (
      <section className="coach" aria-label="Tutorial">
        <h2>That is the whole business</h2>
        <p>{f ? `${f.title} is out in the world. ` : ''}Everything you just did works the same way from here on.</p>
        <div className="actions"><Button small kind="primary" onClick={() => setTour({ state: 'done' })}>Finish the tutorial</Button></div>
      </section>
    );
  }
  const show = () => {
    const x = find(l);
    if (!x) { location.hash = l.to.replace(/^#/, ''); return; }
    x.el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    (x.el.matches('button,a,input,select') ? x.el : x.el.querySelector<HTMLElement>('button:not(:disabled),a,input,select'))?.focus({ preventScroll: true });
  };
  const where = `${i + 1} of ${all.length}`;
  if (small) return <button type="button" className="coach small" onClick={() => setSmall(false)}><Icon name="help" size={18} /><span className="strong clip">{l.title}</span><span className="small dim nowrap">{where}</span></button>;
  return (
    <section className="coach" aria-label="Tutorial" aria-live="polite">
      <div className="row between base"><h2>{l.title}</h2><span className="small dim nowrap">Tutorial, {where}</span></div>
      <p>{spot?.say ?? l.say}</p>
      <div className="row s6 wrap">
        <Button small kind={l.read && spot ? '' : 'primary'} onClick={show}>{spot ? 'Show me' : 'Take me there'}</Button>
        {l.read && <Button small kind={spot ? 'primary' : ''} onClick={() => setTour({ seen: [...s.settings.tour.seen, l.id] })}>Got it</Button>}
        <span className="grow" />
        <button type="button" className="iconbtn" aria-label="Make the tutorial smaller" title="Make smaller" onClick={() => setSmall(true)}><Icon name="down" size={18} /></button>
        <button type="button" className="iconbtn" aria-label="Stop the tutorial" title="Stop the tutorial" onClick={() => setTour({ state: 'off' }, 'Tutorial stopped. Restart it in Settings.')}><Icon name="close" size={18} /></button>
      </div>
    </section>
  );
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
/** The same lesson, said inside a dialog that covers the coach. */
export function Tip({ mark }: { mark: string }) {
  const { s } = useGame();
  if (s.settings.tour.state !== 'on') return null;
  const say = lessons(s).find((l) => !l.done)?.at.find((a) => a.mark === mark)?.say;
  return say ? <div className="tip-in" role="note">{say}</div> : null;
}
