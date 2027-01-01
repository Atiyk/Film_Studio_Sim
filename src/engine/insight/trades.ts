import { usd, versus } from '../usd';
import { GENRE_DEFS } from '../config/genres';
import { weekOfYear, yearIndex } from '../config/calendar';
import { activeFilms, calendarYear, sum } from '../core';
import { clamp, noiseN } from '../rng';
import { isAdapted, isLight, SHOWS } from '../systems/awards';
import { isPartnership } from '../systems/partners';
import { isTentpole } from '../systems/distribution';
import type { Film, GameState } from '../types';
import { type Company, companyOf, releasedBy } from '../systems/shares';
import { reportedBudget } from './market';

/**
 * What the trade papers would print. Everything here is worked out from what anybody can see: tickets sold, scores,
 * announced dates, who is in a film and how well known they are. Nothing looks at a film nobody has seen yet.
 */
/** Below this a film is a small one as far as the calendar goes. */
const SMALL = 30e6;
export interface Trend { film: Film; way: 'up' | 'down'; label: string; heat: number; why: string }
/** A series called The Something is "the next Something film". */
const plain = (name: string) => name.replace(/^(The|A|An) /, '');
const pct = (x: number) => `${Math.round(Math.abs(x) * 100)}%`;
const last = (f: Film, k = 1) => f.release!.weeks[f.release!.weeks.length - k];
const playing = (s: GameState) => activeFilms(s).filter((f) => f.stage === 'released' && last(f)?.week === s.week - 1);
const all = (f: Film) => sum(f.gross);

/** Films people are talking about, and why. Judged against what a film of that size and week usually does. */
export function trending(s: GameState, n = 8): Trend[] {
  const out: Trend[] = [];
  for (const f of playing(s)) {
    const [now, was] = [last(f)!, last(f, 2)];
    const g = sum(now.gross);
    if (g < 400_000) continue;
    const a = f.reception!.audience;
    const size = Math.log10(g / 1e5) / 3;
    if (was) {
      const change = g / Math.max(1, sum(was.gross)) - 1;
      const heat = (change + 0.38) * 2.2 + (a - 6.6) * 0.12;
      if (change > 0.02) out.push({ film: f, way: 'up', label: 'Rising', heat: heat * size, why: change >= 9 ? `Took ${usd(g)}, ${versus(g, sum(was.gross))}.` : `Took ${pct(change)} more than the week before.` });
      else if (change > -0.24 && f.release!.weeks.length > 1) out.push({ film: f, way: 'up', label: 'Holding', heat: heat * size, why: `Down only ${pct(change)} in week ${f.release!.weeks.length}.` });
      else if (change < -0.62) out.push({ film: f, way: 'down', label: 'Falling', heat: -heat * size, why: `Fell ${pct(change)} in a week.` });
    } else {
      const x = g / Math.max(1e6, reportedBudget(s, f));
      if (x > 0.9) out.push({ film: f, way: 'up', label: 'New', heat: (1 + Math.min(2, x * 0.4)) * size, why: `Opened to ${usd(g)} worldwide.` });
      else if (x < 0.16 && reportedBudget(s, f) > 15e6) out.push({ film: f, way: 'down', label: 'Slow start', heat: 1.1 * size, why: `Opened to ${usd(g)} worldwide, against a reported budget of about ${usd(reportedBudget(s, f))}.` });
    }
  }
  return out.sort((x, y) => y.heat - x.heat).slice(0, n);
}

export interface Anticipated { film: Film; heat: number; why: string[]; /** Among the few that everybody in the trade is talking about. */ much: boolean }
/** Interest at which a film stops being one more date on the calendar. */
const MUCH = 98;
/**
 * Announced films with the most interest around them, from what has been made public: names, dates, what came before and how far the advertising has reached. How good they
 * are is unknown, and nothing here hints at it. `scale` picks out films of one size, so a small one is not lost among the giants.
 */
export function anticipated(s: GameState, n = 15, scale: 'any' | 'small' = 'any'): Anticipated[] {
  return activeFilms(s)
    .filter((f) => f.stage === 'scheduled' && f.release && f.release.week >= s.week && (scale === 'any' || (reportedBudget(s, f) < SMALL && f.franchiseId === null)))
    .map((f) => {
      const names = f.characters.filter((c) => c.importance === 'lead' && c.actorId !== null).map((c) => s.talent[c.actorId!]!).sort((a, b) => b.fame - a.fame);
      const director = f.directorId !== null ? s.talent[f.directorId]! : null;
      const fr = f.franchiseId !== null ? s.franchises[f.franchiseId] : null;
      const star = names[0];
      const heard = Math.max(...f.awareness);
      const heat = (star?.fame ?? 0) * 0.55 + (names[1]?.fame ?? 0) * 0.15 + (director?.fame ?? 0) * 0.25 + (fr?.popularity ?? 0) * 0.55 + heard * 45 + Math.log10(Math.max(1, reportedBudget(s, f) / 1e6)) * 9;
      const away = fr && fr.films.length > 0 ? Math.floor((f.release!.week - fr.lastRelease) / 52) : 0;
      const before = director && director.films.map((id) => s.films[id]).filter((x): x is Film => !!x?.release && x.directorId === director.id && x.id !== f.id && s.week - x.release.week < 416 && all(x) >= 2.5e8).sort((a, b) => all(b) - all(a))[0];
      const again = star && names[1] && Math.min(star.fame, names[1].fame) >= 38 && isPartnership(s, star.id, names[1].id) ? `${star.name} and ${names[1].name}` : star && director && star.fame >= 38 && isPartnership(s, star.id, director.id) ? `${star.name} and director ${director.name}` : null;
      const seen = f.campaign?.log.some((x) => x.kind === 'viral');
      const why = [
        fr && fr.films.length > 0 ? (away >= 5 ? `The first ${plain(fr.name)} film in ${away} years` : `The next ${plain(fr.name)} film`) : null,
        again ? `${again} together again` : null,
        before ? `From the director of ${before.title}` : null,
        star && star.fame >= 45 ? `Stars ${star.name}` : null,
        director && (director.fame >= 45 || director.reputation >= 72) ? `Directed by ${director.name}` : null,
        isTentpole(s, f) ? 'One of the season\'s big releases' : null,
        seen ? 'Its trailer has been shared widely' : null,
        heard > 0.45 ? 'The campaign is reaching people' : null,
        heard > 0.3 && reportedBudget(s, f) < SMALL ? 'Better known than most films of its size' : null,
      ].filter((x): x is string => x !== null);
      return { film: f, heat, much: heat >= MUCH, why: why.length ? why.slice(0, 3) : [`${GENRE_DEFS[f.genre].label} from ${s.studios[f.studioId]!.name}`] };
    })
    .sort((a, b) => b.heat - a.heat).slice(0, n).map((x, i) => ({ ...x, much: x.much && i < 4 }));
}

export interface Standing extends Company {
  domestic: number;
  worldwide: number;
  films: number;
  rank: number;
  /** Places gained since the week before. Null when the company had nothing in theatres then. */
  moved: number | null;
}
/**
 * Every company with a film in theatres last week, by what those films took. `made` credits the studio that produced a film and `released` whoever
 * put it into theatres in each territory. Either way each ticket is counted once.
 */
export function standings(s: GameState, by: 'made' | 'released', week = s.week - 1): Standing[] {
  const tally = (at: number) => {
    const rows = new Map<number, { domestic: number; worldwide: number; films: Set<number> }>();
    for (const f of Object.values(s.films)) {
      const list = f.release?.weeks;
      if (!list?.length || list[0]!.week > at || list[list.length - 1]!.week < at) continue;
      const w = list.find((x) => x.week === at);
      if (!w) continue;
      for (let r = 0; r < w.gross.length; r++) {
        const g = w.gross[r]!;
        if (g <= 0) continue;
        const key = by === 'made' ? f.studioId : releasedBy(s, f, r);
        const row = rows.get(key) ?? { domestic: 0, worldwide: 0, films: new Set<number>() };
        if (r === 0) row.domestic += g;
        row.worldwide += g;
        row.films.add(f.id);
        rows.set(key, row);
      }
    }
    return [...rows].sort((a, b) => b[1].worldwide - a[1].worldwide || a[0] - b[0]);
  };
  const before = new Map(tally(week - 1).map(([k], i) => [k, i + 1]));
  return tally(week).map(([k, x], i) => ({ ...companyOf(s, k), domestic: x.domestic, worldwide: x.worldwide, films: x.films.size, rank: i + 1, moved: before.has(k) ? before.get(k)! - i - 1 : null }));
}
export interface OwnWeek { film: Film; no: number; weekend: number | null; worldwide: number; total: number; change: number | null; /** Worldwide the week before, when it took anything. */ before: number | null; screens: number; added: number | null; rank: number; moved: number | null }
/** The player's films in theatres last week, from the weekly record alone. `weekend` is Friday to Sunday in North America. */
export function ownWeek(s: GameState): OwnWeek[] {
  return playing(s).filter((f) => f.studioId === s.playerId).map((f) => {
    const [now, was] = [last(f)!, last(f, 2)];
    const days = f.release!.daily;
    return {
      film: f, no: f.release!.weeks.length, worldwide: sum(now.gross), total: all(f), rank: now.rank, screens: sum(now.screens),
      weekend: now.gross[0] > 0 && days.length >= 7 ? sum(days.slice(-7, -4)) : null,
      change: was && sum(was.gross) > 0 ? sum(now.gross) / sum(was.gross) - 1 : null,
      before: was && sum(was.gross) > 0 ? sum(was.gross) : null,
      added: was ? sum(now.screens) - sum(was.screens) : null,
      moved: was && was.rank > 0 && now.rank > 0 ? was.rank - now.rank : null,
    };
  }).sort((a, b) => b.worldwide - a.worldwide);
}

export interface Recap { week: number; total: number; before: number | null; lines: { text: string; film: Film | null }[] }
/** Last week at the box office, in sentences. Null before anything has opened. */
export function recap(s: GameState): Recap | null {
  const h = s.market.totalHistory;
  const now = h[h.length - 1];
  if (!now || sum(now.gross) <= 0) return null;
  const prev = h.length > 1 && sum(h[h.length - 2]!.gross) > 0 ? sum(h[h.length - 2]!.gross) : null;
  const films = playing(s);
  const dom = [...films].filter((f) => last(f)!.gross[0] > 0).sort((a, b) => last(b)!.gross[0] - last(a)!.gross[0]);
  const lines: Recap['lines'] = [];
  const top = dom[0];
  if (top) lines.push({ film: top, text: `${top.title} led North America with ${usd(last(top)!.gross[0])}${top.release!.weeks.length === 1 ? ' in its first week' : `, its week ${top.release!.weeks.length}`}.` });
  const opened = dom.filter((f) => f.release!.weeks.length === 1 && f !== top);
  for (const f of opened.slice(0, 2)) lines.push({ film: f, text: `${f.title} opened at No. ${dom.indexOf(f) + 1} with ${usd(last(f)!.gross[0])} on ${last(f)!.screens[0].toLocaleString('en-US')} screens.` });
  const held = dom.filter((f) => last(f, 2) && last(f, 2)!.gross[0] > 1e6).map((f) => ({ f, c: last(f)!.gross[0] / last(f, 2)!.gross[0] - 1 })).sort((a, b) => b.c - a.c);
  if (held[0] && held[0].c > -0.4) lines.push({ film: held[0].f, text: held[0].c > 0.5 && last(held[0].f)!.screens[0] > last(held[0].f, 2)!.screens[0] * 1.3 ? `${held[0].f.title} widened to ${last(held[0].f)!.screens[0].toLocaleString('en-US')} screens and took ${usd(last(held[0].f)!.gross[0])}.` : held[0].c > 0 ? `${held[0].f.title} grew ${pct(held[0].c)}, the best hold of the week.` : `${held[0].f.title} held best, down ${pct(held[0].c)}.` });
  const worst = held[held.length - 1];
  if (worst && worst.c < -0.58 && worst !== held[0]) lines.push({ film: worst.f, text: `${worst.f.title} fell hardest, down ${pct(worst.c)}.` });
  const abroad = [...films].sort((a, b) => sum(last(b)!.gross) - last(b)!.gross[0] - (sum(last(a)!.gross) - last(a)!.gross[0]))[0];
  if (abroad && abroad !== top && sum(last(abroad)!.gross) - last(abroad)!.gross[0] > 1e6) lines.push({ film: abroad, text: `${abroad.title} led abroad with ${usd(sum(last(abroad)!.gross) - last(abroad)!.gross[0])}.` });
  // A big film that opens far below its price is news on the day, and so is a small one that theatres fight over.
  for (const f of films) {
    if (lines.length > 7 || f.release!.weeks.length !== 1 || lines.some((l) => l.film === f && f !== top)) continue;
    const cost = reportedBudget(s, f);
    if (cost > 90e6 && sum(last(f)!.gross) < cost * 0.22) lines.push({ film: f, text: `${f.title}, reported to have cost about ${usd(cost)}, opened to only ${usd(sum(last(f)!.gross))} worldwide.` });
  }
  const grown = dom.filter((f) => { const [a, b] = [last(f)!.screens[0], last(f, 2)?.screens[0] ?? 0]; return f.release!.weeks[0]!.screens[0] > 0 && f.release!.weeks[0]!.screens[0] < 900 && a > b * 1.35 && a - b >= 60 && !lines.some((l) => l.film === f); })[0];
  if (grown) lines.push({ film: grown, text: `${grown.title}, which opened on ${grown.release!.weeks[0]!.screens[0].toLocaleString('en-US')} screens, is now on ${last(grown)!.screens[0].toLocaleString('en-US')}.` });
  const moved = s.news.filter((x) => x.week === s.week - 1 && (x.kind === 'dates' || x.kind === 'deal' || x.kind === 'trend') && x.weight >= 2 && x.filmId !== undefined && s.films[x.filmId]).slice(0, 1);
  for (const x of moved) lines.push({ film: s.films[x.filmId!]!, text: x.text });
  for (const f of films) for (const mark of [1e9, 5e8, 1e8]) if (all(f) >= mark && all(f) - sum(last(f)!.gross) < mark) { lines.push({ film: f, text: `${f.title} passed ${usd(mark)} worldwide.` }); break; }
  return { week: s.week - 1, total: sum(now.gross), before: prev, lines };
}

export interface Pick { film: Film; talentId: number | null; word: 'Front runner' | 'Strong chance' | 'In the race' | 'Outside chance' }
export interface Race { category: string; picks: Pick[] }
/** The show whose nominees are named next, and how the trade sees it. Null once they are out, and before enough films have opened. */
export function predictions(s: GameState): { show: 'meridian' | 'laurel'; year: number; races: Race[]; settled: boolean } | null {
  const w = weekOfYear(s.week);
  // The Laurels look back at last year until their nominees are named. After that, both look at this one.
  const show = w < SHOWS.laurel.nominations ? 'laurel' : 'meridian';
  const y = yearIndex(s.week) - (show === 'laurel' ? 1 : 0);
  if (y < 0) return null;
  const films = Object.values(s.films).filter((f) => f.release && f.release.weeks.length > 0 && f.reception && !f.digitalOnly && !f.archival && yearIndex(f.release.week) === y);
  if (films.length < 12) return null;
  const D = SHOWS[show];
  // Reviews, taste and tickets are public. The rest is a columnist's hunch, fixed for the season so it does not jump about.
  const hunch = (id: number, k: number) => noiseN(s.seedNum, id, y, 5200 + k) * 5;
  const base = (f: Film) => f.reception!.critics * 0.55 + (f.reception!.votes ? f.reception!.audience : 6.5) * 2.2 + (D.taste[f.genre] ?? 0) * 1.6 + (['serious', 'inspirational'].includes(f.tone) ? 2 : 0) + (f.franchiseId ? D.franchise : 0) + clamp(Math.log10(Math.max(1e6, all(f)) / 1e6) * 2, 0, 5) * D.seen;
  const top = (list: { film: Film; talentId: number | null; v: number }[]): Pick[] => {
    const seen = new Set<number>();
    const best = list.sort((a, b) => b.v - a.v).filter((x) => { const k = x.talentId ?? x.film.id; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6);
    return best.map((x, i) => ({ film: x.film, talentId: x.talentId, word: i === 0 && best[1] && x.v - best[1].v > 3 ? 'Front runner' : i < 3 ? 'Strong chance' : i < 5 ? 'In the race' : 'Outside chance' }));
  };
  const film = (fits: (f: Film) => boolean, k: number) => top(films.filter(fits).map((f) => ({ film: f, talentId: null, v: base(f) + hunch(f.id, k) })));
  // How a performance was received is printed as a word, so it is read here no more finely than that.
  const word = (p: number) => (p >= 80 ? 80 : p >= 68 ? 70 : p >= 52 ? 56 : p >= 42 ? 46 : 36);
  const cast = (gender: 'f' | 'm', importance: 'lead' | 'supporting', k: number) => top(films.filter((f) => f.genre !== 'documentary' && f.format === 'live').flatMap((f) => f.characters.filter((c) => c.importance === importance && c.actorId !== null && s.talent[c.actorId]?.gender === gender).map((c) => ({ film: f, talentId: c.actorId, v: word(c.perf ?? 50) * 0.6 + base(f) * 0.4 + s.talent[c.actorId!]!.reputation * 0.08 + hunch(c.actorId!, k) }))));
  const feature = (f: Film) => f.genre !== 'documentary';
  const writers = (fits: (f: Film) => boolean, k: number) => top(films.filter((f) => fits(f) && f.script.writerId !== null && s.talent[f.script.writerId]).map((f) => ({ film: f, talentId: f.script.writerId, v: base(f) * 1.1 + s.talent[f.script.writerId!]!.reputation * 0.12 + hunch(f.script.writerId!, k) })));
  const races: Race[] = [
    ...(show === 'laurel' ? [{ category: 'Best Picture', picks: film(feature, 0) }] : [{ category: 'Best Drama', picks: film((f) => feature(f) && f.format === 'live' && !isLight(f), 0) }, { category: 'Best Comedy or Musical', picks: film((f) => feature(f) && f.format === 'live' && isLight(f), 1) }]),
    { category: 'Best Director', picks: top(films.filter((f) => f.directorId !== null).map((f) => ({ film: f, talentId: f.directorId, v: base(f) + s.talent[f.directorId!]!.reputation * 0.12 + hunch(f.directorId!, 2) }))) },
    { category: show === 'laurel' ? 'Best Actress' : 'Leading actresses', picks: cast('f', 'lead', 3) },
    { category: show === 'laurel' ? 'Best Actor' : 'Leading actors', picks: cast('m', 'lead', 4) },
    { category: 'Supporting actresses', picks: cast('f', 'supporting', 7) },
    { category: 'Supporting actors', picks: cast('m', 'supporting', 8) },
    ...(show === 'laurel' ? [{ category: 'Best Original Screenplay', picks: writers((f) => !isAdapted(f), 9) }, { category: 'Best Adapted Screenplay', picks: writers(isAdapted, 10) }] : [{ category: 'Best Screenplay', picks: writers(() => true, 9) }]),
    { category: 'Best Animated Film', picks: film((f) => f.format === 'animation', 5) },
    { category: 'Best Documentary', picks: film((f) => f.genre === 'documentary', 6) },
  ].filter((r) => r.picks.length >= 2);
  return { show, year: calendarYear(s, y * 52), races, settled: show === 'laurel' };
}
