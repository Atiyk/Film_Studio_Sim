import { REGIONS } from '../config/regions';
import { book, bumpRel, chainId, creditLimit, news, newId, player, spend } from '../core';
import { CHAINS_BY_REGION } from '../config/regions';
import type { ExhibitionOffer, Film, GameState } from '../types';
import { bookingLeverage, extendRun } from './distribution';
import { applyDispute, applyInjury, applyTest, ask, resolveConflict } from './production';

/** Carries out the player's choice, or the stated default when they did not make one. */
export function applyDecision(s: GameState, id: number, choice: string): void {
  const d = s.decisions.find((x) => x.id === id);
  if (!d) throw new Error('That decision has passed.');
  if (!d.options.some((o) => o.id === choice)) throw new Error('Unknown option.');
  s.decisions = s.decisions.filter((x) => x !== d);
  const f = d.filmId !== null ? s.films[d.filmId]! : null;
  switch (d.kind) {
    case 'conflict':
      return resolveConflict(s, f!, d.data.talentId!, choice);
    case 'onset':
      if (f!.stage === 'shooting') applyDispute(s, f!, d.data.a!, d.data.b!, choice);
      return;
    case 'overrun':
      if (choice === 'pay') {
        spend(s, f!, 'overrun', d.data.cost!);
        f!.incidents.push({ week: s.week, text: 'Approved extra money for the main unit.', good: true });
      } else {
        f!.adjust.production -= 3.5;
        f!.incidents.push({ week: s.week, text: 'Scenes were simplified to stay on budget.', good: false });
      }
      return;
    case 'injury':
      if (f!.stage === 'shooting') applyInjury(s, f!, d.data.talentId!, d.data.weeks!, choice);
      return;
    case 'testscreening':
      if (f!.stage === 'post') applyTest(s, f!, d.data.cost!, choice);
      return;
    case 'extension': {
      const o = s.exhibitionOffers.find((x) => x.id === d.data.offerId);
      if (!o || (o.status !== 'open' && o.status !== 'final')) return;
      if (choice === 'accept') acceptExtension(s, o);
      else declineExtension(s, o);
      return;
    }
    case 'awardpush': {
      const cost = choice === 'big' ? 2_500_000 : choice === 'small' ? 400_000 : 0;
      f!.awardPush = choice === 'big' ? 1.3 : choice === 'small' ? 0.55 : 0;
      if (cost) spend(s, f!, 'marketing', cost);
      return;
    }
    case 'controversy':
      return controversyChoice(s, d.data.talentId!, d.data.serious!, choice, f);
    case 'distress': {
      const st = player(s);
      if (choice === 'library') {
        for (const x of Object.values(s.films)) if (x.studioId === st.id && x.library) x.library.total = x.library.paid;
        book(s, st, d.data.value!, 'Library income sold', 'finance');
      } else if (choice === 'rescue') {
        const limit = creditLimit(s, st);
        const need = Math.max(0, -limit * 0.5 - st.cash);
        book(s, st, need, 'Rescue loan', 'finance');
        st.commercial *= 0.8;
        st.prestige *= 0.8;
        st.reliability = Math.max(0, st.reliability - 15);
        st.distressWeeks = 0;
        news(s, { kind: 'distress', text: `${st.name} has taken a rescue loan to stay open.`, studioId: st.id, weight: 2 });
      }
      return;
    }
  }
}

export function extensionAsk(s: GameState, f: Film, r: number, screens: number, weeks: number): void {
  const b = f.release!.bookings.find((x) => x.region === r)!;
  const last = f.release!.weeks[f.release!.weeks.length - 1]!.screens[r]!;
  const lev = bookingLeverage(s, f, r, null);
  const o: ExhibitionOffer = { id: newId(s), filmId: f.id, region: r, kind: 'extension', screens, share: b.share, weeks, limitScreens: Math.round(screens * (1.08 + lev * 0.4)), limitShare: b.share + 0.01 + lev * 0.02, limitWeeks: weeks + 1, countered: false, status: 'open', expires: s.week + 1, note: '' };
  s.exhibitionOffers.push(o);
  // The run continues at the offered terms from next week unless the player says otherwise.
  const shape = screens > last * 1.08 ? `expand from ${last.toLocaleString('en-US')} to ${screens.toLocaleString('en-US')} screens` : screens < last * 0.92 ? `continue on ${screens.toLocaleString('en-US')} screens, down from ${last.toLocaleString('en-US')}` : `hold ${screens.toLocaleString('en-US')} screens`;
  ask(s, {
    kind: 'extension',
    film: f,
    title: `${REGIONS[r]!.name} wants more of ${f.title}`,
    body: `The initial run is ending. Circuits offer to ${shape} for ${weeks} more week${weeks > 1 ? 's' : ''}.`,
    options: [
      { id: 'accept', label: 'Accept', detail: `${Math.round(b.share * 100)}% of the gross stays with you.` },
      { id: 'end', label: 'End the run here', detail: 'The film leaves this region and moves toward home release.' },
    ],
    fallback: 'accept',
    weeks: 1,
    data: { offerId: o.id, region: r },
  });
  b.until = s.week + 2; // holds the door open while the offer stands
}
export function acceptExtension(s: GameState, o: ExhibitionOffer): void {
  const f = s.films[o.filmId]!;
  const b = f.release!.bookings.find((x) => x.region === o.region)!;
  b.share = o.share;
  extendRun(s, f, o.region, o.screens, o.weeks, s.week);
  o.status = 'accepted';
  for (const c of CHAINS_BY_REGION[o.region]!) bumpRel(s, f.studioId, chainId(c), 1);
  s.decisions = s.decisions.filter((d) => d.data.offerId !== o.id);
}
export function declineExtension(s: GameState, o: ExhibitionOffer): void {
  const b = s.films[o.filmId]!.release!.bookings.find((x) => x.region === o.region)!;
  b.closed = true;
  o.status = 'declined';
  s.decisions = s.decisions.filter((d) => d.data.offerId !== o.id);
}

function controversyChoice(s: GameState, talentId: number, serious: number, choice: string, f: Film | null): void {
  const t = s.talent[talentId]!;
  const st = player(s);
  if (choice === 'support') {
    // Standing by someone is right when the claim is empty and costly when it is not.
    if (serious) {
      st.prestige = Math.max(0, st.prestige - 6);
      st.talentStanding = Math.max(0, st.talentStanding - 9);
      news(s, { kind: 'trouble', text: `${st.name} is criticized for standing by ${t.name} after the findings became public.`, talentId, studioId: st.id, weight: 2 });
    } else {
      bumpRel(s, talentId, st.id, 18);
      st.talentStanding = Math.min(100, st.talentStanding + 2);
    }
  } else if (choice === 'review') {
    spend(s, f!, 'overrun', 60_000);
    st.talentStanding = Math.min(100, st.talentStanding + 3);
    if (serious) {
      bumpRel(s, talentId, st.id, -10);
      st.prestige = Math.min(100, st.prestige + 1);
    } else bumpRel(s, talentId, st.id, 4);
  } else {
    bumpRel(s, talentId, st.id, serious ? -20 : -35);
    st.talentStanding = Math.min(100, Math.max(0, st.talentStanding + (serious ? 3 : -5)));
  }
}
