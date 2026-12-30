import { book, bumpRel, news, newId, relOf, relValue, rngFor } from '../core';
import { clamp, type Rng } from '../rng';
import type { Agreement, Character, Film, GameState, Studio, Talent } from '../types';
import { marketRate, nice } from './casting';
import { livingTalent, logTalent } from './talent';
import { ask } from './production';

export type PactKind = Agreement['kind'];
export const PACT_DEFS: Record<PactKind, { label: string; note: string; years: number; bar: number; rate: number }> = {
  firstlook: { label: 'First look', note: 'They bring you their projects first and lean your way. They can still work elsewhere.', years: 2, bar: 40, rate: 0.94 },
  multi: { label: 'Multi-picture', note: 'A fixed number of films at prices agreed today, raises included. Films you never make cost a penalty.', years: 5, bar: 44, rate: 0.88 },
  exclusive: { label: 'Exclusive', note: 'They work only for you. You pay for their time whether you use it or not.', years: 2, bar: 54, rate: 0.82 },
};
export const pactOf = (s: GameState, t: Talent): Agreement | null => (t.pact === null ? null : (s.agreements[t.pact] ?? null));
/** Someone else's exclusive contract. Checked before every approach, by every studio. */
export const heldElsewhere = (s: GameState, t: Talent, studioId: number): boolean => {
  const p = pactOf(s, t);
  return p !== null && p.kind === 'exclusive' && p.studioId !== studioId;
};
/** How an agreement tilts someone toward or away from a studio. */
export const pactPull = (s: GameState, t: Talent, studioId: number): number => {
  const p = pactOf(s, t);
  if (!p) return 0;
  return p.studioId === studioId ? (p.kind === 'firstlook' ? 9 : 14) : p.kind === 'firstlook' ? -7 : -4;
};
export const pactRate = (s: GameState, t: Talent, studioId: number): number => {
  const p = pactOf(s, t);
  return p && p.studioId === studioId && p.kind !== 'multi' ? p.rate : 1;
};
/** Whether a multi-picture deal still has a film to give to this one. Films promised to a series only count there, and a named part only in that part. */
const covers = (p: Agreement, f: Film, c?: Pick<Character, 'originId'> | null) => p.kind === 'multi' && p.studioId === f.studioId && (p.used.includes(f.id) || p.used.length < p.films) && (p.franchiseId === null || p.franchiseId === f.franchiseId || p.franchiseId === f.crossId) && (p.role === null || !c || c.originId === p.role);
/** The fee a multi-picture deal fixes for this film, or null when no deal covers it. */
export function pactFee(s: GameState, t: Talent, f: Film, role: number, c?: Pick<Character, 'originId'> | null): number | null {
  const p = pactOf(s, t);
  if (!p || !covers(p, f, c)) return null;
  const n = p.used.includes(f.id) ? p.used.indexOf(f.id) : p.used.length;
  return p.base * (1 + p.raise) ** n * role;
}

export interface PactTerms {
  kind: PactKind;
  years: number;
  films: number;
  signing: number;
  retainer: number;
  rate: number;
  penalty: number;
  base: number;
  raise: number;
  backend: number;
  franchiseId: number | null;
  role: number | null;
  /** Everything it costs if nothing is ever made. */
  floor: number;
  /** Everything it costs if every film is made, before profit shares. */
  full: number;
}
export interface PactExtras {
  /** Raise for each further film, 0 to 0.5. */
  raise?: number;
  /** Share of the studio's profit on each film, 0 to 0.1. */
  backend?: number;
  franchiseId?: number | null;
  /** Id of the series character they are signed to play. */
  role?: number | null;
  /** How long the studio has to use the films, 3 to 6 years. */
  years?: number;
}
/** `sweeten`: 1 to 1.5, how far above the usual price the studio is willing to go. */
export function pactTerms(t: Talent, kind: PactKind, films: number, sweeten = 1, x: PactExtras = {}): PactTerms {
  const base = marketRate(t) * (t.traits.includes('mercenary') ? 1.15 : 1) * sweeten;
  const d = PACT_DEFS[kind];
  const n = kind === 'multi' ? clamp(Math.round(films), x.franchiseId != null ? 1 : 2, 4) : 0;
  // Keeping someone waiting longer costs more.
  const years = kind === 'multi' ? clamp(Math.round(x.years ?? d.years), 3, 6) : d.years;
  const signing = nice(base * (kind === 'multi' ? 0.07 * n * (years / d.years) : kind === 'exclusive' ? 0.1 : 0.04));
  const retainer = kind === 'multi' ? 0 : nice(base * (kind === 'exclusive' ? 0.034 : 0.007));
  const penalty = kind === 'multi' ? nice(base * 0.25) : 0;
  const raise = kind === 'multi' ? clamp(x.raise ?? 0.15, 0, 0.5) : 0;
  const backend = kind === 'multi' ? clamp(x.backend ?? 0, 0, 0.1) : 0;
  const fee = kind === 'multi' ? nice(base * d.rate) : 0;
  let fees = 0;
  for (let i = 0; i < n; i++) fees += fee * (1 + raise) ** i;
  return { kind, years, films: n, signing, retainer, rate: d.rate, penalty, base: fee, raise, backend, franchiseId: kind === 'multi' ? (x.franchiseId ?? null) : null, role: kind === 'multi' && t.kind === 'actor' && x.franchiseId != null ? (x.role ?? null) : null, floor: signing + retainer * 13 * years + penalty * n, full: Math.round(signing + retainer * 13 * years + fees) };
}
export function pactInterest(s: GameState, t: Talent, studio: Studio, kind: PactKind, sweeten = 1, x: PactExtras = {}): { score: number; willing: boolean; reasons: { good: boolean; text: string }[] } {
  const reasons: { good: boolean; text: string }[] = [];
  const add = (x: number, up: string, down: string) => {
    if (Math.abs(x) >= 3) reasons.push({ good: x > 0, text: x > 0 ? up : down });
    return x;
  };
  const together = relOf(s, t.id, studio.id)?.n ?? 0;
  const stature = t.kind === 'writer' ? t.reputation * 0.8 : t.fame * 0.6 + t.reputation * 0.35;
  let score = 44;
  if (kind === 'multi') {
    score += add(((x.raise ?? 0.15) - 0.15) * 40, 'The raises are good', 'The raises are thin for someone on the way up');
    score += add((x.backend ?? 0) * (70 + studio.commercial), 'They would share in the profit', '');
    const fr = x.franchiseId != null ? s.franchises[x.franchiseId] : undefined;
    if (fr) score += add((fr.popularity - 45) * 0.2 + (fr.characters.some((c) => c.actorId === t.id) ? 5 : 0), `${fr.name} is a franchise people want to be in`, `They are wary of being tied to ${fr.name}`);
    // Rising people know that today's price will look cheap.
    if (t.form > 0.35) score += add(-t.form * 6, '', 'Their career is moving fast and they expect to be worth more');
  }
  score += add(studio.prestige * 0.34 + studio.commercial * 0.32 - stature * 0.72, 'Your studio is a step up for them', 'They have bigger options than your studio');
  score += add(relValue(s, t.id, studio.id) * 0.5, 'They like working with you', 'There is bad blood');
  score += add(Math.min(3, together) * 5 - (kind === 'exclusive' ? 6 : 0), 'You have made films together', 'You have not worked together');
  score += add((studio.talentStanding - 50) * 0.25, 'Your studio treats people well', 'Your studio has a poor name among talent');
  score += add((sweeten - 1) * 22, 'The money is generous', '');
  if (t.traits.includes('loyal')) score += add(6, 'They value long partnerships', '');
  if (kind === 'exclusive' && (t.traits.includes('ambitious') || t.traits.includes('creative'))) score += add(-7, '', 'They want to stay free to choose');
  if (kind === 'exclusive' && t.films.length === 0 && t.fame < 12) score += add(6, 'They would welcome steady work', '');
  return { score, willing: score >= PACT_DEFS[kind].bar, reasons };
}
export function signPact(s: GameState, studio: Studio, t: Talent, terms: PactTerms): Agreement {
  const a: Agreement = { id: newId(s), studioId: studio.id, talentId: t.id, kind: terms.kind, start: s.week, end: s.week + terms.years * 52, retainer: terms.retainer, signing: terms.signing, films: terms.films, used: [], rate: terms.rate, penalty: terms.penalty, base: terms.base, raise: terms.raise, backend: terms.backend, franchiseId: terms.franchiseId, role: terms.role, status: 'active', warned: false };
  s.agreements[a.id] = a;
  t.pact = a.id;
  book(s, studio, -terms.signing, `Agreement with ${t.name}`, 'talent');
  bumpRel(s, t.id, studio.id, 6);
  logTalent(s, t, `Signed ${terms.kind === 'multi' ? `a ${terms.films}-picture deal` : terms.kind === 'exclusive' ? 'an exclusive contract' : 'a first-look deal'} with ${studio.name}.`);
  if (t.fame > 50 || studio.isPlayer) news(s, { kind: 'deal', text: `${t.name} signs ${terms.kind === 'multi' ? `a ${terms.films}-picture deal` : terms.kind === 'exclusive' ? 'exclusively' : 'a first-look deal'} with ${studio.name}.`, talentId: t.id, studioId: studio.id, weight: t.fame > 70 ? 2 : 1 });
  return a;
}
/** Marks a film against the agreement that covers it. Called when someone signs on. */
export function usePact(s: GameState, t: Talent, studioId: number, filmId: number): void {
  const p = pactOf(s, t);
  if (!p || p.studioId !== studioId || p.used.includes(filmId)) return;
  const f = s.films[filmId]!;
  if (p.kind === 'multi' && !covers(p, f, f.characters.find((c) => c.actorId === t.id))) return;
  p.used.push(filmId);
}
export function dropPactUse(s: GameState, t: Talent, filmId: number): void {
  const p = pactOf(s, t);
  if (p) p.used = p.used.filter((x) => x !== filmId);
}
export const pactPenalty = (a: Agreement) => (a.kind === 'multi' ? Math.max(0, a.films - a.used.length) * a.penalty : 0);
export function endPact(s: GameState, a: Agreement, early = false): void {
  const t = s.talent[a.talentId];
  const st = s.studios[a.studioId]!;
  const due = pactPenalty(a) + (early && a.kind !== 'multi' ? a.retainer * Math.min(6, Math.ceil((a.end - s.week) / 4)) : 0);
  if (due > 0) book(s, st, -due, `Agreement with ${t?.name ?? 'talent'} ended`, 'talent');
  if (t) {
    if (t.pact === a.id) t.pact = null;
    if (due > 0) bumpRel(s, t.id, st.id, -8);
  }
  a.status = 'ended';
  delete s.agreements[a.id];
}

export function stepAgreements(s: GameState): void {
  for (const a of Object.values(s.agreements)) {
    const t = s.talent[a.talentId];
    const st = s.studios[a.studioId]!;
    if (!t || t.retired !== null || st.closed !== null) {
      if (t) t.pact = null;
      delete s.agreements[a.id];
      continue;
    }
    if (a.retainer && s.week > a.start && (s.week - a.start) % 4 === 0) book(s, st, -a.retainer, 'Talent retainers', 'talent');
    // People who are paid to wait still mind waiting.
    const last = Math.max(a.start, ...t.bookings.filter((b) => s.films[b.filmId]?.studioId === a.studioId).map((b) => b.end));
    const idle = s.week - last;
    if (idle >= 52 && idle % 13 === 0) {
      bumpRel(s, t.id, st.id, a.kind === 'exclusive' ? -7 : -4);
      if (st.isPlayer && idle === 52) news(s, { kind: 'career', text: `${t.name} has gone a year without work from ${st.name} and is losing patience.`, talentId: t.id, studioId: st.id, weight: 2 });
    }
    if (st.isPlayer && !a.warned && a.end - s.week <= 8) {
      a.warned = true;
      const next = pactTerms(t, a.kind, a.films || 2, 1, a);
      const i = pactInterest(s, t, st, a.kind, 1, a);
      ask(s, {
        kind: 'agreement',
        film: null,
        title: `${t.name}'s agreement is ending`,
        body: `${i.willing ? `They will renew for ${next.years} years at today's price, which reflects what they have become.` : 'They are not interested in renewing.'}${pactPenalty(a) ? ` ${a.films - a.used.length} promised film${a.films - a.used.length > 1 ? 's have' : ' has'} not been made. That costs $${(pactPenalty(a) / 1e6).toFixed(2)}M if nothing changes.` : ''}`,
        options: [...(i.willing ? [{ id: 'renew', label: 'Renew', detail: `$${Math.round(next.signing / 1000).toLocaleString('en-US')}K now${next.retainer ? `, then $${Math.round(next.retainer / 1000).toLocaleString('en-US')}K every four weeks` : ''}.` }] : []), { id: 'lapse', label: 'Let it end', detail: 'They are free to work anywhere.' }],
        fallback: 'lapse',
        weeks: 6,
        data: { agreementId: a.id },
      });
    }
    if (s.week >= a.end) endPact(s, a);
  }
  if (s.week % 6 === 0) recruit(s);
}
/** The face of a series that is doing well is worth a contract before the next film makes them dearer. Rivals pay for that too. */
function tieToSeries(s: GameState, st: Studio, rng: Rng): boolean {
  for (const fr of Object.values(s.franchises)) {
    if (fr.ownerId !== st.id || fr.popularity < 52 || fr.concluded || fr.films.length < 1) continue;
    for (const c of fr.characters) {
      const t = c.actorId === null ? undefined : s.talent[c.actorId];
      if (!t || t.retired !== null || t.pact !== null || c.popularity < 45 || !(s.films[fr.films.at(-1)!]?.characters.some((x) => x.actorId === t.id && x.importance === 'lead'))) continue;
      const sweeten = rng.range(1, 1.3);
      const extras = { franchiseId: fr.id, role: c.id, raise: 0.25 };
      const terms = pactTerms(t, 'multi', 2, sweeten, extras);
      if (terms.floor > st.cash * 0.04 || !pactInterest(s, t, st, 'multi', sweeten, extras).willing) continue;
      signPact(s, st, t, terms);
      return true;
    }
  }
  return false;
}
/** Rivals tie down people they like, with the same terms and the same refusals. */
function recruit(s: GameState): void {
  const rng = rngFor(s, 'ai');
  const studios = Object.values(s.studios).filter((x) => x.ai && x.closed === null && x.cash > 40e6);
  if (!studios.length) return;
  const st = rng.weighted(studios, (x) => x.commercial);
  if (tieToSeries(s, st, rng)) return;
  const held = Object.values(s.agreements).filter((a) => a.studioId === st.id).length;
  if (held >= (st.distributorId !== null ? 5 : 2)) return;
  const pool = livingTalent(s).filter((t) => t.pact === null && t.awayUntil <= s.week && marketRate(t) < st.cash * 0.02 && relValue(s, t.id, st.id) > 4 && (relOf(s, t.id, st.id)?.n ?? 0) > 0);
  if (!pool.length) return;
  const t = rng.weighted(pool, (x) => (x.skills[0] / 60) ** 3 * (1 + x.fame / 60) * (1 + relValue(s, x.id, st.id) / 40));
  const kind = rng.weighted(['firstlook', 'multi', 'exclusive'] as const, (k) => ({ firstlook: t.kind === 'actor' ? 0.6 : 3, multi: t.kind === 'actor' ? 3 : 1.5, exclusive: 0.8 })[k]);
  const sweeten = rng.range(1, 1.25);
  if (pactInterest(s, t, st, kind, sweeten).willing) signPact(s, st, t, pactTerms(t, kind, rng.int(2, 3), sweeten));
}
