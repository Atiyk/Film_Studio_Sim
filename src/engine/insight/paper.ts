import { GENRE_DEFS, GENRES } from '../config/genres';
import { careerPhase } from './careers';
import { strengths } from './standing';
import { identityOf } from '../systems/brand';
import { fridayLabel, weekOfYear, WINDOWS, yearIndex } from '../config/calendar';
import { activeFilms, outWeek, isOut, isPublic, sum } from '../core';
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

export interface Piece { id: 'season' | 'awards' | 'year' | 'supply' | 'person' | 'studio'; title: string; lines: { text: string; film: Film | null; /** Whose page a line leads to when it is not about a film. */ person?: number; studio?: number }[]; more: { label: string; to: string; /** Only for a page outside Industry. */ page?: string } }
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
  const more = { label: 'Awards', to: 'awards' };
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
const WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const many = (n: number, what: string) => `${WORD[n] ?? n} ${what}${n === 1 ? '' : 's'}`;
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const QUARTER = 13;
/** Kinds of film the calendar has far more or far fewer of than in the same weeks a year ago. Counted from announced dates and from what really opened. */
function supplyPiece(s: GameState): Piece | null {
  if (s.week - s.playerStart < 52) return null;
  const dated = activeFilms(s).filter((f) => f.release && f.stage === 'scheduled' && isPublic(f) && f.release.week >= s.week && f.release.week < s.week + QUARTER);
  const then = Object.values(s.films).filter((f) => f.release && isOut(f) && !f.digitalOnly && f.release.week >= s.week - 52 && f.release.week < s.week - 52 + QUARTER);
  const rows = GENRES.map((g) => ({ g, now: dated.filter((f) => f.genre === g), was: then.filter((f) => f.genre === g) }));
  const until = fridayLabel(s.week + QUARTER - 1);
  const up = rows.filter((x) => x.now.length >= 5 && x.now.length >= x.was.length * 1.8 && x.now.length - x.was.length >= 3).sort((a, b) => b.now.length - b.was.length - a.now.length + a.was.length)[0];
  // Late dates are still to come, so a gap is only a gap when it is wide.
  const down = rows.filter((x) => x.was.length >= 6 && x.now.length <= 1).sort((a, b) => b.was.length - a.was.length)[0];
  const more = { label: 'Calendar', to: 'calendar' };
  if (up) {
    const label = GENRE_DEFS[up.g].label.toLowerCase();
    const weeks = new Map<number, Film[]>();
    for (const f of up.now) weeks.set(f.release!.week, [...(weeks.get(f.release!.week) ?? []), f]);
    const crowd = [...weeks].sort((a, b) => b[1].length - a[1].length || a[0] - b[0])[0]!;
    return { id: 'supply', title: `A crowded season for ${label}`, more, lines: [
      { film: null, text: `${cap(many(up.now.length, `${label} film`))} are dated between now and ${until}. ${up.was.length ? cap(WORD[up.was.length] ?? String(up.was.length)) : 'None'} opened in the same weeks last year.` },
      ...(crowd[1].length > 1 ? [{ film: crowd[1][0]!, text: `${list(crowd[1].slice(0, 3).map((f) => f.title))} share ${fridayLabel(crowd[0])}.` }] : []),
    ] };
  }
  if (down) {
    const label = GENRE_DEFS[down.g].label.toLowerCase();
    return { id: 'supply', title: `Where are the ${label} films?`, more, lines: [{ film: null, text: `${down.now.length ? 'Only one is' : 'None are'} dated between now and ${until}. ${cap(WORD[down.was.length] ?? String(down.was.length))} opened in the same weeks last year.` }] };
  }
  return null;
}
/** Somebody whose career has just turned, and what the record says about them. */
function personPiece(s: GameState): Piece | null {
  const n = s.news.filter((x) => x.week > s.week - 5 && x.talentId !== undefined && (x.kind === 'breakout' || (x.kind === 'career' && x.weight >= 2 && x.filmId !== undefined))).sort((a, b) => b.weight - a.weight || b.id - a.id).find((x) => { const t = s.talent[x.talentId!]; return !!t && t.retired === null && t.films.filter((id) => s.films[id] && isOut(s.films[id]!)).length >= 2; });
  if (!n) return null;
  const t = s.talent[n.talentId!]!;
  const films = t.films.map((id) => s.films[id]).filter((f): f is Film => !!f && isOut(f) && !!f.reception).sort((a, b) => outWeek(b) - outWeek(a));
  const last = n.filmId !== undefined && s.films[n.filmId] ? s.films[n.filmId]! : films[0]!;
  const before = films.find((f) => f !== last);
  const next = activeFilms(s).filter((f) => !isOut(f) && isPublic(f) && (f.directorId === t.id || f.characters.some((c) => c.actorId === t.id && c.importance !== 'minor'))).sort((a, b) => (a.release?.week ?? 1e9) - (b.release?.week ?? 1e9))[0];
  const score = (f: Film) => (f.digitalOnly ? `${f.reception!.critics}% from critics` : `${usd(gross(f))} worldwide and ${f.reception!.critics}% from critics`);
  const lines: Piece['lines'] = [{ film: last, text: `${last.title} has ${score(last)}.${before ? ` ${before.title}, the film before it, had ${score(before)}.` : ''}` }];
  lines.push({ film: null, person: t.id, text: careerPhase(s, t).why });
  if (next) lines.push({ film: next, text: `Next is ${next.title}${next.release && next.stage === 'scheduled' ? `, dated ${fridayLabel(next.release.week)}` : ''}.` });
  return { id: 'person', title: `Spotlight: ${t.name}`, lines, more: { label: 'Profile', page: 'person', to: String(t.id) } };
}
/** A company that is among the best at something, whatever its size. Each gets its turn, and the reader's own studio waits like the others. */
/**
 * What three years of a studio's films say about it that a table does not: prizes, somebody who keeps coming back, and large films that did not earn their
 * keep. Each needs more than one case, and is a count anybody could make.
 */
function known3(s: GameState, studioId: number): Piece['lines'] {
  const films = Object.values(s.films).filter((f) => f.studioId === studioId && isOut(f) && !f.archival && f.reception && s.week - outWeek(f) <= 156);
  if (films.length < 3) return [];
  const out: Piece['lines'] = [];
  const won = films.reduce((n, f) => n + f.awards.filter((a) => a.won).length, 0);
  if (won >= 2) out.push({ film: null, studio: studioId, text: `Its films from the past three years have won ${won} awards.` });
  const by = new Map<number, number>();
  for (const f of films) for (const id of new Set([f.directorId, f.script.writerId, ...f.characters.filter((c) => c.importance === 'lead').map((c) => c.actorId)])) if (id !== null) by.set(id, (by.get(id) ?? 0) + 1);
  const back = [...by].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  if (back && back[1] >= 3 && s.talent[back[0]]) out.push({ film: null, person: back[0], text: `${s.talent[back[0]]!.name} has worked on ${back[1]} of its films in the past three years.` });
  const big = films.filter((f) => !f.digitalOnly && f.stage === 'library' && reportedBudget(s, f) >= 40e6);
  const short = big.filter((f) => gross(f) < reportedBudget(s, f) * 1.5);
  if (big.length >= 3 && short.length * 2 > big.length) out.push({ film: short.sort((a, b) => reportedBudget(s, b) - reportedBudget(s, a))[0]!, text: `${short.length} of its last ${big.length} films reported to cost $40M or more sold less than one and a half times that in tickets worldwide.` });
  return out;
}
function studioPiece(s: GameState): Piece | null {
  if (s.week - s.playerStart < 52) return null;
  const turn = Math.floor(s.week / ROTA);
  const open = Object.values(s.studios).filter((x) => x.closed === null).sort((a, b) => a.id - b.id);
  for (let i = 0; i < 3; i++) {
    const st = open[(turn + i * 5) % open.length]!;
    const good = strengths(s, st);
    const record = known3(s, st.id);
    if (!good.length && !record.length) continue;
    const recent = Object.values(s.films).filter((f) => f.studioId === st.id && isOut(f) && f.reception && s.week - outWeek(f) <= 52);
    const top = [...recent].filter((f) => !f.digitalOnly).sort((a, b) => gross(b) - gross(a))[0];
    const known = identityOf(s, st).main;
    const lines: Piece['lines'] = !good.length ? [] : [{ film: null, studio: st.id, text: `${cap(good[0]!.text.toLowerCase())} over the past three years${good[1] ? `, and ${good[1].text.toLowerCase()}` : ''}.` }];
    if (top) lines.push({ film: top, text: `${cap(many(recent.length, 'film'))} in the past 12 months, led by ${top.title} with ${usd(gross(top))} worldwide.` });
    lines.push(...record.slice(0, 2));
    return { id: 'studio', title: `${st.name}${known && !/studio$/.test(known) ? `, ${/specialist/.test(known) ? 'the ' : 'known for '}${known.toLowerCase()}` : ''}`, lines, more: st.isPlayer ? { label: 'Your identity', page: 'studio', to: 'identity' } : { label: 'Studio', page: 'rival', to: String(st.id) } };
  }
  return null;
}
/** Longer pieces take turns, one subject a week and a week off. When there is nothing to write about, nothing is printed. */
const ROTA = 4;
const feature = (s: GameState): Piece | null => [supplyPiece, personPiece, studioPiece, () => null][s.week % ROTA]!(s);
/** The regular pieces that are due this week, most timely first, and the week's feature. Some weeks have none. */
export const pieces = (s: GameState): Piece[] => [awardsPiece(s), yearPiece(s), seasonPiece(s)].filter((x): x is Piece => x !== null).slice(0, 2).concat(feature(s) ?? []);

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
