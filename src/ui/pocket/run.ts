import * as cmd from '../../engine/commands';
import { FIRST_FILMS } from '../../engine/config/presets';
import { DIGITAL_BUYERS } from '../../engine/config/digital';
import { dateOf } from './words';
import { player, sum } from '../../engine/core';
import { advanceWeek } from '../../engine/game';
import { adviseDates } from '../../engine/insight/dates';
import { refusal, voices } from '../../engine/insight/desk';
import { bottomLine } from '../../engine/insight/money';
import { liveOffers, regionNames } from '../../engine/insight/offers';
import { evenAt, routes } from '../../engine/insight/routes';
import { budgetTotal } from '../../engine/systems/budget';
import { synopsisText } from '../../engine/gen/synopsis';
import { missingRoles, revisionCost } from '../../engine/systems/production';
import { screeningCost } from '../../engine/systems/screening';
import type { Character, Film, GameState, Talent, TalentKind } from '../../engine/types';
import { usd } from '../../engine/usd';
import { planFor, type Row, rowsFor, shortlist } from '../talentTools';

/**
 * One film as a run of two-way choices. Every choice is a command of the full game and every week is the full game's week, so there are no rules here:
 * only which question comes next, which two answers are offered, and what nobody is asked about.
 */
export type Gauge = 'cash' | 'public' | 'critics' | 'talent';
export interface Choice { label: string; /** What this answer can move, now or later in the film. */ moves: Gauge[]; do: () => void }
export interface Card {
  id: string;
  /** Whoever is talking, or the film itself. */
  who: { talent: Talent; /** The other one, when it is between two. */ or?: Talent } | { film: Film } | null;
  name: string;
  line: string;
  facts: string[];
  choices: [Choice] | [Choice, Choice];
}
export interface Run {
  filmId: number | null;
  /** Questions this film has had already. */
  asked: string[];
  /** Two people up for the same job, and then the one being talked to. */
  talks: { kind: TalentKind; roleId: number | null; talentId: number } | null;
  passed: number[];
  films: number;
}
export const begin = (): Run => ({ filmId: null, asked: [], talks: null, passed: [], films: 0 });
export const gauges = (s: GameState): Record<Gauge, number> => {
  const p = player(s);
  // A new name has almost no standing, so the first steps up are drawn larger than the later ones.
  const low = (x: number) => Math.sqrt(Math.max(0, x) / 100);
  return { cash: Math.max(0, p.cash) / (Math.max(0, p.cash) + 10e6), public: low(p.commercial), critics: low(p.prestige), talent: p.talentStanding / 100 };
};

const ok = (r: { ok: boolean }) => r.ok;
const filmOf = (s: GameState, r: Run): Film | null => (r.filmId === null ? null : (s.films[r.filmId] ?? null));
const once = (r: Run, id: string): boolean => (r.asked.includes(id) ? false : (r.asked.push(id), true));
const two = (a: Choice, b: Choice): [Choice, Choice] => [a, b];
const jobName = (kind: TalentKind, c: Character | null) => (kind === 'writer' ? 'writer' : kind === 'director' ? 'director' : `to play ${c!.name}`);

/** Two people worth a choice: the sound suggestion, and the strongest or best known the money could stretch to. */
function pair(s: GameState, r: Run, f: Film, kind: TalentKind, role: Character | null): [Row, Row] | [Row] | null {
  const job = { film: f, kind, role };
  const fair = (x: Row) => x.free && x.willing && !x.dead && !r.passed.includes(x.t.id) && !f.characters.some((c) => c.actorId === x.t.id);
  const safe = shortlist(s, job).map((x) => x.row).find(fair) ?? rowsFor(s, kind, job).filter(fair).sort((a, b) => a.ask - b.ask)[0];
  if (!safe) return null;
  const room = Math.max(planFor(job) * (kind === 'actor' ? 0.7 : 1.3), safe.ask * 1.3);
  const other = rowsFor(s, kind, job).filter((x) => fair(x) && x.t.id !== safe.t.id && x.ask > safe.ask * 1.15 && x.ask <= room && (x.fit ?? 0) > (safe.fit ?? 0) - 12 && ((x.fit ?? 0) > (safe.fit ?? 0) + 2 || x.t.fame > safe.t.fame + 12))
    .sort((a, b) => (b.fit ?? 0) + b.t.fame * 0.2 - (a.fit ?? 0) - a.t.fame * 0.2)[0];
  // With nobody dearer worth it, somebody a little better or a little cheaper is still a choice. Dearer and worse is not.
  const rest = rowsFor(s, kind, job).filter((x) => fair(x) && x.t.id !== safe.t.id && x.ask <= room).sort((a, b) => (b.fit ?? 0) - (a.fit ?? 0));
  const next = other ?? rest.find((x) => (x.ask - safe.ask) * ((x.fit ?? 0) - (safe.fit ?? 0)) > 0) ?? rest[0];
  return next ? [safe, next] : [safe];
}
/** Hires at the ask. In the full game this is the button that says so. */
function pay(s: GameState, f: Film, t: Talent, roleId: number | null): boolean {
  const talks = cmd.approach(s, f.id, t.id, roleId);
  const n = talks.ok ? talks.value.negotiation : null;
  if (!n || n.status !== 'open') return false;
  let done = cmd.offer(s, f.id, t.id, roleId, n.ask);
  // Once a film is greenlit, a dearer stand-in has to be added to its budget first.
  if (!done.ok && f.stage === 'preproduction' && ok(cmd.raiseBudget(s, f.id, n.ask))) done = cmd.offer(s, f.id, t.id, roleId, n.ask);
  return done.ok && done.value.accepted;
}
function hired(r: Run, t: Talent, done: boolean): void {
  r.talks = null;
  if (!done) r.passed.push(t.id);
}
function hire(s: GameState, r: Run, f: Film, kind: TalentKind, role: Character | null): Card | null {
  const moves: Gauge[] = kind === 'actor' ? ['cash', 'public', 'critics'] : ['cash', 'critics'];
  const id = `${kind}${role?.id ?? ''}`;
  if (r.talks) {
    const t = s.talent[r.talks.talentId]!;
    const got = cmd.approach(s, f.id, t.id, r.talks.roleId);
    const n = got.ok ? got.value.negotiation : null;
    if (!n || n.status !== 'open') { hired(r, t, false); return null; }
    const low = Math.round((n.ask * 0.88) / 1000) * 1000;
    const said = n.attempts > 0 ? refusal(s, t, n.attempts, n.ask) : `The price is ${usd(n.ask)}.`;
    const first = n.attempts === 0;
    return {
      id: `${id}-fee${n.attempts}`, who: { talent: t }, name: `${t.name}, ${jobName(kind, role)}`, line: said,
      facts: [first ? 'A lower offer may be refused, and then the price goes up.' : 'They asked for less before.'],
      choices: two(
        first
          ? { label: `Offer ${usd(low)}`, moves: ['cash', 'talent'], do: () => { const x = cmd.offer(s, f.id, t.id, r.talks!.roleId, low); if (!x.ok) hired(r, t, false); else if (x.value.accepted) hired(r, t, true); } }
          : { label: 'Find somebody else', moves, do: () => hired(r, t, false) },
        { label: `Pay the ${usd(n.ask)}`, moves: ['cash'], do: () => hired(r, t, pay(s, f, t, r.talks!.roleId)) },
      ),
    };
  }
  const both = pair(s, r, f, kind, role);
  if (!both) return null;
  const start = (x: Row) => () => { r.talks = { kind, roleId: role?.id ?? null, talentId: x.t.id }; };
  const now = (x: Row) => () => hired(r, x.t, pay(s, f, x.t, role?.id ?? null));
  // One haggle for each kind of job is a story. One for every part is a chore.
  const go = kind !== 'actor' || !r.asked.includes('haggled') ? start : now;
  if (both.length === 1) return { id, who: { talent: both[0].t }, name: `${both[0].t.name}, ${jobName(kind, role)}`, line: 'Nobody else is free, willing and within reach.', facts: [`${both[0].t.name} is ${known(both[0].t)}.`], choices: [{ label: `Hire for ${usd(both[0].ask)}`, moves, do: now(both[0]) }] };
  const [a, b] = both;
  if (kind === 'actor') r.asked.push('haggled');
  return {
    id, who: { talent: a.t, or: b.t }, name: kind === 'actor' ? `Who plays ${role!.name}?` : `Who ${kind === 'writer' ? 'writes' : 'directs'} it?`, line: `${a.t.name} or ${b.t.name}.`,
    facts: [`${a.t.name}: ${known(a.t)}, asks ${usd(a.ask)}.`, `${b.t.name}: ${known(b.t)}, asks ${usd(b.ask)}.`],
    choices: two({ label: a.t.name, moves, do: go(a) }, { label: b.t.name, moves, do: go(b) }),
  };
}
const known = (t: Talent) => `${t.skills[0] >= 80 ? 'superb' : t.skills[0] >= 68 ? 'very good' : t.skills[0] >= 55 ? 'good' : 'uneven'} and ${t.fame >= 60 ? 'famous' : t.fame >= 30 ? 'known' : 'hardly known'}`;

/** What is settled without a question: parts nobody would stop for, a start that fits the calendar, and a plan that covers what was signed. */
function prepare(s: GameState, r: Run, f: Film): void {
  for (const c of missingRoles(f)) {
    if (c.importance === 'lead') continue;
    for (let i = 0; i < 6 && c.actorId === null; i++) {
      const x = pair(s, r, f, 'actor', c);
      if (!x) break;
      if (!pay(s, f, x[0].t, c.id)) r.passed.push(x[0].t.id);
    }
  }
  if (missingRoles(f).length) cmd.setDelegation(s, f.id, { casting: true });
  for (let w = s.week + f.plan.preWeeks; f.plan.start < s.week + f.plan.preWeeks && w < s.week + f.plan.preWeeks + 12; w++) if (ok(cmd.setShootDate(s, f.id, w))) break;
  const over = f.authorized === null ? 0 : f.costs.development + cmd.greenlightCost(f) - f.authorized;
  if (over > 0) cmd.setBudgetTotal(s, f.id, budgetTotal(f) + Math.ceil(over / 1000) * 1000);
}
/** The team takes over whatever a phone in a queue is no place for: circuits, campaigns and small print. */
const handOver = (s: GameState, f: Film) => cmd.setDelegation(s, f.id, { release: true, marketing: true });

function packaging(s: GameState, r: Run, f: Film): Card | null {
  const drafts = f.script.drafts;
  if (drafts === 1 && f.directorId === null && once(r, 'draft')) {
    const t = s.talent[f.script.writerId!]!;
    const cost = revisionCost(f, 'polish');
    if (!cmd.revisionBlock(f, 'polish')) return {
      id: 'draft', who: { talent: t }, name: `${t.name}, your writer`, line: 'It is done. Or it is a draft. That is up to you.', facts: [`Your reader gives it about ${Math.round(f.script.quality / 5) * 5} out of 100.`],
      choices: two({ label: 'Shoot this one', moves: [], do: () => undefined }, { label: `Another draft, ${usd(cost)}`, moves: ['cash', 'critics'], do: () => { cmd.commissionRevision(s, f.id, 'polish'); } }),
    };
  }
  if (f.directorId === null) return hire(s, r, f, 'director', null);
  const lead = missingRoles(f).find((c) => c.importance === 'lead');
  if (lead) { const c = hire(s, r, f, 'actor', lead); if (c) return c; }
  prepare(s, r, f);
  if (cmd.greenlightProblems(s, f).length) return null;
  const cost = cmd.greenlightCost(f);
  const less = Math.round((budgetTotal(f) * 0.85) / 10_000) * 10_000;
  // A smaller film is only on offer when everybody signed can still be paid out of it.
  const trial = JSON.parse(JSON.stringify(s)) as GameState;
  const can = ok(cmd.setBudgetTotal(trial, f.id, less)) && !cmd.greenlightProblems(trial, trial.films[f.id]!).length;
  const go: Choice = { label: `Greenlight, ${usd(cost)}`, moves: ['cash', 'public', 'critics', 'talent'], do: () => { cmd.greenlight(s, f.id); } };
  return {
    id: 'greenlight', who: { film: f }, name: f.title, line: `Everybody is waiting for one word.`, facts: [`${usd(cost)} is ${Math.round((cost / Math.max(1, player(s).cash)) * 100)}% of what you have.`],
    choices: two(
      can ? { label: 'Make it smaller', moves: ['cash', 'public', 'critics', 'talent'], do: () => { cmd.setBudgetTotal(s, f.id, less); cmd.greenlight(s, f.id); } } : { label: 'Walk away', moves: ['talent'], do: () => { cmd.abandon(s, f.id); r.filmId = null; } },
      go,
    ),
  };
}
/** Somebody left before the cameras rolled, and the shoot waits for a replacement. */
function vacancy(s: GameState, r: Run, f: Film): Card | null {
  const role = missingRoles(f)[0];
  const card = f.directorId === null ? hire(s, r, f, 'director', null) : role ? hire(s, r, f, 'actor', role) : null;
  if (!card && (role || f.directorId === null)) { r.passed = []; cmd.setDelegation(s, f.id, { casting: true }); }
  return card;
}
/** A question the full game has put to the player, cut down to two of its own answers. */
function question(s: GameState, r: Run, f: Film): Card | null {
  for (const d of [...s.decisions]) {
    if (d.filmId !== f.id) { cmd.decide(s, d.id, d.fallback); continue; }
    // Streaming has been turned down already, and a question is asked once.
    if (d.kind === 'digital' && r.asked.includes('digital') && d.options.some((o) => o.id === 'theatres')) { cmd.decide(s, d.id, 'theatres'); continue; }
    const v = voices(s, d);
    const find = (id: string) => d.options.find((o) => o.id === id);
    const back = d.options.find((o) => o.id === d.fallback);
    const pickTwo = v.length === 2 ? [find('backA'), find('backB')] : [back, d.options.find((o) => o.id !== d.fallback)];
    const [a, b] = pickTwo;
    if (!a || !b) { cmd.decide(s, d.id, d.fallback); continue; }
    const moves: Gauge[] = v.length === 2 ? ['critics', 'talent'] : ['cash', 'critics', 'talent'];
    const answer = (id: string) => () => { if (!ok(cmd.decide(s, d.id, id))) cmd.decide(s, d.id, d.fallback); };
    return {
      id: `q${d.id}`, who: v[0] ? { talent: v[0].t } : { film: f }, name: v[0] ? `${v[0].t.name}. ${v[0].job}` : d.title, line: v[0]?.line ?? d.body,
      facts: v[1] ? [`${v[1].t.name}: ${v[1].line}`] : v[0] ? [d.title] : [a.detail, b.detail].filter((x): x is string => !!x),
      choices: two({ label: a.label, moves, do: answer(a.id) }, { label: b.label, moves, do: answer(b.id) }),
    };
  }
  return null;
}
function selling(s: GameState, r: Run, f: Film): Card | null {
  const way = routes(s, f);
  const offers = liveOffers(s, f);
  const critics = f.reception!.critics;
  if (way?.digital && once(r, 'digital')) {
    const o = way.digital.offer;
    return {
      id: 'digital', who: { film: f }, name: `${DIGITAL_BUYERS[o.buyer]!.name}, streaming`, line: `We will take it tonight. ${usd(o.price)}, and it never plays a theatre.`,
      facts: [`${critics}% of critics recommend it.`, `It has cost you ${usd(way.spent)}.`],
      choices: two({ label: `Take the ${usd(o.price)}`, moves: ['cash'], do: () => { cmd.sellDigital(s, f.id, o.buyer); } }, { label: 'Hold out for theatres', moves: ['cash', 'public', 'critics'], do: () => undefined }),
    };
  }
  if (offers.length && once(r, 'offers')) {
    const sure = [...offers].sort((a, b) => b.terms.minimumGuarantee - a.terms.minimumGuarantee)[0]!;
    const keen = offers.filter((o) => o.distributorId !== sure.distributorId).sort((a, b) => evenAt(f, a) - evenAt(f, b) || sum(b.terms.reach) - sum(a.terms.reach))[0];
    const say = (o: typeof sure) => `${s.distributors[o.distributorId]!.name}: ${o.terms.minimumGuarantee ? `${usd(o.terms.minimumGuarantee)} today` : 'nothing today'}, and a fee of ${Math.round(o.terms.feePct * 100)}%. ${regionNames(o.terms.regions)}.`;
    const sign = (o: typeof sure) => () => { cmd.takeDistribution(s, o.id); handOver(s, f); };
    const alone: Choice = { label: 'Release it yourself', moves: ['cash', 'public'], do: () => { for (const o of offers) cmd.refuseDistribution(s, o.id); handOver(s, f); } };
    return {
      id: 'offers', who: { film: f }, name: 'Who takes it to theatres?', line: keen ? 'Two companies want it.' : 'One company wants it.', facts: [say(sure), ...(keen ? [say(keen)] : ['On your own you pay for everything and keep the fee.'])],
      choices: two({ label: s.distributors[sure.distributorId]!.name, moves: ['cash', 'public'], do: sign(sure) }, keen ? { label: s.distributors[keen.distributorId]!.name, moves: ['cash', 'public'], do: sign(keen) } : alone),
    };
  }
  // A week only the owner can choose. The rating and its reason are the full game's own.
  if (f.deals.length && !f.deals.some((d) => d.timing === 'distributor') && once(r, 'date')) {
    const rank = { recommended: 0, favorable: 1, mixed: 2, difficult: 3 };
    const list = adviseDates(s, f, s.week + 5, 30).sort((a, b) => rank[a.verdict] - rank[b.verdict] || a.week - b.week);
    const a = list[0];
    const b = list.find((x) => Math.abs(x.week - (a?.week ?? 0)) > 5);
    const set = (w: number) => () => { cmd.setReleaseDate(s, f.id, w); cmd.confirmRelease(s, f.id); };
    if (a && b) return {
      id: 'date', who: { film: f }, name: 'When does it open?', line: `${dateOf(s, a.week)} or ${dateOf(s, b.week)}.`, facts: [a, b].map((x) => `${dateOf(s, x.week)}: ${x.reasons[0]?.text ?? 'A week like any other.'}`),
      choices: two({ label: dateOf(s, a.week), moves: ['cash', 'public'], do: set(a.week) }, { label: dateOf(s, b.week), moves: ['cash', 'public'], do: set(b.week) }),
    };
  }
  handOver(s, f);
  return null;
}
function ending(s: GameState, r: Run, f: Film): Card {
  const x = bottomLine(s, f);
  const close = () => { cmd.closeOpenings(s); r.films++; r.filmId = null; r.asked = []; r.passed = []; r.talks = null; };
  const worth = cmd.homeRightsValue(s, f);
  const so = f.digitalOnly ? 'It never played a theatre.' : `It took ${usd(sum(f.gross))} at the box office.`;
  const net = f.stage === 'abandoned' ? 'No film' : `${usd(Math.abs(x.net))} ${x.net >= 0 ? 'up' : 'down'}`;
  if (worth && once(r, 'rights')) return {
    id: 'rights', who: { film: f }, name: `${f.title} ends its run`, line: `Somebody offers ${usd(worth)} for the home rights, today.`, facts: [so, `So far you are ${net}.`, 'Kept, they pay a little every month for years.'],
    choices: two({ label: `Take the ${usd(worth)}`, moves: ['cash'], do: () => { cmd.sellHomeRights(s, f.id); } }, { label: 'Keep them', moves: ['cash'], do: () => undefined }),
  };
  return { id: 'end', who: { film: f }, name: net, line: f.stage === 'abandoned' ? `${f.title} was never made.` : `${f.title}: ${f.reception?.critics ?? 0}% of critics recommend it.`, facts: f.stage === 'abandoned' ? [] : [so, ...(f.library?.sold || f.digitalOnly ? [] : ['Home income is still to come.'])], choices: [{ label: 'Make another film', moves: [], do: close }] };
}

/** Plays on to the next thing worth asking. Everything in between happens the way it does in the full game. */
export function deal(s: GameState, r: Run): Card {
  for (let guard = 0; guard < 300; guard++) {
    if (s.gameOver) return { id: 'over', who: null, name: 'The studio is closed', line: 'There is no money left, and nobody left to ask.', facts: [], choices: [{ label: 'Start again', moves: [], do: () => undefined }] };
    const f = filmOf(s, r);
    if (!f) return idea(s, r);
    cmd.closeOpenings(s);
    const q = question(s, r, f);
    if (q) return q;
    if (f.stage === 'abandoned' || f.stage === 'library') return ending(s, r, f);
    let card: Card | null = null;
    if (f.stage === 'concept') card = hire(s, r, f, 'writer', null);
    else if (f.stage === 'packaging') card = packaging(s, r, f);
    else if (f.stage === 'preproduction') card = vacancy(s, r, f);
    else if (f.stage === 'post' && f.weeksLeft >= 2 && !f.test && once(r, 'test')) {
      const cost = screeningCost(f);
      card = { id: 'test', who: { film: f }, name: f.title, line: 'There is a cut. Nobody outside the building has seen it.', facts: ['Strangers will say what they like while it can still change.'], choices: two({ label: 'Trust the cut', moves: [], do: () => undefined }, { label: `Show it, ${usd(cost)}`, moves: ['cash', 'public', 'critics'], do: () => { cmd.bookTest(s, f.id); } }) };
    } else if (f.stage === 'finished' && f.screened !== null) card = selling(s, r, f);
    else if (f.stage === 'released' && once(r, 'opened')) card = opened(f);
    if (card) return card;
    advanceWeek(s);
  }
  // Nothing came of it in years, which the full game allows too.
  const f = filmOf(s, r)!;
  cmd.abandon(s, f.id);
  return ending(s, r, f);
}
function opened(f: Film): Card | null {
  const w = f.release?.weeks[0];
  if (!w) return null;
  return { id: 'opened', who: { film: f }, name: `${usd(sum(w.gross))} in its first week`, line: `${f.title} is open. ${f.reception?.critics ?? 0}% of critics recommend it.`, facts: [], choices: [{ label: 'See how long it lasts', moves: [], do: () => undefined }] };
}
function idea(s: GameState, r: Run): Card {
  const n = FIRST_FILMS.length;
  const picks = [FIRST_FILMS[(r.films * 2) % n]!, FIRST_FILMS[(r.films * 2 + 1) % n]!];
  const made = picks.map((x) => ({ x, c: cmd.draftConcept(s, { ...x.pick, source: 'generated' }) }));
  const go = (i: number): Choice => ({
    label: made[i]!.c.title, moves: ['cash', 'public', 'critics'],
    do: () => { const f = cmd.createProject(s, made[i]!.c, made[i]!.x.total); if (f.ok) { r.filmId = f.value.id; r.asked = []; r.passed = []; } },
  });
  return { id: `idea${r.films}`, who: null, name: 'What do you want to make?', line: r.films ? 'Two more ideas on the desk.' : `${usd(player(s).cash)}, and two ideas.`, facts: made.map((m) => `${m.c.title}: ${synopsisText(m.c.synopsis, m.c.characters)} About ${usd(m.x.total)}.`), choices: two(go(0), go(1)) };
}
