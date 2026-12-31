import { bumpRel, relValue, rngFor } from '../core';
import { clamp, noise01 } from '../rng';
import type { DecisionOption, Film, GameState, Talent } from '../types';
import { ask, askDispute, coverNote, extendShoot, money, payAgreed } from './production';

/**
 * Two people who both want the film to be good and do not agree how. It comes up at most once on a film, on perhaps one in eight,
 * and only when there is something real behind it. Whoever knows the work better is more often right, and nobody is told who that was.
 */
interface Case {
  id: number;
  a: Talent;
  b: Talent;
  title: string;
  body: string;
  /** What each side wants, as a short phrase after a name. */
  wants: [string, string];
  /** Changing the plan so both can have it. Costs a share of the shoot and a week. */
  extra: string | null;
}
function cases(s: GameState, f: Film): { c: Case; w: number }[] {
  const d = f.directorId !== null ? s.talent[f.directorId]! : null;
  const w = f.script.writerId !== null ? s.talent[f.script.writerId]! : null;
  const cast = f.characters.filter((x) => x.actorId !== null && x.importance === 'lead').map((x) => ({ x, t: s.talent[x.actorId!]! }));
  const out: { c: Case; w: number }[] = [];
  const rough = (a: Talent, b: Talent) => clamp(1 - relValue(s, a.id, b.id) / 45, 0.15, 2) * (a.traits.includes('perfectionist') || b.traits.includes('perfectionist') ? 1.3 : 1) * (a.traits.includes('easygoing') || b.traits.includes('easygoing') ? 0.6 : 1);
  const lead = cast[0];
  if (d && w && w.id !== d.id && w.retired === null) out.push({ w: rough(d, w) * (f.script.originality > 58 ? 1.3 : 0.9), c: { id: 1, a: d, b: w, title: `The ending of ${f.title} is in dispute`, body: `${d.name} wants to shoot an ending that is not in the script. ${w.name} says it undoes the story.`, wants: ['the new ending', 'the ending as written'], extra: 'Shoot both endings' } });
  if (d && lead) out.push({ w: rough(d, lead.t) * (f.direction === 'filmmaker' ? 1.3 : 1), c: { id: 2, a: d, b: lead.t, title: `Two ideas of ${lead.x.name}`, body: `${lead.t.name} is playing ${lead.x.name} with more warmth than ${d.name} wants. Neither will let it go.`, wants: ['the colder reading', 'the warmer reading'], extra: 'Give them time to rehearse it' } });
  if (cast.length > 1) out.push({ w: rough(cast[0]!.t, cast[1]!.t) * 0.9, c: { id: 3, a: cast[0]!.t, b: cast[1]!.t, title: `Whose film is ${f.title}?`, body: `${cast[1]!.t.name} feels their scenes are shrinking. ${cast[0]!.t.name} thinks the story belongs to ${cast[0]!.x.name}.`, wants: [`the story staying with ${cast[0]!.x.name}`, `more room for ${cast[1]!.x.name}`], extra: 'Add scenes for both' } });
  if (d && lead && f.scope !== 'contained') out.push({ w: 0.8 * (d.traits.includes('creative') || d.traits.includes('ambitious') ? 1.6 : 1), c: { id: 4, a: d, b: lead.t, title: `${d.name} wants a bigger sequence`, body: `${d.name} has redesigned the main sequence of ${f.title}. ${lead.t.name} thinks it buries the people in it.`, wants: ['the bigger sequence', 'keeping it about the people'], extra: 'Pay for the bigger sequence and keep the quiet scenes' } });
  return out;
}
const extraCost = (f: Film) => Math.max(15_000, Math.round((f.budget.physical * 0.045) / 1000) * 1000);

export function stepClash(s: GameState, f: Film): void {
  if (f.clash || f.stage !== 'shooting' || f.weeksLeft < 2) return;
  const rng = rngFor(s, 'production');
  // Trust between the people involved makes it rarer; a tense set makes it likelier.
  if (!rng.chance((0.11 / Math.max(3, f.plan.shootWeeks)) * (1.25 - f.environment * 0.6))) return;
  const list = cases(s, f);
  if (!list.length) return;
  const c = rng.weighted(list, (x) => x.w).c;
  f.clash = true;
  const st = s.studios[f.studioId]!;
  if (!st.isPlayer || f.delegate.production || s.settings.autoEvents) return applyClash(s, f, c.id, c.a.id, c.b.id, rng.weighted(['backA', 'backB', 'middle', 'leave'], (x) => ({ backA: 3, backB: 2, middle: 2.4, leave: 1.6 })[x]!));
  askClash(s, f, c);
}
function askClash(s: GameState, f: Film, c: Case): void {
  const cost = extraCost(f);
  const known = (t: Talent) => (t.kind === 'actor' ? `${t.name} is the one who has to play it.` : t.kind === 'writer' ? `${t.name} has lived with it longest.` : `${t.name} has to cut it together.`);
  const options: DecisionOption[] = [
    { id: 'backA', label: `Back ${c.a.name}`, detail: `You get ${c.wants[0]}. ${known(c.a)} ${c.b.name} will not be pleased.` },
    { id: 'backB', label: `Back ${c.b.name}`, detail: `You get ${c.wants[1]}. ${known(c.b)} ${c.a.name} will not be pleased.` },
    { id: 'middle', label: 'Find a middle way', detail: 'Keeps the peace. The scene may lose its edge.' },
    { id: 'leave', label: 'Let them settle it', detail: 'Works when they trust each other. Can sour the set when they do not.' },
  ];
  if (c.extra) options.push({ id: 'extra', label: `${c.extra}, ${money(cost)}`, detail: `Adds a week. Both feel heard. ${coverNote(f, cost)}`.trim() });
  ask(s, { kind: 'creative', film: f, title: c.title, body: c.body, options, fallback: 'leave', weeks: 1, data: { a: c.a.id, b: c.b.id, id: c.id, cost } });
}
/**
 * A producer who runs the set themselves is asked something on every shoot. When nothing has come up by the last third of one, the likeliest
 * quarrel between the people on it does. Who quarrels follows from their traits and what lies between them, and picking it draws no luck, so
 * nothing else about the week is different.
 */
export function dayOnSet(s: GameState, f: Film): void {
  if (f.asked || f.clash || f.stage !== 'shooting' || f.weeksLeft < 2 || f.weeksLeft > Math.max(2, Math.ceil(f.plan.shootWeeks / 3))) return;
  if (!s.studios[f.studioId]!.isPlayer || f.delegate.production || s.settings.autoEvents === true) return;
  const d = f.directorId !== null ? s.talent[f.directorId]! : null;
  const cast = f.characters.filter((x) => x.actorId !== null && x.importance !== 'minor').map((x) => s.talent[x.actorId!]!);
  const list: { w: number; run: () => void }[] = cases(s, f).map((x) => ({ w: x.w, run: () => { f.clash = true; askClash(s, f, x.c); } }));
  const heat = (t: Talent) => (t.traits.includes('temperamental') ? 4 : t.traits.includes('easygoing') ? 0.3 : 1);
  const a = [...cast].sort((x, y) => heat(y) - heat(x) || x.id - y.id)[0];
  const b = a && (d ?? cast.find((x) => x !== a));
  if (a && b) list.push({ w: Math.max(0.15, 1 - f.environment * 1.6) * heat(a) * clamp(1 - relValue(s, a.id, b.id) / 45, 0.15, 2), run: () => askDispute(s, f, a, b) });
  let at = noise01(s.seedNum, f.id, 1300) * list.reduce((n, x) => n + x.w, 0);
  (list.find((x) => (at -= x.w) <= 0) ?? list.at(-1))?.run();
}
export function applyClash(s: GameState, f: Film, id: number, a: number, b: number, how: string, cost = 0): void {
  const A = s.talent[a];
  const B = s.talent[b];
  if (!A || !B || f.stage !== 'shooting') return;
  const rng = rngFor(s, 'production');
  const part = id === 1 ? 'script' : id === 4 ? 'production' : 'cast';
  const say = (text: string, good: boolean) => f.incidents.push({ week: s.week, text, good });
  const back = (x: Talent, y: Talent) => {
    // Knowing the work is worth more than being loud about it, and even the best are wrong sometimes.
    const gain = clamp(rng.normal(clamp((x.skills[0] - y.skills[0]) / 14 + (x.skills[0] - 55) / 22, -1.4, 1.8), 1.7), -3.5, 4.5);
    f.adjust[part] += gain;
    bumpRel(s, x.id, f.studioId, 6);
    bumpRel(s, y.id, f.studioId, y.traits.includes('temperamental') ? -11 : -7);
    bumpRel(s, x.id, y.id, -5);
    say(gain > 0.8 ? `${x.name} got their way, and the scenes are better for it.` : gain > -0.8 ? `${x.name} got their way. It is hard to say what changed.` : `${x.name} got their way. The scenes have not come together.`, gain > -0.8);
  };
  if (how === 'backA') back(A, B);
  else if (how === 'backB') back(B, A);
  else if (how === 'middle') {
    f.adjust[part] += clamp(rng.normal(-0.3, 0.8), -2, 1.5);
    bumpRel(s, a, b, 3);
    say(`${A.name} and ${B.name} met halfway.`, true);
  } else if (how === 'extra') {
    payAgreed(s, f, cost);
    extendShoot(s, f, 1);
    f.adjust[part] += clamp(rng.normal(1.3, 1.5), -1.5, 4.5);
    f.environment = clamp(f.environment + 0.06, -1, 1);
    for (const x of [a, b]) bumpRel(s, x, f.studioId, 4);
    say(`An extra week gave ${A.name} and ${B.name} room to try both ideas.`, true);
  } else {
    const trust = relValue(s, a, b);
    const ok = rng.chance(clamp(0.45 + trust / 70 + (A.traits.includes('easygoing') || B.traits.includes('easygoing') ? 0.15 : 0) - (A.traits.includes('temperamental') || B.traits.includes('temperamental') ? 0.2 : 0), 0.1, 0.92));
    f.adjust[part] += ok ? rng.range(0.4, 2.2) : -rng.range(0.2, 1.8);
    f.environment = clamp(f.environment + (ok ? 0.06 : -0.12), -1, 1);
    bumpRel(s, a, b, ok ? 7 : -9);
    say(ok ? `${A.name} and ${B.name} argued it out and found something better than either idea.` : `${A.name} and ${B.name} never settled it, and the set felt it.`, ok);
  }
}
