import { fridayLabel, weekOfYear, WINDOWS, yearIndex } from '../config/calendar';
import { activeFilms, isOut, isPublic, sum } from '../core';
import { nextDates, SHOWS } from '../systems/awards';
import { clashes, DATE_WINDOW } from '../systems/distribution';
import type { Film, GameState, NewsItem } from '../types';
import { usd } from '../usd';
import { type FrontPage, subject } from './frontpage';
import { reportedBudget } from './market';
import { predictions } from './trades';

/**
 * What the paper prints beside its front page: stories that touch the reader's own business, and the few regular pieces that come round with the calendar.
 * Everything is put together from what was printed and what is already public. Nothing is written down here, so reading it twice is the same as reading it once.
 */
export interface Nearby { item: NewsItem; why: string }
/** The reader's own business, gathered once for a whole page of stories. */
function business(s: GameState) {
  const mine = Object.values(s.films).filter((f) => f.studioId === s.playerId && !f.archival && f.stage !== 'abandoned');
  const live = mine.filter((f) => !isOut(f) && f.stage !== 'shelved');
  const dated = activeFilms(s).filter((f) => f.studioId === s.playerId && f.release && f.stage !== 'released');
  const people = new Map<number, string>();
  const known = new Map<number, number>();
  for (const f of mine.filter(isOut)) for (const id of new Set([f.directorId, f.script.writerId, ...f.characters.filter((c) => c.importance !== 'minor').map((c) => c.actorId)])) if (id !== null) known.set(id, (known.get(id) ?? 0) + 1);
  for (const [id, n] of known) if (n >= 2) people.set(id, `Made ${n} films with you`);
  for (const f of live) {
    for (const c of f.characters) if (c.actorId !== null && c.importance !== 'minor') people.set(c.actorId, `In your film ${f.title}`);
    if (f.script.writerId !== null) people.set(f.script.writerId, `Wrote ${f.title} for you`);
    if (f.directorId !== null) people.set(f.directorId, `Directing ${f.title} for you`);
  }
  const partners = new Map<number, string>();
  for (const f of mine) if (f.stage === 'scheduled' || f.stage === 'released') for (const d of f.deals) { const id = s.distributors[d.distributorId]?.studioId; if (id !== null && id !== undefined && id !== s.playerId) partners.set(id, `Releasing ${f.title}`); }
  return { live, dated, people, partners };
}
type Business = ReturnType<typeof business>;
/** Why a story is close to the reader, in a few words. Null for the rest of the world's news. */
function whyNear(s: GameState, n: NewsItem, b: Business): string | null {
  const f = n.filmId !== undefined ? s.films[n.filmId] : undefined;
  if (f?.studioId === s.playerId) return 'Your film';
  const fr = n.franchiseId ?? f?.franchiseId;
  if (fr !== undefined && fr !== null && s.franchises[fr]?.ownerId === s.playerId) return 'Your series';
  if (n.talentId !== undefined && b.people.has(n.talentId)) return b.people.get(n.talentId)!;
  if (f?.release && !isOut(f)) {
    const near = b.dated.find((m) => Math.abs(m.release!.week - f.release!.week) <= DATE_WINDOW && clashes(s, m, f));
    if (near) return `Opens around ${near.title}`;
  }
  if (f) {
    const same = b.live.find((m) => m.genre === f.genre && m.theme === f.theme);
    if (same && ['hit', 'flop', 'record'].includes(n.kind)) return `The same kind of film as ${same.title}`;
    if (f.directorId !== null && b.people.has(f.directorId)) return `By ${s.talent[f.directorId]?.name}. ${b.people.get(f.directorId)!}`;
  }
  if (!f && n.studioId !== undefined && n.studioId !== s.playerId && b.partners.has(n.studioId)) return b.partners.get(n.studioId)!;
  return null;
}
const AGO = 10;
/** The latest stories that touch the reader's films, people and partners. One for each subject, and none that is on the front page already. */
export function closeToHome(s: GameState, page: FrontPage, n = 5): Nearby[] {
  if (!s.studios[s.playerId]) return [];
  const b = business(s);
  const seen = new Set([page.lead, ...page.seconds].flatMap((x) => (x ? [subject(x)] : [])));
  const out: Nearby[] = [];
  for (let i = s.news.length - 1; i >= 0 && out.length < n; i--) {
    const item = s.news[i]!;
    if (item.week < s.week - AGO) break;
    if (seen.has(subject(item))) continue;
    const why = whyNear(s, item, b);
    if (!why) continue;
    seen.add(subject(item));
    out.push({ item, why });
  }
  return out;
}

export interface Piece { id: 'season' | 'awards' | 'year'; title: string; lines: { text: string; film: Film | null }[]; more: { label: string; to: string } }
const gross = (f: Film) => sum(f.gross);
const list = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} and ${x.at(-1)!}`);
/** The seasons the trade writes about in advance, and how long before. */
const PREVIEW = ['summer', 'halloween', 'thanksgiving', 'christmas'];
const AHEAD = 9;
function seasonPiece(s: GameState): Piece | null {
  const w = weekOfYear(s.week);
  const x = WINDOWS.find((y) => PREVIEW.includes(y.id) && w >= y.from - AHEAD && w <= y.from);
  if (!x) return null;
  const from = s.week + x.from - w;
  const to = from + x.to - x.from;
  // Only what has been announced, and the reader's own plans as plans.
  const films = activeFilms(s).filter((f) => f.release && f.release.week >= from && f.release.week <= to && (f.stage === 'scheduled' || f.studioId === s.playerId));
  const out = films.filter((f) => f.studioId !== s.playerId && isPublic(f)).sort((a, b) => reportedBudget(s, b) - reportedBudget(s, a) || a.id - b.id);
  const own = films.filter((f) => f.studioId === s.playerId);
  if (out.length < 2 && !own.length) return null;
  const on = (f: Film) => `${f.title} on ${fridayLabel(f.release!.week)}`;
  const lines: Piece['lines'] = [];
  if (out.length) lines.push({ film: out[0]!, text: `${out.length} film${out.length === 1 ? ' has' : 's have'} a date so far. The biggest ${out.length === 1 ? 'is' : 'are'} ${list(out.slice(0, 3).map(on))}.` });
  for (const f of own.slice(0, 2)) {
    const near = out.filter((g) => Math.abs(g.release!.week - f.release!.week) <= DATE_WINDOW && clashes(s, f, g))[0];
    lines.push({ film: f, text: `${s.studios[s.playerId]!.name} ${f.stage === 'scheduled' ? 'has' : 'plans'} ${on(f)}${near ? `, close to ${near.title} on ${fridayLabel(near.release!.week)}` : ''}.` });
  }
  return { id: 'season', title: x.id === 'summer' ? 'What is coming this summer' : `What is coming for ${x.name}`, lines, more: { label: 'Calendar', to: 'calendar' } };
}
function awardsPiece(s: GameState): Piece | null {
  const more = { label: 'Awards race', to: 'awards' };
  const rec = s.awards.findLast((x) => x.show !== 'lanterns');
  const show = rec && SHOWS[rec.show as keyof typeof SHOWS];
  const count = (pick: (c: NonNullable<typeof rec>['categories'][number]) => number[]) => {
    const n = new Map<number, number>();
    for (const c of rec!.categories) for (const id of pick(c)) n.set(id, (n.get(id) ?? 0) + 1);
    return [...n].filter(([id]) => s.films[id]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  };
  const night = rec && nextDates(s.week).find((x) => x.show === rec.show && x.what === 'ceremony');
  if (rec && show && rec.categories.some((c) => c.winner < 0) && night) {
    const most = count((c) => c.nominees.map((n) => n.filmId));
    const own = most.filter(([id]) => s.films[id]!.studioId === s.playerId);
    const lines: Piece['lines'] = most[0] ? [{ film: s.films[most[0][0]]!, text: `${s.films[most[0][0]]!.title} leads with ${most[0][1]} nomination${most[0][1] === 1 ? '' : 's'}. Winners are named on ${fridayLabel(night.week)}.` }] : [];
    for (const [id, n] of own.slice(0, 2)) if (id !== most[0]?.[0]) lines.push({ film: s.films[id]!, text: `${s.films[id]!.title} is up for ${n}.` });
    return { id: 'awards', title: `The ${show.name} nominees are out`, lines, more };
  }
  if (rec && show && s.week - rec.week <= 4 && rec.categories.some((c) => c.winner >= 0)) {
    const won = count((c) => (c.winner >= 0 && c.nominees[c.winner] ? [c.nominees[c.winner]!.filmId] : []));
    const top = rec.categories.find((c) => c.name === 'Best Picture' || c.name === 'Best Drama');
    const first = top && s.films[top.nominees[top.winner]?.filmId ?? -1];
    const lines: Piece['lines'] = [];
    if (first) lines.push({ film: first, text: `${first.title} won ${top.name}.` });
    if (won[0] && won[0][1] > 1) lines.push({ film: s.films[won[0][0]]!, text: `${s.films[won[0][0]]!.title} took the most awards, with ${won[0][1]}.` });
    for (const [id, n] of won.filter(([id]) => s.films[id]!.studioId === s.playerId && id !== won[0]?.[0]).slice(0, 2)) lines.push({ film: s.films[id]!, text: `${s.films[id]!.title} won ${n}.` });
    return lines.length ? { id: 'awards', title: `After the ${show.name}`, lines, more } : null;
  }
  const next = nextDates(s.week).find((x) => x.what === 'nominations' && x.week - s.week <= 6);
  const race = next && predictions(s);
  const picks = race && race.show === next.show ? race.races[0]?.picks.slice(0, 3) : undefined;
  if (!next || !picks || picks.length < 2) return null;
  const front = picks[0]!;
  return { id: 'awards', title: `Before the ${SHOWS[next.show].name}`, lines: [{ film: front.film, text: front.word === 'Front runner' ? `The trade has ${front.film.title} in front for ${race!.races[0]!.category}. Nominees are named on ${fridayLabel(next.week)}.` : `Nobody is clearly in front for ${race!.races[0]!.category}. ${list(picks.map((p) => p.film.title))} are talked about most, and nominees are named on ${fridayLabel(next.week)}.` }], more };
}
function yearPiece(s: GameState): Piece | null {
  const b = s.yearbooks.at(-1);
  if (!b || weekOfYear(s.week) > 7 || b.year !== s.epoch + yearIndex(s.week) - 1) return null;
  const at = (i: number) => b.took[i] ?? (s.films[b.top[i]!] ? gross(s.films[b.top[i]!]!) : 0);
  const [first, second] = [s.films[b.top[0]!], s.films[b.top[1]!]];
  const loved = s.films[b.audience[0]!];
  const lines: Piece['lines'] = [];
  if (first) lines.push({ film: first, text: `${first.title} was the biggest film of the year with ${usd(at(0))} worldwide${second ? `, ahead of ${second.title} on ${usd(at(1))}` : ''}.` });
  if (loved && loved !== first) lines.push({ film: loved, text: `Audiences liked ${loved.title} best.` });
  return lines.length ? { id: 'year', title: 'The year that was', lines, more: { label: 'Yearbook', to: 'yearbook' } } : null;
}
/** The regular pieces that are due this week, most timely first. Most weeks have none or one. */
export const pieces = (s: GameState): Piece[] => [awardsPiece(s), yearPiece(s), seasonPiece(s)].filter((x): x is Piece => x !== null).slice(0, 2);

export interface PastWeek { week: number; total: number; film: Film; gross: number; fresh: boolean }
/** Who led North America in each of the last few weeks, from each week's own tickets. Skipping ahead leaves every week here with its own date. */
export function pastWeeks(s: GameState, n = 5): PastWeek[] {
  const out: PastWeek[] = [];
  const films = Object.values(s.films).filter((f) => f.release?.weeks.length && f.release.weeks.at(-1)!.week >= s.week - n);
  for (let w = s.week - 1; w >= s.week - n; w--) {
    const on = films.flatMap((film) => { const x = film.release!.weeks.find((y) => y.week === w); return x && x.gross[0] > 0 ? [{ film, gross: x.gross[0], fresh: film.release!.weeks[0] === x }] : []; }).sort((a, b) => b.gross - a.gross || a.film.id - b.film.id);
    if (on[0]) out.push({ week: w, total: sum(on.map((x) => x.gross)), ...on[0] });
  }
  return out;
}
