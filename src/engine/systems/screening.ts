import { hands } from './authority';
import { bumpRel, rngFor, spend } from '../core';
import { clamp, noiseN } from '../rng';
import type { Film, GameState, TestScreening } from '../types';
import { exposure } from './budget';
import { adequacy, productionNeeds } from './filmmath';
import { ask, coverNote, expectedCast, money, payAgreed } from './production';

/** Weeks before the end of post in which there is a cut to show and time to change it. */
const READY = 3;
export const screeningCost = (f: Film) => Math.round(clamp(18_000 + (f.budget.physical + f.budget.post) * 0.005, 18_000, 450_000) / 1000) * 1000;
export const recutPrice = (f: Film) => Math.max(20_000, Math.round((f.budget.post * 0.12) / 1000) * 1000);
export const reshootPrice = (f: Film) => Math.max(40_000, Math.round((f.budget.physical * 0.07) / 1000) * 1000);

export function book(s: GameState, f: Film): void {
  f.test = { state: 'booked', ready: 0, cost: screeningCost(f), weeks: 1, notes: [], weak: null, fix: null };
  spend(s, f, 'post', f.test.cost);
}
/**
 * A few hundred strangers see an early cut. They say how it plays, not what it will take, and they are not always right:
 * what they report is the film as it stands, seen through one evening's mood.
 */
export function runScreening(s: GameState, f: Film): void {
  const t = f.test!;
  const need = productionNeeds(f);
  const mood = (k: number) => noiseN(s.seedNum, f.id, 733, k) * 4;
  const usual = s.market.standard.craft;
  const story = f.script.quality + f.adjust.script + mood(1) - usual;
  const acting = expectedCast(s, f) + f.adjust.cast + f.environment * 4 + mood(2) - usual;
  const d = f.directorId !== null ? s.talent[f.directorId]!.skills[0] : 50;
  const pace = d * 0.7 + 18 + f.adjust.direction + f.adjust.post + f.environment * 3 + mood(3) - usual;
  const look = adequacy(f.costs.physical, need.physical) + f.adjust.production + mood(4) - 70;
  const say = (about: string, x: number, good: string, fine: string, bad: string) => ({ about, good: x > -3, text: x > 6 ? good : x > -3 ? fine : bad, x });
  const notes = [
    say('Story', story, 'People followed the story and argued about it afterward.', 'The story held most of the room.', 'People lost the thread before the end.'),
    say('Performances', acting, 'The cast won the room over.', 'The performances were liked.', 'Several people did not believe the leads.'),
    say('Pace', pace, 'Nobody looked at their watch.', 'A few scenes felt long.', 'The middle dragged, and people said so.'),
    say('Look', look, 'It looks bigger than it cost.', 'The look of it drew no complaints.', 'Some scenes looked unfinished.'),
  ];
  const worst = notes.slice().sort((a, b) => a.x - b.x)[0]!;
  t.weak = worst.x > -3 ? null : worst.about === 'Performances' ? 'cast' : worst.about === 'Story' ? 'script' : 'post';
  t.notes = notes.map(({ about, good, text }) => ({ about, good, text }));
  t.state = 'done';
  t.ready = s.week;
  const player = s.studios[f.studioId]!.isPlayer;
  if (!player || hands(s, f, 'production')) {
    // A team only goes back in when the room said there was something to fix, and only with money already approved.
    const room = player ? exposure(f).room : Infinity;
    const how = t.weak === null ? 'keep' : t.weak === 'post' || room < reshootPrice(f) ? (room < recutPrice(f) ? 'keep' : 'recut') : 'reshoot';
    return applyScreening(s, f, how);
  }
  const lead = t.weak === null ? 'Nothing stood out as broken. You can still change it, but there may be little to gain.' : `${worst.text} There is time for one round of changes.`;
  ask(s, {
    kind: 'test',
    film: f,
    title: `A test audience has seen ${f.title}`,
    body: `${lead} ${coverNote(f, reshootPrice(f))}`.trim(),
    options: [
      { id: 'keep', label: 'Keep this cut', detail: 'No cost and no delay. Directors appreciate it.' },
      { id: 'recut', label: `Recut it for ${money(recutPrice(f))}`, detail: 'Adds a week. Helps pace most. It can also change nothing, or make things worse.' },
      { id: 'reshoot', label: `Rewrite and reshoot scenes for ${money(reshootPrice(f))}`, detail: 'Adds three weeks. The only way to mend story or performances, with more to win and more to lose.' },
    ],
    fallback: 'keep',
    weeks: 2,
  });
}
/** One round of changes. It is worth most where the room found a real problem. */
export function applyScreening(s: GameState, f: Film, how: string): void {
  const t = f.test as TestScreening;
  if (t.fix !== null || f.stage !== 'post') return;
  t.fix = how as TestScreening['fix'];
  if (how === 'keep') {
    if (f.directorId !== null) bumpRel(s, f.directorId, f.studioId, 4);
    return;
  }
  const rng = rngFor(s, 'production');
  f.recut = true;
  const cut = how === 'recut';
  payAgreed(s, f, cut ? recutPrice(f) : reshootPrice(f));
  f.weeksLeft += cut ? 1 : 3;
  const right = cut ? t.weak === 'post' : t.weak === 'script' || t.weak === 'cast';
  // Fixing what is broken usually helps. Changing what already worked is a coin toss.
  const x = clamp(rng.normal((right ? 2.4 : 0.3) * (cut ? 1 : 1.5), cut ? 2 : 3.2), -4.5, 8);
  if (cut) {
    f.adjust.post += x * 1.6;
    f.adjust.direction += x * 0.7;
  } else if (t.weak === 'cast') f.adjust.cast += x;
  else {
    f.adjust.script += x;
    f.adjust.production += 0.5;
  }
  if (f.directorId !== null) bumpRel(s, f.directorId, f.studioId, cut ? -2 : -4);
  const text = x > 1.2 ? (cut ? 'The new cut plays better.' : 'The new scenes work.') : x > -1 ? (cut ? 'The new cut plays about the same.' : 'The new scenes changed little.') : cut ? 'Something was lost in the new cut.' : 'The new scenes sit badly with the rest.';
  f.incidents.push({ week: s.week, text, good: x > -1 });
}
/** Called each week of post. Shows the cut once it is far enough along, and lets companies that work this way book a screening. */
export function stepScreening(s: GameState, f: Film): void {
  if (f.weeksLeft > READY) return;
  if (f.test?.state === 'booked') {
    f.weeksLeft += f.test.weeks;
    return runScreening(s, f);
  }
  const st = s.studios[f.studioId]!;
  if (f.test || f.weeksLeft !== READY || (st.isPlayer && !(hands(s, f, 'production') && exposure(f).room > screeningCost(f) * 2))) return;
  // Bigger bets are tested more often. Prestige houses mostly trust their directors.
  const cost = f.budget.physical + f.budget.post;
  const taste = st.ai?.taste ?? 0.4;
  if (!rngFor(s, 'production').chance(clamp(0.1 + Math.log10(Math.max(1, cost) / 2e6) * 0.24, 0.05, 0.55) * (1.15 - taste * 0.6))) return;
  book(s, f);
  f.weeksLeft += 1;
  runScreening(s, f);
}
