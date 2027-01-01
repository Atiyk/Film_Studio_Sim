import { outWeek, sum } from '../core';
import { showName } from '../systems/awards';
import { firstCredit } from '../systems/feats';
import { partnersOf } from '../systems/partners';
import type { Film, GameState, Talent } from '../types';

/**
 * Where someone is in their career, read from what they have actually done. It describes the past. It is not a rating,
 * it predicts nothing, and no formula in the engine reads it.
 */
export type Phase = 'emerging' | 'breakout' | 'established' | 'commercial' | 'prestige' | 'veteran' | 'resurgence' | 'cooling' | 'working' | 'demand' | 'reinventing';
const PHASE: Record<Phase, string> = { emerging: 'Emerging', breakout: 'Breaking out', established: 'Established', commercial: 'Commercial star', prestige: 'Prestige performer', veteran: 'Veteran', resurgence: 'Comeback', cooling: 'Cooling off', working: 'Working', demand: 'In demand', reinventing: 'Reinventing themselves' };
const OTHER: Partial<Record<Phase, [director: string, writer: string]>> = { commercial: ['Commercial director', 'Writer of hits'], prestige: ['Prestige director', 'Prestige writer'] };
export const phaseLabel = (p: Phase, kind: Talent['kind']) => (kind === 'actor' ? PHASE[p] : (OTHER[p]?.[kind === 'director' ? 0 : 1] ?? PHASE[p]));
export interface CareerPhase {
  phase: Phase;
  label: string;
  why: string;
}
const gross = (f: Film) => sum(f.gross);
const usd = (x: number) => (x >= 1e9 ? `$${(x / 1e9).toFixed(1)}B` : `$${Math.round(x / 1e6)}M`);
const released = (s: GameState, t: Talent) =>
  t.films
    .map((id) => s.films[id])
    .filter((f): f is Film => f !== undefined && f.reception !== null && (f.stage === 'released' || f.stage === 'library'))
    .sort((a, b) => outWeek(a) - outWeek(b));

export function careerPhase(s: GameState, t: Talent): CareerPhase {
  const say = (phase: Phase, why: string): CareerPhase => ({ phase, label: phaseLabel(phase, t.kind), why });
  const films = released(s, t);
  const role = (f: Film) => f.characters.find((c) => c.actorId === t.id)?.importance;
  const main = films.filter((f) => t.kind !== 'actor' || role(f) !== 'minor');
  const recent = main.slice(-4);
  const years = (s.week - t.debut) / 52;
  const rise = t.fame - (t.prev[4] ?? t.fame);
  const last = recent[recent.length - 1];
  const good = (f: Film) => f.reception!.critics >= 72 || gross(f) >= 120e6;
  const poor = (f: Film) => f.reception!.critics < 48 && gross(f) < 40e6;
  const awards = films.flatMap((f) => f.awards.filter((a) => a.talentId === t.id).map((a) => ({ a, f })));
  const won = awards.filter((x) => x.a.won);
  const idle = last ? (s.week - outWeek(last)) / 52 : 0;

  // Comebacks and slow patches need several films to show, so they are claimed rarely.
  if (last && years >= 10 && main.length >= 3 && good(last) && idle < 2.5) {
    const before = main[main.length - 2]!;
    const gap = (outWeek(last) - outWeek(before)) / 52;
    if (gap >= 3.5) return say('resurgence', `${last.title} was a success after ${Math.round(gap)} years away.`);
    if (main.length >= 4 && poor(before) && poor(main[main.length - 3]!)) return say('resurgence', `${last.title} turned things around after two disappointments.`);
  }
  if (recent.length >= 3 && recent.slice(-3).every(poor)) return say('cooling', 'The last three films drew weak reviews and small crowds.');
  if (idle >= 4 && !t.bookings.some((b) => b.end > s.week)) return say('cooling', `Nothing in theatres for ${Math.floor(idle)} years.`);
  if (years <= 9 && last && main.some(good) && (rise >= 9 || (t.fame >= 38 && main.length <= 5))) return say('breakout', `${[...main].filter(good).sort((a, b) => gross(b) - gross(a))[0]!.title} put them on the map.`);
  const turn = t.log.findLast((l) => l.kind === 'reinvention' && s.week - l.week < 52 * 3);
  if (turn && turn.filmId !== undefined && s.films[turn.filmId]) return say('reinventing', `${s.films[turn.filmId]!.title} showed a different side of them.`);
  const ahead = t.bookings.filter((b) => b.end > s.week).length;
  if (ahead >= 2 && last && main.some(good) && t.fame < 70) return say('demand', `${ahead} films lined up after ${last.title}.`);
  const hits = recent.filter((f) => gross(f) >= 150e6 && (t.kind !== 'actor' || role(f) === 'lead'));
  if (hits.length >= 2 && (t.kind === 'writer' || t.fame >= 55)) return say('commercial', `${hits.length} of the last ${recent.length} films passed $150M worldwide.`);
  const win = won[won.length - 1];
  if (win && s.week - outWeek(win.f) < 52 * 8) return say('prestige', `Won ${win.a.category} for ${win.f.title}.`);
  const liked = recent.length >= 3 ? sum(recent.map((f) => f.reception!.critics)) / recent.length : 0;
  if (awards.length >= 2) return say('prestige', `${awards.length} nominations so far.`);
  if (liked >= 76) return say('prestige', `Reviews for the last ${recent.length} films average ${Math.round(liked)}%.`);
  if (years >= 25) return say('veteran', `Working for ${Math.floor(years)} years.`);
  const count = `${main.length} film${main.length === 1 ? '' : 's'}`;
  if (main.length >= 6) return say('established', `${count} in this record.`);
  if (t.fame >= 48) return say('established', 'A name most audiences know.');
  if (t.reputation >= 62) return say('established', 'Well regarded in the business.');
  if (years <= 8) return say('emerging', main.length ? `${count} so far.` : 'Still waiting for a first credit.');
  return say('working', main.length ? `${count} in this record.` : 'No films in this record yet.');
}

export interface Highlight {
  text: string;
  film: Film | null;
  other: number | null;
}
/** The few facts worth knowing about someone. Nothing is made up for people whose best work came before Year 1. */
export function highlights(s: GameState, t: Talent): Highlight[] {
  const films = released(s, t);
  const out: Highlight[] = [];
  const top = [...films].sort((a, b) => gross(b) - gross(a))[0];
  if (top && gross(top) >= 1e6) out.push({ text: `Biggest film: ${top.title}, ${usd(gross(top))} worldwide`, film: top, other: null });
  const best = [...films].sort((a, b) => b.reception!.critics - a.reception!.critics)[0];
  if (best && best !== top && best.reception!.critics >= 60) out.push({ text: `Best reviewed: ${best.title}, ${best.reception!.critics}%`, film: best, other: null });
  const win = films.flatMap((f) => f.awards.filter((a) => a.talentId === t.id && a.won).map((a) => ({ f, a }))).at(-1);
  if (win) out.push({ text: `${showName(win.a.show)}: won ${win.a.category}`, film: win.f, other: null });
  const start = firstCredit(s, t);
  if (start) out.push({ text: start.replace(/\.$/, ''), film: s.films[s.found[t.id]!.filmId] ?? null, other: null });
  const mate = partnersOf(s, t.id).find((p) => s.talent[p.id]);
  if (mate) out.push({ text: `Regular team with ${s.talent[mate.id]!.name}, ${mate.films} films together`, film: null, other: mate.id });
  return out;
}
