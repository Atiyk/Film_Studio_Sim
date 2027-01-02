import { fridayLabel } from '../config/calendar';
import { fitLabel } from '../insight/fit';
import { waits } from '../insight/readiness';
import { usd } from '../usd';
import type { Decision, Film, GameState, Job, Talent } from '../types';
import { advises, jobCode, jobOf, modeOf, setModes } from './authority';
import { castStep, hireWriter } from './ai';
import { heldElsewhere } from './agreements';
import { interest, isFree, makeOffer, openingAsk, openNegotiation, roleFit, shareFits, shootPeople, shootWindow, sign } from './casting';
import { teamSkill } from './departments';
import { atHome, genreProf, weekMemo } from './filmmath';
import { hold, tell } from './inbox';
import { ask, missingRoles, revisionCost, startRevision, startWriting, writerAbility, writingWeeks } from './production';

/**
 * What the studio's people prepare when they may advise and not decide. Each recommendation is one plan with names, dates and prices in it. Nothing is signed,
 * paid or said to anybody until the player approves, and everything is checked again when they do.
 */
const PATIENCE = 8;
/** How long a recommendation stands before the team looks again. */
const STANDS = 6;

/** Lets the team work on a copy and returns what it came to. The film, the people and the luck of the real game are as they were. */
function rehearse<T>(s: GameState, f: Film, run: (c: GameState, g: Film) => T): T {
  const c: GameState = { ...s, rng: structuredClone(s.rng), talent: structuredClone(s.talent), films: { ...s.films, [f.id]: structuredClone(f) }, relations: structuredClone(s.relations), negotiations: structuredClone(s.negotiations), agreements: structuredClone(s.agreements), studios: { ...s.studios, [s.playerId]: structuredClone(s.studios[s.playerId]!) }, news: [], inbox: [], decisions: [], ledger: [], books: structuredClone(s.books.slice(-1)) };
  const on = weekMemo.on;
  weekMemo.on = false;
  try {
    return run(c, c.films[f.id]!);
  } finally {
    weekMemo.on = on;
  }
}
const pending = (s: GameState, f: Film, job: Job): Decision | undefined => s.decisions.find((d) => d.filmId === f.id && jobOf(d) === job);
const directing = (t: Talent, f: Film) => t.skills[0] * 0.55 + genreProf(t, f) * 0.25 + t.skills[1] * 0.1 + t.skills[2] * 0.1 + atHome(t, f);
const KEEP = (what: string) => ({ id: 'keep', label: what, detail: 'This film only. Nothing is signed.' });
const AGAIN = { id: 'again', label: 'Look for someone else', detail: 'Nobody here is approached. They come back with other names.' };

export function stepAdvice(s: GameState, f: Film): void {
  const old = s.decisions.filter((d) => d.filmId === f.id && d.data.soft === 1);
  for (const d of old) if (!stands(s, f, d)) s.decisions = s.decisions.filter((x) => x !== d);
  if (waits(s, f)) return;
  if (f.stage === 'concept' && advises(s, f, 'writing') && !pending(s, f, 'writing')) adviseWriter(s, f);
  if (f.stage === 'packaging' && advises(s, f, 'writing') && !pending(s, f, 'writing') && weakDraft(s, f) && !f.noted) adviseDraft(s, f);
  const open = f.directorId === null || missingRoles(f).length > 0;
  if ((f.stage === 'packaging' || f.stage === 'preproduction') && open && f.purse > 0 && advises(s, f, 'casting') && !pending(s, f, 'casting') && !pending(s, f, 'writing')) adviseCast(s, f);
}
/** A draft the team would send back: weak, still the writer's to change, and paid for out of the script budget. */
export const weakDraft = (s: GameState, f: Film): boolean => f.script.quality < 56 && f.script.drafts < 3 && f.directorId === null && f.characters.every((c) => c.actorId === null) && f.script.writerId !== null && s.talent[f.script.writerId]!.retired === null && f.costs.development + revisionCost(f) <= f.people.development * 1.02;

/** Whether a recommendation could still be carried out as written. */
function stands(s: GameState, f: Film, d: Decision): boolean {
  const job = jobOf(d)!;
  if (job === 'writing') return d.data.draft ? f.stage === 'packaging' && weakDraft(s, f) : f.stage === 'concept' && canSign(s, f, d.data.t0!, null, 'writer');
  if (job === 'casting') return (f.stage === 'packaging' || f.stage === 'preproduction') && parts(d).every((p) => (p.role === null ? f.directorId === null : missingRoles(f).some((c) => c.id === p.role)) && canSign(s, f, p.t, p.role, p.role === null ? 'director' : 'actor'));
  if (job === 'greenlight') return f.stage === 'packaging' && !missingRoles(f).length && f.directorId !== null && f.plan.start === d.data.start && f.plan.start >= s.week + f.plan.preWeeks;
  return true;
}
const parts = (d: Decision) => Array.from({ length: d.data.n ?? 0 }, (_, i) => ({ t: d.data[`t${i}`]!, role: d.data[`r${i}`]! < 0 ? null : d.data[`r${i}`]!, fee: d.data[`f${i}`]! }));
function canSign(s: GameState, f: Film, id: number, role: number | null, kind: Talent['kind']): boolean {
  const t = s.talent[id];
  if (!t || t.retired !== null || heldElsewhere(s, t, f.studioId)) return false;
  const [a, b] = kind === 'writer' ? [s.week, s.week + writingWeeks(f, t)] : shootWindow(f);
  const c = role === null ? null : (f.characters.find((x) => x.id === role) ?? null);
  return isFree(t, a, b, f.id) && s.negotiations[`${f.id}:${t.id}`]?.status !== 'dead' && (!c || roleFit(s, t, c, f) > 0) && interest(s, t, f, s.studios[f.studioId]!, c).willing && (kind === 'writer' || shareFits(s, f, t, c));
}
const plan = (s: GameState, f: Film, job: Job, d: { title: string; body: string; terms: [string, string][]; options: Decision['options']; data: Record<string, number> }) =>
  (ask(s, { kind: 'plan', film: f, title: d.title, body: d.body, options: d.options, fallback: 'later', weeks: STANDS, data: { job: jobCode(job), soft: 1, ...d.data } }).terms = d.terms);
const LATER = { id: 'later', label: 'Decide later', detail: 'They keep looking and bring you a fresh proposal when this one goes stale.' };

function adviseWriter(s: GameState, f: Film): void {
  const cap = Math.max(12_000, f.people.development);
  const id = rehearse(s, f, (c, g) => (hireWriter(c, g, cap, teamSkill(c, 'development')) ? g.script.writerId : null));
  if (id === null) {
    if (s.week - f.created >= PATIENCE) hold(s, f, 'writer', `Your team cannot find a writer for ${f.title} inside ${usd(f.people.development)}.`);
    return;
  }
  const t = s.talent[id]!;
  const fee = asks(s, f, t, null);
  plan(s, f, 'writing', {
    title: `${t.name} to write ${f.title}`, body: `Your team has read around and recommends ${t.name}.`,
    terms: [['Writer', `${t.name}, ${fitLabel(writerAbility(t, f)).toLowerCase()}`], ['Asking', usd(fee)], ['Script budget', usd(f.people.development)], ['First draft', `In about ${writingWeeks(f, t)} weeks`]],
    options: [{ id: 'go', label: `Hire ${t.name}`, detail: `Agrees ${usd(fee)} and starts the script.` }, AGAIN, KEEP('I will find the writer'), LATER],
    data: { n: 1, t0: t.id, r0: -1, f0: fee },
  });
}
function adviseDraft(s: GameState, f: Film): void {
  const t = s.talent[f.script.writerId!]!;
  const cost = revisionCost(f);
  plan(s, f, 'writing', {
    title: `Another draft of ${f.title}`, body: `Your reader thinks the script is not ready and recommends asking ${t.name} for another draft before anybody signs.`,
    terms: [['Cost', usd(cost)], ['Left in the script budget after it', usd(Math.max(0, f.people.development - f.costs.development - cost))], ['If you go on without it', 'You can hire a director today']],
    options: [{ id: 'go', label: `Pay ${usd(cost)} for a new draft`, detail: 'The film waits for it.' }, { id: 'fine', label: 'This draft will do', detail: 'They will not raise it again on this film.' }, KEEP('Leave the script to me')],
    data: { draft: 1, cost },
  });
  s.decisions.at(-1)!.fallback = 'fine';
}
/** Somebody in talks already keeps the price those talks have reached. */
function asks(s: GameState, f: Film, t: Talent, role: number | null): number {
  const n = s.negotiations[`${f.id}:${t.id}`];
  const c = role === null ? null : f.characters.find((x) => x.id === role)!;
  return n && n.status === 'open' && n.characterId === role ? n.ask : openingAsk(s, t, f, s.studios[f.studioId]!, c).ask;
}
/** The director first, because actors care who it is. Then everybody they would cast, in one proposal. */
function adviseCast(s: GameState, f: Film): void {
  const need = f.directorId === null;
  const found = rehearse(s, f, (c, g) => {
    for (let i = 0; i < (need ? 1 : 3) && missingRoles(g).length + Number(g.directorId === null) > 0; i++) castStep(c, g, g.purse, teamSkill(c, 'casting'));
    const was = new Set(shootPeople(s, f).map((p) => p.t.id));
    return shootPeople(c, g).filter((p) => !was.has(p.t.id)).map((p) => ({ t: p.t.id, role: p.characterId }));
  }).filter((p) => !need || p.role === null);
  if (!found.length) {
    if (s.week - f.created >= PATIENCE) hold(s, f, 'people', `Your team has nobody to recommend for ${f.title}. What is left of the budget for people may be too little, or the dates too tight.`);
    return;
  }
  const list = found.map((p) => ({ ...p, who: s.talent[p.t]!, fee: asks(s, f, s.talent[p.t]!, p.role), c: p.role === null ? null : f.characters.find((x) => x.id === p.role)! }));
  const total = list.reduce((a, p) => a + p.fee, 0);
  const left = missingRoles(f).length - list.filter((p) => p.c).length;
  const [a] = shootWindow(f);
  plan(s, f, 'casting', {
    title: need ? `${list[0]!.who.name} to direct ${f.title}` : list.length === 1 ? `${list[0]!.who.name} for ${f.title}` : `A cast for ${f.title}`,
    body: need ? `Your team recommends ${list[0]!.who.name}. They will cast the parts once there is a director.` : `Your team recommends ${list.length === 1 ? `${list[0]!.who.name} as ${list[0]!.c!.name}` : `${list.length} people`}.${left > 0 ? ` ${left === 1 ? 'One part is' : `${left} parts are`} still open.` : ''}`,
    terms: [...list.map((p): [string, string] => [p.c ? p.c.name : 'Director', `${p.who.name}, ${fitLabel(p.c ? roleFit(s, p.who, p.c, f) : directing(p.who, f)).toLowerCase()}, asks ${usd(p.fee)}`]), ['Together', `${usd(total)} of ${usd(need ? f.people.director : f.people.cast)} planned for ${need ? 'the director' : 'the whole cast'}`], ['Needed from', fridayLabel(a)]],
    options: [{ id: 'go', label: list.length === 1 ? `Sign ${list[0]!.who.name}` : `Sign all ${list.length}`, detail: `Agrees their fees, ${usd(total)} in all. It becomes binding at the greenlight.` }, AGAIN, KEEP('I will do the hiring'), LATER],
    data: Object.assign({ n: list.length }, ...list.map((p, i) => ({ [`t${i}`]: p.t, [`r${i}`]: p.role ?? -1, [`f${i}`]: p.fee }))),
  });
}
/** A finished package the team would start. `cost` is what the studio has to find for it. */
export function adviseStart(s: GameState, f: Film, cost: number): void {
  if (pending(s, f, 'greenlight') || (f.startPassed !== undefined && s.week - f.startPassed < STANDS * 2)) return;
  const st = s.studios[f.studioId]!;
  plan(s, f, 'greenlight', {
    title: `${f.title} is ready to start`, body: 'Everybody is signed and your team recommends giving it the greenlight.',
    terms: [['Commits', usd(cost)], ['Cash left once it is all spent', usd(Math.max(0, st.cash - cost))], ['Cameras roll', fridayLabel(f.plan.start)], ['Shoot', `${f.plan.shootWeeks} weeks`]],
    options: [{ id: 'go', label: 'Give the greenlight', detail: 'Fees and dates become contracts. The money goes out as you shoot.' }, { id: 'later', label: 'Not yet', detail: 'Nothing is committed. They ask again in a few weeks.' }, KEEP('I will start it myself')],
    data: { start: f.plan.start, cost },
  });
}

/** Carries out a recommendation the player approved, after checking every part of it again. `start` gives the greenlight, which only commands may do. */
export function answerAdvice(s: GameState, f: Film, d: Decision, choice: string, start: (f: Film) => string | null): void {
  const job = jobOf(d)!;
  if (choice === 'keep') return setModes(s, f, { [job]: 'manual' });
  if (choice === 'fine') return void (f.noted = true);
  if (choice === 'later') return void (job === 'greenlight' ? (f.startPassed = s.week) : 0);
  if (choice === 'again') return void (f.passed = [...new Set([...(f.passed ?? []), ...parts(d).map((p) => p.t)])]);
  if (choice !== 'go') return;
  if (modeOf(s, f, job) === 'manual' || !stands(s, f, d)) return tell(s, f, `Your team's proposal for ${f.title} no longer stood, so nothing was signed.`);
  if (job === 'greenlight') {
    const why = start(f);
    if (why) tell(s, f, `${f.title} could not be started. ${why}`);
    return;
  }
  if (d.data.draft) return void startRevision(s, f);
  const signed: string[] = [];
  const lost: string[] = [];
  for (const p of parts(d)) {
    const t = s.talent[p.t]!;
    const c = p.role === null ? null : f.characters.find((x) => x.id === p.role)!;
    const n = canSign(s, f, t.id, p.role, t.kind) ? openNegotiation(s, f, t, c) : null;
    // The price on the page is the most that is paid.
    if (!n || n.status !== 'open' || n.ask > p.fee || !makeOffer(s, n, n.ask, 'ai')) {
      lost.push(t.name);
      continue;
    }
    if (t.kind === 'writer') startWriting(s, f, t, n.ask);
    else sign(s, f, t, c, n.ask);
    signed.push(t.name);
  }
  const and = (x: string[]) => (x.length < 3 ? x.join(' and ') : `${x.slice(0, -1).join(', ')} and ${x.at(-1)}`);
  tell(s, f, `${signed.length ? `${and(signed)} signed for ${f.title}.` : `Nobody signed for ${f.title}.`}${lost.length ? ` ${and(lost)} would no longer agree to those terms.` : ''}`);
}
