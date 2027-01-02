import { debtRoom } from '../commands';
import { activeFilms, player } from '../core';
import type { GameState } from '../types';
import { attention, blocks, type Message } from './inbox';
import { planCheck } from './readiness';
import { slateWatch } from './slate';

/**
 * What the studio head has to see to now, and nothing else. The page at the front, the bar at the top and the tutorial all read this one list.
 *
 * Three things belong here: a question that time waits for, a job in hand that is lost or stuck if it is left, and money that has run out. An offer that can be
 * turned down by doing nothing is not one of them, however good it is: those are in `offered()`. Nor is the next step of a film nobody is hurrying, which stands
 * on the film's own row.
 */
export interface Need extends Message {
  /** What to press. */
  go: string;
}
/** An offer for a finished film is only pressing when it is about to end. */
const SOON = 2;
const need = (m: Partial<Message> & Pick<Message, 'key' | 'text' | 'to'>, go: string, week: number): Need => ({ week, level: 'important', filmId: null, talentId: null, decisionId: null, by: null, end: null, news: null, ...m, go });

function pressing(s: GameState, m: Message): string | null {
  const d = m.decisionId !== null ? s.decisions.find((x) => x.id === m.decisionId) : undefined;
  if (d) return blocks(d) ? 'Answer' : null;
  const f = m.filmId !== null ? s.films[m.filmId] : undefined;
  if (!f || f.studioId !== s.playerId) return null;
  const kind = m.key.match(/^[a-z]+/i)?.[0] ?? '';
  const ending = m.by !== null && m.by - s.week <= SOON;
  // Talks with somebody another film wants end one way or the other.
  if (m.to?.[2] === 'cast' && m.by !== null) return 'Open the talks';
  if (ending && (f.stage === 'finished' || f.stage === 'scheduled')) return 'Read the offers';
  // A job the team could not finish.
  if (m.by === null && m.level === 'important' && kind !== 'pact') return m.to?.[2] === 'cast' ? 'Open casting' : m.to?.[2] === 'release' ? 'Plan the release' : 'Open the film';
  return null;
}
export function required(s: GameState): Need[] {
  const out: Need[] = [];
  const films = activeFilms(s).filter((f) => f.studioId === s.playerId);
  const cash = player(s).cash;
  const room = cash < 0 ? debtRoom(s) : null;
  if (room) out.push(need({ key: 'cash', text: cash < -room.limit ? 'The studio is past its credit limit, and closes if that lasts ten weeks' : 'The studio has run out of cash and is living on credit', to: ['studio', 'cash'] as never }, 'See the cash', s.week));
  for (const m of attention(s)) { const go = pressing(s, m); if (go) out.push({ ...m, go }); }
  const has = (id: number) => out.some((m) => m.filmId === id);
  const watch = slateWatch(s);
  for (const f of films) {
    const plan = planCheck(s, f);
    if (plan && !has(f.id)) out.push(need({ key: `plan${f.id}`, filmId: f.id, text: plan.kind === 'beyond' ? `${f.title} has a budget the studio cannot fund` : `${f.title} has changed size, and its budget has not`, to: ['film', f.id] }, 'Settle the budget', s.week));
    const late = watch.get(f.id)?.find((w) => w.key === 'role');
    if (late && !has(f.id)) out.push(need({ key: `role${f.id}`, filmId: f.id, text: `${f.title}: ${late.text[0]!.toLowerCase()}${late.text.slice(1)}`, to: ['film', f.id, 'cast'], by: late.week }, 'Open casting', s.week));
  }
  const rank = (m: Need) => (m.level === 'action' ? 0 : m.key === 'cash' ? 1 : 2);
  return out.map((m, i) => [m, i] as const).sort(([a, i], [b, j]) => rank(a) - rank(b) || (a.by ?? Infinity) - (b.by ?? Infinity) || i - j).map(([m]) => m);
}
/** What is on offer and can be left alone. Nothing happens if it is, except that it ends. */
export function offered(s: GameState, needs: Need[] = required(s)): Message[] {
  const taken = new Set(needs.map((m) => m.key));
  return attention(s).filter((m) => !taken.has(m.key) && m.to?.[0] !== ('studio' as never) && (m.filmId === null || !needs.some((n) => n.key === m.key)));
}
