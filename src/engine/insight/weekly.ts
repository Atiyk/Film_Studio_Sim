import { usd, versus } from '../usd';
import { bottomLine } from './money';
import { REGIONS } from '../config/regions';
import { isOut, sum } from '../core';
import { talkWord } from '../systems/response';
import type { Film, GameState, OpeningNote, WeekendChart } from '../types';
import { milestones } from './studio';

/**
 * What a week meant for the player's own studio. Worked out from the films each time it is asked for, so there is nothing to keep in
 * step and nothing to show before there is something to say.
 */
const mine = (s: GameState): Film[] => Object.values(s.films).filter((f) => f.studioId === s.playerId);
const between = (f: Film, from: number, to: number) => sum((f.release?.weeks ?? []).filter((w) => w.week >= from && w.week <= to).map((w) => sum(w.gross)));

export interface StudioWeek {
  /** First and last week covered, both included. */
  from: number;
  to: number;
  development: number;
  production: number;
  ready: number;
  playing: number;
  /** Worldwide tickets sold in the period by films the studio made. Null when none of them were in theatres. */
  gross: number | null;
  /** The same for as many weeks before, when there were any. */
  before: number | null;
  /** The studio's best placed film last week, by worldwide gross. */
  best: { film: Film; rank: number } | null;
  /** One thing worth knowing, if there is one. */
  note: { text: string; filmId?: number; talentId?: number } | null;
}
export function studioWeek(s: GameState, from = s.week - 1, to = s.week - 1): StudioWeek {
  const films = mine(s);
  const count = (...stages: Film['stage'][]) => films.filter((f) => stages.includes(f.stage)).length;
  const gross = sum(films.map((f) => between(f, from, to)));
  const span = to - from + 1;
  const before = sum(films.map((f) => between(f, from - span, from - 1)));
  const last = films.flatMap((f) => { const w = f.release?.weeks.at(-1); return w && w.week === to && w.rank > 0 ? [{ film: f, rank: w.rank }] : []; }).sort((a, b) => a.rank - b.rank)[0] ?? null;
  const mark = milestones(s).find((m) => m.week >= from && m.week <= to && (m.filmId !== undefined || m.talentId !== undefined));
  const loud = films.filter((f) => f.stage === 'released').map((f) => ({ f, t: talkWord(f) })).find((x) => x.t && (x.f.release?.weeks.length ?? 0) > 1);
  return {
    from,
    to,
    development: count('concept', 'writing', 'packaging'),
    production: count('preproduction', 'shooting', 'post'),
    ready: count('finished', 'scheduled'),
    playing: count('released'),
    gross: films.some((f) => f.release?.weeks.some((w) => w.week >= from && w.week <= to)) ? gross : null,
    before: before > 0 ? before : null,
    best: last,
    note: mark ? { text: mark.text, ...(mark.talentId !== undefined ? { talentId: mark.talentId } : mark.filmId !== undefined ? { filmId: mark.filmId } : {}) } : loud ? { text: `${loud.f.title}: ${loud.t!.note}`, filmId: loud.f.id } : null,
  };
}

export interface OpeningReport {
  film: Film;
  week: number;
  /** Friday, Saturday and Sunday at home. Null when the film did not open there. */
  days: [number, number, number] | null;
  weekend: number;
  /** Everything it took in its first seven days, by region it played in. */
  domestic: number;
  worldwide: number;
  places: { region: number; screens: number; gross: number }[];
  screens: number;
  perScreen: number | null;
  /** Place on that week's worldwide chart. */
  rank: number;
  /** Other films that opened the same week, biggest first. */
  against: { film: Film; gross: number }[];
  /** The North American chart for the same Friday to Sunday. Null when it did not play there, and for openings from before the chart was kept. */
  chart: WeekendChart | null;
  /** North America's part of the first seven days, when the film opened both there and elsewhere. */
  share: number | null;
  /** Places it had not reached yet that weekend, with the week they get it. */
  later: { region: number; week: number }[];
  /** One line on how it opened. Null for openings from before such a line was kept. */
  headline: string | null;
  /** Things that are true and worth saying. */
  marks: string[];
  /** Studio firsts and records reached in the opening week. */
  feats: string[];
  /** The scores as they stood that week. Null when nobody wrote them down. */
  critics: number | null;
  audience: number | null;
}
/** What would read differently later, written down as the first week closes. */
export function noteOpening(s: GameState, f: Film, running: Film[]): OpeningNote {
  const r = openingReport(s, f)!;
  return { critics: f.reception!.critics, audience: f.reception!.audience, votes: f.reception!.votes, marks: r.marks, against: r.against.map((a) => ({ id: a.film.id, gross: a.gross })), weekend: weekendChart(s, f, running), headline: headlineOf(s, f, r) };
}
/**
 * How an opening compares with what anybody could look up: the films that opened in the year before it. It says how large the opening was or how full the houses
 * were, never why, and an ordinary one is called ordinary. It is written down once, so later years do not change it.
 */
export function headlineOf(s: GameState, f: Film, r: OpeningReport): string {
  const year = Object.values(s.films).filter((g) => g.id !== f.id && g.release && g.release.week < f.release!.week && f.release!.week - g.release.week <= 52 && g.release.weeks.length > 0);
  if (r.days === null) return r.rank > 0 && r.rank <= 5 ? `Number ${r.rank} in the world without North America` : 'Open abroad, and still to come in North America or not going there';
  const home = year.filter((g) => g.release!.weeks[0]!.screens[0] > 0);
  const screens = f.release!.weeks[0]!.screens[0];
  const wide = screens >= 600;
  const full = (g: Film) => g.release!.openingWeekend / g.release!.weeks[0]!.screens[0];
  const part = (list: Film[], get: (g: Film) => number, me: number) => list.filter((g) => get(g) < me).length / list.length;
  const size = home.filter((g) => (g.release!.weeks[0]!.screens[0] >= 600) === wide);
  if (size.length < 8) return wide ? 'In theatres across the country' : 'In a small number of theatres';
  const seats = part(size, full, r.perScreen!);
  const gross = part(home, (g) => g.release!.openingWeekend, r.weekend);
  if (!wide) return seats >= 0.85 ? 'Full houses in a small number of theatres' : seats >= 0.6 ? 'A good start in a small number of theatres' : seats >= 0.3 ? 'A modest start in a small number of theatres' : 'Few people came, in a small number of theatres';
  if (gross >= 0.97) return 'One of the largest openings of the last twelve months';
  if (seats >= 0.85) return 'Crowded theatres across the country';
  if (seats >= 0.6) return 'A solid opening';
  if (seats >= 0.35) return 'An ordinary opening';
  return seats >= 0.15 ? 'A soft opening' : 'Mostly empty theatres';
}
/** What a film took in North America from Friday to Sunday of the week just played. Null when it was not playing there. */
export const weekendOf = (f: Film): number | null => ((f.release?.weeks.at(-1)?.screens[0] ?? 0) > 0 && f.release!.daily.length >= 7 ? sum(f.release!.daily.slice(-7, -4)) : null);
/**
 * The North American chart for that Friday to Sunday, new films and films in their tenth week alike. Two films on the same figure share the better place, and
 * the one that came first is printed first. `running` is everything that played that week, including runs that ended with it.
 */
export function weekendChart(s: GameState, f: Film, running: Film[]): WeekendChart | null {
  const own = weekendOf(f);
  if (own === null) return null;
  const list = running.flatMap((x) => { const g = x.release?.weeks.at(-1)?.week === s.week ? weekendOf(x) : null; return g ? [{ film: x, gross: Math.round(g) }] : []; }).sort((a, b) => b.gross - a.gross || a.film.id - b.film.id);
  return {
    rank: list.filter((x) => x.gross > Math.round(own)).length + 1,
    field: list.length,
    top: list.slice(0, 3).map((x) => ({ filmId: x.film.id, title: x.film.title, studioId: x.film.studioId, gross: x.gross, fresh: x.film.release!.weeks.length === 1 })),
  };
}
/** How a film opened, once its first week is in the books. Null before that, and for films that never played in a theatre. */
export function openingReport(s: GameState, f: Film): OpeningReport | null {
  const rel = f.release;
  const w = rel?.weeks[0];
  if (!rel || !w || f.digitalOnly) return null;
  const note = rel.opening;
  const all = note ? [] : Object.values(s.films);
  const home = w.screens[0] > 0;
  const total = sum(w.gross);
  const past = all.filter((g) => g.id !== f.id && isOut(g) && g.release && g.release.weeks.length > 0 && g.release.week <= rel.week);
  const own = past.filter((g) => g.studioId === f.studioId);
  const first = (g: Film) => sum(g.release!.weeks[0]!.gross);
  const marks: string[] = [];
  const beats = (list: Film[], get: (g: Film) => number, me: number) => list.length > 0 && me > 0 && list.every((g) => get(g) < me);
  if (!own.length) marks.push('Your first film in theatres.');
  else if (beats(own, first, total)) marks.push('The biggest opening your studio has had.');
  if (home && past.length >= 60 && beats(past, (g) => g.release!.openingWeekend, rel.openingWeekend)) marks.push('The biggest opening weekend on record.');
  else if (home && past.filter((g) => g.genre === f.genre).length >= 12 && beats(past.filter((g) => g.genre === f.genre), (g) => g.release!.openingWeekend, rel.openingWeekend)) marks.push('The biggest opening weekend of its genre so far.');
  const feats = f.studioId === s.playerId ? (s.feats ?? []).filter((x) => x.filmId === f.id && x.talentId === null && !x.old && x.week === w.week) : [];
  if (w.rank === 1 && !feats.some((x) => x.key === 'first')) marks.push('Number one in the world this week.');
  if (rel.unserved > sum(w.tickets) * 0.2) marks.push('Showings sold out. People were turned away.');
  // The first point on the record is the week it opened. Anything later is not what people knew that weekend.
  const day = f.reception?.history.filter((h) => h.week <= w.week).at(-1);
  return {
    film: f,
    week: w.week,
    days: home && rel.daily.length >= 3 ? [rel.daily[0]!, rel.daily[1]!, rel.daily[2]!] : null,
    weekend: home ? rel.openingWeekend : 0,
    domestic: w.gross[0],
    worldwide: total,
    places: REGIONS.map((_, r) => ({ region: r, screens: w.screens[r]!, gross: w.gross[r]! })).filter((p) => p.screens > 0),
    screens: sum(w.screens),
    perScreen: home ? rel.openingWeekend / w.screens[0] : null,
    rank: w.rank,
    against: note ? note.against.flatMap((a) => (s.films[a.id] ? [{ film: s.films[a.id]!, gross: a.gross }] : [])) : past.filter((g) => g.release!.weeks[0]!.week === w.week).map((g) => ({ film: g, gross: first(g) })).sort((a, b) => b.gross - a.gross).slice(0, 4),
    chart: note?.weekend ?? null,
    share: home && total > w.gross[0] ? w.gross[0] / total : null,
    later: Object.entries(rel.wait).filter(([r, n]) => n > 0 && !(w.screens[Number(r)]! > 0)).map(([r, n]) => ({ region: Number(r), week: rel.week + n })),
    headline: note?.headline ?? null,
    marks: note ? note.marks : marks.slice(0, 3),
    feats: feats.map((x) => x.text),
    critics: note ? note.critics : (day?.critics ?? null),
    audience: note ? (note.votes ? note.audience : null) : day && f.reception!.votes ? day.audience : null,
  };
}

/**
 * What anybody could print about an opening on the Monday after: places, scores and dates that are already on the record. It says what happened and never why, and it
 * reads the same however long afterwards it is asked for.
 */
export function openingFacts(s: GameState, f: Film, r: OpeningReport): string[] {
  const out: string[] = [];
  if (r.critics !== null && r.audience !== null) {
    const gap = r.audience * 10 - r.critics;
    out.push(gap >= 18 ? `Audiences rate it ${r.audience.toFixed(1)} out of 10. Critics were cooler, with ${r.critics}% recommending it.` : gap <= -18 ? `${r.critics}% of critics recommend it. Audiences were cooler, at ${r.audience.toFixed(1)} out of 10.` : `Audiences rate it ${r.audience.toFixed(1)} out of 10, and ${r.critics}% of critics recommend it.`);
  }
  const fr = f.franchiseId !== null ? s.franchises[f.franchiseId] : undefined;
  const last = fr?.films.map((id) => s.films[id]).filter((x): x is Film => !!x && x.id !== f.id && !!x.release?.weeks.length && x.release.week < r.week).sort((a, b) => b.release!.week - a.release!.week)[0];
  if (last) out.push(`${last.title}, the last film in the series, opened to ${usd(sum(last.release!.weeks[0]!.gross))} worldwide in its first seven days.`);
  if (r.share !== null) out.push(`${Math.round(r.share * 100)}% of its first seven days came from North America.`);
  return out;
}
export interface Turn { week: number; text: string; good: boolean }
/** What has changed since a film opened: only turns that mattered. */
export function sinceOpening(f: Film): Turn[] {
  const w = f.release?.weeks ?? [];
  const out: Turn[] = [];
  const pct = (x: number) => `${Math.round(Math.abs(x) * 100)}%`;
  for (let i = 1; i < w.length; i++) {
    const [a, b] = [w[i - 1]!, w[i]!];
    const [ga, gb] = [sum(a.gross), sum(b.gross)];
    const [sa, sb] = [sum(a.screens), sum(b.screens)];
    if (ga < 1e5 && gb < 1e5) continue;
    const c = gb / Math.max(1, ga) - 1;
    if (sb > sa * 1.25 && sb - sa >= 40) out.push({ week: b.week, good: true, text: `Grew from ${Math.round(sa).toLocaleString('en-US')} to ${Math.round(sb).toLocaleString('en-US')} screens in week ${i + 1}.` });
    else if (c > 0.05) out.push({ week: b.week, good: true, text: c >= 9 ? `Took ${usd(gb)} in week ${i + 1}, ${versus(gb, ga)}.` : `Took ${pct(c)} more in week ${i + 1} than the week before.` });
    else if (i === 1 && c > -0.25) out.push({ week: b.week, good: true, text: `Held in its second week, down only ${pct(c)}.` });
    else if (i <= 3 && c < -0.62) out.push({ week: b.week, good: false, text: `Fell ${pct(c)} in week ${i + 1}.` });
    else if (i <= 5 && sb < sa * 0.45 && sa > 200) out.push({ week: b.week, good: false, text: `Lost more than half its screens in week ${i + 1}.` });
  }
  return out.slice(0, 6);
}

/** Territories that joined after the first week, with the week each began and what it took there in its first seven days. */
export function laterOpenings(f: Film): { region: number; week: number; gross: number }[] {
  const weeks = f.release?.weeks ?? [];
  return REGIONS.flatMap((_, r) => { const i = weeks.findIndex((w) => w.screens[r]! > 0); return i > 0 ? [{ region: r, week: weeks[i]!.week, gross: weeks[i]!.gross[r]! }] : []; });
}
/** One thing that happened to the studio's own work between two weeks, with the film it is about. */
export interface Result { key: string; filmId: number; kind: 'opening' | 'abroad' | 'digital' | 'end' | 'paid' | 'reviews'; text: string }
/**
 * What a stretch of weeks settled. Each figure covers the days it says it does, and is read from the film's own weeks: nothing is added up twice, and nothing
 * is worked out for the occasion.
 */
export function results(s: GameState, from: number, to: number): Result[] {
  const out: Result[] = [];
  for (const f of mine(s)) {
    const weeks = f.release?.weeks ?? [];
    const first = weeks[0];
    const last = weeks.at(-1);
    const add = (kind: Result['kind'], text: string) => out.push({ key: `${kind}${f.id}`, filmId: f.id, kind, text });
    if (first && first.week >= from && first.week <= to) {
      const note = f.release!.opening;
      const home = first.screens[0] > 0;
      const said = note ? [`${note.critics}% of critics`, note.votes ? `${note.audience.toFixed(1)} out of 10 from audiences` : null].filter(Boolean).join(', ') : '';
      add('opening', `${home ? `${usd(f.release!.openingWeekend)} in North America, Friday to Sunday. ` : ''}${usd(sum(first.gross))} worldwide in its first seven days.${said ? ` ${said}.` : ''}`);
    }
    // A place that gets the film later has an opening of its own, in its own week.
    for (const x of laterOpenings(f)) if (x.week >= from && x.week <= to) out.push({ key: `abroad${f.id}-${x.region}`, filmId: f.id, kind: 'abroad', text: `${usd(x.gross)} in ${REGIONS[x.region]!.name}, in its first seven days there.` });
    if (f.digitalOnly && f.window && f.window.from >= from && f.window.from <= to) add('digital', `Sold to a streaming service for ${usd(f.window.price)}. It will not open in theatres.`);
    if (f.stage === 'library' && last && last.week >= from && last.week <= to) {
      const net = bottomLine(s, f).net;
      add('end', `${usd(sum(f.gross))} worldwide in ${weeks.length} ${weeks.length === 1 ? 'week' : 'weeks'}. ${net >= 0 ? `${usd(net)} more in than out so far` : `${usd(-net)} short of its cost so far`}.`);
    }
    if (f.paidOff !== undefined && f.paidOff >= from && f.paidOff <= to) add('paid', 'More has come in than went out.');
    if (f.screened !== null && f.screened >= from && f.screened <= to && f.reception && !first) add('reviews', `${f.reception.critics}% of critics recommend it.`);
  }
  const order = { opening: 0, abroad: 1, digital: 2, end: 3, paid: 4, reviews: 5 };
  return out.sort((a, b) => order[a.kind] - order[b.kind] || a.filmId - b.filmId);
}
/** Money that reached the studio from its films between two weeks. It is the studio's own, unlike tickets. Loans and investors' money are not in it. */
export const received = (s: GameState, from: number, to: number): number => sum(s.ledger.filter((e) => e.week >= from && e.week <= to && (e.kind === 'receipts' || e.kind === 'library')).map((e) => e.amount));
