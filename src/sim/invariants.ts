/** Rules the simulation must never break, whatever the player or the seed does. Returns a description of each breach. */
import { BAL } from '../engine/config/balance';
import { CHAINS, REGIONS } from '../engine/config/regions';
import { screensOf } from '../engine/systems/screens';
import { filmCost, sum } from '../engine/core';
import { exposure } from '../engine/systems/budget';
import { TOKENS } from '../engine/gen/synopsis';
import type { GameState } from '../engine/types';
import { entitlement } from '../engine/systems/boxoffice';

export const violations = (s: GameState) => checkInvariants(s);
export function checkInvariants(s: GameState): string[] {
  const bad: string[] = [];
  const say = (ok: boolean, text: string) => {
    if (!ok) bad.push(text);
  };
  scan(s, 'state', bad);
  for (const t of Object.values(s.talent)) {
    const b = t.bookings.slice().sort((x, y) => x.start - y.start);
    for (let i = 1; i < b.length; i++) say(b[i]!.start >= b[i - 1]!.end, `${t.name} is booked twice in week ${b[i]!.start}`);
    say(t.fame >= 0 && t.fame <= 100 && t.reputation >= 0 && t.reputation <= 100 && t.skills.every((x) => x >= 1 && x <= 100), `${t.name} has a rating out of range`);
  }
  const used = CHAINS.map(() => 0);
  for (const f of Object.values(s.films)) {
    if (f.reception) {
      const r = f.reception;
      say(r.critics >= 1 && r.critics <= 99 && r.audience >= 0 && r.audience <= 10 && r.fans >= 0 && r.fans <= 5, `${f.title} has a rating out of range`);
    }
    const crowd = f.reception?.crowd;
    if (crowd && f.release) say(Math.abs(sum(crowd.saw) - f.tickets) <= 1, `${f.title} counted ${sum(crowd.saw)} people for ${f.tickets} tickets`);
    say(f.crossId === null || f.crossId !== f.franchiseId, `${f.title} crosses over with its own series`);
    say(Object.values(f.costs).every((x) => x >= 0), `${f.title} has a negative cost`);
    say(f.characters.every((c, i) => c.actorId === null || f.characters.findIndex((x) => x.actorId === c.actorId) === i), `${f.title} has one actor in two roles`);
    if (!f.archival) say(f.receipts === f.theatrical + f.ancillary, `${f.title} receipts do not add up`);
    // A premise may only mention people who are in the film.
    for (const m of f.synopsis.matchAll(TOKENS)) say(f.characters.some((c) => c.id === Number(m[1])), `${f.title} has a premise about someone who is not in it`);
    for (const r of f.relations) say(f.characters.some((c) => c.id === r.a) && f.characters.some((c) => c.id === r.b), `${f.title} has a relationship with nobody at one end`);
    if (f.authorized !== null && f.stage !== 'abandoned') {
      const x = exposure(f);
      say(!['shooting', 'post', 'finished', 'scheduled', 'released'].includes(f.stage) || f.costs.development + f.costs.talent + f.costs.physical + f.costs.overrun + Math.min(f.costs.post, f.budget.post) <= f.authorized + 6, `${f.title} spent ${Math.round(x.spent)} of an approved ${f.authorized}`);
    }
    say(f.investorPaid <= f.receipts * f.equity.share + f.equity.amount + 400, `${f.title} overpaid its investors`);
    for (let r = 0; r < 6; r++) say(f.deals.filter((d) => d.regions.includes(r)).length <= 1, `${f.title} was sold twice in one territory`);
    for (const d of f.deals) say(d.paidToProducer <= entitlement(d, true) + 1, `${f.title} was paid more than its deal allows`);
    if (f.release?.weeks.length && !f.archival) {
      say(f.release.weeks.every((w, i, a) => i === 0 || w.week === a[i - 1]!.week + 1), `${f.title} has a gap in its run`);
      say(Math.abs(sum(f.release.weeks.map((w) => sum(w.gross))) - sum(f.gross)) < 1, `${f.title} gross does not match its weeks`);
      const caps = f.release.weeks.every((w) => w.tickets.every((x, r) => x <= w.screens[r]! * 7 * 250 + 1));
      say(caps, `${f.title} sold more tickets than its seats`);
      // Contracts are honoured: the full count in the first week, never fewer than the minimum after it.
      const now = f.release.weeks[f.release.weeks.length - 1]!;
      for (const b of f.release.bookings) {
        if (b.closed || f.stage !== 'released') continue;
        const first = f.release.weeks[0]!;
        if (f.release.weeks.length === 1 && first.week === b.fullWeek) say(first.screens[b.region]! >= b.openingScreens, `${f.title} opened on ${first.screens[b.region]} of ${b.openingScreens} agreed screens`);
        else if (now.week < b.until && now.week > b.fullWeek) say(now.screens[b.region]! >= b.floor, `${f.title} fell below its guaranteed screens`);
      }
      if (f.stage === 'released') f.release.chainScreens.forEach((x, c) => (used[c]! += x));
    }
    if (f.stage === 'library' && !f.archival) say(filmCost(f) > 0, `${f.title} cost nothing`);
  }
  CHAINS.forEach((c, i) => say(used[i]! <= screensOf(s, i), `${c.name} is running ${used[i]} of ${screensOf(s, i)} screens`));
  s.market.screens.forEach((n, r) => say(n >= REGIONS[r]!.screens && n <= Math.round(REGIONS[r]!.screens * BAL.capacity.ceiling), `${REGIONS[r]!.name} has ${n} screens`));
  const pacts = Object.values(s.agreements);
  for (const a of pacts) say(s.talent[a.talentId]?.pact === a.id, `agreement ${a.id} is not held by its person`);
  for (const t of Object.values(s.talent)) say(t.pact === null || s.agreements[t.pact] !== undefined, `${t.name} points at an agreement that has ended`);
  for (const x of s.roadmap) say(s.franchises[x.franchiseId] !== undefined, `chapter ${x.title} has no series`);
  for (const l of s.listings) say(s.franchises[l.franchiseId]?.ownerId === l.sellerId, `listing ${l.id} is not by the owner`);
  for (const y of s.years) say(sum(Object.values(y.distGross)) <= y.gross[0] + 1, `year ${y.year} credits more North American gross than was taken`);
  for (const y of s.years) say(Math.abs(sum(Object.values(y.studioGross)) - sum(y.gross)) <= Math.max(2, sum(y.gross) * 1e-6), `year ${y.year} does not add up by studio`);
  // A record only ever changes hands for a better one, in the order it happened.
  const last = new Map<string, { value: number; week: number }>();
  for (const r of s.records ?? []) {
    const was = last.get(r.key);
    say(!was || (r.value > was.value && r.week >= was.week), `record ${r.key} went to a lesser figure`);
    last.set(r.key, r);
  }
  for (const fr of Object.values(s.franchises)) {
    say(new Set(fr.films).size === fr.films.length, `${fr.name} counts a film twice`);
    for (const c of fr.characters) {
      say(new Set(c.faces.map((x) => x.actorId)).size === c.faces.length, `${c.name} lists an actor twice`);
      const seen = c.faces.flatMap((x) => x.films);
      say(new Set(seen).size === seen.length, `${c.name} counts a film twice`);
    }
  }
  say(new Set(s.yearbooks.map((y) => y.year)).size === s.yearbooks.length && new Set(s.views.map((x) => x.year)).size === s.views.length, 'a year was written up twice');
  for (const f of Object.values(s.films)) {
    if (f.home) say(f.home.votes.length <= 4 && f.home.pool >= 0 && f.home.votes.every((x) => x >= 0), `${f.title} has impossible votes at home`);
    if (f.studioId !== s.playerId) continue;
    // Films that closed before advertising was approved by figure have no figure, and none is made up for them.
    const closed = f.stage === 'library' || f.stage === 'abandoned';
    say(f.adsPaid <= 0 || (f.brief.budget === null ? closed : f.adsPaid <= f.brief.budget + 1), `${f.title} has spent more on advertising than was approved`);
    say(Math.round(sum(Object.values(f.brief.split))) === 100, `${f.title} has a campaign split that is not 100%`);
  }
  for (const id of s.active) say(!['library', 'abandoned', 'shelved', 'held'].includes(s.films[id]?.stage ?? 'abandoned'), `film ${id} is active but finished`);
  return bad;
}
function scan(x: unknown, path: string, bad: string[]): void {
  if (bad.length > 20) return;
  if (typeof x === 'number') {
    if (!Number.isFinite(x) || Object.is(x, -0)) bad.push(`${path} is ${Object.is(x, -0) ? '-0' : x}`);
  } else if (x === undefined) bad.push(`${path} is undefined`);
  else if (x && typeof x === 'object') for (const k in x) if (k !== 'lateFrom') scan((x as Record<string, unknown>)[k], `${path}.${k}`, bad);
}
