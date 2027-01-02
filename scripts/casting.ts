/**
 * The same film, in the same world, with its director and cast chosen by different rules. These are modeled rules, not records of people playing.
 *   npx tsx scripts/casting.ts 210 [prefix] [only=cheap,discovery,...]
 * Everything a rule looks at is on the hiring screen: fit, fame, what somebody asks, and whether they are free and will talk. None of them reads how a pair
 * will get on or how a shoot will go. The script, the physical budget, the week it is finished and the way it is released are the same for all of them.
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createProject, draftConcept, draftFranchiseFilm } from '../src/engine/commands';
import { filmProfit, libraryLeft, player, rngFor, sum } from '../src/engine/core';
import { advanceWeek, newGame } from '../src/engine/game';
import { autoRelease, castStep } from '../src/engine/systems/ai';
import { sign, talentCommitments } from '../src/engine/systems/casting';
import { applyDecision } from '../src/engine/systems/decisions';
import { effect } from '../src/engine/systems/departments';
import { foundFranchise } from '../src/engine/systems/franchise';
import { assembleCraft, beginPreproduction, missingRoles, stepProduction } from '../src/engine/systems/production';
import { criticsScreening } from '../src/engine/systems/reception';
import type { Character, Film, GameState } from '../src/engine/types';
import { planFor, type Row, lookFor, rowsFor } from '../src/ui/talentTools';
import { castingCall } from '../src/ui/castingCall';
import { copy, lab, must, play, run } from '../tests/helpers';

const [count = '210', prefix = 'cast', only = ''] = process.argv.slice(2);
const n = Number(count);
type Rule = 'cheap' | 'discovery' | 'stars' | 'first' | 'director' | 'mixed' | 'staff0' | 'staff2' | 'staff5';
const RULES: [Rule, string][] = [['cheap', 'Lowest fee'], ['discovery', 'Best fit, then cheapest'], ['stars', 'Most famous in reach'], ['first', 'First idea on the list'], ['director', 'People the director knows'], ['mixed', 'Name lead, found support'], ['staff0', 'Team, no department'], ['staff2', 'Team, level 2'], ['staff5', 'Team, level 5']];
const rules = RULES.filter(([r]) => !only || only.split(',').includes(r));
/** Studios a career passes through. Standing decides who will talk to them. */
const SIZES = [
  { name: 'Small', cash: 12e6, standing: 0, totals: [1.5e6, 2.4e6, 5e6], scope: 'contained' },
  { name: 'Middle', cash: 90e6, standing: 42, totals: [12e6, 25e6, 40e6], scope: 'moderate' },
  { name: 'Large', cash: 500e6, standing: 72, totals: [60e6, 90e6, 130e6], scope: 'epic' },
] as const;
const KINDS: Film['genre'][] = ['horror', 'comedy', 'drama', 'thriller', 'action', 'scifi', 'musical'];

const starts = new Map<string, GameState>();
function start(size: number, seed: number): GameState {
  const key = `${size}/${seed}`;
  if (!starts.has(key)) {
    const z = SIZES[size]!;
    const s = newGame({ seed: `${prefix}${seed}`, studioName: 'Test Pictures', color: '#2f43c4', mark: 0, difficulty: (['easy', 'normal', 'hard'] as const)[seed % 3]! });
    // Larger studios have a series behind them, so some of their films are chapters of it.
    if (size) { const f = play(s, lab(s, { quality: 78, crowd: 80, marketing: 30e6, week: s.week + 3, prefs: { genre: 'action' } })); foundFranchise(s, f); }
    else run(s, 20);
    Object.assign(player(s), { cash: z.cash, prestige: Math.max(player(s).prestige, z.standing), commercial: Math.max(player(s).commercial, z.standing), recognition: Math.max(player(s).recognition, z.standing) });
    s.decisions = [];
    starts.set(key, s);
  }
  return starts.get(key)!;
}
function hire(s: GameState, f: Film, rule: Rule): boolean {
  if (rule.startsWith('staff')) {
    s.departments.casting.level = Number(rule.slice(5));
    const skill = 0.8 + effect(s, s.playerId, 'casting', 'delegate');
    for (let i = 0; i < 30 && !castStep(s, f, f.people.director + f.people.cast, skill); i++);
    return !missingRoles(f).length && f.directorId !== null;
  }
  const roles = f.characters.filter((c) => c.importance !== 'minor').sort((a, b) => Number(b.importance === 'lead') - Number(a.importance === 'lead'));
  const weight = (c: Character) => (c.importance === 'lead' ? 3 : 1);
  const jobs: (Character | null)[] = [null, ...roles];
  for (const [k, c] of jobs.entries()) {
    const kind = c ? 'actor' : 'director';
    const job = { film: f, kind, role: c } as const;
    const left = planFor(job);
    const room = c ? (left * weight(c)) / jobs.slice(k).reduce((a, x) => a + weight(x!), 0) * 1.15 : left;
    const can = rowsFor(s, kind, job).filter((r) => r.free && r.willing && r.fit! > 0);
    const inside = can.filter((r) => r.ask <= room);
    const field = inside.length ? inside : [...can].sort((a, b) => a.ask - b.ask).slice(0, 5);
    const best = Math.max(...field.map((r) => r.fit!));
    // Somebody almost as good for less is the better find.
    const found = field.filter((r) => r.fit! >= best - 4).sort((a, b) => a.ask - b.ask)[0];
    const named = field.filter((r) => r.fit! >= best - 16).sort((a, b) => b.t.fame - a.t.fame)[0];
    const pick: Row | undefined = rule === 'cheap' ? [...can].sort((a, b) => a.ask - b.ask)[0]
      : rule === 'discovery' ? found
        : rule === 'stars' ? (c ? [...field].sort((a, b) => b.t.fame - a.t.fame)[0] : found)
          : rule === 'mixed' ? (c?.importance === 'lead' ? named : found)
            : rule === 'director' && c ? (lookFor(s, job, 'director').find((x) => x.row.free && x.row.willing && x.row.ask <= room)?.row ?? castingCall(s, job)[0]?.row)
              : castingCall(s, job)[0]?.row;
    if (!pick) return false;
    sign(s, f, pick.t, c, pick.ask);
  }
  // Everybody else is filled the same way for all.
  if (missingRoles(f).length) castStep(s, f, f.people.director + f.people.cast, 1);
  return true;
}
interface Line { size: number; used: number; people: number; cost: number; craft: number; cast: number; gross: number; profit: number; home: boolean; awards: number; fame: number }
function one(i: number, rule: Rule): Line | null {
  const size = i % 3;
  const z = SIZES[size]!;
  const s = copy(start(size, Math.floor(i / 3) % 6));
  for (let k = 0; k < i; k++) for (const st of ['names', 'production', 'reception', 'market'] as const) rngFor(s, st).next();
  const total = z.totals[Math.floor(i / 7) % 3]!;
  const fr = size ? Object.values(s.franchises).find((x) => x.ownerId === s.playerId) : undefined;
  const c = fr && i % 4 === 1 ? must(draftFranchiseFilm(s, fr.id, 'sequel')) : draftConcept(s, { genre: KINDS[i % KINDS.length]!, scope: z.scope, source: 'generated' });
  const f = must(createProject(s, c, total));
  f.script = { ...f.script, drafts: 2, quality: 62 + (i % 5) * 4, originality: 52 };
  f.stage = 'packaging';
  if (!hire(s, f, rule)) return null;
  const people = talentCommitments(f);
  const fame = Math.max(...f.characters.filter((x) => x.actorId !== null).map((x) => s.talent[x.actorId!]!.fame));
  beginPreproduction(s, f);
  f.stage = 'shooting';
  f.weeksLeft = f.plan.shootWeeks;
  // The shoot is played by itself so that the same weeks pass outside it whoever is in it.
  const at = s.week;
  for (let w = 0; w < 90 && ['shooting', 'post'].includes(f.stage); w++) { stepProduction(s, f); s.week++; for (const q of [...s.decisions]) if (q.filmId === f.id) applyDecision(s, q.id, q.fallback); }
  s.week = at;
  s.decisions = [];
  if (!f.craft) assembleCraft(s, f);
  f.stage = 'finished';
  if (!f.reception) criticsScreening(s, f);
  f.screened = s.week;
  player(s).cash = Math.max(player(s).cash, z.cash);
  // The team releases it, and every plan and every sale it proposes is approved, so no film is left unsold for want of an answer.
  const out = () => f.release !== null || f.digitalOnly;
  const answer = () => { for (const q of [...s.decisions]) applyDecision(s, q.id, q.filmId !== f.id ? q.fallback : q.kind === 'plan' ? 'go' : q.kind === 'digital' ? 'sell' : q.kind === 'impasse' ? q.options[0]!.id : q.fallback); };
  autoRelease(s, player(s), f, rngFor(s, 'ai'));
  answer();
  for (let k = 0; k < 110 && (f.stage as string) !== 'library'; k++) { if (!out()) f.modes.release = k < 40 ? 'delegate' : 'manual'; advanceWeek(s); answer(); }
  return { size, used: people / (f.people.director + f.people.cast), people, cost: sum(Object.values(f.costs)), craft: f.craft!.total, cast: f.craft!.cast, gross: sum(f.gross), profit: filmProfit(f) + libraryLeft(f), home: f.digitalOnly, awards: f.awards.length, fame };
}
const at = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))] ?? 0;
const mean = (a: number[]) => sum(a) / Math.max(1, a.length);
const m = (x: number) => `${(x / 1e6).toFixed(Math.abs(x) >= 20e6 ? 0 : 2)}M`;
/** The films are shared out between processes, because each one plays most of a year. */
const WORKERS = Number(process.env.WORKERS ?? 3);
const part = process.env.PART;
if (part !== undefined) {
  for (let i = Number(part); i < n; i += WORKERS) console.log(JSON.stringify([i, rules.map(([r]) => one(i, r))]));
  process.exit(0);
}
const rows = new Map<number, (Line | null)[]>();
await Promise.all(Array.from({ length: WORKERS }, (_, k) => new Promise<void>((done) => {
  const child = spawn('npx', ['tsx', ...process.argv.slice(1)], { env: { ...process.env, PART: String(k) }, stdio: ['ignore', 'pipe', 'inherit'] });
  let text = '';
  child.stdout.on('data', (d) => { text += String(d); });
  child.on('close', () => { for (const l of text.split('\n')) if (l.startsWith('[')) { const [i, x] = JSON.parse(l) as [number, (Line | null)[]]; rows.set(i, x); } done(); });
})));
const all = new Map<Rule, (Line | null)[]>(rules.map(([r], k) => [r, Array.from({ length: n }, (_, i) => rows.get(i)?.[k] ?? null)]));
const keep = Array.from({ length: n }, (_, i) => i).filter((i) => rules.every(([r]) => all.get(r)![i]));
if (process.env.JSON) writeFileSync(process.env.JSON, JSON.stringify(Object.fromEntries(rules.map(([r]) => [r, keep.map((i) => all.get(r)![i])]))));
for (const size of [0, 1, 2]) {
  const ids = keep.filter((i) => i % 3 === size);
  console.log(`\n${SIZES[size]!.name} studio, ${ids.length} films, same film under every rule`);
  console.log(`${'rule'.padEnd(27)} used  people   quality  cast  gross(med)  profit(mean)  med      p10      p90      loss  home  most famous`);
  for (const [r, name] of rules) {
    const x = ids.map((i) => all.get(r)![i]!);
    const of = (k: 'used' | 'people' | 'craft' | 'cast' | 'gross' | 'profit' | 'fame') => x.map((y) => y[k]);
    console.log(`${name.padEnd(27)} ${`${Math.round(at(of('used'), 0.5) * 100)}%`.padStart(4)}  ${m(mean(of('people'))).padStart(7)}  ${mean(of('craft')).toFixed(1).padStart(7)}  ${mean(of('cast')).toFixed(1)}  ${m(at(of('gross'), 0.5)).padStart(10)}  ${m(mean(of('profit'))).padStart(12)}  ${m(at(of('profit'), 0.5)).padStart(7)}  ${m(at(of('profit'), 0.1)).padStart(7)}  ${m(at(of('profit'), 0.9)).padStart(7)}  ${`${Math.round(mean(x.map((y) => Number(y.profit < 0))) * 100)}%`.padStart(4)}  ${`${Math.round(mean(x.map((y) => Number(y.home))) * 100)}%`.padStart(4)}  ${mean(of('fame')).toFixed(0)}`);
  }
}
