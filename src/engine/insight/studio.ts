import { screensOf } from '../systems/screens';
import { GENRES } from '../config/genres';
import { CHAINS } from '../config/regions';
import { chainId, isOut, relOf, sum } from '../core';
import { showName } from '../systems/awards';
import type { Film, GameState, Relation, Studio } from '../types';

const mine = (s: GameState) => Object.values(s.films).filter((f) => f.studioId === s.playerId);
/** The genre a studio is most associated with, once the public has formed a view. */
export function knownFor(st: Studio): string | null {
  const i = st.identity.genre.reduce((a, x, k) => (x > (st.identity.genre[a] ?? 0) ? k : a), 0);
  return (st.identity.genre[i] ?? 0) >= 0.08 ? GENRES[i]! : null;
}
/**
 * How people who have dealt with the studio rate it. Null until anyone has: talent after a first finished shoot,
 * partners after a first release or sale. The simulation treats an unknown studio as neutral.
 */
export function regard(s: GameState): { talent: number | null; reliability: number | null } {
  const st = s.studios[s.playerId]!;
  const films = mine(s);
  const wrapped = ['post', 'finished', 'scheduled', 'released', 'library', 'shelved'];
  const shot = films.some((f) => wrapped.includes(f.stage) || (f.stage === 'abandoned' && f.costs.talent > 0));
  const dealt = films.some((f) => isOut(f) || f.digitalOnly || f.deals.length > 0);
  return { talent: shot ? st.talentStanding : null, reliability: dealt ? st.reliability : null };
}

export interface Tie {
  key: number;
  name: string;
  kind: 'distributor' | 'circuit';
  studioId: number | null;
  /** Null before the two have done anything together. */
  tie: Relation | null;
  note: string;
}
/** Everyone the studio does business with, apart from talent. */
export function businessTies(s: GameState): Tie[] {
  const me = s.playerId;
  const films = mine(s);
  const out: Tie[] = [];
  for (const d of Object.values(s.distributors)) {
    if (d.studioId === me) continue;
    const deals = sum(films.map((f) => f.deals.filter((x) => x.distributorId === d.id).length));
    const r = relOf(s, d.id, me);
    const known = r !== undefined && (deals > 0 || Math.abs(r.v) >= 1);
    out.push({ key: d.id, name: d.name, kind: 'distributor', studioId: d.studioId, tie: known ? r : null, note: deals ? `${deals} film${deals > 1 ? 's' : ''} together` : 'No films together' });
  }
  CHAINS.forEach((c, i) => {
    const r = relOf(s, chainId(i), me);
    out.push({ key: chainId(i), name: c.name, kind: 'circuit', studioId: null, tie: r !== undefined && Math.abs(r.v) >= 1 ? r : null, note: `${screensOf(s, i).toLocaleString('en-US')} screens${c.specialty >= 0.5 ? ', likes smaller films' : ''}` });
  });
  return out.sort((a, b) => Number(b.tie !== null) - Number(a.tie !== null) || (b.tie?.v ?? 0) - (a.tie?.v ?? 0));
}

export interface Milestone {
  week: number;
  text: string;
  filmId?: number;
  talentId?: number;
}
const LINES = [10e6, 50e6, 100e6, 250e6, 500e6, 1e9];
/** Firsts and turning points, worked out from the films themselves. Newest first. */
export function milestones(s: GameState): Milestone[] {
  const films = mine(s).filter((f) => f.release && f.release.weeks.length > 0 && !f.archival);
  const out: Milestone[] = [{ week: s.playerStart, text: `${s.studios[s.playerId]!.name} opens its doors.` }];
  /** The earliest film to reach something, from the week each one did. */
  const earliest = (when: (f: Film) => number | null, text: (f: Film) => string) => {
    let film: Film | null = null;
    let week = Infinity;
    for (const f of films) {
      const w = when(f);
      if (w !== null && w < week) {
        week = w;
        film = f;
      }
    }
    if (film) out.push({ week, text: text(film), filmId: film.id });
  };
  earliest((f) => f.release!.weeks[0]!.week, (f) => `First release: ${f.title}.`);
  earliest((f) => f.release!.weeks.find((w) => w.rank === 1)?.week ?? null, (f) => `First number one: ${f.title}.`);
  for (const mark of LINES) {
    const label = mark >= 1e9 ? '$1 billion' : `$${mark / 1e6} million`;
    earliest((f) => {
      let total = 0;
      for (const w of f.release!.weeks) {
        total += sum(w.gross);
        if (total >= mark) return w.week;
      }
      return null;
    }, (f) => `${f.title} passes ${label} worldwide.`);
  }
  earliest((f) => ((f.reception?.critics ?? 0) >= 90 ? f.release!.week : null), (f) => `${f.title} is approved by ${f.reception!.critics}% of critics.`);
  for (const a of s.awards) {
    const won = a.categories.find((c) => {
      const n = c.nominees[c.winner];
      return n !== undefined && s.films[n.filmId]?.studioId === s.playerId;
    });
    if (!won) continue;
    const film = s.films[won.nominees[won.winner]!.filmId]!;
    out.push({ week: a.week, text: `First award: ${won.name} at ${showName(a.show)}, for ${film.title}.`, filmId: film.id });
    break;
  }
  const series = Object.values(s.franchises).filter((x) => x.ownerId === s.playerId).sort((a, b) => a.created - b.created)[0];
  if (series) out.push({ week: series.created, text: `First franchise: ${series.name}.` });
  // The rest were written down in the week they happened. The ones worked out above are left out, so nothing is told twice.
  for (const x of s.feats ?? []) if (!x.old && /^(profit|record|series|entry|prize|best|opening|liked|praised|origin|chapter|three|laurel|star|team)/.test(x.key)) out.push({ week: x.week, text: x.text, ...(x.filmId !== null ? { filmId: x.filmId } : {}), ...(x.talentId !== null ? { talentId: x.talentId } : {}) });
  return out.sort((a, b) => b.week - a.week);
}
