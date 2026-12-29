import { carried } from './insight/accounts';
import { knownFor } from './insight/studio';
import { BAL } from './config/balance';
import { weekOfYear } from './config/calendar';
import { NG } from './config/genres';
import { INDIE_SEEDS } from './config/studios';
import { activeFilms, book, calendarYear, creditLimit, news, newId, rngFor, spendable, sum, vec, yearName, filmCost, filmProfit, libraryLeft } from './core';
import { autoBeats } from './systems/beats';
import { campaignFrom, planBrief } from './systems/brief';
import { stepLoans } from './systems/loans';
import { staffSkill, weeklyPayroll } from './systems/staff';
import { writeYearbook } from './systems/yearbook';
import { makeStudio } from './gen/world';
import { clamp } from './rng';
import type { Film, GameState, Studio } from './types';
import { autoRelease, castStep, hireWriter, prepareRelease, stepStudio } from './systems/ai';
import { stepAgreements } from './systems/agreements';
import { ceremony, nominate, SHOWS } from './systems/awards';
import { campaignEvents } from './systems/buzz';
import { openPools, runBoxOffice } from './systems/boxoffice';
import { announce, bidsFor, refreshOffer, reviewRuns } from './systems/distribution';
import { genreIdx, memoWeek } from './systems/filmmath';
import { stepWorldEvents } from './systems/events';
import { stepFranchises } from './systems/franchise';
import { noteSupply, stepMarket } from './systems/market';
import { refreshInterest, stepCampaign } from './systems/marketing';
import { ask, missingRoles, revisionCost, startRevision, stepProduction } from './systems/production';
import { stepProperties } from './systems/properties';
import { audienceVerdict, criticsScreening } from './systems/reception';
import { catalogueLift, closeRun, libraryValue, openingNews, stepLibrary } from './systems/results';
import { REGIONS } from './config/regions';
import { stepRights } from './systems/rights';
import { stepRoadmaps } from './systems/roadmap';
import { releasedBy } from './systems/shares';
import { yearlyTalent } from './systems/talent';
import { currentForecast, noteForecast, track } from './systems/tracking';
import { applyDecision, extensionAsk } from './systems/decisions';

export interface Stop {
  kind: 'production' | 'reviews' | 'offers' | 'release' | 'run' | 'awards' | 'money' | 'decision' | 'offer' | 'expiring' | 'over';
  text: string;
  filmId?: number;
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
  for (const d of s.decisions.slice()) if (d.expires <= s.week) applyDecision(s, d.id, d.fallback);

  // 2. The market moves, then rivals act on it.
  stepMarket(s);
  const rng = rngFor(s, 'ai');
  for (const st of rng.shuffle(Object.values(s.studios).filter((x) => x.ai && x.closed === null))) stepStudio(s, st);
  if (me) delegateWork(s, me);

  stepWorldEvents(s);
  stepAgreements(s);

  // 3. Productions advance.
  for (const f of activeFilms(s)) {
    const note = stepProduction(s, f);
    if (note && f.studioId === s.playerId) stop({ kind: 'production', text: note, filmId: f.id });
    if (f.stage === 'finished' && f.screened === null && f.weeksLeft-- <= 0) {
      criticsScreening(s, f);
      refreshInterest(s, f);
      if (f.studioId === s.playerId) {
        stop({ kind: 'reviews', text: `First reviews: ${f.reception!.critics}% of critics approve of ${f.title}.`, filmId: f.id });
        if (!f.delegate.release) {
          const bids = bidsFor(s, f, rngFor(s, 'offers'));
          s.distributionOffers.push(...bids);
          stop({ kind: 'offers', text: bids.length ? `${bids.length} distributor${bids.length > 1 ? 's' : ''} made an offer for ${f.title}.` : `No distributor made an offer for ${f.title}.`, filmId: f.id });
        }
      }
    }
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
      if (f.budget.physical > 40e6) news(s, { kind: 'delay', text: `${f.title} will not make its date and has been pushed back.`, filmId: f.id, studioId: f.studioId, weight: 2 });
    }
  }

  // 5. The week at the movies.
  const running = runBoxOffice(s);
  for (const f of running) {
    if (f.release!.weeks.length === 1) {
      openingNews(s, f);
      if (f.studioId === s.playerId) stop({ kind: 'release', text: `${f.title} has opened.`, filmId: f.id });
    }
  }
  const done = reviewRuns(s, running, (f, r, screens, weeks) => extensionAsk(s, f, r, screens, weeks));
  for (const f of done) {
    closeRun(s, f);
    if (f.studioId === s.playerId) stop({ kind: 'run', text: `${f.title} has finished its theatrical run.`, filmId: f.id });
  }
  recordWeek(s, running);

  // 6. Everything on a slower clock.
  stepLibrary(s);
  stepFranchises(s);
  stepProperties(s, BAL.world.properties);
  stepRoadmaps(s);
  stepRights(s);
  s.filmMarket = s.filmMarket.filter((m) => s.films[m.filmId]?.stage === 'finished');
  overheads(s, stop);
  for (const show of ['meridian', 'laurel'] as const) {
    const D = SHOWS[show];
    const rec = w === D.nominations ? nominate(s, show) : w === D.ceremony ? ceremony(s, show) : null;
    if (rec && me && rec.categories.some((c) => c.nominees.some((n) => s.films[n.filmId]!.studioId === me.id))) stop({ kind: 'awards', text: w === D.ceremony ? `The ${D.name} have been handed out.` : `You have ${D.name} nominations.` });
  }
  for (const o of s.distributionOffers) if ((o.status === 'open' || o.status === 'final') && o.expires < s.week) o.status = 'withdrawn';
  for (const o of s.exhibitionOffers) refreshOffer(s, o);
  if (w === 52) endYear(s);
  const q = s.books[s.books.length - 1];
  if (q && w % 13 === 0) q.carried = carried(s);
  if (s.news.length > 900) s.news = s.news.filter((n, i) => i > s.news.length - 500 || n.weight >= 3 || n.studioId === s.playerId);

  s.week++;
  for (const d of s.decisions) if (!known.has(d.id)) stop({ kind: 'decision', text: d.title, ...(d.filmId !== null ? { filmId: d.filmId } : {}) });
  for (const o of s.propertyOffers) if (o.id > knownOffers) stop({ kind: 'offer', text: `New material: ${s.properties[o.propertyId]!.title}.` });
  if (me && had >= 0 && me.cash < 0) stop({ kind: 'money', text: 'The studio has run out of cash and is living on credit.' });
  // The last week an answer still counts.
  const last = new Set(s.distributionOffers.filter((o) => (o.status === 'open' || o.status === 'final') && o.expires === s.week).map((o) => o.filmId));
  for (const id of last) {
    const f = s.films[id]!;
    if (f.studioId === s.playerId && f.stage === 'finished' && !f.delegate.release) stop({ kind: 'expiring', text: `Offers for ${f.title} lapse after this week.`, filmId: id });
  }
  for (const p of Object.values(s.properties)) if (p.optionedBy === s.playerId && p.ownerId === null && p.optionUntil === s.week + 1) stop({ kind: 'expiring', text: `Your option on ${p.title} runs out next week.` });
  return report;
}

function open(s: GameState, f: Film, stop: (x: Stop) => void): void {
  const rel = f.release!;
  if (!rel.bookings.length) {
    rel.week = s.week + 2;
    if (rel.moves++ > 5) {
      f.stage = 'finished';
      f.release = null;
      f.campaign = null;
      rel.selfReleased = [];
    }
    if (f.studioId === s.playerId) stop({ kind: 'release', text: `${f.title} could not open: no theatre has booked it.`, filmId: f.id });
    return;
  }
  refreshInterest(s, f);
  audienceVerdict(s, f);
  // Results are judged against this: the plan as it really stood on opening day, with real tracking and real screens.
  f.expected = f.studioId === s.playerId ? noteForecast(s, f, 'final').opening : currentForecast(s, f, 'final').opening;
  openPools(s, f);
  noteSupply(s, f);
  f.stage = 'released';
  // A new chapter sends people back to the old ones, as long as they have heard of it.
  const fr = f.franchiseId === null ? undefined : s.franchises[f.franchiseId];
  if (fr) for (const id of fr.films) if (id !== f.id && s.films[id]?.stage === 'library') catalogueLift(s.films[id]!, 0.02 + (fr.hype / 100) * 0.08);
}

/** Work the player has handed to their own staff. Uses the same functions, limits and prices as rival studios. */
function delegateWork(s: GameState, me: Studio): void {
  const rng = rngFor(s, 'ai');
  for (const f of activeFilms(s)) {
    if (f.studioId !== me.id) continue;
    if (f.delegate.casting && (f.stage === 'packaging' || f.stage === 'preproduction') && f.purse > 0 && (missingRoles(f).length || f.directorId === null)) castStep(s, f, f.purse, 0.8 + staffSkill(s, me.id, 'casting') * 0.24);
    if (f.delegate.writing && f.stage === 'concept') hireWriter(s, f, Math.max(12_000, f.people.development), 0.8 + staffSkill(s, me.id, 'development') * 0.24);
    if (f.delegate.writing && f.stage === 'packaging' && f.script.quality < 56 && f.script.drafts < 3 && f.directorId === null && f.characters.every((c) => c.actorId === null) && f.script.writerId !== null && s.talent[f.script.writerId]!.retired === null && f.costs.development + revisionCost(f) <= f.people.development * 1.02) startRevision(s, f);
    if (f.delegate.marketing && !f.delegate.release) delegateCampaign(s, f);
    if (f.delegate.release && f.stage === 'finished' && f.screened !== null) autoRelease(s, me, f, rng);
  }
}

/** Sets the campaign from the player's brief as soon as there is a date and territories to sell. */
export function delegateCampaign(s: GameState, f: Film): boolean {
  if (!f.release?.selfReleased.length || (f.stage !== 'finished' && f.stage !== 'scheduled') || f.campaign) return false;
  const p = planBrief(s, f, f.brief.budget, f.brief.objective);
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
    screens += res.screens[0]!;
  }
  s.market.totalHistory.push({ week: s.week, gross, tickets, util: Math.round((screens / REGIONS[0]!.screens) * 1000) / 1000 });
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

/** What a studio's standing staff cost each week. The player pays exactly for the people they have hired. */
export const weeklyOverhead = (s: GameState, st: Studio): number =>
  st.isPlayer ? weeklyPayroll(s) : Math.round(st.ai!.slate * (4_000 + Math.exp(st.ai!.budgetMu) * 0.0013) + (st.distributorId !== null ? 150_000 + Math.exp(st.ai!.budgetMu) * 0.006 : 0));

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
      ...(lib.length ? [{ id: 'library', label: `Sell future library income`, detail: `Raises $${(value / 1e6).toFixed(1)}M now. You keep the films, not what they earn from here.` }] : []),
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
  writeYearbook(s);
  const me = s.studios[s.playerId];
  const mine = me?.yearly.find((y) => y.year === calendarYear(s));
  if (me && mine) mine.standing = { prestige: Math.round(me.prestige), commercial: Math.round(me.commercial), recognition: Math.round(me.recognition), known: knownFor(me) };
  yearlyTalent(s);
  const rng = rngFor(s, 'ai');
  for (const st of Object.values(s.studios)) {
    if (!st.ai || st.closed !== null) continue;
    const ai = st.ai;
    const limit = creditLimit(s, st);
    st.prestige = clamp(st.prestige * 0.985, 0, 100);
    st.commercial = clamp(st.commercial * 0.985, 0, 100);
    // What the last two years of releases made on what they cost. Income from the old library would hide a bad slate.
    const recent = Object.values(s.films).filter((f) => f.studioId === st.id && f.release !== null && f.release.weeks.length > 0 && s.week - f.release.week <= 104 && f.stage === 'library');
    const back = sum(recent.map((f) => filmProfit(f) + libraryLeft(f))) / Math.max(1, sum(recent.map(filmCost)));
    if (st.cash < -limit * 0.5 && ai.strategyShift < s.week - 40) {
      ai.slate = Math.max(2, ai.slate * 0.75);
      ai.budgetMu = Math.max(Math.log(0.8e6), ai.budgetMu - 0.28);
      ai.range = [ai.range[0] * 0.8, ai.range[1] * 0.8];
      ai.strategyShift = s.week;
      news(s, { kind: 'distress', text: `${st.name} is cutting its slate after a run of losses.`, studioId: st.id, weight: 3 });
    } else if (recent.length > 2 && back < BAL.ai.trimBelow && rng.chance(0.6)) {
      // A crowded market pays everyone less. Studios feel it and make fewer, cheaper films until it pays again.
      ai.slate = Math.max(2, ai.slate * 0.95);
      ai.budgetMu = Math.max(Math.log(0.8e6), ai.budgetMu - 0.05);
    } else if (st.cash > limit * 2.5 && recent.length > 2 && back > BAL.ai.growAbove && rng.chance(0.5)) {
      ai.slate = Math.min(22, ai.slate * 1.03 + 0.08);
      ai.budgetMu = Math.min(Math.log(130e6), ai.budgetMu + 0.04);
      ai.range = [ai.range[0], Math.min(280e6, ai.range[1] * 1.05)];
    }
    // Cash beyond what the slate can use goes back to owners.
    const comfortable = Math.exp(ai.budgetMu) * ai.slate * 1.9;
    if (st.cash > comfortable) book(s, st, -(st.cash - comfortable) * 0.7, 'Dividends', 'finance');
    if (st.distributorId === null && st.cash > 240e6 && st.commercial > 58 && rng.chance(0.3)) openRivalArm(s, st);
    if (rng.chance(0.07)) {
      const g = rng.int(0, ai.genreBias.length - 1);
      ai.genreBias[g] = Math.max(...ai.genreBias) * rng.range(0.5, 1);
      ai.strategyShift = s.week;
    }
    // Success breeds more of the same.
    st.identity.genre.forEach((x, i) => (ai.genreBias[i] = Math.max(0.01, ai.genreBias[i]! * (0.9 + x * 0.3))));
    // A producer with nothing in the works and no money to start anything finds new backers or shuts.
    const idle = st.cash < Math.exp(ai.budgetMu) * 0.6 && !activeFilms(s).some((f) => f.studioId === st.id && f.stage !== 'released');
    if ((st.distressWeeks > 60 && st.cash < -limit * 1.4) || (idle && rng.chance(0.35))) closeStudio(s, st);
    else if (idle || (st.cash < -limit && rng.chance(0.5))) {
      book(s, st, Math.max(0, -st.cash) + Math.exp(ai.budgetMu) * 4, 'New investors', 'finance');
      st.distressWeeks = 0;
      ai.genreBias = ai.genreBias.map((x) => Math.max(0.05, x * rng.range(0.5, 1.7)));
      news(s, { kind: 'studio', text: `${st.name} has new owners and a new plan.`, studioId: st.id, weight: 2 });
    }
  }
  const alive = Object.values(s.studios).filter((x) => x.closed === null && x.ai).length;
  if (alive < 17 || (alive < 25 && rng.chance(0.3))) {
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
export function closeStudio(s: GameState, st: Studio): void {
  st.closed = s.week;
  const heirs = Object.values(s.studios).filter((x) => x.closed === null && x.ai && x.cash > 50e6);
  const rng = rngFor(s, 'ai');
  for (const fr of Object.values(s.franchises)) if (fr.ownerId === st.id && heirs.length) fr.ownerId = rng.weighted(heirs, (h) => h.cash).id;
  // Whatever it had put up for sale is no longer its to sell.
  s.listings = s.listings.filter((l) => l.sellerId !== st.id);
  for (const f of activeFilms(s)) {
    if (f.studioId !== st.id) continue;
    if (f.stage === 'released' || f.stage === 'scheduled') continue;
    for (const c of f.characters) if (c.actorId !== null) s.talent[c.actorId]!.bookings = s.talent[c.actorId]!.bookings.filter((b) => b.filmId !== f.id);
    if (f.directorId !== null) s.talent[f.directorId]!.bookings = s.talent[f.directorId]!.bookings.filter((b) => b.filmId !== f.id);
    if (f.script.writerId !== null) s.talent[f.script.writerId]!.bookings = s.talent[f.script.writerId]!.bookings.filter((b) => b.filmId !== f.id);
    f.stage = 'abandoned';
    f.release = null;
  }
  s.active = s.active.filter((id) => s.films[id]!.stage !== 'abandoned');
  if (st.distributorId !== null) s.distributors[st.distributorId]!.studioId = null;
  news(s, { kind: 'distress', text: `${st.name} has closed. Its franchises have been sold to rivals.`, studioId: st.id, weight: 4 });
}

/** Keeps saves from growing without bound while preserving every film's public record. */
function prune(s: GameState): void {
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
    if (f.stage === 'abandoned' && s.week - f.created > 104 && f.studioId !== s.playerId) {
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
  s.distributionOffers = s.distributionOffers.filter((o) => ['finished', 'scheduled'].includes(s.films[o.filmId]?.stage ?? ''));
  s.exhibitionOffers = s.exhibitionOffers.filter((o) => ['scheduled', 'released'].includes(s.films[o.filmId]?.stage ?? ''));
}
