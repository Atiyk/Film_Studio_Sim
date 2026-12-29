/** What a film inherits from the series it belongs to. Leaf functions, so marketing, reception and the screens all read the same facts. */
import { BAL } from '../config/balance';
import { activeFilms, isPublic } from '../core';
import { clamp } from '../rng';
import type { Film, Franchise, FranchiseCharacter, GameState } from '../types';

/** Someone the audience is attached to, 0..1. It comes from how the part was played and how often, never from how famous the actor is. */
export const attachment = (c: FranchiseCharacter) => clamp((c.popularity - 35) / 45, 0, 1);
const current = (fr: Franchise, f: Pick<Film, 'generation'>) => fr.characters.filter((c) => c.generation === f.generation);
const origin = (fr: Franchise, id: number | null) => (id === null ? undefined : fr.characters.find((c) => c.id === id));

/**
 * How much of the series' name carries over. A direct chapter gets all of it. A side story gets what its own lead has earned, so a loved
 * character can carry one and a stranger cannot. A new start keeps the memory, at a discount.
 */
export function inherits(f: Pick<Film, 'mode' | 'characters'>, fr: Franchise): number {
  if (f.mode === 'reboot') return 0.62;
  if (f.mode === 'standalone') return 0.55;
  if (f.mode !== 'spinoff') return 1;
  const lead = f.characters.filter((c) => c.importance === 'lead').map((c) => ({ c, o: origin(fr, c.originId) })).sort((a, b) => (b.o?.popularity ?? 0) - (a.o?.popularity ?? 0))[0];
  if (!lead?.o) return 0.3;
  return 0.34 + attachment(lead.o) * 0.36 + (lead.o.actorId !== null && lead.o.actorId === lead.c.actorId ? 0.1 : 0);
}
export interface Continuity {
  /** Loved parts played by the person who made them, and ones that are not. */
  back: { name: string; actorId: number; weight: number }[];
  lost: { name: string; actorId: number; weight: number; dropped: boolean }[];
}
/** Who is back and who is missing among the characters people care about. Minor parts and finished stories do not count. */
export function continuity(s: GameState, f: Film, fr: Franchise): Continuity {
  const out: Continuity = { back: [], lost: [] };
  if (f.mode === 'reboot') {
    // A familiar face in a new start is a pleasure and never an obligation.
    for (const c of f.characters) {
      const o = origin(fr, c.originId);
      if (o && c.actorId !== null && o.actorId === c.actorId && attachment(o) > 0) out.back.push({ name: o.name, actorId: c.actorId, weight: attachment(o) * 0.35 });
    }
    return out;
  }
  const seen = new Set<number>();
  // A story that has ended owes nobody its old cast, and people get used to someone they love having stopped work.
  const ease = (id: number) => (fr.concluded ? 0.5 : 1) * (s.talent[id]!.retired !== null ? 0.35 : 1);
  for (const c of f.characters) {
    const o = origin(fr, c.originId);
    if (!o) continue;
    seen.add(o.id);
    const w = attachment(o) * (c.importance === 'lead' ? 1 : c.importance === 'supporting' ? 0.45 : 0.1);
    if (w <= 0 || o.actorId === null) continue;
    if (o.actorId === c.actorId) out.back.push({ name: o.name, actorId: o.actorId, weight: w });
    else if (c.actorId !== null) out.lost.push({ name: o.name, actorId: o.actorId, weight: w * ease(o.actorId), dropped: false });
  }
  // Leaving out a character the story is about is noticed too, unless that story ended or the film never promised them.
  // A chapter that hands the lead to somebody new is telling a new story, so fewer people expect the old faces.
  const handed = !f.characters.some((c) => c.importance === 'lead' && c.originId !== null);
  if (f.mode === 'sequel' || f.mode === 'finale')
    for (const o of current(fr, f)) if (!seen.has(o.id) && o.status !== 'dead' && o.actorId !== null && o.popularity >= 58) out.lost.push({ name: o.name, actorId: o.actorId, weight: attachment(o) * (handed ? 0.25 : 0.5) * ease(o.actorId), dropped: true });
  return out;
}
export function continuityPull(s: GameState, f: Film, fr: Franchise): number {
  const k = continuity(s, f, fr);
  const F = BAL.franchise;
  // The first loved face that goes hurts most. By the third, people have already made up their minds.
  const add = (xs: { weight: number }[]) => 1.4 * (1 - Math.exp(-xs.reduce((a, x) => a + x.weight, 0) / 1.4));
  // Nobody misses the cast of a series nobody loved.
  return (add(k.back) * F.back - add(k.lost) * F.lost) * clamp(0.25 + fr.popularity / 90, 0, 1);
}
/** What belonging to a series adds to how much people want to see a film, in log-odds. */
export function seriesPull(s: GameState, f: Film, fr: Franchise, r: number): number {
  const H = BAL.franchise.hunger;
  const side = f.mode === 'spinoff' || f.mode === 'standalone';
  return (((fr.popularity / 100) * fr.regional[r]!) / 100) * 1.35 * inherits(f, fr) + (fr.loyalty / 100) * BAL.franchise.loyal * inherits(f, fr) + (fr.hype / 100) * 0.35 - (fr.fatigue / 100) * 1.05 * (side ? 0.8 : 1) + ((fr.hunger - H.usual) / 100) * H.pull * (side ? 0.75 : 1) + continuityPull(s, f, fr);
}
/** Films of a series under way or waiting to open, from the moment they exist. */
export const inTheWorks = (s: GameState, fr: Franchise): Film[] => activeFilms(s).filter((f) => f.franchiseId === fr.id && f.stage !== 'released');

/** The one thing worth saying about where a series stands with its audience. */
export function seriesStatus(s: GameState, fr: Franchise): { word: string; note: string; tone: 'good' | 'mid' | 'bad' } {
  const years = (s.week - fr.lastRelease) / 52;
  const coming = activeFilms(s).some((f) => f.franchiseId === fr.id && f.stage !== 'released' && isPublic(f));
  if (fr.fatigue > 58) return { word: 'Worn out', note: 'Recent chapters came too fast or let people down.', tone: 'bad' };
  if (years >= BAL.franchise.rebootYears && !coming) return { word: 'Dormant', note: fr.popularity > 40 ? 'Quiet for years, and still remembered.' : 'Quiet for years, and mostly forgotten.', tone: 'mid' };
  if (fr.hunger < 45) return { word: 'Audience may be saturated', note: 'The last one is still fresh. Time will help.', tone: 'bad' };
  if (fr.hunger > 66 && fr.popularity > 50) return { word: 'Strong anticipation', note: 'People are ready for another one.', tone: 'good' };
  return { word: 'Steady interest', note: 'Neither starved nor tired of it.', tone: 'mid' };
}
