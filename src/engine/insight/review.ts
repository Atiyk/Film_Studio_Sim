import { yearIndex } from '../config/calendar';
import { sum } from '../core';
import { isAdapted } from '../systems/awards';
import { recordLabel } from '../systems/records';
import type { Film, GameState, Yearbook, YearFact } from '../types';
import { reportedBudget } from './market';

/** A story nobody had filmed or printed before. The first film of what later became a series still counts: it was new when it opened. */
export const isOriginal = (f: Film): boolean => f.mode === null && !isAdapted(f);
/** A later chapter of a series, of any kind. */
export const isChapter = (f: Film): boolean => f.mode !== null || f.source === 'franchise';

const share = (x: number, all: number) => Math.round((x / Math.max(1, all)) * 1000) / 1000;
/**
 * The few things about a year worth telling somebody who was not there, from public figures as they stand on its last day. Each figure is kept as it
 * was, so an old review never changes. A quiet year has a short list, and a first year has nothing to compare itself with.
 */
export function factsOf(s: GameState, films: Film[], year: number): YearFact[] {
  const at = yearIndex(s.week);
  const gross = (f: Film) => sum(f.gross);
  const ranked = films.slice().sort((a, b) => gross(b) - gross(a) || a.id - b.id);
  const out: YearFact[] = [];
  const add = (key: YearFact['key'], a: number, b: number, who: Partial<YearFact> = {}) => out.push({ key, a, b, filmId: null, studioId: null, franchiseId: null, record: null, ...who });

  // Records that somebody else held when the year began.
  const seen = new Set<string>();
  const broken = (s.records ?? []).filter((r) => yearIndex(r.week) === at && ['world', 'home', 'opening', 'series'].includes(r.key)).reverse();
  for (const x of broken) {
    if (seen.has(x.key)) continue;
    seen.add(x.key);
    const before = s.records!.findLast((r) => r.key === x.key && yearIndex(r.week) < at);
    const who = x.filmId ?? x.franchiseId;
    if (before && who !== (before.filmId ?? before.franchiseId)) add('record', x.value, before.value, { filmId: x.filmId, franchiseId: x.franchiseId, record: x.key });
  }
  const fresh = ranked.find(isOriginal);
  const small = ranked.find((f) => reportedBudget(s, f) < 25e6 && gross(f) > Math.max(80e6, reportedBudget(s, f) * 6));
  if (small) add('small', Math.round(gross(small)), reportedBudget(s, small), { filmId: small.id });
  if (fresh && fresh !== small && gross(fresh) > 100e6) add('original', Math.round(gross(fresh)), ranked.indexOf(fresh) + 1, { filmId: fresh.id });

  // Who grew and who shrank, by what theatres took for the films each company made.
  const now = s.years.find((x) => x.year === year)?.studioGross;
  const was = s.years.find((x) => x.year === year - 1)?.studioGross;
  if (now && was) {
    const all = sum(Object.values(now));
    const then = sum(Object.values(was));
    const moves = Object.values(s.studios).map((st) => ({ id: st.id, now: share(now[st.id] ?? 0, all), was: share(was[st.id] ?? 0, then) }));
    const ratio = (x: (typeof moves)[number]) => (x.now + 0.01) / (x.was + 0.01);
    const up = moves.filter((x) => x.now >= 0.02 && x.now - x.was >= 0.015 && x.now >= x.was * 1.6).sort((a, b) => ratio(b) - ratio(a) || a.id - b.id)[0];
    const down = moves.filter((x) => x.was - x.now >= 0.035 && x.now <= x.was * 0.65).sort((a, b) => b.was - b.now - (a.was - a.now) || a.id - b.id)[0];
    if (up) add('rise', up.now, up.was, { studioId: up.id });
    if (down) add('fall', down.now, down.was, { studioId: down.id });
  }
  // Who finished first, when the place changed hands or was held for a third year.
  const first = (x: typeof now) => (x ? Number(Object.entries(x).sort((a, b) => b[1] - a[1] || Number(a[0]) - Number(b[0]))[0]?.[0] ?? NaN) : NaN);
  const leader = first(now);
  if (s.studios[leader] && was) {
    let run = 1;
    while (first(s.years.find((x) => x.year === year - run)?.studioGross) === leader) run++;
    if (run === 1 || run >= 3) add('lead', run, 0, { studioId: leader });
  }
  // Two companies that spent the year in each other's way.
  const met = s.rivalries.filter((x) => x.named !== null).map((x) => ({ x, n: x.meetings.filter((m) => yearIndex(m.week) === at).length })).sort((a, b) => b.n - a.n || a.x.a - b.x.a)[0];
  if (met && met.n >= 3) add('meet', met.n, met.x.b, { studioId: met.x.a });
  const wins = new Map<number, number>();
  for (const a of s.awards) {
    if (yearIndex(a.week) !== at) continue;
    for (const c of a.categories) {
      const n = c.nominees[c.winner];
      if (n) wins.set(n.filmId, (wins.get(n.filmId) ?? 0) + 1);
    }
  }
  const most = [...wins].sort((a, b) => b[1] - a[1]);
  if (most[0] && most[0][1] >= 3 && most[1]?.[1] !== most[0][1] && s.films[most[0][0]]) add('awards', most[0][1], 0, { filmId: most[0][0] });

  // Where critics and everybody else parted company, over a film enough people saw to say so.
  const gaps = ranked.filter((f) => f.tickets >= 3e6 && f.reception!.reviews >= 60).map((f) => ({ f, gap: f.reception!.audience * 10 - f.reception!.critics }));
  const apart = gaps.sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap) || a.f.id - b.f.id)[0];
  if (apart && Math.abs(apart.gap) >= 26) add('split', apart.f.reception!.critics, apart.f.reception!.audience, { filmId: apart.f.id });

  const last = at > 0 ? Object.values(s.films).filter((f) => f.release && f.release.weeks.length > 0 && yearIndex(f.release.week) === at - 1) : [];
  if (last.length > 20 && films.length > 20) {
    const chapters = (list: Film[]) => share(sum(list.filter(isChapter).map(gross)), sum(list.map(gross)));
    const a = chapters(films);
    const b = chapters(last);
    if (Math.abs(a - b) >= 0.07) add('series', a, b);
    if (Math.abs(films.length / last.length - 1) >= 0.12) add('slate', films.length, last.length);
  }
  return out.slice(0, 7);
}

export interface ReviewLine { text: string; film?: number; studio?: number; series?: number }
const big = (x: number) => (x / 1e9).toFixed(2) + 'B';
const small = (x: number) => (x / 1e6).toFixed(x >= 1e8 ? 0 : 1).replace(/\.0$/, '') + 'M';
const usd = (x: number) => '$' + (x >= 1e9 ? big(x) : small(x));
const pct = (x: number) => (x < 0.001 ? 'nothing' : (x * 100).toFixed(x < 0.1 ? 1 : 0) + '%');
const nth = (n: number) => ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][n] ?? `${n}th`;
const against = (x: YearFact) => (x.a > x.b ? 'up' : 'down');
/** The same facts in words, with somewhere to read more. */
export function reviewLines(s: GameState, b: Yearbook): ReviewLine[] {
  const out: ReviewLine[] = [];
  for (const x of b.facts) {
    const f = x.filmId !== null ? s.films[x.filmId] : undefined;
    const st = x.studioId !== null ? s.studios[x.studioId] : undefined;
    const fr = x.franchiseId !== null ? s.franchises[x.franchiseId] : undefined;
    if (x.key === 'record' && f) out.push({ film: f.id, text: `${recordLabel(x.record!)}: ${f.title}, with ${usd(x.a)}. The record had stood at ${usd(x.b)}.` });
    else if (x.key === 'record' && fr) out.push({ series: fr.id, text: `${recordLabel(x.record!)}: ${fr.name}, with ${usd(x.a)}. The record had stood at ${usd(x.b)}.` });
    else if (x.key === 'small' && f) out.push({ film: f.id, text: `${f.title}, reported to have cost about ${usd(x.b)}, took ${usd(x.a)} worldwide for ${s.studios[f.studioId]!.name}.` });
    else if (x.key === 'original' && f) out.push({ film: f.id, text: `${f.title} was the biggest original story, with ${usd(x.a)} worldwide${x.b <= 10 ? `, No. ${x.b} for the year` : ''}.` });
    else if ((x.key === 'rise' || x.key === 'fall') && st) out.push({ studio: st.id, text: `Films from ${st.name} took ${pct(x.a)} of ticket money worldwide, ${against(x)} from ${pct(x.b)} the year before.` });
    else if (x.key === 'lead' && st) out.push({ studio: st.id, text: x.a === 1 ? `${st.name} finished first at the box office, a place somebody else held the year before.` : `${st.name} finished first at the box office for the ${nth(x.a)} year running.` });
    else if (x.key === 'meet' && st && s.studios[x.b]) out.push({ studio: st.id, text: `${st.name} and ${s.studios[x.b]!.name} met ${x.a} times during the year, over dates, prizes and people.` });
    else if (x.key === 'awards' && f) out.push({ film: f.id, text: `${f.title} won ${x.a} awards during the year, more than any other film.` });
    else if (x.key === 'split' && f) out.push({ film: f.id, text: `${x.a > x.b * 10 ? 'Critics' : 'Audiences'} liked ${f.title} much better than ${x.a > x.b * 10 ? 'audiences' : 'critics'} did: ${x.a}% from critics, ${x.b.toFixed(1)} out of 10 from audiences.` });
    else if (x.key === 'series') out.push({ text: `Franchise films took ${pct(x.a)} of the money made by the year's releases, ${against(x)} from ${pct(x.b)}.` });
    else if (x.key === 'slate') out.push({ text: `${x.a} films opened in theatres, ${against(x)} from ${x.b}.` });
  }
  return out;
}
