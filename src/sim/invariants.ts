/** Rules the simulation must never break, whatever the player or the seed does. Returns a description of each breach. */
import { CHAINS } from '../engine/config/regions';
import { filmCost, sum } from '../engine/core';
import type { GameState } from '../engine/types';
import { entitlement } from '../engine/systems/boxoffice';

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
    say(Object.values(f.costs).every((x) => x >= 0), `${f.title} has a negative cost`);
    say(f.characters.every((c, i) => c.actorId === null || f.characters.findIndex((x) => x.actorId === c.actorId) === i), `${f.title} has one actor in two roles`);
    if (!f.archival) say(f.receipts === f.theatrical + f.ancillary, `${f.title} receipts do not add up`);
    say(f.investorPaid <= f.receipts * f.equity.share + f.equity.amount + 400, `${f.title} overpaid its investors`);
    for (const d of f.deals) say(d.paidToProducer <= entitlement(d, true) + 1, `${f.title} was paid more than its deal allows`);
    if (f.release?.weeks.length && !f.archival) {
      say(f.release.weeks.every((w, i, a) => i === 0 || w.week === a[i - 1]!.week + 1), `${f.title} has a gap in its run`);
      say(Math.abs(sum(f.release.weeks.map((w) => sum(w.gross))) - sum(f.gross)) < 1, `${f.title} gross does not match its weeks`);
      const caps = f.release.weeks.every((w) => w.tickets.every((x, r) => x <= w.screens[r]! * 7 * 250 + 1));
      say(caps, `${f.title} sold more tickets than its seats`);
      if (f.stage === 'released') f.release.chainScreens.forEach((x, c) => (used[c]! += x));
    }
    if (f.stage === 'library' && !f.archival) say(filmCost(f) > 0, `${f.title} cost nothing`);
  }
  CHAINS.forEach((c, i) => say(used[i]! <= c.screens, `${c.name} is running ${used[i]} of ${c.screens} screens`));
  for (const id of s.active) say(!['library', 'abandoned', 'shelved'].includes(s.films[id]?.stage ?? 'abandoned'), `film ${id} is active but finished`);
  return bad;
}
function scan(x: unknown, path: string, bad: string[]): void {
  if (bad.length > 20) return;
  if (typeof x === 'number') {
    if (!Number.isFinite(x)) bad.push(`${path} is ${x}`);
  } else if (x === undefined) bad.push(`${path} is undefined`);
  else if (x && typeof x === 'object') for (const k in x) if (k !== 'lateFrom') scan((x as Record<string, unknown>)[k], `${path}.${k}`, bad);
}
