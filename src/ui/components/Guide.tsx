import { setSettings, uncovered } from '../../engine/commands';
import { player } from '../../engine/core';
import { budgetTotal } from '../../engine/systems/budget';
import type { Film, GameState } from '../../engine/types';
import { usd } from '../format';
import { nextStep } from '../lib';
import { href } from '../router';
import { act, useGame } from '../store';
import { Icon } from './Icon';
import { LinkButton } from './ui';

const ORDER: Film['stage'][] = ['concept', 'writing', 'packaging', 'preproduction', 'shooting', 'post', 'finished', 'scheduled', 'released', 'library'];
interface GuideStep { title: string; done: boolean; tab: string; say: string }
/** The film the guide is walking through: the one it was given, or failing that the furthest along. */
export function guided(s: GameState): Film | null {
  const own = s.settings.guide.filmId !== null ? s.films[s.settings.guide.filmId] : undefined;
  if (own && own.stage !== 'abandoned' && own.studioId === s.playerId) return own;
  return Object.values(s.films).filter((f) => f.studioId === s.playerId && ORDER.includes(f.stage)).sort((a, b) => a.id - b.id)[0] ?? null;
}
/** Steps in the order the work happens. What each one says depends on where this film really is. */
export function guideSteps(s: GameState, f: Film | null): GuideStep[] {
  const at = f ? ORDER.indexOf(f.stage) : -1;
  const cash = player(s).cash;
  const total = f ? budgetTotal(f) : 0;
  const cast = !!f && f.directorId !== null && f.characters.every((c) => c.importance === 'minor' || c.actorId !== null);
  const sold = !!f && f.deals.length > 0 && uncovered(f).length === 0;
  const steps: GuideStep[] = [
    { title: 'Choose a story', done: at >= 0, tab: '', say: 'Demand is only half of it. A popular kind of film can still lose money if it is crowded or costs too much. A small film you can afford is a good place to start.' },
    { title: 'Have it written', done: at >= 2, tab: 'script', say: total > cash * 0.8 ? `The plan costs ${usd(total)} and you have ${usd(cash)}. Marketing comes on top. Shrink the budget now, while it is free.` : at === 1 ? 'Move time forward until the draft arrives.' : 'Settle the story first. It is fixed once a writer starts. Better writers cost more and take the job less often.' },
    { title: 'Read it, then hire', done: cast || at >= 3, tab: f && f.directorId !== null ? 'cast' : 'cast', say: 'The reader\'s report under Script says what is weak. A new draft is cheaper than fixing it later. When hiring, fit makes the performance and fame sells the opening weekend. Each person hears three offers at most.' },
    { title: 'Greenlight', done: at >= 3, tab: 'budget', say: `This is the commitment. Fees and dates become contracts, and the money goes out as you shoot. Keep some of your ${usd(cash)} for overruns and advertising.` },
    { title: 'Shoot and finish it', done: at >= 6, tab: 'budget', say: 'Time does the work now. Move forward and you will be asked if something goes wrong.' },
    { title: 'Find a way to theatres', done: sold || at >= 7, tab: 'release', say: 'A distributor pays for the campaign and takes a share. Releasing it yourself keeps more and risks more. Compare what each leaves you with.' },
    { title: 'Pick a date and advertise', done: at >= 8, tab: 'release', say: at === 7 ? 'The date is set. Move forward to opening day.' : 'Green dates suit this film and have room. Watch for a large film or one like yours nearby. Spend on advertising before it opens, not after.' },
    { title: 'See what it earned', done: at >= 9, tab: 'money', say: 'The opening tells you how well it was sold. The weeks after tell you if people liked it. Profit and loss shows where the money went.' },
  ];
  return steps;
}
/** The optional first-film guide. It only points at screens that already exist, and gives nothing away for free. */
export function Guide({ compact, film }: { compact?: boolean; film?: Film }) {
  const { s } = useGame();
  if (!s.settings.guide.on) return null;
  const f = guided(s);
  if (film && f?.id !== film.id) return null;
  const steps = guideSteps(s, f);
  const now = steps.findIndex((x) => !x.done);
  const close = () => act((g) => setSettings(g, { guide: { on: false, filmId: g.settings.guide.filmId } }));
  const offers = s.propertyOffers.filter((o) => o.status === 'open' || o.status === 'final').length;
  const cur = steps[now];
  const next = f && cur ? nextStep(s, f) : null;
  const hide = <button type="button" className="link small" onClick={close}>{cur ? 'Hide the guide' : 'Done'}</button>;
  if (compact) {
    if (!cur) return null;
    return <div className="guidebar" role="note"><div className="row between base"><span className="strong">Step {now + 1} of {steps.length}. {cur.title}</span>{hide}</div><p className="dim">{cur.say}</p></div>;
  }
  // Finished is one line and a way to the numbers, not a page of ticks.
  if (!cur) return <div className="nextup"><div className="row between base"><h2>You have made a film</h2>{hide}</div><p className="dim">{f!.title} is out and the money is coming in. Reopen the guide any time in Settings.</p><div className="actions"><LinkButton kind="primary" to={href('film', f!.id, 'money')}>Profit and loss</LinkButton></div></div>;
  return (
    <div className="nextup">
      <div className="row between base"><h2>{f ? 'Your first film' : 'Make your first film'}</h2>{hide}</div>
      <ol className="steplist">{steps.map((x, i) => <li key={x.title} className={x.done ? 'done' : i === now ? 'now' : undefined} {...(i === now ? { 'aria-current': 'step' as const } : {})}><span className="tick">{x.done ? <Icon name="check" size={14} /> : i + 1}</span><span><span className="strong">{x.title}</span>{i === now && <span className="small dim" style={{ display: 'block' }}>{x.say}</span>}</span></li>)}</ol>
      <div className="actions">
        {!f && <LinkButton kind="primary" to={href('new')}>Create a film</LinkButton>}
        {!f && offers > 0 && <LinkButton to={href('projects', 'incoming')}>Read {offers === 1 ? 'an incoming script' : `${offers} incoming scripts`}</LinkButton>}
        {f && <LinkButton kind="primary" to={href('film', f.id, next?.mine && next.tab ? next.tab : cur.tab)}>{next?.cta ?? `Open ${f.title}`}</LinkButton>}
      </div>
    </div>
  );
}
