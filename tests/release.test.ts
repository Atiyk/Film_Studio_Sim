import { inbox } from '../src/engine/insight/inbox';
import { describe, expect, it } from 'vitest';
import { advanceTo, waitingFor } from '../src/engine/advance';
import * as cmd from '../src/engine/commands';
import { FIRST_FILMS } from '../src/engine/config/presets';
import { newGame } from '../src/engine/game';
import { openingReport, results } from '../src/engine/insight/weekly';
import type { Film, GameState } from '../src/engine/types';
import { copy, lab, must, wayOut } from './helpers';

const fresh = (seed = 'first') => newGame({ seed, studioName: 'Test Pictures', color: '#2f43c4', mark: 0, difficulty: 'normal' });
const answer = (s: GameState) => { for (const d of s.decisions.slice()) must(cmd.decide(s, d.id, wayOut(d) ?? d.fallback)); };
/** The default first film: a starter idea, a team for the hiring, a signed distributor and a date eight weeks away. Commands only. */
export function firstFilm(s: GameState, ahead = 8): Film {
  const f = must(cmd.createProject(s, cmd.draftConcept(s, { ...FIRST_FILMS[0]!.pick, source: 'generated' }), FIRST_FILMS[0]!.total));
  must(cmd.setDelegation(s, f.id, { writing: 'delegate', casting: 'delegate', production: 'delegate' }));
  for (let i = 0; i < 80 && waitingFor(s, f) !== 'greenlight'; i++) { advanceTo(s, { kind: 'decision' }); answer(s); }
  const p = cmd.greenlightProblems(s, f);
  if (p.length) must(cmd.setShootDate(s, f.id, s.week + f.plan.preWeeks + 2));
  must(cmd.greenlight(s, f.id));
  for (let i = 0; i < 80 && waitingFor(s, f) !== 'release'; i++) { advanceTo(s, { kind: 'decision' }); answer(s); }
  const offers = () => s.distributionOffers.filter((o) => o.filmId === f.id && o.status === 'open').sort((a, b) => b.terms.regions.length - a.terms.regions.length);
  if (offers()[0]) must(cmd.takeDistribution(s, offers()[0]!.id));
  must(cmd.setReleaseDate(s, f.id, s.week + ahead));
  if (!f.deals.length) {
    must(cmd.setSelfRelease(s, f.id, [0]));
    must(cmd.setCampaign(s, f.id, { budget: 3e5, angle: cmd.adviseAngle(s, f), mix: cmd.suggestedMix(s, f, 3e5), holdback: 0.1 }));
  }
  if (cmd.releaseProblems(s, f).length) { cmd.askCircuits(s, f.id); for (const o of s.exhibitionOffers.filter((x) => x.filmId === f.id && x.status === 'open')) cmd.takeExhibition(s, o.id); }
  must(cmd.confirmRelease(s, f.id));
  return f;
}

describe('advancing to an opening', () => {
  it('stops the first film on its opening weekend, not a year later', () => {
    const s = fresh();
    const f = firstFilm(s);
    const [from, due] = [s.week, f.release!.week];
    expect(due - from).toBe(8);
    for (let i = 0; i < 12 && !f.release!.weeks.length; i++) { advanceTo(s, { kind: 'decision' }); answer(s); }
    // The week it opens is played, so the clock stands at the start of the next one.
    expect([s.week, f.stage, f.release!.weeks.length]).toEqual([due + 1, 'released', 1]);
  });
});

/** A finished film with a date and theatres of its own, opening `ahead` weeks from now. */
function dated(s: GameState, ahead: number): Film {
  return lab(s, { week: s.week + ahead, marketing: 1e6, prefs: { scope: 'contained' } });
}
const player = (s: GameState, f: Film) => { f.studioId = s.playerId; return f; };

describe('what stops time around an opening', () => {
  const start = () => { const s = fresh('stops'); s.settings.tour.state = 'off'; return s; };

  it('ends on the opening whichever film is being followed, and goes on from there', () => {
    const s = start();
    const [a, b] = [player(s, dated(s, 5)), player(s, dated(s, 9))];
    const due = b.release!.week;
    advanceTo(s, { kind: 'opening', filmId: b.id });
    // The other film opens first, and is worth stopping for.
    expect([s.week, a.release!.weeks.length, b.release!.weeks.length]).toEqual([a.release!.week + 1, 1, 0]);
    for (let i = 0; i < 9 && !b.release!.weeks.length; i++) { advanceTo(s, { kind: 'opening', filmId: b.id }); answer(s); }
    expect([s.week, b.release!.weeks.length]).toEqual([due + 1, 1]);
  });
  it('shows two openings in one week together, each once', () => {
    const s = start();
    const [a, b] = [player(s, dated(s, 4)), player(s, dated(s, 4))];
    const from = s.week;
    advanceTo(s, { kind: 'decision' });
    const told = results(s, from, s.week - 1).filter((x) => x.kind === 'opening').map((x) => x.filmId);
    expect(told.sort()).toEqual([a.id, b.id].sort());
    const at = s.week;
    advanceTo(s, { kind: 'weeks', n: 1 });
    expect([results(s, at, s.week - 1).filter((x) => x.kind === 'opening'), s.week]).toEqual([[], at + 1]);
  });
  it('stops for offers about to lapse before an opening that is further off', () => {
    const s = start();
    const f = player(s, dated(s, 12));
    const g = dated(s, 12);
    Object.assign(g, { stage: 'finished', release: null, campaign: null });
    g.modes.release = 'manual';
    s.distributionOffers.push({ id: 9e6, filmId: g.id, distributorId: Object.values(s.distributors)[0]!.id, status: 'open', expires: s.week + 3, note: '', countered: false, terms: { regions: [0], feePct: 0.3, marketing: 1e6, minimumGuarantee: 3e6, format: 'wide', timing: 'mutual', raise: null, recoupPct: 1, reach: [0, 0, 0, 0, 0, 0], rightsYears: 10 }, limitFee: 0.2, limitMarketing: 1e6, limitMg: 3e6 });
    const last = s.week + 3;
    advanceTo(s, { kind: 'opening', filmId: f.id });
    expect(s.week).toBe(last);
    expect(f.release!.weeks).toHaveLength(0);
  });
  it('goes from the greenlight to the first reviews without stopping for stages that ask nothing', () => {
    const s = fresh('moment');
    s.settings.tour.state = 'off';
    s.settings.modes.production = 'delegate';
    const f = firstFilm(s);
    // Put the same film back in front of the cameras.
    Object.assign(f, { stage: 'shooting', weeksLeft: 3, screened: null, release: null, campaign: null, deals: [] });
    f.modes.release = 'delegate';
    s.decisions = [];
    let jumps = 0;
    for (; jumps < 9 && f.screened === null; jumps++) { advanceTo(s, { kind: 'moment', filmId: f.id }); if (f.screened === null) expect(s.decisions.length + s.distributionOffers.length + inbox(s).filter((m) => m.week === s.week - 1).length).toBeGreaterThan(0); answer(s); }
    expect(f.stage).toBe('finished');
    expect(f.screened).toBeLessThanOrEqual(s.week);
    expect(jumps).toBeLessThan(4);
  });
  it('lets a run play to its end, and stops there', () => {
    const s = start();
    const f = player(s, dated(s, 2));
    s.settings.modes.production = 'delegate';
    advanceTo(s, { kind: 'opening', filmId: f.id });
    for (let i = 0; i < 9 && f.stage === 'released'; i++) { advanceTo(s, { kind: 'moment', filmId: f.id }); answer(s); }
    expect(f.stage).toBe('library');
    expect(s.week - f.release!.weeks.at(-1)!.week).toBeLessThanOrEqual(2);
  });
  it('passes over openings when the player chose the distance, and keeps them to be read', () => {
    const s = start();
    const f = player(s, dated(s, 3));
    s.settings.modes.production = 'delegate';
    advanceTo(s, { kind: 'date', week: s.week + 6 });
    expect(f.release!.weeks.length).toBeGreaterThan(1);
    expect(results(s, s.week - 6, s.week - 1).filter((x) => x.kind === 'opening').map((x) => x.filmId)).toEqual([f.id]);
  });
  it('says so when no theatre has booked a film, instead of running on', () => {
    const s = start();
    const f = player(s, dated(s, 3));
    s.settings.modes.production = 'delegate';
    // Nobody but the theatres has anything to ask.
    f.modes = { ...f.modes, release: 'manual', marketing: 'delegate' };
    f.release!.bookings = [];
    const due = f.release!.week;
    advanceTo(s, { kind: 'opening', filmId: f.id });
    expect(s.week).toBe(due + 1);
    // It leaves the calendar and asks, once. It does not go round looking for the same theatres.
    expect([f.stage, f.release]).toEqual(['finished', null]);
    expect(s.decisions.filter((d) => d.kind === 'impasse' && d.filmId === f.id)).toHaveLength(1);
  });
  it('stops waiting for an opening that has been called off', () => {
    const s = start();
    const f = player(s, dated(s, 6));
    f.release = null;
    f.stage = 'shelved';
    const at = s.week;
    advanceTo(s, { kind: 'opening', filmId: f.id });
    expect(s.week - at).toBeLessThanOrEqual(1);
  });
});

describe('the opening report', () => {
  it('stays as it stood that weekend, after the run and after a reload', () => {
    const s = fresh('report');
    const f = player(s, dated(s, 3));
    advanceTo(s, { kind: 'opening', filmId: f.id });
    const then = plain(openingReport(s, f));
    const again = copy(s);
    expect(plain(openingReport(again, again.films[f.id]!))).toEqual(then);
    for (let i = 0; i < 30; i++) advanceTo(s, { kind: 'weeks', n: 1 });
    expect(f.stage).toBe('library');
    expect(plain(openingReport(s, f))).toEqual(then);
    // It happened once, however often the weeks since are looked back over.
    expect(results(s, 0, s.week).filter((x) => x.kind === 'opening' && x.filmId === f.id)).toHaveLength(1);
  });
  it('claims nothing an older save did not write down', () => {
    const s = fresh('old');
    const f = player(s, dated(s, 3));
    advanceTo(s, { kind: 'opening', filmId: f.id });
    for (let i = 0; i < 12; i++) advanceTo(s, { kind: 'weeks', n: 1 });
    f.release!.opening = null;
    f.reception!.history = f.reception!.history.slice(-1);
    const r = openingReport(s, f)!;
    expect([r.audience, r.critics]).toEqual([null, null]);
    expect(r.worldwide).toBeGreaterThan(0);
  });
});
/** Everything but the live film objects, which are links and not part of the report. */
const plain = (r: ReturnType<typeof openingReport>) => JSON.parse(JSON.stringify({ ...r, film: r!.film.id, against: r!.against.map((x) => [x.film.id, x.gross]) }));
