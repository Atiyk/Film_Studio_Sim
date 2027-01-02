import { hands } from './authority';
import { belief, hearReading } from './vision';
import { partWeights } from './weights';
import { usd } from '../usd';
import { delayReasons, line } from '../config/lines';
import { BAL } from '../config/balance';
import { GENRE_DEFS } from '../config/genres';
import { ARCHETYPES, type Tone, TONE_DEFS } from '../config/story';
import { REVISIONS, STAGED } from '../config/revisions';
import { bumpRel, news, newId, relOf, relValue, rngFor, spend, sum } from '../core';
import { clamp, type Rng } from '../rng';
import type { Decision, DecisionKind, DecisionOption, Film, Focus, GameState, Talent } from '../types';
import { addBooking, castChemistry, chemistry, compatibility, earliestFree, isFree, release, removeBooking, roleFit, shootPeople, shootWindow, talentCommitments } from './casting';
import { usePact } from './agreements';
import { absorb, approveMore, exposure } from './budget';
import { adequacy, ambitionOf, atHome, complexity, complexityEffect, crowding, genreProf, planDurations, productionNeeds, teamCapacity } from './filmmath';
import { carries } from './demands';
import { developFromFilm } from './talent';
import { isPartnership, partnerSpirit } from './partners';
import { effect, strain } from './departments';
import { marketHeat } from './boxoffice';
import { roughCost } from '../insight/scale';
import { stepClash } from './clash';
import { directionLean } from './direction';
import { stepScreening } from './screening';

// ---------------------------------------------------------------- decisions

export function ask(s: GameState, d: { kind: DecisionKind; film: Film | null; title: string; body: string; options: DecisionOption[]; fallback: string; weeks?: number; data?: Record<string, number> }): Decision {
  const dec: Decision = { id: newId(s), kind: d.kind, week: s.week, expires: s.week + (d.weeks ?? 1), filmId: d.film?.id ?? null, title: d.title, body: d.body, options: d.options, fallback: d.fallback, data: d.data ?? {} };
  s.decisions.push(dec);
  return dec;
}

const incident = (s: GameState, f: Film, text: string, good: boolean) => f.incidents.push({ week: s.week, text, good });

// ---------------------------------------------------------------- screenplay

export function writingWeeks(f: Film, writer: Talent): number {
  const [lo, hi] = BAL.script.weeks;
  return Math.round(clamp(5 + complexity(f) * 0.9 + (55 - writer.skills[3]) / 12 + (writer.traits.includes('perfectionist') ? 2 : 0), lo - 2, hi + 4));
}
export const writerAbility = (t: Talent, f: Film) => t.skills[0] * 0.55 + t.skills[1] * 0.17 + t.skills[2] * 0.08 + genreProf(t, f) * 0.2;

export function startWriting(s: GameState, f: Film, writer: Talent, fee: number): void {
  const weeks = writingWeeks(f, writer);
  addBooking(writer, f.id, s.week, s.week + weeks);
  f.script.writerId = writer.id;
  f.script.writerFee = fee;
  writer.lastSalary = fee;
  usePact(s, writer, f.studioId, f.id);
  f.weeksLeft = weeks;
  f.stage = 'writing';
  f.revision = false;
  spend(s, f, 'development', fee);
  hearReading(s, f, writer);
}
export const revisionCost = (f: Film, focus: Focus = 'polish') => Math.max(15_000, Math.round((f.script.writerFee * 0.3 * REVISIONS[focus].cost) / 1000) * 1000);
export function startRevision(s: GameState, f: Film, focus: Focus = 'polish', tone: Tone | null = null): number {
  const rng = rngFor(s, 'production');
  const writer = s.talent[f.script.writerId!]!;
  const weeks = rng.int(...BAL.script.revisionWeeks) + REVISIONS[focus].weeks;
  const at = earliestFree(writer, s.week, weeks, f.id);
  if (at <= s.week) addBooking(writer, f.id, s.week, s.week + weeks);
  f.weeksLeft = Math.max(0, at - s.week) + weeks;
  f.revision = true;
  f.focus = { id: focus, tone };
  f.stage = 'writing';
  spend(s, f, 'development', revisionCost(f, focus));
  return f.weeksLeft;
}
/** What a draft changes on the page besides how good it is. Returns what that did to the script, and says it in plain words. */
function reshape(s: GameState, f: Film, id: Focus, ability: number): { quality: number; text: string } {
  const skill = (ability - 60) / 20;
  if (id === 'tighten') {
    const crowd = crowding(f);
    const spare = f.characters.filter((c) => c.importance === 'minor' && c.actorId === null && c.originId === null);
    const cut = f.characters.length > 3 ? spare[spare.length - 1] : undefined;
    if (cut) {
      f.characters = f.characters.filter((c) => c !== cut);
      f.relations = f.relations.filter((r) => r.a !== cut.id && r.b !== cut.id);
    }
    const was = f.runtime;
    f.runtime = Math.max(80, f.runtime - 10);
    return { quality: Math.min(4, crowd * 2.6 + (was > 120 ? 1.2 : 0)), text: `${was - f.runtime} minutes shorter${cut ? `, and ${cut.name} is gone` : ''}.` };
  }
  if (id === 'tone' && f.focus?.tone) {
    f.tone = f.focus.tone;
    return { quality: -2.4 + skill * 1.2, text: `Now told as something ${TONE_DEFS[f.tone].label.toLowerCase()}.` };
  }
  if (id === 'smaller' || id === 'bigger') {
    const order = ['contained', 'moderate', 'epic'] as const;
    const at = clamp(order.indexOf(f.scope) + (id === 'bigger' ? 1 : -1), 0, 2);
    f.scope = order[at]!;
    recalcPlan(s, f);
    return { quality: id === 'bigger' ? -2.6 + skill : -0.8 + skill * 0.6, text: `The story is ${f.scope} in scale now. The budget has not been changed to match.` };
  }
  if (id === 'places' || id === 'people') {
    // Whether it works depends on what the story was made of. Neither is good or bad in itself.
    const show = ambitionOf(f);
    f.staged = Math.round((f.staged ?? 1) * STAGED[id]! * 100) / 100;
    if (id === 'people') f.aim = 'core';
    recalcPlan(s, f);
    return id === 'places'
      ? { quality: 1 - show * 3.2 + skill * 0.8, text: 'It plays out in a handful of places now. The budget has not been changed to match.' }
      : { quality: 1.4 - show * 4.5 + skill * 1.8, text: 'The set pieces are gone and the characters carry it. The budget has not been changed to match.' };
  }
  if (id === 'broaden' || id === 'sharpen') {
    f.aim = id === 'broaden' ? 'broad' : 'core';
    return { quality: 0, text: id === 'broaden' ? 'Written for more kinds of moviegoers.' : 'Written for the people who love films like this.' };
  }
  return { quality: 0, text: 'Every scene looked at again.' };
}
/** Drafts that change what a film costs to make. */
const STAGED_OR_SCOPED: Partial<Record<Focus, 1>> = { smaller: 1, bigger: 1, places: 1, people: 1 };
function finishDraft(s: GameState, f: Film): void {
  const rng = rngFor(s, 'production');
  const w = s.talent[f.script.writerId!]!;
  const ability = writerAbility(w, f);
  if (!f.revision) {
    const steady = 1.15 - w.skills[3] / 250;
    const muse = w.traits.includes('creative') ? 1.25 : w.traits.includes('easygoing') ? 0.85 : 1;
    const q = 10 + ability * 0.79 + complexityEffect(complexity(f), ability) - crowding(f) * 2.6 + carries(f, ability) + atHome(w, f) + rng.normal(0, BAL.script.noise * steady * muse);
    f.script.quality = f.script.drafts > 0 ? clamp(f.script.quality * 0.45 + q * 0.55, 8, 98) : clamp(q, 8, 98);
    const novelty = 34 + w.skills[1] * 0.42 + (f.franchiseId ? -14 : 0) + (f.source === 'remake' ? -12 : 0) + rng.normal(0, 9);
    f.script.originality = clamp(f.script.drafts > 0 ? (f.script.originality + novelty) / 2 : novelty, 5, 98);
  } else {
    // Each extra draft finds less to fix, and can sand off what worked.
    const id = f.focus?.id ?? 'polish';
    const F = REVISIONS[id];
    const gain = (BAL.script.revisionGain * (0.45 + ability / 110) * (1 - f.script.quality / 112)) / Math.sqrt(f.script.drafts) * F.gain + rng.normal(0, BAL.script.revisionNoise);
    const { quality, text } = reshape(s, f, id, ability);
    f.script.quality = clamp(f.script.quality + gain + quality, 8, 97);
    f.script.originality = clamp(f.script.originality + F.fresh + rng.range(-1.25, 1.25), 5, 98);
    f.script.log.push({ week: s.week, focus: id, text });
    f.focus = null;
    // The approved budget is the player's. When the story has outgrown or shrunk away from it, that is put in front of them and nothing is changed.
    if (f.studioId === s.playerId && f.authorized !== null && id in STAGED_OR_SCOPED) {
      const [low, high] = roughCost(f);
      if (f.authorized < low || f.authorized > high) f.unset = 'resized';
    }
  }
  f.script.quality = Math.round(f.script.quality * 10) / 10;
  f.script.originality = Math.round(f.script.originality);
  f.script.drafts++;
  f.revision = false;
  f.stage = 'packaging';
  f.weeksLeft = 0;
  if (!f.directorId && f.characters.every((c) => c.actorId === null)) f.plan.start = Math.max(f.plan.start, s.week + f.plan.preWeeks + 4);
}

// ---------------------------------------------------------------- schedule

export const greenlit = (f: Film) => f.stage === 'preproduction' || f.stage === 'shooting';

/** Moves an unstarted shoot. Fails (and changes nothing) if anyone attached is taken in the new window. */
export function moveShoot(s: GameState, f: Film, start: number): { ok: true } | { ok: false; blockers: string[] } {
  const end = start + f.plan.shootWeeks;
  const people = shootPeople(s, f);
  const blockers = people.filter((p) => !isFree(p.t, start, end, f.id)).map((p) => p.t.name);
  if (blockers.length) return { ok: false, blockers };
  f.plan.start = start;
  for (const p of people) addBooking(p.t, f.id, start, end);
  for (const c of f.characters) delete c.lateFrom;
  return { ok: true };
}

/** Moves a shoot to the first week, from `from` on, when everybody signed is free. Leaves it alone when there is none within a year. */
export function nextShoot(s: GameState, f: Film, from: number): boolean {
  for (let start = from; start < from + 52; start++) if (moveShoot(s, f, start).ok) return true;
  return false;
}

/** A shoot that runs long holds its people longer. Whoever they owed next has a problem. */
export function extendShoot(s: GameState, f: Film, weeks: number): void {
  if (weeks <= 0) return;
  f.plan.shootWeeks += weeks;
  f.weeksLeft += weeks;
  f.delays += weeks;
  const [, end] = shootWindow(f);
  for (const { t } of shootPeople(s, f)) {
    const mine = t.bookings.find((b) => b.filmId === f.id);
    if (!mine) continue;
    for (const other of t.bookings.filter((b) => b.filmId !== f.id && b.start < end && b.end > mine.start)) {
      const g = s.films[other.filmId]!;
      displace(s, g, t, end, f);
    }
    mine.end = end;
  }
}

/** Breaks one person's hold on a later film because an earlier one overran. */
export function displace(s: GameState, g: Film, t: Talent, freeFrom: number, cause: Film | null): void {
  removeBooking(t, g.id);
  if (t.kind === 'writer') return;
  const character = g.characters.find((c) => c.actorId === t.id) ?? null;
  if (!character && g.directorId !== t.id) return;
  g.conflicts = g.conflicts.filter((c) => c.talentId !== t.id);
  g.conflicts.push({ characterId: character?.id ?? null, talentId: t.id, freeFrom });
  const studio = s.studios[g.studioId]!;
  if (studio.isPlayer) {
    const late = freeFrom - g.plan.start;
    s.decisions = s.decisions.filter((d) => !(d.kind === 'conflict' && d.filmId === g.id && d.data.talentId === t.id));
    ask(s, {
      kind: 'conflict',
      film: g,
      title: `${t.name} is held up`,
      body: `${cause ? `${cause.title} is running late and` : 'A prior commitment'} will not release ${t.name} until ${late} week${late === 1 ? '' : 's'} into the planned shoot of ${g.title}.`,
      options: conflictOptions(s, g, t, freeFrom),
      fallback: 'recast',
      weeks: 2,
      data: { talentId: t.id, freeFrom },
    });
  }
}
function conflictOptions(s: GameState, g: Film, t: Talent, freeFrom: number): DecisionOption[] {
  const late = freeFrom - g.plan.start;
  const out: DecisionOption[] = [];
  const people = shootPeople(s, g).filter((p) => p.t.id !== t.id);
  const blockers = people.filter((p) => !isFree(p.t, freeFrom, freeFrom + g.plan.shootWeeks, g.id));
  out.push({ id: 'wait', label: `Push the shoot ${late} week${late === 1 ? '' : 's'}`, detail: blockers.length ? `${blockers.map((b) => b.t.name).join(' and ')} would then be unavailable and need replacing.` : 'Everyone else can make the new dates.' });
  if (g.directorId !== t.id && late <= Math.ceil(g.plan.shootWeeks * 0.45)) out.push({ id: 'around', label: 'Shoot around them', detail: 'Keep the dates and film their scenes last. Costs a little more and puts pressure on the set.' });
  out.push({ id: 'recast', label: g.directorId === t.id ? 'Replace the director' : 'Recast the part', detail: 'Release them and find someone else before cameras roll.' });
  return out;
}
export function resolveConflict(s: GameState, g: Film, talentId: number, how: string): void {
  const k = g.conflicts.find((c) => c.talentId === talentId);
  if (!k) return;
  const t = s.talent[talentId]!;
  g.conflicts = g.conflicts.filter((c) => c !== k);
  const drop = () => {
    release(s, g, k.characterId);
    incident(s, g, `${t.name} left the project over a scheduling clash.`, false);
  };
  if (how === 'around' && k.characterId !== null) {
    const [a, b] = shootWindow(g);
    const from = Math.max(a, k.freeFrom);
    if (from < b && isFree(t, from, b, g.id)) {
      addBooking(t, g.id, from, b);
      g.characters.find((c) => c.id === k.characterId)!.lateFrom = from;
      g.adjust.production -= 1.5;
      g.environment -= 0.08;
      absorb(s, g, g.budget.physical * 0.03);
      incident(s, g, `Shot around ${t.name}'s late arrival.`, false);
      return;
    }
    drop();
  } else if (how === 'wait') {
    const start = Math.max(g.plan.start, k.freeFrom);
    const end = start + g.plan.shootWeeks;
    if (!isFree(t, start, end, g.id)) return drop();
    g.plan.start = start;
    addBooking(t, g.id, start, end);
    // The new dates may now clash for others: each of those becomes its own conflict.
    for (const p of shootPeople(s, g)) {
      if (p.t.id === talentId) continue;
      if (isFree(p.t, start, end, g.id)) addBooking(p.t, g.id, start, end);
      else displace(s, g, p.t, earliestFree(p.t, start, g.plan.shootWeeks, g.id), null);
    }
  } else drop();
}

export const missingRoles = (f: Film) => f.characters.filter((c) => c.actorId === null && c.importance !== 'minor');

export function beginPreproduction(s: GameState, f: Film): void {
  // What everybody believed on the day the money was committed. The film will meet the market as it is when it opens.
  const fr = f.franchiseId === null ? undefined : s.franchises[f.franchiseId];
  const whole = (x: number) => Math.round(x);
  f.approved = { week: s.week, heat: Math.round(marketHeat(s, f) * 1000) / 1000, popularity: fr ? whole(fr.popularity) : null, hunger: fr ? whole(fr.hunger) : null, fatigue: fr ? whole(fr.fatigue) : null };
  f.stage = 'preproduction';
  f.weeksLeft = Math.max(0, f.plan.start - s.week);
  f.castPromise = talentCommitments(f);
  // A quarter of every fee is due on commitment; the rest is paid across the shoot.
  spend(s, f, 'talent', f.castPromise * 0.25);
}

// ---------------------------------------------------------------- on set

export function environmentScore(s: GameState, f: Film): number {
  const d = f.directorId !== null ? s.talent[f.directorId]! : null;
  let e = d ? (d.skills[2] - 52) / 70 : 0;
  const cast = f.characters.filter((c) => c.actorId !== null && c.importance !== 'minor').map((c) => s.talent[c.actorId!]!);
  for (const t of d ? [...cast, d] : cast) {
    if (t.traits.includes('temperamental')) e -= 0.16;
    if (t.traits.includes('easygoing')) e += 0.1;
    if (t.traits.includes('perfectionist')) e -= 0.04;
    if (t.kind === 'actor') e += (t.skills[3] - 50) / 520;
  }
  let pairs = 0;
  let bond = 0;
  const all = d ? [...cast, d] : cast;
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      if (relOf(s, all[i]!.id, all[j]!.id)) bond += relValue(s, all[i]!.id, all[j]!.id);
      pairs++;
    }
  if (pairs) e += bond / pairs / 70;
  const need = productionNeeds(f);
  e += clamp(f.budget.physical / need.physical - 0.9, -0.5, 0.25) * 0.5;
  e -= f.delays * 0.025 + strain(s, f.studioId) * 0.07;
  e += partnerSpirit(s, all.map((t) => t.id));
  return clamp(e, -1, 1);
}

interface EventDef {
  id: string;
  weight: (s: GameState, f: Film) => number;
  run: (s: GameState, f: Film, rng: Rng) => void;
}
const castOf = (s: GameState, f: Film) => f.characters.filter((c) => c.actorId !== null && c.importance !== 'minor').map((c) => ({ c, t: s.talent[c.actorId!]! }));

const EVENTS: EventDef[] = [
  {
    id: 'breakthrough',
    weight: (_s, f) => 1 + f.environment,
    run: (s, f, rng) => {
      const { t } = rng.pick(castOf(s, f));
      f.adjust.cast += rng.range(2, 5);
      incident(s, f, line(s, 'breakthrough', f.id, { name: t.name }), true);
    },
  },
  {
    id: 'dispute',
    weight: (_s, f) => Math.max(0.15, 1 - f.environment * 1.6),
    run: (s, f, rng) => {
      const cast = castOf(s, f);
      const a = rng.weighted(cast, (x) => (x.t.traits.includes('temperamental') ? 4 : x.t.traits.includes('easygoing') ? 0.3 : 1));
      const others = cast.filter((x) => x.t.id !== a.t.id);
      const b = others.length && rng.chance(0.55) ? rng.pick(others).t : f.directorId !== null ? s.talent[f.directorId]! : null;
      if (!b) return;
      if (s.studios[f.studioId]!.isPlayer && !hands(s, f, 'production')) {
        askDispute(s, f, a.t, b);
      } else applyDispute(s, f, a.t.id, b.id, rng.pick(['mediate', 'ignore', 'backA']));
    },
  },
  {
    id: 'delay',
    weight: (s, f) => 1.5 + (f.directorId !== null ? (55 - s.talent[f.directorId]!.skills[3]) / 35 : 0) + (f.scope === 'epic' ? 0.6 : 0),
    run: (s, f, rng) => {
      const weeks = rng.weighted([1, 2, 3, 4], (w) => 5 - w);
      const why = rng.pick(delayReasons(f.genre));
      extendShoot(s, f, weeks);
      const cut = absorb(s, f, (f.budget.physical / f.plan.shootWeeks) * weeks * 0.55 * (1 - effect(s, f.studioId, 'production', 'overrun')));
      incident(s, f, `${why} added ${weeks} week${weeks > 1 ? 's' : ''} to the shoot.${cut > 0 ? ' Scenes were cut to stay inside the approved budget.' : ''}`, false);
      if (weeks >= 3 && f.budget.physical > 40e6) news(s, { kind: 'delay', text: line(s, 'late', f.id, { film: f.title, n: weeks }), filmId: f.id, studioId: f.studioId, weight: 1 });
    },
  },
  {
    id: 'overrun',
    weight: () => 1.1,
    run: (s, f, rng) => {
      const cost = Math.round((f.budget.physical * rng.range(0.05, 0.16) * (1 - effect(s, f.studioId, 'production', 'overrun'))) / 1000) * 1000;
      if (s.studios[f.studioId]!.isPlayer && !hands(s, f, 'production')) {
        ask(s, {
          kind: 'overrun',
          film: f,
          title: `${f.title} needs more money`,
          body: `The unit manager says the remaining scenes cannot be shot as written for what is left. They want ${money(cost)}. ${coverNote(f, cost)}`,
          options: [
            { id: 'pay', label: `Approve ${money(cost)}`, detail: 'Protects the production as planned.' },
            { id: 'trim', label: 'Simplify the scenes', detail: 'No extra cost. The film loses some scale.' },
          ],
          fallback: 'trim',
          data: { cost },
        });
      } else {
        const cut = absorb(s, f, cost);
        incident(s, f, line(s, cut > 0 ? 'trimmed' : 'over', f.id, {}), false);
      }
    },
  },
  {
    id: 'injury',
    weight: (_s, f) => (f.genre === 'action' ? 0.8 : 0.35),
    run: (s, f, rng) => {
      const { t } = rng.pick(castOf(s, f));
      const weeks = rng.int(2, 4);
      if (s.studios[f.studioId]!.isPlayer && !hands(s, f, 'production')) {
        ask(s, {
          kind: 'injury',
          film: f,
          title: `${t.name} is hurt`,
          body: `Doctors want ${t.name} to rest for ${weeks} weeks. The production on ${f.title} can wait or carry on with doubles.`,
          options: [
            { id: 'wait', label: `Shut down for ${weeks} weeks`, detail: 'Costs time and money. The cast will see you did right by them.' },
            { id: 'doubles', label: 'Continue with doubles', detail: 'Keeps the schedule. The performance suffers, and so does goodwill.' },
          ],
          fallback: 'wait',
          data: { talentId: t.id, weeks },
        });
      } else applyInjury(s, f, t.id, weeks, 'wait');
    },
  },
  {
    id: 'spark',
    weight: (_s, f) => 0.8 + f.environment * 0.5,
    run: (s, f, rng) => {
      const cast = castOf(s, f);
      if (cast.length < 2) return;
      const [a, b] = rng.sample(cast, 2);
      bumpRel(s, a!.t.id, b!.t.id, 12);
      f.adjust.cast += 1.5;
      incident(s, f, line(s, 'spark', f.id, { name: a!.t.name, other: b!.t.name }), true);
    },
  },
  {
    id: 'vision',
    weight: () => 0.7,
    run: (s, f, rng) => {
      if (f.directorId === null) return;
      f.adjust.direction += rng.range(2, 5.5);
      incident(s, f, line(s, 'vision', f.id, { name: s.talent[f.directorId]!.name }), true);
    },
  },
];
/** Two people have fallen out and the producer is asked what to do. */
export function askDispute(s: GameState, f: Film, a: Talent, b: Talent): void {
  ask(s, {
    kind: 'onset',
    film: f,
    title: `${a.name} and ${b.name} are not speaking`,
    body: `A disagreement over a scene has split the set of ${f.title}. The crew is taking sides.`,
    options: [
      { id: 'mediate', label: 'Halt a week and mediate', detail: 'Adds a week to the shoot. Usually repairs the relationship.' },
      { id: 'backA', label: `Back ${a.name}`, detail: `Keeps the schedule. ${b.name} will remember it.` },
      { id: 'backB', label: `Back ${b.name}`, detail: `Keeps the schedule. ${a.name} will remember it.` },
      { id: 'ignore', label: 'Let them work it out', detail: 'No cost now. The mood on set may sour.' },
    ],
    fallback: 'ignore',
    data: { a: a.id, b: b.id },
  });
}
/** Says how much of an extra cost the approved budget already covers. */
export function coverNote(f: Film, cost: number): string {
  const { room, authorized } = exposure(f);
  if (authorized === null) return '';
  if (room >= cost) return `The contingency covers it, with ${money(room - cost)} left.`;
  return room > 0 ? `The contingency covers ${money(room)} of it. Approving adds ${money(cost - room)} to the budget.` : `The contingency is gone. Approving adds ${money(cost)} to the budget.`;
}
/** An extra cost the player has just agreed to. */
export function payAgreed(s: GameState, f: Film, cost: number): void {
  approveMore(f, cost - exposure(f).room);
  spend(s, f, 'overrun', cost);
}
export const money = usd;

export function applyDispute(s: GameState, f: Film, a: number, b: number, how: string): void {
  const rng = rngFor(s, 'production');
  const A = s.talent[a]!;
  const B = s.talent[b]!;
  if (how === 'mediate') {
    extendShoot(s, f, 1);
    if (rng.chance(0.75)) {
      bumpRel(s, a, b, 8);
      f.environment = clamp(f.environment + 0.12, -1, 1);
      incident(s, f, `A week of talks settled things between ${A.name} and ${B.name}.`, true);
    } else {
      bumpRel(s, a, b, -8);
      incident(s, f, `Mediation between ${A.name} and ${B.name} went nowhere.`, false);
    }
  } else {
    bumpRel(s, a, b, -14);
    f.environment = clamp(f.environment - (how === 'ignore' ? 0.2 : 0.1), -1, 1);
    if (how === 'backA') {
      bumpRel(s, a, f.studioId, 6);
      bumpRel(s, b, f.studioId, -10);
    } else if (how === 'backB') {
      bumpRel(s, b, f.studioId, 6);
      bumpRel(s, a, f.studioId, -10);
    } else f.adjust.cast -= rng.range(0, 3);
    incident(s, f, `${A.name} and ${B.name} fell out on set.`, false);
  }
}
export function applyInjury(s: GameState, f: Film, id: number, weeks: number, how: string): void {
  const t = s.talent[id]!;
  if (how === 'wait') {
    extendShoot(s, f, weeks);
    absorb(s, f, (f.budget.physical / f.plan.shootWeeks) * weeks * 0.35);
    bumpRel(s, id, f.studioId, 8);
    s.studios[f.studioId]!.talentStanding = clamp(s.studios[f.studioId]!.talentStanding + 1.5, 0, 100);
    incident(s, f, `Production paused ${weeks} weeks while ${t.name} recovered.`, false);
  } else {
    f.adjust.cast -= 4;
    bumpRel(s, id, f.studioId, -14);
    s.studios[f.studioId]!.talentStanding = clamp(s.studios[f.studioId]!.talentStanding - 4, 0, 100);
    incident(s, f, `Work continued with doubles while ${t.name} was injured.`, false);
  }
}

// ---------------------------------------------------------------- weekly progress

/** Returns a sentence when something happened that the producer should see. */
export function stepProduction(s: GameState, f: Film): string | null {
  const rng = rngFor(s, 'production');
  let started: string | null = null;
  if (f.stage === 'writing') {
    if (--f.weeksLeft > 0) return null;
    const was = f.revision;
    finishDraft(s, f);
    return was ? `The new draft of ${f.title} is in.` : `The screenplay for ${f.title} is finished.`;
  }
  if (f.stage === 'preproduction') {
    const prep = f.budget.physical * 0.2;
    spend(s, f, 'physical', Math.min(prep / Math.max(1, f.plan.preWeeks), prep - f.costs.physical));
    f.weeksLeft = Math.max(0, f.plan.start - s.week);
    if (s.week < f.plan.start) return null;
    if (f.conflicts.length || missingRoles(f).length || f.directorId === null) {
      // Not ready: slip a week and re-hold everyone who can still make it.
      const next = s.week + 1;
      f.plan.start = next;
      f.delays++;
      for (const p of shootPeople(s, f)) {
        if (isFree(p.t, next, next + f.plan.shootWeeks, f.id)) addBooking(p.t, f.id, next, next + f.plan.shootWeeks);
        else displace(s, f, p.t, earliestFree(p.t, next, f.plan.shootWeeks, f.id), null);
      }
      for (const c of f.characters) delete c.lateFrom;
      return s.studios[f.studioId]!.isPlayer ? `${f.title} was due to shoot but is not fully staffed. The start has slipped a week.` : null;
    }
    f.stage = 'shooting';
    // Questions that assumed the shoot could still change now offer only what is still possible.
    for (const q of s.decisions) if (q.kind === 'talent' && q.filmId === f.id) q.options = q.options.filter((o) => o.id !== 'postpone' && o.id !== 'recast');
    f.weeksLeft = f.plan.shootWeeks;
    f.environment = environmentScore(s, f);
    started = `Cameras are rolling on ${f.title}.`;
  }
  if (f.stage === 'shooting') {
    const left = Math.max(0, f.budget.physical - f.costs.physical);
    spend(s, f, 'physical', left / Math.max(1, f.weeksLeft));
    spend(s, f, 'talent', Math.max(0, f.castPromise - f.costs.talent) / Math.max(1, f.weeksLeft));
    if (f.weeksLeft > 1 && rng.chance(BAL.production.eventChance * (f.scope === 'epic' ? 1.25 : 1) * (1 + strain(s, f.studioId) * 0.35)) && castOf(s, f).length) {
      const e = rng.weighted(EVENTS, (x) => x.weight(s, f));
      // A Production department heads off some delays before anyone hears of them.
      const avoid = e.id === 'delay' ? effect(s, f.studioId, 'production', 'delay') : 0;
      if (!avoid || !rng.chance(avoid)) e.run(s, f, rng);
    }
    stepClash(s, f);
    if (--f.weeksLeft > 0) return started;
    f.stage = 'post';
    f.weeksLeft = f.plan.postWeeks;
    const end = s.week + 1;
    for (const { t } of shootPeople(s, f)) {
      const b = t.bookings.find((x) => x.filmId === f.id);
      if (b) b.end = Math.min(b.end, end);
    }
    return `${f.title} has wrapped.`;
  }
  if (f.stage === 'post') {
    spend(s, f, 'post', Math.max(0, f.budget.post - f.costs.post) / Math.max(1, f.weeksLeft));
    stepScreening(s, f);
    if (--f.weeksLeft > 0) return null;
    assembleCraft(s, f);
    f.stage = 'finished';
    f.weeksLeft = 1;
    for (const c of f.characters) if (c.actorId !== null) s.talent[c.actorId]!.films.push(f.id);
    if (f.directorId !== null) s.talent[f.directorId]!.films.push(f.id);
    if (f.script.writerId !== null) s.talent[f.script.writerId]!.films.push(f.id);
    developFromFilm(s, f);
    return `${f.title} is finished and ready to be seen.`;
  }
  return null;
}

/** Answers to a question older saves may still hold. New films use systems/screening.ts. */
export function applyTest(s: GameState, f: Film, cost: number, how: string): void {
  const rng = rngFor(s, 'production');
  if (how === 'reshoot') {
    payAgreed(s, f, cost);
    f.weeksLeft += 3;
    const d = rng.normal(3, 3);
    f.adjust.script += d;
    f.adjust.production += 1;
    incident(s, f, d > 0 ? 'Reshoots tightened the ending.' : 'Reshoots left the ending uneven.', d > 0);
  } else if (how === 'recut') {
    f.weeksLeft += 1;
    f.adjust.post += rng.range(-1, 4);
    incident(s, f, 'A leaner cut followed a poor test screening.', true);
  } else {
    f.adjust.script += rng.normal(-0.5, 2);
    if (f.directorId !== null) bumpRel(s, f.directorId, f.studioId, 6);
  }
}

// ---------------------------------------------------------------- the finished film

export function expectedCast(s: GameState, f: Film): number {
  let t = 0;
  let w = 0;
  const parts = partWeights(f);
  for (const c of f.characters) {
    const k = parts.get(c.id)!;
    if (c.actorId === null) {
      if (c.importance !== 'minor') continue;
      t += 48 * k;
    } else t += roleFit(s, s.talent[c.actorId]!, c, f) * k;
    w += k;
  }
  return w ? t / w : 0;
}

export function assembleCraft(s: GameState, f: Film): void {
  const rng = rngFor(s, 'production');
  const Q = BAL.quality;
  const d = s.talent[f.directorId!]!;
  const cx = complexity(f);
  const env = f.environment;
  const spark = f.alchemy;
  const aim = directionLean(s, f);
  const dAbility = d.skills[0] * 0.56 + d.skills[1] * 0.15 + d.skills[2] * 0.09 + genreProf(d, f) * 0.2;
  const wild = d.traits.includes('perfectionist') ? 0.85 : d.traits.includes('temperamental') ? 1.25 : 1;
  const w = f.script.writerId !== null ? relValue(s, d.id, f.script.writerId) : 0;
  // People who have made good films together know what the other one means. It makes a bad day less likely, not a good film better.
  const shorthand = (id: number | null) => (id !== null && isPartnership(s, d.id, id) ? 0.82 : 1);
  // What is done badly costs more where the public is harder to please. What is done well is worth the same everywhere.
  const H = BAL.consequence[s.difficulty];
  const poor = (x: number) => (x < 0 ? x * H : x);
  const direction = clamp(5 + dAbility * 0.87 - Math.max(0, 50 - dAbility) * Q.poor.director * H + poor(complexityEffect(cx, dAbility)) + env * 4 + spark + w / 25 + atHome(d, f) + (d.traits.includes('perfectionist') ? 1.5 : 0) + rng.normal(0, Q.directorNoise * wild * aim.swing * shorthand(f.script.writerId)) + poor(f.adjust.direction) + aim.direction + belief(s, f).direction, 5, 99);
  let cast = 0;
  let weight = 0;
  const share = partWeights(f);
  for (const c of f.characters) {
    const k = share.get(c.id)!;
    let p: number;
    if (c.actorId === null) p = 46 + rng.normal(0, 6);
    else {
      const t = s.talent[c.actorId]!;
      const steady = 1.35 - t.skills[3] / 145;
      const guide = compatibility(s, d, t) * 4 + (d.skills[0] - 55) * 0.1;
      const page = (f.script.quality - 56) * 0.09;
      const fit = roleFit(s, t, c, f);
      p = fit - Math.max(0, 52 - fit) * Q.poor.part * H + guide + page + env * 3.5 + spark * 0.8 + (t.traits.includes('perfectionist') ? 1.5 : 0) + rng.normal(0, Q.castNoise * steady * shorthand(t.id));
    }
    c.perf = Math.round(clamp(p, 4, 99));
    cast += c.perf * k;
    weight += k;
  }
  const chem = castChemistry(s, f);
  f.chem = chem.pairs;
  const romance = [f.theme, f.theme2].includes('romance') ? 1.5 : 1;
  cast = clamp(cast / Math.max(0.1, weight) - 2.5 + chem.value * 6.5 * romance + poor(f.adjust.cast) + aim.cast, 4, 99);
  const need = productionNeeds(f);
  const full = adequacy(1, 1);
  const made = (x: number) => x - Math.max(0, full * 0.92 - x) * Q.poor.money * (H - 1);
  const production = clamp(made(adequacy(f.costs.physical * 0.86 + f.costs.overrun * 0.25, need.physical)) + env * 3 + rng.normal(0, Q.productionNoise) + poor(f.adjust.production) + aim.production, 4, 97);
  const post = clamp(made(adequacy(f.costs.post, need.post)) * 0.8 + direction * 0.2 + rng.normal(0, Q.productionNoise) + poor(f.adjust.post), 4, 97);
  const script = clamp(f.script.quality + poor(f.adjust.script) + aim.script + belief(s, f).script - crowding(f) * 1.2, 4, 99);
  const lean = GENRE_DEFS[f.genre].craft;
  const parts = [script, direction, cast, production, post];
  let total = 0;
  parts.forEach((x, i) => (total += x * (Q.weights[i]! + lean[i]!)));
  // A film with one truly broken element cannot hide it.
  const weakest = Math.min(script, direction, cast);
  total -= Math.max(0, 42 - weakest) * 0.25 * H;
  const stars = castOf(s, f);
  const charm = stars.length ? sum(stars.map(({ c, t }) => t.skills[1] * share.get(c.id)!)) / sum(stars.map(({ c }) => share.get(c.id)!)) : 45;
  const scale = f.scope === 'epic' ? 1.35 : f.scope === 'moderate' ? 1 : 0.7;
  const crowd =
    script * 0.24 + direction * 0.17 + cast * 0.2 + charm * 0.13 + production * 0.13 * scale + post * 0.05 + 5.5 * (1.35 - scale) * 1.4 +
    chem.value * 5 * romance + TONE_DEFS[f.tone].crowd - Math.max(0, cx - teamCapacity((dAbility + script) / 2)) * 1.4 * H + spark * 0.35 + rng.normal(0, Q.crowdNoise) + 4 + aim.crowd;
  f.craft = { script: r(script), direction: r(direction), cast: r(cast), production: r(production), post: r(post), total: r(total), crowd: r(clamp(crowd, 4, 99)) };
}
const r = (x: number) => Math.round(x * 10) / 10;

// ---------------------------------------------------------------- estimates for the player

export function recalcPlan(s: GameState, f: Film): void {
  if (f.stage !== 'concept' && f.stage !== 'writing' && f.stage !== 'packaging') return;
  if (shootPeople(s, f).length > 0) {
    // Dates are promised once anyone has signed; only the unshared parts may still move.
    const d = planDurations(f, f.budget, f.directorId !== null ? s.talent[f.directorId]! : null);
    f.plan.preWeeks = d.preWeeks;
    f.plan.postWeeks = d.postWeeks;
    return;
  }
  Object.assign(f.plan, planDurations(f, f.budget, null));
}
export function budgetPreview(f: Film): { physical: number; post: number } {
  const need = productionNeeds(f);
  return { physical: adequacy(f.budget.physical, need.physical), post: adequacy(f.budget.post, need.post) };
}
export { ARCHETYPES, chemistry };
