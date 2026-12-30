import { GENRES } from '../config/genres';
import { calendarYear, isOut, outWeek, sum, yearName } from '../core';
import { showName } from '../systems/awards';
import { holderOf, recordLabel, RECORDS, succession } from '../systems/records';
import type { AwardShow, Film, GameState, RecordHeld } from '../types';

export interface Honour { show: AwardShow; year: number; category: string; won: boolean; film: Film; talentId: number | null; /** Something to add about a win: a first, or how many times before. */ mark: string | null }
/** Every nomination a set of films or one person has earned, newest first, from the films' own credits. Nothing is counted twice. */
export function honoursOf(s: GameState, who: { talentId: number } | { studioId: number } | { filmId: number }): Honour[] {
  const films = 'filmId' in who ? [s.films[who.filmId]!] : 'talentId' in who ? Object.values(s.films).filter((f) => f.awards.some((a) => a.talentId === who.talentId)) : Object.values(s.films).filter((f) => f.studioId === who.studioId);
  const list = films.flatMap((f) => f.awards.filter((a) => !('talentId' in who) || a.talentId === who.talentId).map((a) => ({ show: a.show, year: a.year, category: a.category, won: a.won, film: f, talentId: a.talentId, mark: null as string | null })));
  // The Meridians are given out before the Laurels of the same year.
  const order = (h: { year: number; show: AwardShow }) => h.year * 2 + (h.show === 'laurel' ? 1 : 0);
  list.sort((a, b) => order(a) - order(b));
  if (!('filmId' in who)) {
    const wins = new Map<string, number>();
    let any = 0;
    for (const h of list) {
      if (!h.won) continue;
      const k = `${h.show}|${h.category}`;
      const n = (wins.get(k) ?? 0) + 1;
      wins.set(k, n);
      any++;
      h.mark = any === 1 ? 'First win' : n > 1 ? `Won it ${n === 2 ? 'twice' : `${n} times`}` : null;
    }
  }
  return list.reverse();
}
export interface AwardRecordLine { text: string; filmId?: number; talentId?: number; studioId?: number }
/** Who holds what, across every ceremony held in this game. Empty until there has been more than one to compare. */
export function awardRecords(s: GameState): AwardRecordLine[] {
  const held = s.awards.filter((r) => r.categories.some((c) => c.winner >= 0));
  if (held.length < 2) return [];
  const film = new Map<string, number>();
  const person = new Map<number, number>();
  const same = new Map<string, number>();
  const maker = new Map<number, number>();
  for (const r of held)
    for (const c of r.categories) {
      const n = c.nominees[c.winner];
      if (!n || !s.films[n.filmId]) continue;
      const bump = <K,>(m: Map<K, number>, k: K) => m.set(k, (m.get(k) ?? 0) + 1);
      bump(film, `${r.show}|${r.year}|${n.filmId}`);
      bump(maker, s.films[n.filmId]!.studioId);
      if (n.talentId !== null) {
        bump(person, n.talentId);
        bump(same, `${r.show}|${c.name}|${n.talentId}`);
      }
    }
  const top = <K,>(m: Map<K, number>, least: number): [K, number] | null => {
    const best = [...m].sort((a, b) => b[1] - a[1]);
    // A shared record is nobody's.
    return best[0] && best[0][1] >= least && best[1]?.[1] !== best[0][1] ? best[0] : null;
  };
  const out: AwardRecordLine[] = [];
  const f = top(film, 3);
  if (f) {
    const [show, year, id] = f[0].split('|');
    out.push({ text: `Most wins in one night: ${s.films[Number(id)]!.title}, ${f[1]} at the ${showName(show as AwardShow)}, ${yearName(s, Number(year))}.`, filmId: Number(id) });
  }
  const p = top(person, 2);
  if (p && s.talent[p[0]]) out.push({ text: `Most personal wins: ${s.talent[p[0]]!.name}, ${p[1]}.`, talentId: p[0] });
  const r = top(same, 2);
  if (r) {
    const [show, name, id] = r[0].split('|');
    if (s.talent[Number(id)]) out.push({ text: `${s.talent[Number(id)]!.name} has won ${name} at the ${showName(show as AwardShow)} ${r[1] === 2 ? 'twice' : `${r[1]} times`}.`, talentId: Number(id) });
  }
  const m = top(maker, 3);
  if (m) out.push({ text: `Most wins by a studio: ${s.studios[m[0]]!.name}, ${m[1]}.`, studioId: m[0] });
  return out;
}

/** The best a set of films has done at one thing. Ties go to whoever got there first. */
export function bestBy(films: Film[], read: (f: Film) => number): { film: Film; value: number } | null {
  let out: { film: Film; value: number } | null = null;
  for (const f of films) {
    const v = read(f);
    if (v > 0 && (!out || v > out.value || (v === out.value && outWeek(f) < outWeek(out.film)))) out = { film: f, value: v };
  }
  return out;
}
export interface RecordRow {
  key: string;
  label: string;
  money: boolean;
  industry: { film: Film; value: number } | null;
  own: { film: Film; value: number } | null;
  /** Who held it before, latest first, from the weeks it really changed hands. Only for all-time records. */
  before: RecordHeld[];
}
/**
 * The record book beside the studio's own best. `year` null is all time, which reads the succession written down as it happened. One year is read
 * from the films that opened in it, and says what they have taken in total.
 */
export function recordBook(s: GameState, year: number | null): RecordRow[] {
  const films = Object.values(s.films).filter((f) => isOut(f) && f.release !== null && !f.digitalOnly && (year === null || calendarYear(s, outWeek(f)) === year));
  const mine = films.filter((f) => f.studioId === s.playerId);
  const kinds = [...RECORDS.map((k) => ({ key: k.key, label: k.label, money: k.money, read: (f: Film) => (k.settled && f.stage !== 'library' ? 0 : k.read(f)), fits: () => true })), ...GENRES.map((g) => ({ key: `genre:${g}`, label: recordLabel(`genre:${g}`), money: true, read: (f: Film) => sum(f.gross), fits: (f: Film) => f.genre === g }))];
  return kinds.flatMap((k) => {
    const now = year === null ? holderOf(s, k.key) : undefined;
    const held = now?.filmId != null ? s.films[now.filmId] : undefined;
    const industry = held ? { film: held, value: now!.value } : bestBy(films.filter(k.fits), k.read);
    if (!industry) return [];
    return [{ key: k.key, label: k.label, money: k.money, industry, own: bestBy(mine.filter(k.fits), k.read), before: year === null ? succession(s, k.key).slice(1) : [] }];
  });
}
