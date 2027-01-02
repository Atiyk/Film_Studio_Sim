import { useMemo, useState } from 'react';
import { setDelegation } from '../../engine/commands';
import { hands, JOBS } from '../../engine/systems/authority';
import { budgetTotal } from '../../engine/systems/budget';
import { modesFor } from '../../engine/systems/franchise';
import { resumeProject, startFranchise } from '../../engine/commands';
import { attention, blockers, blocks, type Message } from '../../engine/insight/inbox';
import { slateWatch, stretched, type Watch } from '../../engine/insight/slate';
import type { Film, GameState, Job } from '../../engine/types';
import { dateShort, STAGE_LABEL, usd } from '../format';
import { type Act, myFilms, primaryStep, progressOf, STAGES, Track } from '../lib';
import { keep } from '../keep';
import { go, href, swap } from '../router';
import { act, ask, useGame } from '../store';
import { handOf, JOB } from './Handoff';
import { Icon } from './Icon';
import { onPage } from '../steps';
import { SkipButton } from './Skip';
import { Flag } from './Attention';
import { Button, Check, Confirm, cx, Note, Select, Sheet } from './ui';

/** The one button for a film. Wherever it appears it does the same thing. */
export function StepButton({ f, step, at, small, tour }: { f: Film; step: Act; at?: string; small?: boolean; tour?: string }) {
  const { s } = useGame();
  const [sure, setSure] = useState(false);
  const size = small ? { small } : {};
  if (step.does === 'run') return blockers(s).length ? null : <SkipButton {...size} {...(tour ? { tour } : {})} kind={small ? '' : 'primary'} {...(step.run ?? {})} />;
  if (step.does === 'decide') return <Button {...size} kind="primary" onClick={() => { const own = s.decisions.filter((d) => d.filmId === f.id); ask((own.find(blocks) ?? own[0])?.id); }}>{step.cta}</Button>;
  if (step.does === 'resume') return <Button {...size} kind={small ? '' : 'primary'} onClick={() => act((g) => resumeProject(g, f.id), `${f.title} is back in development.`)}>{step.cta}</Button>;
  if (step.does === 'new') return (
    <>
      <Button {...size} onClick={() => setSure(true)}>{step.cta}</Button>
      {sure && <Confirm title={`Make ${f.title} a franchise?`} yes="Start the sequel" onClose={() => setSure(false)} onYes={() => { const r = act((g) => startFranchise(g, f.id), 'The franchise is yours to build.'); if (r) go('new', `${r.value.id}-${modesFor(s, r.value).includes('sequel') ? 'sequel' : 'standalone'}`); }}><p>Its characters carry over, with their fates and the actors who played them. Audiences bring their feelings about this film to the next one.</p></Confirm>}
    </>
  );
  // The budget to settle stands open on the film's own page, right under this.
  if (step.tab === 'plan' && at !== undefined) return null;
  if (step.does === 'tab' && at !== step.tab) return <Button {...size} kind={step.mine ? 'primary' : ''} onClick={() => (at === undefined ? go('film', f.id, step.tab ?? '') : swap('film', f.id, step.tab ?? ''))}>{step.cta}</Button>;
  const here = onPage(step, f);
  if (here) return <Button {...size} tour={`${here.mark}-go`} kind={here.press ? 'primary' : ''} onClick={() => { const el = document.querySelector<HTMLElement>(`main [data-tour="${here.mark}"]`); el?.scrollIntoView({ block: here.press ? 'nearest' : 'start' }); if (here.press) el?.click(); else el?.querySelector<HTMLElement>('button, a[href], input')?.focus({ preventScroll: true }); }}>{here.label}</Button>;
  // Already looking at it, so the only thing left is to let it run.
  if (step.does === 'tab' && step.run && !blockers(s).length) return <SkipButton {...size} {...(tour ? { tour } : {})} {...step.run} />;
  return null;
}
/** `needs` are the questions and offers open on this film, the same ones that stand on the desk. */
export interface SlateRow { f: Film; step: Act; watch: Watch[]; needs: Message[] }
/** Everything in work with what it needs, most pressing first: open questions and deadlines, then trouble, then work that waits on the player. */
export function slateRows(s: GameState, films: Film[]): SlateRow[] {
  const watch = slateWatch(s);
  const open = attention(s);
  const rows = films.map((f) => {
    const needs = open.filter((m) => m.filmId === f.id);
    // An offer that is about to end is said once.
    return { f, step: primaryStep(s, f), needs, watch: (watch.get(f.id) ?? []).filter((w) => w.key !== 'offer' || !needs.length) };
  });
  const heat = (r: SlateRow) => (r.needs.some((m) => m.level === 'action') ? 1000 : r.needs.length ? 400 : 0) + (r.watch.some((w) => w.tone === 'bad') ? 500 : 0) + (r.step.mine ? 300 : 0) + (r.watch.length ? 120 : 0) + Math.max(0, 40 - ((r.watch[0]?.week ?? s.week + 40) - s.week)) + STAGES.findIndex((x) => x.id === r.f.stage);
  return rows.sort((a, b) => heat(b) - heat(a) || a.f.id - b.f.id);
}
/**
 * Rows stay where they were first put, however the weeks change what is pressing, so a second press lands on the same film. New films go at the end.
 * The order is taken afresh when the page is opened again or `pick` changes.
 */
export function useKept(rows: SlateRow[], pick = ''): SlateRow[] {
  const now = rows.map((r) => r.f.id);
  const [held, setHeld] = useState({ pick, ids: now });
  const ids = keep(held.pick === pick ? held.ids : [], now);
  if (held.pick !== pick || ids.length > held.ids.length) setHeld({ pick, ids });
  return rows.slice().sort((a, b) => ids.indexOf(a.f.id) - ids.indexOf(b.f.id));
}
const SHOW = { all: 'Everything', mine: 'Needs you', watch: 'Watch' } as const;
type Order = 'urgent' | 'release' | 'stage' | 'title';
/** Where a film's release stands, in a few words. */
const opens = (s: GameState, f: Film) => (f.stage === 'released' ? 'In theatres' : f.release ? dateShort(s, f.release.week) : f.pencil !== undefined ? `Hoped for ${dateShort(s, f.pencil)}` : 'No date yet');

/** Who is making it, for how much, and what the team is handling. */
function packageOf(s: GameState, f: Film): string {
  const director = f.directorId !== null ? s.talent[f.directorId]?.name : undefined;
  const star = f.characters.filter((c) => c.importance === 'lead' && c.actorId !== null).map((c) => s.talent[c.actorId!]!).sort((a, b) => b.fame - a.fame)[0]?.name;
  const money = f.stage === 'released' ? null : f.authorized !== null && (!f.unset || f.unset === 'resized') ? `${usd(f.authorized)} approved` : `${usd(budgetTotal(f))} planned`;
  const run = JOBS.filter((k) => hands(s, f, k)).length;
  return [money, [director, star].filter(Boolean).join(' and ') || null, run >= 5 ? 'Run by your team' : null].filter(Boolean).join('. ');
}

/** `lead` is for a studio with one film, which says what happens next in full. From six films up each takes one short row. */
export function SlateList({ rows, tools = rows.length > 3, lead }: { rows: SlateRow[]; tools?: boolean; lead?: boolean }) {
  const { s } = useGame();
  // With a handful of films everybody knows who is on which. With a slate, that and the money approved are what tells them apart.
  const packed = myFilms(s).length > 3;
  const tight = rows.length > 5;
  const [show, setShow] = useState<keyof typeof SHOW>('all');
  const [order, setOrder] = useState<Order>('urgent');
  const counts = { all: rows.length, mine: rows.filter((r) => r.step.mine).length, watch: rows.filter((r) => r.watch.length + r.needs.length).length };
  const pick = tools ? show : 'all';
  const stage = (f: Film) => STAGES.findIndex((x) => x.id === f.stage);
  const sorted = rows.slice();
  if (tools && order !== 'urgent') sorted.sort((a, b) => (order === 'title' ? a.f.title.localeCompare(b.f.title) : order === 'stage' ? stage(b.f) - stage(a.f) : (a.f.release?.week ?? 1e9) - (b.f.release?.week ?? 1e9)) || a.f.id - b.f.id);
  const list = useKept(sorted, order).filter((r) => pick === 'all' || (pick === 'mine' ? r.step.mine : r.watch.length + r.needs.length > 0));
  const groups: [string | null, SlateRow[]][] = order === 'stage' && tools ? [...new Set(list.map((r) => r.f.stage))].map((k) => [STAGE_LABEL[k], list.filter((r) => r.f.stage === k)]) : [[null, list]];
  return (
    <div className="stack">
      {tools && (
        <div className="row between wrap">
          <div className="chips" role="group" aria-label="Show">{(Object.keys(SHOW) as (keyof typeof SHOW)[]).filter((k) => k === 'all' || counts[k] > 0 || show === k).map((k) => <button key={k} type="button" className="chip" aria-pressed={pick === k} onClick={() => setShow(k)}>{SHOW[k]} ({counts[k]})</button>)}</div>
          <div style={{ width: 170 }}><Select label="Order" hideLabel value={order} onChange={setOrder} options={[{ id: 'urgent', label: 'Most pressing' }, { id: 'release', label: 'Release date' }, { id: 'stage', label: 'By stage' }, { id: 'title', label: 'Title' }]} /></div>
        </div>
      )}
      {groups.map(([name, of]) => (
        <div key={name ?? 'all'} className="stack s8">
          {name && <h3>{name}</h3>}
          <div className={cx('panel rows slates', tight && 'tight')}>
            {of.map(({ f, step, watch, needs }) => (
              <div key={f.id} className="slate">
                <a className="slate-film" href={href('film', f.id, step.does === 'tab' ? (step.tab ?? '') : '')}>
                  <span className="stack s4"><span className="strong clip">{f.title}</span><span className="small dim">{STAGE_LABEL[f.stage]}. {progressOf(s, f)}</span>{packed && <span className="small dim clip">{packageOf(s, f)}</span>}{!tight && <Track f={f} />}</span>
                </a>
                <div className="slate-date small">{f.release && f.stage !== 'released' && <span className="dimmer">Opens </span>}<span className={f.release ? 'num' : 'dimmer'}>{opens(s, f)}</span></div>
                <div className="slate-act"><StepButton f={f} step={step} small /></div>
                {lead && <p className="slate-lead"><span className="strong">{step.title}.</span> {step.detail}</p>}
                {watch.length + needs.length > 0 && <ul className="slate-watch small">{needs.map((m) => <li key={m.key}><Need m={m} /></li>)}{watch.slice(0, Math.max(0, 2 - needs.length)).map((w) => <li key={w.key}><a href={href('film', f.id, w.tab)} className="row s6"><span className={w.tone}><Icon name="alert" size={15} /></span><span>{w.text}.</span></a></li>)}</ul>}
              </div>
            ))}
            {!of.length && <p className="pad dim">Nothing here right now.</p>}
          </div>
        </div>
      ))}
    </div>
  );
}
function Need({ m }: { m: Message }) {
  const inner = <><Flag level={m.level} /><span>{m.text}</span></>;
  return m.decisionId !== null ? <button type="button" className="row s6 wrap" onClick={() => ask(m.decisionId!)}>{inner}</button> : m.to ? <a className="row s6 wrap" href={href(m.to[0], m.to[1], m.to[2] ?? '')}>{inner}</a> : <span className="row s6 wrap">{inner}</span>;
}
/** One line about the studio as a whole, when several films together are more than it can look after. */
export function Stretched() {
  const { s } = useGame();
  const over = stretched(s);
  return over ? <Note tone="warn">{over === 1 ? 'One film' : `${over} films`} more in production than the studio can look after. Problems on set are likelier until one finishes. <a className="link" href={href('studio', 'team')}>Departments</a></Note> : null;
}
/** Jobs that can be handed over for several films at once. The greenlight, the campaign and the release are handed over film by film or in the studio's settings. */
const ROUTINE: Job[] = ['writing', 'casting', 'production'];
const routine = (s: GameState, films: Film[]) => films.flatMap((f) => { const k = handOf(f); return k && ROUTINE.includes(k) && !hands(s, f, k) ? [{ f, k }] : []; });
export function HandOver({ films }: { films: Film[] }) {
  const { s, v } = useGame();
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState<number[]>([]);
  const list = useMemo(() => routine(s, films), [films, v]); // eslint-disable-line react-hooks/exhaustive-deps
  if (list.length < 2) return null;
  const chosen = list.filter((x) => on.includes(x.f.id));
  const give = () => {
    act((g) => { for (const { f, k } of chosen) { const r = setDelegation(g, f.id, { [k]: 'delegate' }); if (!r.ok) return r; } return { ok: true as const, value: undefined }; }, `Your team has ${chosen.length === 1 ? 'one job' : `${chosen.length} jobs`} to get on with.`);
    setOpen(false);
    setOn([]);
  };
  return (
    <>
      <Button small onClick={() => setOpen(true)}>Hand work to my team</Button>
      {open && (
        <Sheet title="Hand work to my team" onClose={() => setOpen(false)} footer={<div className="actions"><Button kind="primary" disabled={!chosen.length} why="Pick at least one film" onClick={give}>{chosen.length ? `Hand over ${chosen.length}` : 'Hand over'}</Button><Button onClick={() => setOpen(false)}>Cancel</Button></div>}>
          <div className="stack">
            <p className="dim">They work inside each film's own budget and priority. Anything else on a film stays with whoever has it now.</p>
            <div className="panel pad">{list.map(({ f, k }) => <Check key={f.id} label={f.title} note={`${JOB[k]}.${k === 'casting' || k === 'writing' ? ' They sign people as soon as terms are agreed.' : ''}`} checked={on.includes(f.id)} onChange={(x) => setOn(x ? [...on, f.id] : on.filter((id) => id !== f.id))} />)}</div>
            {list.length > 3 && <div><Button small onClick={() => setOn(on.length === list.length ? [] : list.map((x) => x.f.id))}>{on.length === list.length ? 'Choose none' : 'Choose all'}</Button></div>}
            {s.decisions.length > 0 && <p className="small dim">Decisions already waiting stay with you.</p>}
          </div>
        </Sheet>
      )}
    </>
  );
}
