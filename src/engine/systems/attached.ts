import type { Rng } from '../rng';
import { clamp } from '../rng';
import type { Attachment, Film, GameState, Property, Studio, Talent } from '../types';
import { isFree, marketRate, nice, roleFit, shootWindow, sign } from './casting';
import { genreIdx, productionNeeds } from './filmmath';

/**
 * A script can come with people who want to make it. They are real, with careers and calendars of their own, and three different things are never
 * confused: interest is only interest, a condition has to be met before it means anything, and only a contract is a contract.
 */
export function attach(s: GameState, rng: Rng, p: Property, me: Studio): void {
  if (p.kind === 'remake' || p.franchiseId !== null || !rng.chance(0.22 + clamp(me.prestige, 0, 70) / 320)) return;
  const g = genreIdx(p.genre);
  const free = [s.week + 12, s.week + 34] as const;
  const lead = p.characters?.find((c) => c.importance === 'lead');
  const role: Attachment['role'] = !lead || rng.chance(0.55) ? 'director' : 'lead';
  // Who would chase this script: people it suits, at a level that studios of this standing hear from.
  const reach = 34 + (me.prestige + me.commercial) * 0.3;
  const pool = Object.values(s.talent).filter((t) => t.kind === (role === 'director' ? 'director' : 'actor') && t.pref[g]! > 0.05 && t.fame < reach + 18 && isFree(t, free[0], free[1]) && !already(s, t.id) && (role === 'director' || roleFit(s, t, lead!, { genre: p.genre, genre2: p.genre2, format: 'live' }) > 52));
  if (!pool.length) return;
  const t = rng.weighted(pool, (x) => Math.exp(x.pref[g]! * 1.4 + (x.prof[g]! - 55) / 22 + x.fame / 60));
  const status = rng.weighted(['interested', 'conditional', 'signed'] as const, (x) => ({ interested: 5, conditional: 3.5, signed: p.kind === 'screenplay' || p.kind === 'turnaround' ? 1.5 : 0 })[x]);
  const need = productionNeeds({ genre: p.genre, genre2: p.genre2, theme: p.theme, theme2: p.theme2, format: 'live', scope: p.scope, characters: p.characters ?? [], runtime: 110 });
  p.attached.push({ talentId: t.id, role, status, budget: status === 'conditional' ? nice((need.physical + need.post) * rng.range(0.9, 1.35)) : null, fee: status === 'signed' ? nice(marketRate(t) * rng.range(0.95, 1.15)) : 0, until: s.week + rng.int(20, 44) });
}
const already = (s: GameState, id: number) => s.propertyOffers.some((o) => o.status === 'open' && s.properties[o.propertyId]?.attached.some((a) => a.talentId === id));

/** Whether an attachment still means anything today. */
export function standing(s: GameState, a: Attachment, window: [number, number] = [s.week + 8, s.week + 20]): 'in' | 'busy' | 'gone' {
  const t = s.talent[a.talentId];
  return !t || t.retired !== null || s.week > a.until ? 'gone' : isFree(t, ...window) ? 'in' : 'busy';
}
/** What a condition still lacks, in dollars. Zero when it is met or there is none. */
export const shortOf = (f: Pick<Film, 'budget'>, a: Attachment): number => (a.budget === null ? 0 : Math.max(0, a.budget - f.budget.physical - f.budget.post));
/** What coming with the script is worth when the person is asked to sign, in points of interest. */
export function attachedPull(s: GameState, f: Film, t: Talent): { x: number; short: number } {
  const a = f.attached.find((x) => x.talentId === t.id);
  if (!a || standing(s, a, shootWindow(f)) !== 'in') return { x: 0, short: 0 };
  const short = shortOf(f, a);
  // Somebody who said yes to an idea is a little easier to sign for the film it became. Somebody who brought the script is a good deal easier.
  return { x: short > 0 ? -8 : a.status === 'conditional' ? 20 : a.asked ? 5 : 14, short };
}

/** Puts signed people on the film a script has become. Whoever cannot make the dates is not on it, and nothing is paid for them. Returns who that was. */
export function honour(s: GameState, f: Film, p: Property): Talent[] {
  const lost: Talent[] = [];
  f.attached = p.attached.filter((a) => a.status !== 'signed').map((a) => ({ ...a }));
  for (const a of p.attached) {
    if (a.status !== 'signed') continue;
    const t = s.talent[a.talentId];
    if (!t || t.retired !== null) continue;
    const role = a.role === 'lead' ? f.characters.find((c) => c.importance === 'lead' && c.actorId === null) : null;
    if ((a.role === 'lead' && !role) || (a.role === 'director' && f.directorId !== null) || !isFree(t, ...shootWindow(f))) {
      lost.push(t);
      continue;
    }
    sign(s, f, t, role ?? null, a.fee);
  }
  return lost;
}
