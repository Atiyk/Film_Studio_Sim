import { type ReactNode, useEffect, useRef, useState } from 'react';
import { filmCost, filmProfit } from '../../../engine/core';
import { missingRoles } from '../../../engine/systems/production';
import { budgetTotal } from '../../../engine/systems/budget';
import { making } from '../../../engine/insight/money';
import type { Film, GameState } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { cx } from '../../components/ui';
import { dateShort, inWeeks, plural, signed, usd } from '../../format';
import { isMine, isOut, primaryStep, reviewsOf, worldwide } from '../../lib';
import { href, swap } from '../../router';

export type PartId = 'overview' | 'script' | 'cast' | 'budget' | 'release' | 'ratings' | 'results' | 'money';
const EARLY: Film['stage'][] = ['concept', 'writing', 'packaging'];

/** The parts of a film's page, in the order the work happens. A part that has nothing in it yet is left out. */
export function partsOf(s: GameState, f: Film): { id: PartId; label: string }[] {
  const mine = isMine(s, f);
  const out = isOut(f);
  // What the film is comes first once there is something to see, and last while there is work to do on it.
  const about = { id: 'overview' as const, label: 'Overview' };
  const working = mine && !out && f.stage !== 'abandoned';
  return [
    ...(working ? [] : [about]),
    ...(working ? [{ id: 'script' as const, label: 'Script' }, { id: 'cast' as const, label: 'Cast' }, { id: 'budget' as const, label: EARLY.includes(f.stage) ? 'Budget and dates' : 'Production' }] : []),
    ...(mine && ['finished', 'scheduled', 'shelved'].includes(f.stage) ? [{ id: 'release' as const, label: 'Release' }] : []),
    ...(reviewsOf(s, f) ? [{ id: 'ratings' as const, label: 'Ratings' }] : []),
    ...(f.release?.weeks.length ? [{ id: 'results' as const, label: 'Box office' }] : []),
    ...(mine && filmCost(f) > 0 ? [{ id: 'money' as const, label: 'Profit and loss' }] : []),
    ...(working ? [about] : []),
  ];
}
/** The part the film is at, which is the one that stands open. */
export function partNow(s: GameState, f: Film): PartId {
  if (!isMine(s, f)) return 'overview';
  const has = partsOf(s, f);
  const tab = f.stage === 'library' || f.stage === 'abandoned' ? null : primaryStep(s, f).tab;
  const by = f.stage === 'concept' || f.stage === 'writing' ? 'script' : f.stage === 'packaging' ? (f.directorId === null || missingRoles(f).length ? 'cast' : 'budget') : ['preproduction', 'shooting', 'post'].includes(f.stage) ? 'budget' : ['finished', 'scheduled', 'shelved'].includes(f.stage) ? 'release' : f.stage === 'released' ? 'results' : 'overview';
  if (tab === 'plan') return 'script';
  return has.find((x) => x.id === tab)?.id ?? has.find((x) => x.id === by)?.id ?? 'overview';
}
const WORK: PartId[] = ['script', 'cast', 'budget', 'release'];
/** Work that is behind the film. Its line says what came of it. */
const settled = (s: GameState, f: Film, id: PartId): boolean => isMine(s, f) && f.stage !== 'held' && WORK.includes(id) && WORK.indexOf(id) < WORK.indexOf(partNow(s, f));

/** What came of a part, or what it waits for, in one line. */
function line(s: GameState, f: Film, id: PartId): string {
  const name = (x: number | null) => (x === null ? undefined : s.talent[x]?.name);
  const director = name(f.directorId);
  const leads = f.characters.filter((c) => c.importance === 'lead' && c.actorId !== null).map((c) => name(c.actorId)!);
  const roles = missingRoles(f).length;
  switch (id) {
    case 'overview': return isOut(f) || !isMine(s, f) ? [director && `Directed by ${director}`, leads.slice(0, 2).join(' and ')].filter(Boolean).join('. ') : 'Premise, season and details';
    case 'script': {
      const writer = name(f.script.writerId);
      return f.stage === 'writing' ? `${writer ?? 'The writer'} delivers ${inWeeks(f.weeksLeft)}` : f.script.drafts > 0 ? [writer && `By ${writer}`, plural(f.script.drafts, 'draft')].filter(Boolean).join(', ') : 'No writer yet';
    }
    case 'cast': return f.stage === 'concept' || f.stage === 'writing' ? 'Opens when the script is finished' : [director ? `Directed by ${director}` : 'No director yet', leads.slice(0, 2).join(' and '), roles > 0 && `${plural(roles, 'role')} open`].filter(Boolean).join('. ');
    case 'budget': { const m = making(f); return m.approved === null ? `${usd(budgetTotal(f))} planned. Shooting from ${dateShort(s, f.plan.start)}` : m.done ? `Made for ${usd(m.spent)}` : `${usd(m.spent)} spent of ${usd(m.approved)}`; }
    case 'release': {
      const offers = s.distributionOffers.filter((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final')).length;
      return f.release ? `Opens ${dateShort(s, f.release.week)}` : offers ? plural(offers, 'offer') : f.stage === 'shelved' ? 'On the shelf' : 'No date yet';
    }
    case 'ratings': { const r = f.reception!; return `Critics ${r.critics}%${r.votes ? `, audience ${r.audience.toFixed(1)}` : ''}`; }
    case 'results': return `${usd(worldwide(f))} worldwide in ${plural(f.release!.weeks.length, 'week')}`;
    case 'money': return f.receipts > 0 ? `${signed(Math.round(filmProfit(f)))} so far` : `${usd(filmCost(f))} spent so far`;
  }
}
/**
 * Which parts stand open. The one the film is at does, and so does any the player opens or is sent to. When the film moves on a stage, the page does too.
 * The address names the part last opened, so a link, Back and the other films all find it.
 */
export function useParts(s: GameState, f: Film, tab: string) {
  const ids = partsOf(s, f).map((x) => x.id as string);
  const now = partNow(s, f);
  const [open, setOpen] = useState<string[]>(() => [ids.includes(tab) ? tab : now]);
  const [was, setWas] = useState({ tab, stage: f.stage });
  const own = useRef(false);
  if (was.tab !== tab || was.stage !== f.stage) {
    setWas({ tab, stage: f.stage });
    if (was.stage !== f.stage) setOpen([now]);
    else if (ids.includes(tab) && !open.includes(tab)) setOpen([...open, tab]);
  }
  const first = useRef(true);
  const stage = useRef(f.stage);
  useEffect(() => {
    const landed = first.current;
    first.current = false;
    if (stage.current !== f.stage) { stage.current = f.stage; if (tab && location.hash.startsWith(`${href('film', f.id)}/`)) swap('film', f.id); return; }
    if (own.current) { own.current = false; return; }
    if (!tab) return;
    // After the page has been put back to its top, which a new address always does.
    let n = 0;
    const go = () => {
      if (++n < 3) { frame = requestAnimationFrame(go); return; }
      const el = document.getElementById(`part-${tab}`);
      const y = el?.getBoundingClientRect().top ?? 0;
      if (el && (landed ? y > innerHeight * 0.55 : y < 60 || y > innerHeight * 0.55)) el.scrollIntoView({ block: 'start' });
    };
    let frame = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame);
  }, [tab, f.stage, f.id]);
  const toggle = (id: string) => {
    const shut = open.includes(id);
    setOpen(shut ? open.filter((x) => x !== id) : [...open, id]);
    const to = shut ? '' : id;
    if (to === tab || (shut && tab !== id)) return;
    own.current = true;
    if (to) swap('film', f.id, to); else swap('film', f.id);
  };
  return { open, toggle };
}
export function Part({ s, f, id, label, open, onToggle, children }: { s: GameState; f: Film; id: PartId; label: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  const done = settled(s, f, id);
  return (
    <section id={`part-${id}`} className={cx('part', open && 'open')} aria-label={label}>
      <h2>
        <button type="button" aria-expanded={open} aria-controls={`in-${id}`} data-tour={`tab-${id}`} data-name={label} onClick={onToggle}>
          <span className={cx('part-mark', done && 'good')}>{done && <><Icon name="check" size={18} /><span className="sr">Done. </span></>}</span>
          <span className="part-name">{label}</span>
          <span className="part-line small dim">{line(s, f, id)}</span>
          <Icon name={open ? 'up' : 'down'} size={18} />
        </button>
      </h2>
      {open && <div id={`in-${id}`} className="part-in">{children}</div>}
    </section>
  );
}
