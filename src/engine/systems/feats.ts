import { filmProfit, isOut, news, outWeek, relOf, sum } from '../core';
import type { Feat, Film, GameState, Talent } from '../types';
import { isChapter, isOriginal } from '../insight/review';
import { showName } from './awards';

/**
 * What the player's studio has reached, written down once each. Every line is read from films, accounts, awards and credits as they
 * stand, never from a forecast, and reaching one gives nothing but the record of it.
 */
export const GROSS_MARKS = [100e6, 1e9] as const;
export const SERIES_MARKS = [500e6, 1e9, 5e9] as const;
/** Someone few people had heard of, and someone everybody has. */
export const UNKNOWN = 22;
export const LEADING = 72;
/** Films together before a run of work counts as a partnership worth recording. */
export const LONG_TEAM = 5;
/** A record means little until there is something to beat. */
const RECORD_FROM = 3;

const label = (x: number) => (x >= 1e9 ? `$${x / 1e9} billion` : `$${x / 1e6} million`);
const total = (f: Film) => sum(f.gross);

interface Found {
  key: string;
  text: string;
  film?: Film;
  talent?: Talent;
  /** When it happened, for things that may already be long past the first time anybody asks. */
  when?: number;
  /** Written down and printed, without stopping anybody who is moving several weeks. */
  soft?: true;
}
/** Weeks after which something is history rather than news. */
const STALE = 6;
const lastSeen = (s: GameState, f: Film) => (f.stage === 'released' ? s.week : (f.release?.weeks.at(-1)?.week ?? outWeek(f)));
/** Everything that is true now and not yet written down. */
function reached(s: GameState, have: Set<string>): Found[] {
  const out: Found[] = [];
  const add = (x: Found) => {
    if (!have.has(x.key)) {
      have.add(x.key);
      out.push(x);
    }
  };
  const mine = Object.values(s.films).filter((f) => f.studioId === s.playerId && !f.archival && isOut(f));
  const name = s.studios[s.playerId]!.name;
  // The run is over, the theatres have paid, and there is more than the film cost.
  const paid = mine.find((f) => f.stage === 'library' && filmProfit(f) > 0);
  if (paid) add({ key: 'profit', text: `${paid.title} is the first film ${name} has made a profit on.`, film: paid });
  const top = mine.find((f) => f.release?.weeks[0]?.rank === 1);
  if (top) add({ key: 'first', text: `${top.title} is the first ${name} film to open at number one.`, film: top });
  for (const mark of GROSS_MARKS) {
    const f = mine.find((x) => total(x) >= mark);
    if (f) add({ key: `gross:${mark}`, text: `${f.title} is the first ${name} film to pass ${label(mark)} worldwide.`, film: f });
  }
  const played = mine.filter((f) => f.release && total(f) > 0).sort((a, b) => total(b) - total(a));
  const best = played[0];
  if (best && played.length > RECORD_FROM && total(best) >= 10e6 && s.week - best.release!.week >= 1) add({ key: `record:${best.id}`, text: `${best.title} is now the highest-grossing film ${name} has made.`, film: best });
  // Studio records. Each film takes one once at most, so two films passing each other for years is two lines and not twenty.
  const soft = (x: Omit<Found, 'soft'>) => add({ ...x, soft: true });
  const rest = (f: Film, list: Film[], by: (x: Film) => number) => list.length > RECORD_FROM && list.every((x) => x === f || by(x) < by(f));
  const openings = played.filter((f) => f.release!.openingWeekend > 0);
  const wide = openings.slice().sort((a, b) => b.release!.openingWeekend - a.release!.openingWeekend)[0];
  if (wide && wide.release!.openingWeekend >= 3e6 && rest(wide, openings, (f) => f.release!.openingWeekend)) soft({ key: `opening:${wide.id}`, text: `${wide.title} has the biggest opening weekend of any ${name} film.`, film: wide, when: wide.release!.week });
  const over = played.filter((f) => f.stage === 'library' && f.reception?.votes);
  for (const [key, say, by, least] of [
    ['liked', 'the best-liked film', (f: Film) => f.reception!.audience, 7], ['praised', 'the best-reviewed film', (f: Film) => f.reception!.critics, 70],
  ] as const) {
    const f = over.slice().sort((a, b) => by(b) - by(a))[0];
    if (f && by(f) >= least && rest(f, over, by)) soft({ key: `${key}:${f.id}`, text: `${f.title} is now ${say} ${name} has made.`, film: f, when: lastSeen(s, f) });
  }
  for (const [key, say, list] of [['origin', 'original film', over.filter(isOriginal)], ['chapter', 'series film', over.filter(isChapter)]] as const) {
    const f = list.slice().sort((a, b) => filmProfit(b) - filmProfit(a))[0];
    if (f && filmProfit(f) >= 1e6 && rest(f, list, filmProfit)) soft({ key: `${key}:${f.id}`, text: `${f.title} has now made more profit than any other ${say} from ${name}.`, film: f });
  }
  const latest = over.slice().sort((a, b) => a.release!.week - b.release!.week).slice(-3);
  if (latest.length === 3 && latest.every((f) => f.reception!.audience >= 7.5)) soft({ key: 'three', text: `Three ${name} films in a row have been liked by nearly everybody who saw them.`, film: latest[2], when: lastSeen(s, latest[2]!) });
  for (const fr of Object.values(s.franchises)) {
    if (fr.ownerId !== s.playerId) continue;
    const films = fr.films.map((id) => s.films[id]).filter((f): f is Film => !!f && f.studioId === s.playerId && total(f) > 0);
    // Chapters still playing count for what they have taken so far, in the order they opened.
    const playing = mine.filter((f) => f.stage === 'released' && (f.franchiseId === fr.id || f.crossId === fr.id) && !films.includes(f));
    const entries = [...films, ...playing].sort((a, b) => outWeek(a) - outWeek(b));
    if (entries.length < 2) continue;
    for (const mark of GROSS_MARKS) {
      const f = entries.find((x) => total(x) >= mark);
      if (f) add({ key: `entry:${fr.id}:${mark}`, text: `${f.title} is the first film in ${fr.name} to pass ${label(mark)} worldwide.`, film: f, when: lastSeen(s, f) });
    }
    const prize = entries.find((f) => f.awards.some((a) => a.won));
    if (prize) add({ key: `prize:${fr.id}`, text: `${prize.title} brings the ${fr.name} series its first award.`, film: prize, when: Math.max(...s.awards.filter((a) => a.week <= s.week && a.categories.some((c) => c.nominees[c.winner]?.filmId === prize.id)).map((a) => a.week), outWeek(prize)) });
    // Which chapter is the best is settled when its run is over, against at least two others whose runs are too.
    const last = films.at(-1);
    if (last && films.length >= 3 && last.stage === 'library') {
      const past = films.slice(0, -1);
      const top = past.every((x) => total(x) < total(last));
      const loved = past.every((x) => (x.reception?.audience ?? 0) < (last.reception?.audience ?? 0));
      if (top || loved) add({ key: `best:${fr.id}:${last.id}`, text: `${last.title} is the ${top && loved ? 'highest-grossing and best-liked' : top ? 'highest-grossing' : 'best-liked'} ${fr.name} film so far.`, film: last, when: lastSeen(s, last) });
    }
    if (films.length < 2) continue;
    const all = sum(films.map(total));
    for (const mark of SERIES_MARKS) if (all >= mark) add({ key: `series:${fr.id}:${mark}`, text: `The ${fr.name} films have passed ${label(mark)} worldwide between them.`, film: films.at(-1)! });
  }
  for (const a of s.awards)
    for (const c of a.categories) {
      const n = c.nominees[c.winner];
      const f = n && a.week >= 0 && a.categories.length ? s.films[n.filmId] : undefined;
      if (!n || !f) continue;
      const t = n.talentId === null || n.talentId === undefined ? undefined : s.talent[n.talentId];
      if (f.studioId === s.playerId) add({ key: 'award', text: `${f.title} wins ${c.name} at ${showName(a.show)}, the first for ${name}.`, film: f });
      const since = t && s.found[t.id];
      if (t && since && since.fame < UNKNOWN && a.week > since.week) add({ key: `laurel:${t.id}`, text: `${t.name} wins ${c.name} at ${showName(a.show)}. ${firstCredit(s, t)}`, film: f, talent: t });
    }
  for (const id in s.found) {
    const t = s.talent[id];
    const since = s.found[id]!;
    if (!t || t.retired !== null) continue;
    if (since.fame < UNKNOWN && t.kind !== 'writer' && t.fame >= LEADING) add({ key: `star:${t.id}`, text: `${t.name} is now one of the biggest names in the business. ${firstCredit(s, t)}`, talent: t });
    if ((relOf(s, t.id, s.playerId)?.n ?? 0) >= LONG_TEAM && (relOf(s, t.id, s.playerId)?.v ?? 0) >= 20) add({ key: `team:${t.id}`, text: `${t.name} has now made ${LONG_TEAM} films with ${name}.`, talent: t });
  }
  return out;
}
/** The plain fact of where someone started with the studio. Null when nobody wrote it down, or when they were already known. */
export function firstCredit(s: GameState, t: Talent): string | null {
  const x = s.found[t.id];
  const f = x && s.films[x.filmId];
  if (!x || !f || x.fame >= UNKNOWN) return null;
  return x.debut ? `${s.studios[s.playerId]!.name} gave them their first credit, on ${f.title}.` : `Few people knew the name when they made ${f.title} for ${s.studios[s.playerId]!.name}.`;
}
/** Writes down how known everybody was before a first film for the player changes that. Called when a film comes out. */
export function noteFirsts(s: GameState, f: Film): void {
  if (f.studioId !== s.playerId) return;
  const people = [f.directorId, f.script.writerId, ...f.characters.filter((c) => c.importance !== 'minor').map((c) => c.actorId)];
  for (const id of people) {
    const t = id === null ? undefined : s.talent[id];
    if (!t || s.found[t.id]) continue;
    // Somebody an older save already has a history with is not a discovery made today.
    if (t.films.some((x) => x !== f.id && s.films[x]?.studioId === s.playerId && isOut(s.films[x]!))) continue;
    s.found[t.id] = { filmId: f.id, week: s.week, fame: t.fame, debut: t.debut >= 0 && !t.films.some((x) => x !== f.id && s.films[x] && isOut(s.films[x]!)) };
  }
}
/** Once a week. Returns what is new, so a fast-forward can stop for it. */
export function stepFeats(s: GameState): Feat[] {
  if (!s.studios[s.playerId]) return [];
  // An older save: what it had already done is noted without a word.
  const quiet = s.feats === null;
  const list = (s.feats ??= []);
  const found = reached(s, new Set(list.map((x) => x.key)));
  const quietly = new Set(found.filter((x) => x.soft).map((x) => x.key));
  const fresh = found.map((x): Feat => ({ key: x.key, week: s.week, text: x.text, filmId: x.film?.id ?? null, talentId: x.talent?.id ?? null, ...(quiet || (x.when !== undefined && s.week - x.when > STALE) ? { old: true as const } : {}) }));
  list.push(...fresh);
  if (quiet) return [];
  // One film that reaches several things in one week is one piece of news. Each is still written down.
  const told: Feat[] = [];
  for (const x of fresh) {
    if (x.old) continue;
    const same = x.filmId !== null && x.talentId === null ? told.find((y) => y.filmId === x.filmId && y.talentId === null) : undefined;
    if (same) same.text += ` ${x.text}`;
    else told.push({ ...x });
  }
  // A record on its own is printed and waits to be read. With a first beside it, it is part of that story.
  const loud = (x: Feat) => !quietly.has(x.key) || fresh.some((y) => !y.old && y.filmId === x.filmId && !quietly.has(y.key));
  for (const x of told) news(s, { kind: x.talentId !== null ? 'career' : 'record', text: x.text, studioId: s.playerId, weight: loud(x) ? 3 : 2, ...(x.filmId !== null ? { filmId: x.filmId } : {}), ...(x.talentId !== null ? { talentId: x.talentId } : {}) });
  return told.filter(loud);
}
