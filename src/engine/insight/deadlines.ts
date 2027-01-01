import { liveProposals } from '../systems/proposals';
import type { Film, GameState } from '../types';
import { commitments } from './slate';

const mine = (s: GameState, id: number | undefined | null): Film | null => { const f = id === undefined || id === null ? undefined : s.films[id]; return f && f.studioId === s.playerId ? f : null; };
export interface Deadline {
  key: string;
  /** The last week it can be answered. */
  week: number;
  text: string;
  /** Null for a question, which opens where it stands. */
  to: ['film' | 'projects' | 'person' | 'series', string | number, string?] | null;
}
/** Where offers are read: with the plan before a film opens, and with its results after. */
const where = (f: Film): string => (f.stage === 'released' || f.stage === 'library' ? 'results' : 'release');
const live = (o: { status: string }) => o.status === 'open' || o.status === 'final';
const few = (n: number, one: string) => (n === 1 ? `An ${one}` : `${n} ${one}s`);
/** Everything that goes away or decides itself if it is left, soonest first. It never depends on what has been printed or read. */
export function deadlines(s: GameState): Deadline[] {
  const out: Deadline[] = [];
  for (const d of s.decisions) out.push({ key: `d${d.id}`, week: d.expires, text: d.title, to: null });
  for (const id of s.active) {
    const f = mine(s, id);
    if (!f) continue;
    const add = (key: string, list: { expires: number }[], what: string, tab = where(f)) => { if (list.length) out.push({ key: `${key}${f.id}`, week: Math.min(...list.map((o) => o.expires)), text: `${few(list.length, what)} for ${f.title}`, to: ['film', f.id, tab] }); };
    add('o', s.distributionOffers.filter((o) => o.filmId === f.id && live(o)), 'offer');
    add('x', s.exhibitionOffers.filter((o) => o.filmId === f.id && live(o)), 'answer from theatres', 'release');
  }
  for (const f of new Set(s.digitalOffers.filter(live).map((o) => mine(s, o.filmId)))) {
    if (!f) continue;
    const list = s.digitalOffers.filter((o) => o.filmId === f.id && live(o));
    out.push({ key: `g${f.id}`, week: Math.min(...list.map((o) => o.expires)), text: `${few(list.length, 'offer')} from streaming services for ${f.title}`, to: ['film', f.id, where(f)] });
  }
  for (const n of Object.values(s.negotiations)) {
    const f = mine(s, n.filmId);
    const t = s.talent[n.talentId];
    if (f && t && n.rival && n.status === 'open' && n.rival.until >= s.week) out.push({ key: `t${n.key}`, week: n.rival.until, text: `${t.name} chooses between ${f.title} and another film`, to: ['film', f.id, 'cast'] });
  }
  for (const o of s.propertyOffers) {
    const p = s.properties[o.propertyId];
    if (!p || !live(o)) continue;
    if (o.rival) out.push({ key: `p${o.id}`, week: o.rival.by, text: `${s.studios[o.rival.studioId]!.name} will buy ${p.title} unless you bid`, to: ['projects', 'incoming'] });
    else if (o.expires - s.week <= 2) out.push({ key: `p${o.id}`, week: o.expires, text: `The offer of ${p.title} ends`, to: ['projects', 'incoming'] });
  }
  for (const p of liveProposals(s)) out.push({ key: `w${p.id}`, week: p.expires, text: `${s.talent[p.talentId]!.name} wants an answer`, to: ['projects', 'incoming'] });
  for (const c of commitments(s)) if (c.soon) out.push({ key: c.key, week: c.until, text: `${c.who}: ${c.kind === 'option' ? 'option ends' : 'agreement ends'}`, to: [c.to[0], c.to[1]] });
  return out.filter((x) => x.week >= s.week || x.to === null).sort((a, b) => a.week - b.week || (a.key < b.key ? -1 : 1));
}
