import { BAL } from '../config/balance';
import { filmProfit, news, sum } from '../core';
import type { Film, GameState, Legacy } from '../types';
import { yearlyLicence } from './results';
import { reportedBudget } from '../insight/market';

/**
 * What a film became, decided well after its run from what really happened to it. Most films get nothing. A word given is kept with the figures it was
 * given for and the week it was given, is never taken back, and changes nothing about the film, its money or the people who made it.
 *
 * There is no word for a film critics came round to, because critics in this world do not go back to old films.
 */
/** How long after the last theatre a film waits before anybody calls it a favorite, in weeks. */
export const SETTLED = 26;
const TOP = { share: 0.03, sample: 30, tickets: 3e6, weeks: 10 };
const BREAK = { times: 3, least: 25e6, budget: 5, fresh: 10, freshLeast: 50e6 };
const CULT = { years: BAL.ancillary.years + 1, tickets: 4e6, fans: 3.8, audience: 7.5 };
const gross = (f: Film) => sum(f.gross);
const ended = (f: Film) => f.stage === 'library' && !f.archival && !!f.release?.weeks.length && !!f.reception?.votes;
const endedAt = (f: Film) => f.release!.weeks.at(-1)!.week;

/** Everything a film has earned by now and was not already given. */
function earned(s: GameState, f: Film, all: Film[]): Omit<Legacy, 'week'>[] {
  const out: Omit<Legacy, 'week'>[] = [];
  const has = (k: Legacy['kind']) => f.legacy?.some((x) => x.kind === k);
  const r = f.reception!;
  const since = s.week - endedAt(f);
  if (!has('favorite') && since >= SETTLED && since < SETTLED + 52 && f.tickets >= TOP.tickets && f.release!.weeks.length >= TOP.weeks) {
    // Against everything that opened in the year before it and the half year after.
    const near = all.filter((x) => Math.abs(x.release!.week - f.release!.week) <= 52);
    if (near.length >= TOP.sample && near.filter((x) => x.reception!.audience > r.audience).length < near.length * TOP.share) out.push({ kind: 'favorite', a: r.audience, b: f.tickets, filmId: null });
  }
  if (!has('breakthrough')) {
    const before = all.filter((x) => x.studioId === f.studioId && x.id !== f.id && x.release!.week < f.release!.week);
    const best = before.sort((a, b) => gross(b) - gross(a))[0];
    const big = gross(f) > reportedBudget(s, f) * BREAK.budget && (f.studioId !== s.playerId || filmProfit(f) > 0);
    if (big && since < 52 && best && before.length >= 2 && gross(f) >= Math.max(BREAK.least, gross(best) * BREAK.times)) out.push({ kind: 'breakthrough', a: Math.round(gross(f)), b: Math.round(gross(best)), filmId: best.id });
    else if (big && since < 52 && s.studios[f.studioId]!.isPlayer && before.length < 2 && gross(f) >= Math.max(BREAK.freshLeast, reportedBudget(s, f) * BREAK.fresh)) out.push({ kind: 'breakthrough', a: Math.round(gross(f)), b: 0, filmId: null });
  }
  if (!has('awards')) {
    const won = f.awards.filter((a) => a.won);
    if (won.length >= 5 || (won.length >= 3 && won.some((a) => a.category === 'Best Picture'))) out.push({ kind: 'awards', a: won.length, b: f.awards.length, filmId: null });
  }
  if (!has('cult') && f.library && !f.library.sold && s.week - f.library.start >= CULT.years * 52 && f.tickets < CULT.tickets && r.fans >= CULT.fans && r.audience >= CULT.audience && yearlyLicence(f) > 0) out.push({ kind: 'cult', a: f.tickets, b: Math.floor((s.week - f.library.start) / 52), filmId: null });
  return out;
}
/** The chapter everybody else in its series is measured against, once at least one more has come and gone without beating it. */
function defining(s: GameState, all: Film[]): { film: Film; x: Omit<Legacy, 'week'> }[] {
  const ok = new Set(all.map((f) => f.id));
  return Object.values(s.franchises).flatMap((fr) => {
    const films = fr.films.filter((id) => ok.has(id)).map((id) => s.films[id]!).sort((a, b) => a.release!.week - b.release!.week);
    if (films.length < 3 || films.some((f) => f.legacy?.some((x) => x.kind === 'defining'))) return [];
    const top = films.slice().sort((a, b) => gross(b) - gross(a))[0]!;
    if (top === films.at(-1) || films.some((f) => f.reception!.audience > top.reception!.audience) || top.reception!.audience < 7) return [];
    return [{ film: top, x: { kind: 'defining' as const, a: Math.round(gross(top)), b: films.length, filmId: null } }];
  });
}
export const LEGACY: Record<Legacy['kind'], string> = { favorite: 'Audience favorite', cult: 'Cult classic', breakthrough: 'Commercial breakthrough', awards: 'Awards landmark', defining: 'The film that defined its series' };
/** Every four weeks. Old saves are read the same way, from the same records, and what is long past is written down without news. */
export function stepLegacy(s: GameState): void {
  if (s.week % 4 !== 2) return;
  const all = Object.values(s.films).filter(ended);
  const give = (f: Film, x: Omit<Legacy, 'week'>) => {
    (f.legacy ??= []).push({ ...x, week: s.week });
    if (f.studioId !== s.playerId || (x.kind !== 'cult' && s.week - endedAt(f) > 104)) return;
    const studio = s.studios[f.studioId]!.name;
    const text: Record<Legacy['kind'], string> = {
      favorite: `${f.title} has become an audience favorite. Few films of its time are liked as much.`,
      cult: `${f.title} sold few tickets in its day, and people are still asking for it ${x.b} years on.`,
      breakthrough: `${f.title} goes down as the film that changed how big ${studio} could be.`,
      awards: `${f.title} has now won ${x.a} awards, more than most films ever do.`,
      defining: `${f.title} is the film the rest of its series is measured against.`,
    };
    news(s, { kind: 'record', text: text[x.kind], filmId: f.id, studioId: f.studioId, weight: 2 });
  };
  for (const f of all) for (const x of earned(s, f, all)) give(f, x);
  for (const { film, x } of defining(s, all)) give(film, x);
}
