/**
 * Packages small films the way a player who follows the first suggestion does, then measures them.
 *   npx tsx scripts/package.ts casting 200     what the top suggestion costs against the plan, and what spending the plan would buy
 *   npx tsx scripts/package.ts casting 200 0.02   the same with ability weighing more in every fee
 *   npx tsx scripts/package.ts shoots 1000     how many shoots ask the player something, and what that does to the film
 */
import { createProject, draftConcept } from '../src/engine/commands';
import { FIRST_FILMS } from '../src/engine/config/presets';
import { BAL } from '../src/engine/config/balance';
import { player, rngFor } from '../src/engine/core';
import { applyDecision } from '../src/engine/systems/decisions';
import { talentCommitments } from '../src/engine/systems/casting';
import { assembleCraft, beginPreproduction, stepProduction, writerAbility } from '../src/engine/systems/production';
import type { Film, GameState } from '../src/engine/types';
import { noise01 } from '../src/engine/rng';
import { planFor, type Row, rowsFor, shortlist } from '../src/ui/talentTools';
import { newGame } from '../src/engine/game';
import { copy, must } from '../tests/helpers';

const [mode = 'casting', count = '200', slope] = process.argv.slice(2);
// What fees would do if ability counted for more in them. The game itself is untouched.
if (slope) Object.assign(BAL.salary.skillSlope, { actor: Number(slope), director: Number(slope) });
const n = Number(count);
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const sd = (a: number[]) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const at = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))] ?? 0;
type Choice = 'top' | 'plan' | 'any';

/** A written, fully cast film. `top` takes the first suggestion each time, `plan` the strongest person the plan can pay for, `any` the strongest whatever they ask. */
function packaged(s: GameState, i: number, how: Choice): Film | null {
  const x = FIRST_FILMS[i % FIRST_FILMS.length]!;
  const f = must(createProject(s, draftConcept(s, { ...x.pick, source: 'generated' }), x.total));
  const pick = (kind: 'writer' | 'director' | 'actor', role: Film['characters'][number] | null, room: number): Row | undefined => {
    const job = { film: f, kind, role };
    if (how === 'top') return shortlist(s, job)[0]?.row;
    return rowsFor(s, kind, job).filter((r) => r.free && r.willing && r.fit! > 0 && !f.characters.some((c) => c.actorId === r.t.id) && (how === 'any' || r.ask <= room)).sort((a, b) => b.fit! - a.fit!)[0] ?? shortlist(s, job)[0]?.row;
  };
  const w = pick('writer', null, planFor({ film: f, kind: 'writer' }));
  if (!w) return null;
  f.script = { ...f.script, writerId: w.t.id, writerFee: w.ask, drafts: 1, quality: Math.min(95, writerAbility(w.t, f) * 0.9 + 6), originality: 52 };
  f.costs.development = w.ask;
  f.stage = 'packaging';
  const d = pick('director', null, planFor({ film: f, kind: 'director' }));
  if (!d) return null;
  f.directorId = d.t.id;
  f.directorFee = d.ask;
  const roles = f.characters.filter((c) => c.importance !== 'minor').sort((a, b) => Number(b.importance === 'lead') - Number(a.importance === 'lead'));
  const weight = (c: (typeof roles)[number]) => (c.importance === 'lead' ? 3 : 1);
  for (const [k, c] of roles.entries()) {
    const left = planFor({ film: f, kind: 'actor' });
    const r = pick('actor', c, (left * weight(c)) / roles.slice(k).reduce((a, b) => a + weight(b), 0));
    if (!r) return null;
    c.actorId = r.t.id;
    c.salary = r.ask;
  }
  return f;
}
const wrap = (s: GameState, f: Film, answer: boolean): { asked: number; total: number } => {
  beginPreproduction(s, f);
  f.stage = 'shooting';
  f.weeksLeft = f.plan.shootWeeks;
  let asked = 0;
  for (let w = 0; w < 80 && ['shooting', 'post'].includes(f.stage); w++) {
    stepProduction(s, f);
    s.week++;
    for (const q of [...s.decisions]) {
      if (q.filmId !== f.id) continue;
      if (f.stage === 'shooting') asked++;
      const opts = answer ? q.options.filter((o) => o.id !== 'extra') : [];
      applyDecision(s, q.id, opts[Math.floor(noise01(9, f.id, q.id) * opts.length)]?.id ?? q.fallback);
    }
  }
  if (!f.craft) assembleCraft(s, f);
  return { asked, total: f.craft!.total };
};
const starts = ['pk0', 'pk1', 'pk2', 'pk3', 'pk4'].map((x) => { const s = newGame({ seed: x, studioName: 'Test Pictures', color: '#2f43c4', mark: 0, difficulty: 'normal' }); player(s).cash = 12e6; s.decisions = []; return s; });

if (mode === 'casting') {
  for (const how of ['top', 'plan', 'any'] as const) {
    const used: number[] = [], quality: number[] = [];
    for (let i = 0; i < n; i++) {
      const s = copy(starts[i % starts.length]!);
      for (let k = 0; k < i; k++) rngFor(s, 'names').next();
      const f = packaged(s, Math.floor(i / starts.length), how);
      if (!f) continue;
      used.push((talentCommitments(f)) / (f.people.director + f.people.cast));
      quality.push(wrap(s, f, false).total);
    }
    console.log(`${{ top: 'First suggestion', plan: 'Strongest inside the plan', any: 'Strongest at any price' }[how]}: ${used.length} films. People budget used: median ${(at(used, 0.5) * 100).toFixed(0)}%, p10 ${(at(used, 0.1) * 100).toFixed(0)}%, p90 ${(at(used, 0.9) * 100).toFixed(0)}%. Quality ${mean(quality).toFixed(2)}, spread ${sd(quality).toFixed(2)}`);
  }
} else {
  const a: number[] = [], b: number[] = [];
  let quiet = 0, still = 0;
  for (let i = 0; i < n; i++) {
    const s = copy(starts[i % starts.length]!);
    for (let k = 0; k < i; k++) { rngFor(s, 'names').next(); rngFor(s, 'production').next(); }
    const f = packaged(s, Math.floor(i / starts.length), 'top');
    if (!f) continue;
    const before = copy(s);
    const g = before.films[f.id]!;
    // Marked as having asked already, which is what every shoot was before.
    g.asked = true;
    const x = wrap(before, g, true);
    if (!x.asked) quiet++;
    a.push(x.total);
    const y = wrap(s, f, true);
    if (!y.asked) still++;
    b.push(y.total);
  }
  console.log(`${a.length} shoots. Never asked anything: before ${quiet} (${((quiet / a.length) * 100).toFixed(0)}%), now ${still}.`);
  console.log(`Quality: before ${mean(a).toFixed(2)} (spread ${sd(a).toFixed(2)}), now ${mean(b).toFixed(2)} (spread ${sd(b).toFixed(2)}). Difference ${(mean(b) - mean(a)).toFixed(2)}, standard error ${(sd(b.map((x, i) => x - a[i]!)) / Math.sqrt(a.length)).toFixed(2)}`);
}
