import { hands } from './authority';
import { follows, news, relOf } from '../core';
import { IMPORTANCE } from '../config/story';
import { clamp, noise01 } from '../rng';
import type { Character, Film, GameState, Negotiation, Talent } from '../types';
import { heldElsewhere, pactFee } from './agreements';
import { interest, isFree, marketRate, negKey, nice, openingAsk, openNegotiation, roleFit, shareFits, shootWindow, sign } from './casting';
import { missingRoles } from './production';
import { meet } from './rivalries';
import { BAL } from '../config/balance';
import { confidence, visible } from './rivals';

/**
 * Competition for people. When talks with someone are left open, a rival that is really casting a film over the same
 * dates may want the same person. The rival pays its own money and keeps to its own budget. Each negotiation can
 * draw one such offer in its whole life, so prices never climb in a loop, and most draw none. Somebody who has just been
 * noticed draws one more often, and so does anybody in talks with a studio whose films everybody can see on the charts. It still has to come from a film with an open part, the
 * money and the dates, whatever the difficulty.
 */
/** Weeks someone will wait before choosing. */
export const WAIT = 3;

/**
 * What a shared past is worth when two offers stand side by side: films made together, and how people were treated on them. It takes several to matter and never
 * outweighs a film somebody would much rather make. Below zero when the past was unpleasant.
 */
export function loyalty(s: GameState, t: Talent, studioId: number): number {
  const r = relOf(s, t.id, studioId);
  if (!r) return 0;
  const shared = Math.min(4, r.n);
  return clamp(r.v * 0.12 + (r.v > 0 ? shared * 2.5 : 0), -10, 18) * (t.traits.includes('loyal') ? 1.3 : 1);
}
/** How far somebody leans to the player's film over a rival's, all told. Positive means they would sooner do this one. */
export const leaning = (s: GameState, t: Talent, mine: Film, c: Character | null, theirs: Film, role: Character | null): number =>
  interest(s, t, mine, s.studios[mine.studioId]!, c).score + loyalty(s, t, mine.studioId) - interest(s, t, theirs, s.studios[theirs.studioId]!, role).score - loyalty(s, t, theirs.studioId);
/** Lean it takes to turn a rival's money down and go on talking. */
const STAYS = 12;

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
    // A company whose films have been paying reaches further for the right person, out of the same purse.
    const share = (role ? (role.importance === 'lead' ? 0.6 : 0.25) : 0.5) * (1 + confidence(s, st) * 0.25);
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
  // Somebody who likes working here does not use another offer to squeeze quite so hard.
  const ask = clamp(nice(x.fee * lean), n.ask, nice(n.ask * (1.33 - clamp(loyalty(s, t, mine.studioId), 0, 18) * 0.01)));
  n.floor = Math.round(n.floor * (1 + (ask / n.ask - 1) * 0.8));
  n.ask = ask;
}

/** One week of rivals circling the player's open talks. Returns only what deserves the player's attention. */
export function stepCourtship(s: GameState): { filmId: number; text: string; ref: string }[] {
  const out: { filmId: number; text: string; ref: string }[] = [];
  const R = BAL.rivalry[s.difficulty];
  let seen: number | null = null;
  for (const { kind, id } of s.follows) {
    if (kind !== 'talent') continue;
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
    const cares = n.attempts > 0 || follows(s, t.id) || mine.auditions.some((x) => x.talentId === t.id);
    if (n.rival) {
      const f = s.films[n.rival.filmId];
      const role = f?.characters.find((c) => c.id === n.rival!.characterId) ?? null;
      const open = f?.stage === 'packaging' && !heldElsewhere(s, t, f.studioId) && isFree(t, ...shootWindow(f)) && (t.kind === 'director' ? f.directorId === null : role !== null && role.actorId === null && !f.characters.some((c) => c.actorId === t.id));
      if (!f || !open) n.rival = null;
      else if (s.week >= n.rival.until && leaning(s, t, mine, mine.characters.find((c) => c.id === n.characterId) ?? null, f, role) >= STAYS && loyalty(s, t, mine.studioId) >= 6) {
        // They pass on a sure thing. Nothing is signed here either, and the price stands.
        const theirs = openNegotiation(s, f, t, role);
        if (theirs.status === 'open') theirs.status = 'dead';
        n.rival = null;
        if (cares) news(s, { kind: 'deal', text: `${t.name} turned down ${f.title} at ${s.studios[f.studioId]!.name} and is still talking to you about ${mine.title}.`, talentId: t.id, filmId: mine.id, studioId: f.studioId, concernsId: mine.id, weight: 2 });
      } else if (s.week >= n.rival.until) {
        const theirs = openNegotiation(s, f, t, role);
        if (theirs.status === 'open') {
          theirs.attempts++;
          theirs.log.push({ offer: n.rival.offer, ask: n.rival.offer, accepted: true });
          theirs.status = 'signed';
          sign(s, f, t, role, n.rival.offer);
          meet(s, mine.studioId, f.studioId, 'talent', [mine.id, f.id]);
          if (cares) news(s, { kind: 'deal', text: `${t.name} chose ${f.title} at ${s.studios[f.studioId]!.name} over ${mine.title}.`, talentId: t.id, filmId: mine.id, studioId: f.studioId, concernsId: mine.id, weight: 2 });
        }
        n.rival = null;
      }
      continue;
    }
    // One roll per negotiation, on one week of it.
    if (s.week - n.week !== 1 + Math.floor(noise01(s.seedNum, t.id, mine.id, 71) * 4)) continue;
    seen ??= visible(s, s.playerId);
    if (noise01(s.seedNum, t.id, mine.id, 72) >= R.court + seen * R.notice + (t.log.some((l) => (l.kind === 'breakout' || l.kind === 'acclaim') && s.week - l.week < 104) ? 0.2 : 0)) continue;
    const x = suitor(s, mine, t);
    if (!x) continue;
    n.rival = { studioId: x.film.studioId, filmId: x.film.id, characterId: x.role?.id ?? null, offer: x.fee, since: s.week, until: s.week + WAIT };
    answer(s, n, mine, t, x);
    if (!cares) continue;
    const text = `${s.studios[x.film.studioId]!.name} also wants ${t.name}, for ${x.film.title}.`;
    news(s, { kind: 'deal', text, talentId: t.id, filmId: mine.id, studioId: x.film.studioId, concernsId: mine.id, weight: 2 });
    if (!hands(s, mine, 'casting')) out.push({ filmId: mine.id, text, ref: `t${n.key}` });
  }
  return out;
}
