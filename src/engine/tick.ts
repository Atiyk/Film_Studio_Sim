import { advises, dropStale, hands, jobCode, modeOf } from './systems/authority';
import { usd } from './usd';
import { greenlight, greenlightCost, investorCash, teamCannotStart } from './commands';
import { line } from './config/lines';
import { carried } from './insight/accounts';
import { knownFor } from './insight/studio';
import { noteOpening } from './insight/weekly';
import { BAL } from './config/balance';
import { fridayLabel, weekOfYear } from './config/calendar';
import { GENRE_DEFS, NG } from './config/genres';
import { INDIE_SEEDS, STUDIO_SEEDS } from './config/studios';
import { activeFilms, book, calendarYear, creditLimit, filmProfit, filmsOf, isOut, news, newId, player, rngFor, spendable, sum, vec, yearName } from './core';
import { waits } from './insight/readiness';
import { adviseStart, stepAdvice, weakDraft } from './systems/advice';
import { raise, stepStuck } from './systems/impasse';
import { autoBeats } from './systems/beats';
import { campaignFrom, campaignRoom, planBrief, respond, suggestBudget } from './systems/brief';
import { stepLoans } from './systems/loans';
import { stepDepartments, teamSkill } from './systems/departments';
import { stepDigital, stepHome } from './systems/digital';
import { acceptLate, festivalBids, lateBids } from './systems/late';
import { fileWeek, hold, tell } from './systems/inbox';
import { stepFestivals } from './systems/festivals';
import { fadeRivalries, meetOnDate } from './systems/rivalries';
import { coolPartners } from './systems/partners';
import { FESTIVAL } from './config/festivals';
import { fadeBrands, settleBrands } from './systems/brand';
import { writeYearbook } from './systems/yearbook';
import { makeStudio } from './gen/world';
import { clamp } from './rng';
import type { Film, GameState, Studio } from './types';
import { autoRelease, castStep, hireWriter, prepareRelease, stepStudio } from './systems/ai';
import { stepCourtship } from './systems/courtship';
import { stepIntroductions } from './systems/introductions';
import { stepAgreements } from './systems/agreements';
import { ceremony, nominate, SHOWS } from './systems/awards';
import { campaignEvents } from './systems/buzz';
import { learnFrom, openPools, runBoxOffice } from './systems/boxoffice';
import { announce, bidsFor, isTentpole, refreshOffer, reviewRuns } from './systems/distribution';
import { genreIdx, memoWeek } from './systems/filmmath';
import { stepWorldEvents } from './systems/events';
import { noteFirsts, stepFeats } from './systems/feats';
import { stepLegacy } from './systems/legacy';
import { spendHunger, stepFranchises } from './systems/franchise';
import { recordNews, stepResponse } from './systems/response';
import { stepCoverage } from './systems/coverage';
import { stepMoments } from './systems/moments';
import { stepResearch } from './systems/research';
import { noteSupply, noteTickets, stepMarket } from './systems/market';
import { refreshInterest, stepCampaign } from './systems/marketing';
import { interest, isFree, roleFit, shootPeople, shootWindow } from './systems/casting';
import { ask, missingRoles, money, nextShoot, startRevision, stepProduction } from './systems/production';
import { ANSWER } from './systems/bidding';
import { stepProposals } from './systems/proposals';
import { stepProperties } from './systems/properties';
import { audienceVerdict, criticsScreening } from './systems/reception';
import { catalogueLift, closeRun, creditRun, libraryValue, openingNews, stepLibrary } from './systems/results';
import { reviewCapacity, screensIn } from './systems/screens';
import { stepBuild } from './systems/platform';
import { adaptRivals, distribute, weeklyOverhead } from './systems/rivals';
import { stepRights } from './systems/rights';
import { nicheNews } from './systems/follow';
import { recordNotices, stepRecords } from './systems/records';
import { keepView } from './systems/research';
import { stepRoadmaps } from './systems/roadmap';
import { releasedBy } from './systems/shares';
import { yearlyTalent } from './systems/talent';
import { currentForecast, noteForecast, track } from './systems/tracking';
import { applyDecision, extensionAsk } from './systems/decisions';

export interface Stop {
  /** A new draft is in. */
  draft?: true;
  kind: 'milestone' | 'production' | 'reviews' | 'talent' | 'offers' | 'release' | 'run' | 'awards' | 'money' | 'decision' | 'offer' | 'expiring' | 'over';
  text: string;
  filmId?: number;
  /** What it is about, when that is something that can be answered or can run out. */
  ref?: string;
}
export interface TickReport {
  week: number;
  /** Things worth stopping a fast-forward for. */
  stops: Stop[];
}

/** Advances the whole industry by one week. The only entry point that moves time. */
export const advanceWeek = (s: GameState): TickReport => memoWeek(() => runWeek(s));
function runWeek(s: GameState): TickReport {
  const report: TickReport = { week: s.week, stops: [] };
  if (s.gameOver) return report;
  const me = s.studios[s.playerId] ?? null;
  const stop = (x: Stop) => report.stops.push(x);
  const known = new Set(s.decisions.map((d) => d.id));
  const knownOffers = s.propertyOffers.length ? Math.max(...s.propertyOffers.map((o) => o.id)) : 0;
  const had = me?.cash ?? 0;
  const w = weekOfYear(s.week);

  // 1. Unanswered questions answer themselves with the option they said they would.
  for (const d of s.decisions.slice()) if (d.expires <= s.week) applyDecision(s, d.id, d.fallback, 'lapsed');

  // 2. The market moves, then rivals act on it.
  stepMarket(s);
  const rng = rngFor(s, 'ai');
  for (const st of rng.shuffle(Object.values(s.studios).filter((x) => x.ai && x.closed === null))) stepStudio(s, st);
  // Somebody hired or let go can change who decides where the player never said.
  if (me) dropStale(s);
  if (me) delegateWork(s, me);
  for (const x of stepCourtship(s)) stop({ kind: 'talent', text: x.text, filmId: x.filmId, ref: x.ref });

  stepIntroductions(s);
  stepWorldEvents(s);
  stepAgreements(s);
  const plan = stepProposals(s);
  if (plan) stop({ kind: 'offer', text: `${s.talent[plan.talentId]!.name} wants to make ${plan.terms.films} films with you.`, ref: `w${plan.id}` });

  // 3. Productions advance.
  for (const f of activeFilms(s)) {
    const drafts = f.script.drafts;
    const note = stepProduction(s, f);
    if (note && f.studioId === s.playerId) stop({ kind: 'production', text: note, filmId: f.id, ...(f.stage === 'packaging' && f.script.drafts > drafts ? { draft: true as const } : {}) });
    if (f.stage === 'finished' && f.screened === null && f.weeksLeft-- <= 0) {
      criticsScreening(s, f);
      refreshInterest(s, f);
      if (f.studioId === s.playerId) {
        stop({ kind: 'reviews', text: `First reviews: ${f.reception!.critics}% of critics approve of ${f.title}.`, filmId: f.id });
        if (!hands(s, f, 'release')) {
          const bids = bidsFor(s, f, rngFor(s, 'offers'));
          s.distributionOffers.push(...bids);
          stop({ kind: 'offers', text: bids.length ? `${bids.length} distributor${bids.length > 1 ? 's' : ''} made an offer for ${f.title}.` : `No distributor made an offer for ${f.title}.`, filmId: f.id, ...(bids.length ? { ref: `o${f.id}` } : {}) });
        }
      }
    }
  }

  const fest = stepFestivals(s);
  for (const { film: f, run } of fest.heard) stop({ kind: 'reviews', text: run.status === 'chosen' ? `${FESTIVAL[run.id]!.name} has chosen ${f.title}.` : run.status === 'shown' ? `${f.title} has been shown at ${FESTIVAL[run.id]!.name}.` : run.status === 'withdrawn' ? `${f.title} is no longer going to ${FESTIVAL[run.id]!.name}.` : `${FESTIVAL[run.id]!.name} passed on ${f.title}.`, filmId: f.id });
  for (const f of fest.shown) {
    if (f.studioId !== s.playerId || f.stage !== 'finished' || hands(s, f, 'release')) continue;
    const bids = festivalBids(s, f, rngFor(s, 'offers'));
    if (!bids.length) continue;
    s.distributionOffers.push(...bids);
    stop({ kind: 'offers', text: `${bids.length === 1 ? 'A distributor' : `${bids.length} distributors`} saw ${f.title} at ${FESTIVAL[f.festivals.at(-1)!.id]!.name} and made an offer.`, filmId: f.id, ref: `o${f.id}` });
  }

  // 4. Campaigns run and dated films open.
  for (const f of activeFilms(s)) {
    autoBeats(s, f);
    if (!f.release) continue;
    if (f.stage === 'scheduled') {
      prepareRelease(s, f, rngFor(s, 'ai'));
      campaignEvents(s, f);
      stepCampaign(s, f);
      if (f.studioId === s.playerId) track(s, f);
      if (s.week >= f.release.week) open(s, f, stop);
    } else if (f.stage === 'released') {
      campaignEvents(s, f);
      stepCampaign(s, f);
      if (f.studioId === s.playerId) track(s, f);
    }
    else if (s.week >= f.release.week - 3 && f.studioId !== s.playerId) {
      announce(s, f, s.week + f.weeksLeft + 14);
      if (f.budget.physical > 40e6) news(s, { kind: 'delay', text: line(s, 'pushed', f.id, { film: f.title, studio: s.studios[f.studioId]!.name }), filmId: f.id, studioId: f.studioId, weight: 2 });
    }
  }

  // 5. The week at the movies.
  const running = runBoxOffice(s);
  stepResponse(s, running);
  recordNews(s, running);
  stepMoments(s, running);
  for (const f of running) {
    if (f.release!.weeks.length === 1) {
      openingNews(s, f);
      learnFrom(s, f);
      if (f.studioId === s.playerId) stop({ kind: 'release', text: `${f.title} has opened.`, filmId: f.id });
    }
  }
  for (const f of running) {
    const late = lateBids(s, f);
    if (!late.length) continue;
    if (f.studioId === s.playerId && !hands(s, f, 'release')) {
      s.distributionOffers.push(...late);
      stop({ kind: 'offers', text: `${late.length === 1 ? 'A distributor wants' : `${late.length} distributors want`} ${f.title} for places it has not opened.`, filmId: f.id, ref: `o${f.id}` });
    } else acceptLate(s, f, late, s.week + 1);
  }
  for (const f of running) {
    if (f.studioId !== s.playerId || !hands(s, f, 'marketing')) continue;
    const why = respond(s, f);
    if (why) tell(s, f, `${why} Your team has moved what is left of the campaign for ${f.title} to suit.`);
  }
  for (const f of running) if (f.release!.build) stepBuild(s, f);
  for (const f of running) creditRun(s, f);
  const done = reviewRuns(s, running, (f, r, screens, weeks) => extensionAsk(s, f, r, screens, weeks));
  for (const f of done) {
    closeRun(s, f);
    if (f.studioId === s.playerId) stop({ kind: 'run', text: `${f.title} has finished its theatrical run.`, filmId: f.id });
    const wanted = s.digitalOffers.filter((o) => o.filmId === f.id).length;
    if (wanted) stop({ kind: 'offers', text: `${wanted === 1 ? 'A digital service wants' : `${wanted} digital services want`} ${f.title} for its first years at home.`, filmId: f.id, ref: `g${f.id}` });
  }
  meetOnDate(s, running.filter((f) => f.release!.weeks.length === 1));
  recordWeek(s, running);
  recordNotices(s, stepRecords(s, running, done));
  stepCoverage(s, running);

  // 6. Everything on a slower clock.
  stepLibrary(s);
  stepDigital(s);
  stepHome(s);
  stepFranchises(s);
  stepProperties(s, BAL.world.properties);
  stepRoadmaps(s);
  nicheNews(s);
  stepRights(s);
  s.filmMarket = s.filmMarket.filter((m) => s.films[m.filmId]?.stage === 'finished');
  stepDepartments(s);
  overheads(s, stop);
  for (const show of ['meridian', 'laurel'] as const) {
    const D = SHOWS[show];
    const rec = w === D.nominations ? nominate(s, show) : w === D.ceremony ? ceremony(s, show) : null;
    if (rec && me && rec.categories.some((c) => c.nominees.some((n) => s.films[n.filmId]!.studioId === me.id))) stop({ kind: 'awards', text: w === D.ceremony ? `The ${D.name} have been handed out.` : `You have ${D.name} nominations.` });
  }
  stepLegacy(s);
  // Several milestones reached by one film in one week are one piece of news.
  for (const x of stepFeats(s)) stop({ kind: 'milestone', text: x.text, ...(x.filmId !== null ? { filmId: x.filmId } : {}) });
  for (const f of paidOff(s)) {
    // The first film ever to do it is announced as that.
    if (s.feats?.some((x) => x.key === 'profit' && x.filmId === f.id && x.week === s.week)) continue;
    const text = `${f.title} has paid for itself.`;
    stop({ kind: 'milestone', text, filmId: f.id });
    news(s, { kind: 'record', text, filmId: f.id, studioId: f.studioId, weight: 1 });
  }
  for (const f of running) if (f.studioId === s.playerId && f.release!.weeks.length === 1) f.release!.opening = noteOpening(s, f, running);
  // The week an offer runs to is the last one it can be signed in, and that week ends here.
  for (const o of s.distributionOffers) if ((o.status === 'open' || o.status === 'final') && o.expires <= s.week) o.status = 'withdrawn';
  for (const o of s.exhibitionOffers) refreshOffer(s, o);
  if (w % 13 === 0) {
    fadeBrands(s);
    distribute(s);
  }
  if (w === 52) endYear(s);
  const q = s.books[s.books.length - 1];
  if (q && w % 13 === 0) q.carried = carried(s);
  if (s.news.length > 900) s.news = s.news.filter((n, i) => i > s.news.length - 500 || n.weight >= 3 || n.studioId === s.playerId);

  s.week++;
  stepResearch(s);
  for (const d of s.decisions) if (!known.has(d.id)) stop({ kind: 'decision', text: d.title, ref: `d${d.id}`, ...(d.filmId !== null ? { filmId: d.filmId } : {}) });
  for (const o of s.propertyOffers) if (o.rival && o.rival.by === s.week + ANSWER) stop({ kind: 'offer', text: `${s.studios[o.rival.studioId]!.name} wants to buy ${s.properties[o.propertyId]!.title} too.`, ref: `p${o.id}` });
  for (const o of s.propertyOffers) if (o.id > knownOffers) stop({ kind: 'offer', text: o.by !== undefined ? `${o.from} brings you ${s.properties[o.propertyId]!.title}.` : `New material: ${s.properties[o.propertyId]!.title}.`, ref: `p${o.id}` });
  if (me && had >= 0 && me.cash < 0) stop({ kind: 'money', text: 'The studio has run out of cash and is living on credit.' });
  // The last week an answer still counts.
  const last = new Set(s.distributionOffers.filter((o) => (o.status === 'open' || o.status === 'final') && o.expires === s.week).map((o) => o.filmId));
  for (const id of last) {
    const f = s.films[id]!;
    if (f.studioId === s.playerId && f.stage === 'finished' && !hands(s, f, 'release')) stop({ kind: 'expiring', text: `Offers for ${f.title} lapse after this week.`, filmId: id, ref: `o${id}` });
  }
  for (const p of Object.values(s.properties)) if (p.optionedBy === s.playerId && p.ownerId === null && p.optionUntil === s.week + 1) stop({ kind: 'expiring', text: `Your option on ${p.title} runs out next week.`, ref: `option:${p.id}` });
  if (me) fileWeek(s, report.week, report.stops);
  return report;
}

/** The player's films that have more in than out for the first time. Each is written down once, whatever happens to its money later. */
function paidOff(s: GameState): Film[] {
  const list = filmsOf(s, s.playerId).filter((f) => f.paidOff === undefined && isOut(f) && filmProfit(f) > 0);
  for (const f of list) f.paidOff = s.week;
  return list;
}
function open(s: GameState, f: Film, stop: (x: Stop) => void): void {
  const rel = f.release!;
  if (!rel.bookings.length) {
    // The player's film stops here once, with a question. It never goes round looking for the same theatres every other week.
    if (f.studioId === s.playerId) {
      raise(s, f, 'unbooked');
      stop({ kind: 'release', text: `${f.title} could not open: no theatre has booked it.`, filmId: f.id });
      return;
    }
    rel.week = s.week + 2;
    if (rel.moves++ > 5) {
      f.stage = 'finished';
      f.release = null;
      f.campaign = null;
      rel.selfReleased = [];
    }
    return;
  }
  refreshInterest(s, f);
  audienceVerdict(s, f);
  // Results are judged against this: the plan as it really stood on opening day, with real tracking and real screens.
  f.expected = f.studioId === s.playerId ? noteForecast(s, f, 'final').opening : currentForecast(s, f, 'final').opening;
  for (const r in rel.wait) if (rel.wait[r]! > 0) rel.joined[r] = rel.week + rel.wait[r]!;
  openPools(s, f);
  noteSupply(s, f);
  spendHunger(s, f);
  noteFirsts(s, f);
  f.stage = 'released';
  if (f.releaseType === 'platform') rel.build = { stage: 'small', asked: 0, week: s.week, blocked: false };
  if (f.studioId !== s.playerId && isTentpole(s, f)) news(s, { kind: 'release', text: line(s, 'tentpole', f.id, { film: f.title, studio: s.studios[f.studioId]!.name, kind: GENRE_DEFS[f.genre].label.toLowerCase() }), filmId: f.id, studioId: f.studioId, weight: 2 });
  // A new chapter sends people back to the old ones, as long as they have heard of it.
  const fr = f.franchiseId === null ? undefined : s.franchises[f.franchiseId];
  if (fr) for (const id of fr.films) if (id !== f.id && s.films[id]?.stage === 'library') catalogueLift(s.films[id]!, 0.02 + (fr.hype / 100) * 0.08);
}

/** Work the player has handed to their own staff. Uses the same functions, limits and prices as rival studios, and says what it signed. */
function delegateWork(s: GameState, me: Studio): void {
  const rng = rngFor(s, 'ai');
  for (const f of activeFilms(s)) {
    if (f.studioId !== me.id) continue;
    stepAdvice(s, f);
    // Nobody is hired against a budget that came with the script or belongs to a different version of it, until the player has looked at it.
    if (waits(s, f) && (['writing', 'casting', 'greenlight'] as const).some((job) => hands(s, f, job))) hold(s, f, 'plan', `Your team is waiting on ${f.title}. Its budget needs a look before anybody is hired.`);
    const fresh = stepStuck(s, f);
    if (fresh) tell(s, f, fresh);
    // Every circuit has turned down the plan the player made, and nobody else is there. That is an answer, and it is put in front of them.
    if (refused(s, f)) raise(s, f, 'unbooked');
    if (!waits(s, f) && hands(s, f, 'casting') && (f.stage === 'packaging' || f.stage === 'preproduction') && f.purse > 0 && (missingRoles(f).length || f.directorId === null)) {
      const had = new Set(shootPeople(s, f).map((p) => p.t.id));
      castStep(s, f, f.purse, teamSkill(s, 'casting'));
      const signed = shootPeople(s, f).filter((p) => !had.has(p.t.id));
      if (signed.length) tell(s, f, `Your team signed ${list(signed.map((p) => `${p.t.name} ${p.characterId === null ? 'to direct' : `as ${f.characters.find((c) => c.id === p.characterId)!.name}`}`))} for ${f.title}.`);
    }
    if (!waits(s, f) && hands(s, f, 'writing') && f.stage === 'concept') {
      if (hireWriter(s, f, Math.max(12_000, f.people.development), teamSkill(s, 'development'))) tell(s, f, `Your team hired ${s.talent[f.script.writerId!]!.name} to write ${f.title} for ${usd(f.script.writerFee)}.`);
      else if (s.week - f.created >= PATIENCE) hold(s, f, 'writer', `Your team cannot find a writer for ${f.title} inside ${usd(f.people.development)}.`);
    }
    if (!waits(s, f) && hands(s, f, 'writing') && f.stage === 'packaging' && weakDraft(s, f)) {
      startRevision(s, f);
      tell(s, f, `Your team asked ${s.talent[f.script.writerId!]!.name} for another draft of ${f.title}.`);
    }
    if (f.stage === 'packaging' && !waits(s, f) && (modeOf(s, f, 'greenlight') !== 'manual' || hands(s, f, 'casting'))) packaged(s, f);
    if (modeOf(s, f, 'marketing') !== 'manual' && !(hands(s, f, 'release') && f.stage === 'finished') && delegateCampaign(s, f)) tell(s, f, f.campaign!.budget ? `Your team has planned the campaign for ${f.title}: ${usd(f.campaign!.budget)}.` : `${f.title} has no advertising budget, so your team has planned none.`);
    if ((hands(s, f, 'release') || (advises(s, f, 'release') && !f.release)) && f.stage === 'finished' && f.screened !== null) {
      const how = autoRelease(s, me, f, rng);
      const by = [...new Set(f.deals.map((d) => s.distributors[d.distributorId]!.name))];
      if (how === 'dated') tell(s, f, `Your team has dated ${f.title} for ${fridayLabel(f.release!.week)}, ${by.length ? `with ${list(by)}` : `and is releasing it for you with ${f.campaign!.budget ? `${usd(f.campaign!.budget)} of` : 'no paid'} advertising`}.`);
    }
  }
}
/** A finished film with a date, territories and a no from every circuit asked. Somebody who has been told to wait has heard it already. */
const refused = (s: GameState, f: Film): boolean => {
  const own = f.stage === 'finished' && !f.stuck && !f.deals.length ? f.release?.selfReleased ?? [] : [];
  const asked = s.exhibitionOffers.filter((o) => o.filmId === f.id && o.kind === 'opening');
  return own.length > 0 && asked.length >= own.length && asked.every((o) => o.status === 'withdrawn' || o.status === 'declined') && !f.release!.bookings.length && !s.distributionOffers.some((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final'));
};
/** Weeks a team looks before it says that it is not getting anywhere. */
const PATIENCE = 8;
/** Whether there are people free and suited to the first part still open who would do it for the right money. */
const openTo = (s: GameState, f: Film): boolean => {
  const c = missingRoles(f)[0];
  if (!c) return true;
  const [a, b] = shootWindow(f);
  let n = 0;
  for (const t of Object.values(s.talent)) if (t.kind === 'actor' && isFree(t, a, b) && roleFit(s, t, c, f) > 0 && interest(s, t, f, player(s), c).willing && ++n >= 6) return true;
  return false;
};
/**
 * The package is the team's to finish. With the right to greenlight it starts the shoot once everything is in place and paid for out of the budget
 * the player approved. It never raises that budget, and never spends money the studio would have to borrow.
 */
function packaged(s: GameState, f: Film): void {
  const open = missingRoles(f).length > 0 || f.directorId === null;
  if (open) {
    if (hands(s, f, 'casting') && s.week - f.created >= PATIENCE * 4) hold(s, f, 'people', `Your team has not filled every job on ${f.title}. ${openTo(s, f) ? 'What is left of the budget for people may be too little for them.' : 'Hardly anybody who suits the parts that are left wants to do this script.'}`);
    return;
  }
  if (modeOf(s, f, 'greenlight') === 'manual') return;
  // A proposal leaves the player a little time to answer it. Somebody who is busy that week may be free the next.
  if (f.plan.start < s.week + f.plan.preWeeks) nextShoot(s, f, s.week + f.plan.preWeeks + (advises(s, f, 'greenlight') ? 2 : 0));
  const why = teamCannotStart(s, f);
  if (why) return hold(s, f, 'start', `Your team cannot start ${f.title}. ${why}`);
  if (advises(s, f, 'greenlight')) return adviseStart(s, f, greenlightCost(f) - investorCash(f));
  if (greenlight(s, f.id).ok) tell(s, f, `Your team has greenlit ${f.title}. Cameras roll in ${f.plan.start - s.week} weeks.`);
}
const list = (x: string[]) => (x.length < 3 ? x.join(' and ') : `${x.slice(0, -1).join(', ')} and ${x.at(-1)}`);

/** Sets the campaign from the player's brief as soon as there is a date and territories to sell. */
export function delegateCampaign(s: GameState, f: Film): boolean {
  if (!f.release?.selfReleased.length || (f.stage !== 'finished' && f.stage !== 'scheduled') || f.campaign) return false;
  // Nobody has said what may be spent. The team can name a figure and no more, whoever runs the campaign afterwards.
  if (f.brief.budget === null && f.studioId === s.playerId) {
    const want = suggestBudget(s, f);
    if (spendable(s, s.studios[f.studioId]!) < want) return false;
    if (!s.decisions.some((d) => d.kind === 'plan' && d.filmId === f.id)) ask(s, { kind: 'plan', film: f, title: `How much may ${f.title} spend on advertising?`, body: `Your team suggests ${money(want)} of the studio's money, up to and after opening day. Nothing is spent until you approve a figure.`, options: [{ id: 'go', label: `Approve ${money(want)}`, detail: 'The team runs the campaign and stays inside this figure.' }, { id: 'none', label: 'Spend nothing', detail: 'It opens with no paid advertising. Reviews and word of mouth do the work.' }, { id: 'keep', label: 'I will run it', detail: 'Nothing is spent until you set a campaign.' }], fallback: 'keep', weeks: 3, data: { campaign: want, job: jobCode('marketing'), forced: 1 } });
    return false;
  }
  const p = planBrief(s, f, campaignRoom(f), f.brief.split, f.brief);
  if (spendable(s, s.studios[f.studioId]!) < p.budget) return false;
  f.campaign = campaignFrom(s, f, p);
  refreshInterest(s, f);
  noteForecast(s, f, f.release.bookings.length ? 'booked' : 'plan');
  return true;
}

function recordWeek(s: GameState, running: Film[]): void {
  const gross = vec();
  let tickets = 0;
  let screens = 0;
  for (const f of running) {
    const res = f.release!.weeks[f.release!.weeks.length - 1]!;
    for (let r = 0; r < 6; r++) gross[r]! += res.gross[r]!;
    tickets += sum(res.tickets);
    noteTickets(s, f, sum(res.tickets));
    screens += res.screens[0]!;
  }
  s.market.totalHistory.push({ week: s.week, gross, tickets, util: Math.round((screens / screensIn(s, 0)) * 1000) / 1000 });
  if (s.market.totalHistory.length > 52 * 12) s.market.totalHistory.shift();
  const year = calendarYear(s);
  let y = s.years[s.years.length - 1];
  if (!y || y.year !== year) s.years.push((y = { year, gross: vec(), tickets: 0, films: 0, studioGross: {}, distGross: {}, distFilms: {}, genreGross: Array.from({ length: NG }, () => 0), genreFilms: Array.from({ length: NG }, () => 0) }));
  for (let r = 0; r < 6; r++) y.gross[r]! += gross[r]!;
  y.tickets += tickets;
  for (const f of running) {
    const res = f.release!.weeks[f.release!.weeks.length - 1]!;
    if (f.release!.weeks.length === 1) y.films++;
    y.studioGross[f.studioId] = (y.studioGross[f.studioId] ?? 0) + sum(res.gross);
    const g = genreIdx(f.genre);
    y.genreGross[g]! += sum(res.gross);
    if (f.release!.weeks.length === 1) y.genreFilms[g]!++;
    // Whoever put it in North American theatres gets the credit, once.
    if (res.gross[0]) {
      const k = releasedBy(s, f);
      y.distGross[k] = (y.distGross[k] ?? 0) + res.gross[0];
      if (f.release!.weeks.length === 1) y.distFilms[k] = (y.distFilms[k] ?? 0) + 1;
    }
    const st = s.studios[f.studioId]!;
    const last = st.yearly[st.yearly.length - 1];
    if (last && last.year === year) {
      last.gross += sum(res.gross);
      if (f.release!.weeks.length === 1) last.films++;
    }
  }
}

export { weeklyOverhead };

function overheads(s: GameState, stop: (x: Stop) => void): void {
  for (const d of Object.values(s.distributors)) {
    if (d.studioId !== null) {
      // A studio's distribution arm banks into, and draws from, the studio itself.
      const st = s.studios[d.studioId]!;
      if (Math.abs(d.cash) >= 1) book(s, st, d.cash, 'Distribution arm', 'other');
      d.cash = 0;
    } else d.cash += (Math.max(d.maxMarketing * 5, 20e6) - d.cash) * 0.004;
  }
  for (const st of Object.values(s.studios)) {
    if (st.closed !== null) continue;
    book(s, st, -weeklyOverhead(s, st), st.isPlayer ? 'Payroll' : 'Overhead', st.isPlayer ? 'payroll' : 'overhead');
    if (st.isPlayer) stepLoans(s);
    if (st.cash < 0) book(s, st, st.cash * (st.isPlayer ? BAL.difficulty[s.difficulty].interest : 0.0014), 'Interest on credit', 'interest');
    const limit = creditLimit(s, st);
    if (st.cash < -limit) {
      st.distressWeeks++;
      if (st.isPlayer) {
        if (st.distressWeeks === 1 || st.distressWeeks % 4 === 0) distress(s, st);
        if (st.distressWeeks > BAL.finance.distressWeeks) {
          s.gameOver = `${st.name} could not pay its creditors and closed in ${yearName(s, calendarYear(s))}.`;
          stop({ kind: 'over', text: s.gameOver });
        }
      }
    } else st.distressWeeks = Math.max(0, st.distressWeeks - 2);
  }
}
function distress(s: GameState, st: Studio): void {
  if (s.decisions.some((d) => d.kind === 'distress')) return;
  const lib = Object.values(s.films).filter((f) => f.studioId === st.id && f.library && f.library.total > f.library.paid);
  const value = libraryValue(s, st);
  ask(s, {
    kind: 'distress',
    film: null,
    title: 'The bank is at the door',
    body: `${st.name} is past its credit limit. Without new money the studio closes in ${BAL.finance.distressWeeks - st.distressWeeks + 1} weeks.`,
    options: [
      ...(lib.length ? [{ id: 'library', label: `Sell future library income`, detail: `Raises ${usd(value)} now. You keep the films, not what they earn from here.` }] : []),
      { id: 'rescue', label: 'Take a rescue loan', detail: 'Clears the overdraft to half your limit. You repay it weekly over three years at a high rate, and lose a fifth of your reputation.' },
      { id: 'hold', label: 'Hold on', detail: 'Bet on money already on its way.' },
    ],
    fallback: 'hold',
    weeks: 3,
    data: { value },
  });
}

/** Year end: people age, studios rise, fail and arrive, and old records are trimmed. */
function endYear(s: GameState): void {
  keepView(s);
  writeYearbook(s);
  const me = s.studios[s.playerId];
  const mine = me?.yearly.find((y) => y.year === calendarYear(s));
  if (me && mine) mine.standing = { prestige: Math.round(me.prestige), commercial: Math.round(me.commercial), recognition: Math.round(me.recognition), known: knownFor(me) };
  yearlyTalent(s);
  coolPartners(s);
  fadeRivalries(s);
  settleBrands(s);
  adaptRivals(s);
  reviewCapacity(s);
  const rng = rngFor(s, 'ai');
  for (const st of Object.values(s.studios)) if (st.ai && st.closed === null && st.distributorId === null && st.cash > 240e6 && st.commercial > 58 && rng.chance(0.3)) openRivalArm(s, st);
  // Companies no longer disappear, so new ones only fill places left by closures in games begun before that rule.
  if (Object.values(s.studios).filter((x) => x.closed === null && x.ai).length < STUDIO_SEEDS.length && rng.chance(0.6)) {
    const st = makeStudio(s, rng, rng.pick(INDIE_SEEDS), true);
    news(s, { kind: 'studio', text: `${st.name}, a new ${st.tag.toLowerCase()}, has opened its doors.`, studioId: st.id, weight: 2 });
  }
  prune(s);
}
/** An independent that has grown large enough sets up its own nationwide releasing operation. */
function openRivalArm(s: GameState, st: Studio): void {
  const cost = 45e6;
  book(s, st, -cost, 'Opened a distribution arm', 'other');
  const id = newId(s);
  const top = Math.max(...st.ai!.genreBias);
  s.distributors[id] = { id, name: `${st.name} Distribution`, kind: 'specialty', studioId: st.id, leverage: 0.5, regions: [0, 1, 2, 3, 4, 5], genreBias: st.ai!.genreBias.map((g) => clamp(g / top - 0.45, -0.6, 0.5)), prestigeTaste: st.ai!.taste - 0.35, fee: 0.22, maxMarketing: 34e6, cash: 0, acquire: 3, pickups: [] };
  st.distributorId = id;
  st.ai!.strategyShift = s.week;
  news(s, { kind: 'studio', text: `${st.name} will now release its own films, and is looking for others.`, studioId: st.id, weight: 3 });
}
/** Keeps saves from growing without bound while preserving every film's public record. */
function prune(s: GameState): void {
  for (const k in s.dateNotices) if (s.week - s.dateNotices[k]! > 26) delete s.dateNotices[k];
  for (const [k, r] of Object.entries(s.relations)) {
    const [a, b] = k.split('|').map(Number) as [number, number];
    const gone = (id: number) => id > 0 && s.talent[id] !== undefined && s.talent[id]!.retired !== null;
    if (gone(a) || gone(b) || (Math.abs(r.v) < 5 && s.week - r.w > 52 * 2) || (Math.abs(r.v) < 12 && s.week - r.w > 52 * 7)) delete s.relations[k];
  }
  for (const [k, n] of Object.entries(s.negotiations)) {
    const st = s.films[n.filmId]?.stage;
    if (!st || st === 'library' || st === 'abandoned' || st === 'released') delete s.negotiations[k];
  }
  for (const f of Object.values(s.films)) {
    if ((f.stage === 'abandoned' || (f.stage === 'shelved' && s.week - (f.screened ?? f.created) > 156)) && s.week - f.created > 104 && f.studioId !== s.playerId) {
      delete s.films[f.id];
      continue;
    }
    if (f.stage !== 'library' || !f.release) continue;
    const old = s.week - f.release.week;
    f.release.pool = [];
    f.release.promised = [];
    f.release.chainScreens = [];
    f.tracking = f.tracking.slice(-24);
    if (f.reception && f.studioId !== s.playerId && f.reception.history.length > 2 && old > 20) f.reception.history = [f.reception.history[0]!, f.reception.history[f.reception.history.length - 1]!];
    if (old > 52 && f.studioId !== s.playerId) {
      f.release.daily = f.release.daily.slice(0, 7);
      f.incidents = f.incidents.slice(-2);
      f.campaign = null;
      f.awareness = vec();
      f.interest = vec();
      f.relations = [];
      if (f.reception) f.reception.crowd = null;
    }
    // Minor old releases keep their totals and lose their week-by-week detail.
    if (old > 52 * 4 && f.studioId !== s.playerId && !f.archival && sum(f.gross) < 250e6) {
      f.archival = true;
      f.release.weeks = [];
      f.release.daily = [];
      f.release.bookings = [];
    }
  }
  const needed = new Set(Object.values(s.films).filter((f) => f.stage !== 'abandoned').flatMap((f) => [f.script.writerId, f.directorId, ...f.characters.map((c) => c.actorId)]));
  for (const t of Object.values(s.talent)) {
    t.bookings = t.bookings.filter((b) => b.end > s.week - 104);
    if (t.retired !== null && t.films.length === 0 && !needed.has(t.id) && s.week - t.retired > 52) delete s.talent[t.id];
  }
  s.ledger = s.ledger.filter((e) => s.week - e.week <= 156);
  s.distributionOffers = s.distributionOffers.filter((o) => ['finished', 'scheduled', 'released'].includes(s.films[o.filmId]?.stage ?? ''));
  s.exhibitionOffers = s.exhibitionOffers.filter((o) => ['scheduled', 'released'].includes(s.films[o.filmId]?.stage ?? ''));
}
