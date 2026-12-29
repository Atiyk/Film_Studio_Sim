import { news } from '../core';
import { IMPORTANCE } from '../config/story';
import { clamp, noise01 } from '../rng';
import type { Character, Film, GameState, Negotiation, Talent } from '../types';
import { heldElsewhere, pactFee } from './agreements';
import { interest, isFree, marketRate, negKey, nice, openingAsk, openNegotiation, roleFit, shareFits, shootWindow, sign } from './casting';
import { missingRoles } from './production';

/**
 * Competition for people. When talks with someone are left open, a rival that is really casting a film over the same
 * dates may want the same person. The rival pays its own money and keeps to its own budget. Each negotiation can
 * draw one such offer in its whole life, so prices never climb in a loop, and most draw none. Somebody who has just been
 * noticed draws one more often, and it still has to come from a film with an open part, the money and the dates.
 */
const CHANCE = 0.42;
/** Weeks someone will wait before choosing. */
export const WAIT = 3;

interface Suitor {
  film: Film;
  role: Character | null;
  fee: number;
  want: number;
}
/** The rival film that wants this person most and can afford them, over dates that clash with the player's shoot. */
export function suitor(s: GameState, mine: Film, t: Talent): Suitor | null {
  const [from, to] = shootWindow(mine);
  let best: Suitor | null = null;
  let bestScore = 0;
  for (const f of Object.values(s.films)) {
    const st = s.studios[f.studioId]!;
    if (f.stage !== 'packaging' || !st.ai || st.closed !== null || heldElsewhere(s, t, st.id)) continue;
    if (s.negotiations[negKey(f.id, t.id)]?.status === 'dead') continue;
    const [a, b] = shootWindow(f);
    if (a > to || b < from || !isFree(t, a, b)) continue;
    const role = t.kind === 'director' ? null : (missingRoles(f).filter((c) => c.importance !== 'minor').sort((x, y) => roleFit(s, t, y, f) - roleFit(s, t, x, f))[0] ?? null);
    if (t.kind === 'director' ? f.directorId !== null : role === null) continue;
    const fit = role ? roleFit(s, t, role, f) : t.skills[0];
    if (fit < 45 || f.characters.some((c) => c.actorId === t.id)) continue;
    const share = role ? (role.importance === 'lead' ? 0.6 : 0.25) : 0.5;
    if (marketRate(t) * 0.5 * (role ? IMPORTANCE[role.importance].pay : 1) > f.purse * share || !shareFits(s, f, t)) continue;
    const want = interest(s, t, f, st, role);
    if (!want.willing) continue;
    const fee = openingAsk(s, t, f, st, role).ask;
    if (fee > f.purse * share) continue;
    const score = fit + want.score * 0.4;
    if (score > bestScore) [best, bestScore] = [{ film: f, role, fee, want: want.score }, score];
  }
  return best;
}
/** What a rival offer does to the price: one step up, never more than a third. */
function answer(s: GameState, n: Negotiation, mine: Film, t: Talent, x: Suitor): void {
  const c = mine.characters.find((y) => y.id === n.characterId) ?? null;
  const lean = clamp(1 + (x.want - interest(s, t, mine, s.studios[mine.studioId]!, c).score) * 0.006, 0.85, 1.15);
  const ask = clamp(nice(x.fee * lean), n.ask, nice(n.ask * 1.33));
  n.floor = Math.round(n.floor * (1 + (ask / n.ask - 1) * 0.8));
  n.ask = ask;
}

/** One week of rivals circling the player's open talks. Returns only what deserves the player's attention. */
export function stepCourtship(s: GameState): { filmId: number; text: string }[] {
  const out: { filmId: number; text: string }[] = [];
  for (const id of s.shortlist) {
    const t = s.talent[id];
    if (t && t.retired === null && t.bookings.some((b) => b.end === s.week) && isFree(t, s.week, s.week + 6)) news(s, { kind: 'career', text: `${t.name} is free again.`, talentId: id, weight: 1 });
  }
  for (const n of Object.values(s.negotiations)) {
    const mine = s.films[n.filmId];
    if (!mine || mine.studioId !== s.playerId) continue;
    const t = s.talent[n.talentId]!;
    const live = n.status === 'open' && t.kind !== 'writer' && t.retired === null && (mine.stage === 'packaging' || mine.stage === 'preproduction') && (t.kind === 'director' ? mine.directorId === null : mine.characters.some((c) => c.id === n.characterId && c.actorId === null));
    // A price fixed in a deal with the player is never reopened, and the person is not for anyone else on this film.
    if (!live || pactFee(s, t, mine, 1) !== null) {
      n.rival = null;
      continue;
    }
    const cares = n.attempts > 0 || s.shortlist.includes(t.id) || mine.auditions.some((x) => x.talentId === t.id);
    if (n.rival) {
      const f = s.films[n.rival.filmId];
      const role = f?.characters.find((c) => c.id === n.rival!.characterId) ?? null;
      const open = f?.stage === 'packaging' && !heldElsewhere(s, t, f.studioId) && isFree(t, ...shootWindow(f)) && (t.kind === 'director' ? f.directorId === null : role !== null && role.actorId === null && !f.characters.some((c) => c.actorId === t.id));
      if (!f || !open) n.rival = null;
      else if (s.week >= n.rival.until) {
        const theirs = openNegotiation(s, f, t, role);
        if (theirs.status === 'open') {
          theirs.attempts++;
          theirs.log.push({ offer: n.rival.offer, ask: n.rival.offer, accepted: true });
          theirs.status = 'signed';
          sign(s, f, t, role, n.rival.offer);
          if (cares) news(s, { kind: 'deal', text: `${t.name} chose ${f.title} at ${s.studios[f.studioId]!.name} over ${mine.title}.`, talentId: t.id, filmId: mine.id, studioId: f.studioId, concernsId: mine.id, weight: 2 });
        }
        n.rival = null;
      }
      continue;
    }
    // One roll per negotiation, on one week of it.
    if (s.week - n.week !== 1 + Math.floor(noise01(s.seedNum, t.id, mine.id, 71) * 4) || noise01(s.seedNum, t.id, mine.id, 72) >= CHANCE + (t.log.some((l) => (l.kind === 'breakout' || l.kind === 'acclaim') && s.week - l.week < 104) ? 0.2 : 0)) continue;
    const x = suitor(s, mine, t);
    if (!x) continue;
    n.rival = { studioId: x.film.studioId, filmId: x.film.id, characterId: x.role?.id ?? null, offer: x.fee, since: s.week, until: s.week + WAIT };
    answer(s, n, mine, t, x);
    if (!cares) continue;
    const text = `${s.studios[x.film.studioId]!.name} also wants ${t.name}, for ${x.film.title}.`;
    news(s, { kind: 'deal', text, talentId: t.id, filmId: mine.id, studioId: x.film.studioId, concernsId: mine.id, weight: 2 });
    if (!mine.delegate.casting) out.push({ filmId: mine.id, text });
  }
  return out;
}
