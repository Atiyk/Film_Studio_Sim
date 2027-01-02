import { isPublic } from '../core';
import type { GameState, RunNote, Stage } from '../types';
import { followedIn, subject } from './frontpage';
import { results } from './weekly';

/**
 * The stretch of weeks the player last ran, whatever was asked for and however early it stopped. What can be read back from films, charts and the paper is read
 * back. Only what nothing else keeps is written down: the cash on each side, and where each film stood before.
 */
export interface Before { week: number; cash: number; films: Record<number, { stage: Stage; drafts: number }>; scripts: number[]; offers: number[] }
export function before(s: GameState): Before {
  const films: Before['films'] = {};
  for (const id of s.active) { const f = s.films[id]; if (f?.studioId === s.playerId) films[id] = { stage: f.stage, drafts: f.script.drafts }; }
  return { week: s.week, cash: s.studios[s.playerId]!.cash, films, scripts: s.propertyOffers.map((o) => o.id), offers: s.distributionOffers.map((o) => o.id) };
}
const open = (x: { status: string }) => x.status === 'open' || x.status === 'final';
/** What changed between then and now. `of` is how many weeks were asked for, when a number was. */
export function noteRun(s: GameState, was: Before, of: number | null): RunNote {
  const moves: RunNote['moves'] = [];
  for (const [id, x] of Object.entries(was.films)) {
    const f = s.films[Number(id)];
    if (f && f.stage !== x.stage) moves.push({ filmId: f.id, from: x.stage, to: f.stage });
    else if (f && f.script.drafts > x.drafts) moves.push({ filmId: f.id, from: x.stage, to: x.stage });
  }
  const films: Record<number, number> = {};
  for (const o of s.distributionOffers) if (open(o) && !was.offers.includes(o.id) && s.films[o.filmId]?.studioId === s.playerId) films[o.filmId] = (films[o.filmId] ?? 0) + 1;
  return {
    from: was.week, to: s.week, of, cash: [Math.round(was.cash) + 0, Math.round(s.studios[s.playerId]!.cash) + 0], moves,
    offers: Object.entries(films).map(([id, n]) => ({ filmId: Number(id), n })),
    scripts: s.propertyOffers.filter((o) => open(o) && !was.scripts.includes(o.id)).length,
  };
}
/** What getting from one stage to the next amounted to. Null for a move that is told better elsewhere, such as an opening. */
function moved(from: Stage, to: Stage): string | null {
  if (from === to) return 'New draft finished';
  switch (to) {
    case 'writing': return 'Being written';
    case 'packaging': return 'Script finished';
    case 'preproduction': return 'Greenlit, and preparing to shoot';
    case 'shooting': return 'Started shooting';
    case 'post': return from === 'shooting' ? 'Finished shooting' : 'Shot, and now being edited';
    case 'finished': return 'The film is finished';
    case 'scheduled': return 'Has a release date';
    case 'shelved': return 'Shelved';
    case 'abandoned': return 'Abandoned';
    default: return null;
  }
}
export interface Line { key: string; filmId?: number; talentId?: number; studioId?: number; text: string; to: 'film' | 'offers' | 'incoming' | 'person' | 'studio' }
/** The studio's own news from that stretch, a line for each film, leaving out films whose result is being told already. */
export function steps(s: GameState, r: RunNote): Line[] {
  const told = new Set(results(s, r.from, r.to - 1).map((x) => x.filmId));
  const out: Line[] = [];
  const offers = new Map(r.offers.map((o) => [o.filmId, o.n]));
  for (const m of r.moves) {
    const f = s.films[m.filmId];
    if (!f || told.has(f.id)) continue;
    const text = moved(m.from, m.to);
    const n = offers.get(f.id);
    if (!text) continue;
    offers.delete(f.id);
    out.push({ key: `m${f.id}`, filmId: f.id, text: `${text}${n ? `. ${n === 1 ? 'A new offer' : `${n} new offers`} came in` : ''}.`, to: n ? 'offers' : 'film' });
  }
  for (const [id, n] of offers) if (s.films[id]) out.push({ key: `o${id}`, filmId: id, text: n === 1 ? 'A new offer came in.' : `${n} new offers came in.`, to: 'offers' });
  if (r.scripts) out.push({ key: 'scripts', text: r.scripts === 1 ? 'A script was sent to you.' : `${r.scripts} scripts were sent to you.`, to: 'incoming' });
  return out;
}
/** What was printed about people, studios, series and films the player follows, one line for each, and who came free. Their own films are left to the rest of the page. */
export function followed(s: GameState, r: Pick<RunNote, 'from' | 'to'>, max = 3): Line[] {
  const out: Line[] = [];
  const seen = new Set<string>();
  const news = s.news.filter((n) => n.week >= r.from && n.week < r.to && (n.weight >= 2 || s.follows.some((x) => x.kind === 'talent' && x.id === n.talentId)) && n.studioId !== s.playerId && !(n.filmId !== undefined && s.films[n.filmId]?.studioId === s.playerId));
  for (const n of news.sort((a, b) => b.weight - a.weight || b.id - a.id)) {
    if (out.length >= max) return out;
    if (seen.has(subject(n)) || !followedIn(s, n).length) continue;
    seen.add(subject(n));
    const film = n.filmId !== undefined && s.films[n.filmId] && isPublic(s.films[n.filmId]!);
    out.push({ key: `n${n.id}`, text: n.text, ...(film ? { filmId: n.filmId!, to: 'film' } : n.talentId !== undefined ? { talentId: n.talentId, to: 'person' } : n.studioId !== undefined ? { studioId: n.studioId, to: 'studio' } : { to: 'film' }) });
  }
  for (const x of s.follows) {
    const t = x.kind === 'talent' ? s.talent[x.id] : undefined;
    if (out.length >= max || !t || t.retired !== null || x.since > r.to) continue;
    if (t.bookings.some((b) => b.end >= r.from && b.end < r.to) && !t.bookings.some((b) => b.end >= r.to)) out.push({ key: `f${t.id}`, talentId: t.id, text: `${t.name} is free again.`, to: 'person' });
  }
  return out;
}
