import type { Message } from '../engine/insight/inbox';
import type { DecisionKind, GameState } from '../engine/types';

/** One line on the desk: a message, or several of one kind that would otherwise each take a line and push the films down. */
export interface DeskRow { key: string; list: Message[]; text: string; level: Message['level']; by: number | null }

const KINDS: Partial<Record<DecisionKind, (n: number, films: number) => string>> = {
  awardpush: (_, films) => `${films} films are up for awards`,
  extension: (n) => `Theatres ask to keep ${n} runs going`,
};
/** What a message is one of, when there can be several alike. A question that time waits for is always on its own. */
function kindOf(s: GameState, m: Message): string | null {
  if (m.level !== 'important') return null;
  if (m.decisionId !== null) { const k = s.decisions.find((d) => d.id === m.decisionId)?.kind; return k && KINDS[k] ? k : null; }
  if (m.to?.[0] === 'projects' && m.to[1] === 'incoming' && m.talentId === null) return 'material';
  return m.key.startsWith('pact:') ? 'pact' : null;
}
/** The desk as it is read: what is alike stands together, where the first of it stood. */
export function deskRows(s: GameState, list: Message[]): DeskRow[] {
  const out: DeskRow[] = [];
  const at = new Map<string, DeskRow>();
  for (const m of list) {
    const k = kindOf(s, m);
    const have = k ? at.get(k) : undefined;
    if (have) { have.list.push(m); continue; }
    const row: DeskRow = { key: m.key, list: [m], text: m.text, level: m.level, by: m.by };
    if (k) at.set(k, row);
    out.push(row);
  }
  for (const [k, row] of at) {
    const n = row.list.length;
    if (n < 2) continue;
    row.key = k;
    row.text = k === 'material' ? `${n} scripts and rights on offer` : k === 'pact' ? `${n} agreements are ending` : KINDS[k as DecisionKind]!(n, new Set(row.list.map((m) => m.filmId)).size);
  }
  return out;
}
