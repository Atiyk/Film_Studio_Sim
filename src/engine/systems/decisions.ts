import { setModes } from './authority';
import { REGIONS } from '../config/regions';
import { approveAds, payAds, unplanned } from './approval';
import { book, bumpRel, chainId, creditLimit, news, newId, player, spend, rngFor } from '../core';
import { CHAINS_BY_REGION } from '../config/regions';
import type { ExhibitionOffer, Film, GameState } from '../types';
import { BAL } from '../config/balance';
import { bookingLeverage, extendRun, screensOpen } from './distribution';
import { endPact, pactTerms, signPact } from './agreements';
import { answerPlan, autoRelease, goDigital } from './ai';
import { absorb } from './budget';
import { answerImpasse } from './impasse';
import { answerAdvice } from './advice';
import { answerCampaign } from './buzz';
import { answerTalent } from './events';
import { takeLoan } from './loans';
import { answerBuild } from './platform';
import { libraryValue } from './results';
import { answerReading } from './vision';
import { answerRights } from './rights';
import { applyClash } from './clash';
import { closeQuestion } from './inbox';
import { applyScreening } from './screening';
import { applyDispute, applyInjury, applyTest, ask, displace, moveShoot, payAgreed, resolveConflict } from './production';
import { earliestFree, isFree, shootPeople } from './casting';

/** Carries out the player's choice, or the stated default when they did not make one. */
export function applyDecision(s: GameState, id: number, choice: string, end: 'answered' | 'lapsed' = 'answered', give: (f: Film) => string | null = () => 'Open the film and check its budget and dates.'): void {
  const d = s.decisions.find((x) => x.id === id);
  if (!d) throw new Error('That decision has passed.');
  if (!d.options.some((o) => o.id === choice)) throw new Error('Unknown option.');
  s.decisions = s.decisions.filter((x) => x !== d);
  closeQuestion(s, d, end);
  const f = d.filmId !== null ? s.films[d.filmId]! : null;
  switch (d.kind) {
    case 'conflict':
      return resolveConflict(s, f!, d.data.talentId!, choice);
    case 'digital':
      // The question may outlive its answer: rights sold in the meantime cannot be sold again.
      if (f!.stage !== 'finished' || f!.screened === null || f!.deals.length) return;
      if (choice === 'sell') {
        if (goDigital(s, f!, d.data.unwanted ? 'unwanted' : 'paid')) return;
        setModes(s, f!, { release: 'manual' });
        news(s, { kind: 'release', text: `The services have filled their year since they were asked about ${f!.title}. It has not been sold.`, filmId: f!.id, studioId: f!.studioId, weight: 2 });
      }
      else if (choice === 'theatres') autoRelease(s, s.studios[f!.studioId]!, f!, rngFor(s, 'ai'), true);
      else setModes(s, f!, { release: 'manual' });
      return;
    case 'impasse':
      return answerImpasse(s, f!, d, choice);
    case 'plan':
      if (d.data.soft) return answerAdvice(s, f!, d, choice, give);
      if (d.data.campaign) {
        // The figure on the page is the figure that is approved. The team never raises it by itself.
        if (choice === 'go') f!.brief = { ...f!.brief, budget: f!.adsPaid + d.data.campaign };
        else if (choice === 'none') f!.brief = { ...f!.brief, budget: f!.adsPaid };
        else setModes(s, f!, { marketing: 'manual' });
        return;
      }
      return answerPlan(s, f!, d.data as Record<string, number>, choice);
    case 'vision':
      return answerReading(s, f!, d.data.talentId!, choice);
    case 'onset':
      if (f!.stage === 'shooting') applyDispute(s, f!, d.data.a!, d.data.b!, choice);
      return;
    case 'overrun':
      if (choice === 'pay') {
        payAgreed(s, f!, d.data.cost!);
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
    case 'test':
      return applyScreening(s, f!, choice);
    case 'creative':
      return applyClash(s, f!, d.data.id!, d.data.a!, d.data.b!, choice, d.data.cost);
    case 'extension': {
      const o = s.exhibitionOffers.find((x) => x.id === d.data.offerId);
      if (!o || (o.status !== 'open' && o.status !== 'final')) return;
      if (choice === 'accept') acceptExtension(s, o);
      else declineExtension(s, o);
      return;
    }
    case 'platform':
      return answerBuild(s, f!, d.data as Record<string, number>, choice);
    case 'awardpush': {
      const cost = choice === 'big' ? (d.data.big ?? 2_500_000) : choice === 'small' ? (d.data.small ?? 400_000) : 0;
      f!.awardPush = choice === 'big' ? 1.7 : choice === 'small' ? 0.8 : 0;
      if (cost) {
        approveAds(s, f!, Math.max(0, cost - unplanned(s, f!)));
        payAds(s, f!, cost);
        f!.beats.awards = s.week;
      }
      return;
    }
    case 'campaign':
      return answerCampaign(s, f!, d.data, choice);
    case 'talent':
      return answerTalent(s, f!, d.data, choice, (x, weeks) => postponeShoot(s, x, weeks), (x) => absorb(s, x, 60_000));
    case 'rights':
      return answerRights(s, d.data, choice);
    case 'agreement': {
      const a = s.agreements[d.data.agreementId!];
      if (!a || choice !== 'renew') return;
      const t = s.talent[a.talentId]!;
      endPact(s, a);
      signPact(s, player(s), t, pactTerms(t, a.kind, a.films || 2, 1, a));
      return;
    }
    case 'controversy':
      return controversyChoice(s, d.data.talentId!, d.data.serious!, choice, f);
    case 'distress': {
      const st = player(s);
      if (choice === 'library') {
        // Priced again today: home rights may have been sold film by film since the bank called.
        const value = libraryValue(s, st);
        for (const x of Object.values(s.films)) if (x.studioId === st.id && x.library) Object.assign(x.library, { total: x.library.paid, sold: true });
        if (value) book(s, st, value, 'Library income sold', 'library');
      } else if (choice === 'rescue') {
        const limit = creditLimit(s, st);
        const need = Math.max(0, -limit * 0.5 - st.cash);
        if (need > 0) takeLoan(s, 'rescue', need, BAL.finance.rescueRate);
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

/** Pushes an unstarted shoot. Anyone who cannot make the new dates becomes a scheduling question of their own. */
function postponeShoot(s: GameState, f: Film, weeks: number): void {
  const start = f.plan.start + weeks;
  if (moveShoot(s, f, start).ok) return;
  const stuck = shootPeople(s, f).filter((p) => !isFree(p.t, start, start + f.plan.shootWeeks, f.id));
  for (const p of stuck) displace(s, f, p.t, earliestFree(p.t, start, f.plan.shootWeeks, f.id), null);
}

export function extensionAsk(s: GameState, f: Film, r: number, screens: number, weeks: number, extra = false): ExhibitionOffer {
  const b = f.release!.bookings.find((x) => x.region === r)!;
  const last = f.release!.weeks[f.release!.weeks.length - 1]!.screens[r]!;
  const lev = bookingLeverage(s, f, r, null);
  // Between weeks the clock already points at the next one; during a week it does not.
  const from = extra ? s.week : s.week + 1;
  // A shorter run on real screens beats a longer one on screens that are already promised.
  while (weeks > 1 && screensOpen(s, f, r, from, weeks) < Math.min(screens, last) * 0.5) weeks--;
  screens = Math.max(1, Math.min(screens, screensOpen(s, f, r, from, weeks)));
  const o: ExhibitionOffer = { id: newId(s), filmId: f.id, region: r, kind: 'extension', screens, share: b.share, weeks, limitScreens: Math.round(screens * (1.08 + lev * 0.4)), limitShare: b.share + 0.01 + lev * 0.02, limitWeeks: weeks + 1, floor: Math.floor(screens * BAL.exhibition.guaranteeFloor), limitFloor: BAL.exhibition.guaranteeFloor + 0.06 + lev * 0.28, countered: false, status: 'open', expires: s.week + 1, note: '', ...(extra ? { extra: true as const } : {}) };
  s.exhibitionOffers.push(o);
  // The run continues at the offered terms from next week unless the player says otherwise.
  const shape = screens > last * 1.08 ? `expand from ${last.toLocaleString('en-US')} to ${screens.toLocaleString('en-US')} screens` : screens < last * 0.92 ? `continue on ${screens.toLocaleString('en-US')} screens, down from ${last.toLocaleString('en-US')}` : `hold ${screens.toLocaleString('en-US')} screens`;
  ask(s, {
    kind: 'extension',
    film: f,
    title: extra ? `More screens for ${f.title} in ${REGIONS[r]!.name}` : `${REGIONS[r]!.name} wants more of ${f.title}`,
    body: `${extra ? 'You asked for more room.' : 'The initial run is ending.'} Circuits offer to ${shape} for ${weeks} more week${weeks > 1 ? 's' : ''}.`,
    options: [
      { id: 'accept', label: 'Accept', detail: `${Math.round(b.share * 100)}% of the gross stays with you.` },
      extra ? { id: 'keep', label: 'Keep the run as it is', detail: 'The current booking and its guarantees stand.' } : { id: 'end', label: 'End the run here', detail: 'The film leaves this region and moves toward home release.' },
    ],
    fallback: extra ? 'keep' : 'accept',
    weeks: 1,
    data: { offerId: o.id, region: r },
  });
  // The run is held for one week while the offer stands, on screens nobody else has taken.
  if (!extra) extendRun(s, f, r, last, 1, s.week + 1, Math.min(last, screens));
  return o;
}
export function acceptExtension(s: GameState, o: ExhibitionOffer): void {
  const f = s.films[o.filmId]!;
  const b = f.release!.bookings.find((x) => x.region === o.region)!;
  b.share = o.share;
  extendRun(s, f, o.region, o.screens, o.weeks, s.week, o.floor);
  o.status = 'accepted';
  for (const c of CHAINS_BY_REGION[o.region]!) bumpRel(s, f.studioId, chainId(c), 1);
  s.decisions = s.decisions.filter((d) => d.data.offerId !== o.id);
}
export function declineExtension(s: GameState, o: ExhibitionOffer): void {
  const b = s.films[o.filmId]!.release!.bookings.find((x) => x.region === o.region)!;
  if (!o.extra) b.closed = true;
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
