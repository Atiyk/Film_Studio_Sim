import { hands } from './authority';
import { line } from '../config/lines';
import { activeFilms, bumpRel, news, relValue, rngFor, sum } from '../core';
import { clamp } from '../rng';
import type { DecisionOption, Film, GameState, Talent } from '../types';
import { cutCampaign, starTrouble } from './buzz';
import { release } from './casting';
import { seriesOf } from './series';
import { ask } from './production';
import { livingTalent, logTalent } from './talent';

type Phase = 'before' | 'shoot' | 'after';
interface Tie {
  film: Film;
  phase: Phase;
}
const phaseOf = (f: Film): Phase | null => (['packaging', 'preproduction'].includes(f.stage) ? 'before' : f.stage === 'shooting' ? 'shoot' : ['post', 'finished', 'scheduled'].includes(f.stage) ? 'after' : null);
/** The unreleased film this person's news would touch, whoever is making it. The player's come first. */
export function tieOf(s: GameState, t: Talent): Tie | null {
  let best: Tie | null = null;
  for (const f of activeFilms(s)) {
    if (f.directorId !== t.id && !f.characters.some((c) => c.actorId === t.id && c.importance !== 'minor')) continue;
    const phase = phaseOf(f);
    if (phase && (!best || f.studioId === s.playerId)) best = { film: f, phase };
  }
  return best;
}
const KINDS = { viral: 3.4, interview: 1.8, feud: 1.9, reconcile: 1.1, allegation: 1, misconduct: 0.45, pause: 0.9, craft: 1.3, retire: 0.35, comeback: 0.8 } as const;

/** Life outside the studio gates. About one item every five weeks across the whole industry, each with lasting effects. */
export function stepWorldEvents(s: GameState): void {
  const rng = rngFor(s, 'talent');
  if (!rng.chance(0.2)) return;
  const people = livingTalent(s, rng.chance(0.82) ? 'actor' : 'director');
  const kind = rng.weighted(Object.keys(KINDS) as (keyof typeof KINDS)[], (k) => KINDS[k]);
  const quiet = (x: Talent) => s.week - Math.max(x.debut, ...x.bookings.map((b) => b.end));
  const pool = kind === 'comeback' ? people.filter((x) => x.fame > 14 && x.reputation > 40 && quiet(x) > 90) : kind === 'retire' ? people.filter((x) => (s.week - x.born) / 52 > 44 && !x.bookings.some((b) => b.end > s.week)) : people;
  if (!pool.length) return;
  const t = rng.weighted(pool, (x) => 2 + x.fame ** 1.4 * (x.traits.includes('outgoing') || x.traits.includes('temperamental') ? 1.6 : x.traits.includes('private') ? 0.35 : 1));
  const tie = tieOf(s, t);
  const f = tie?.film ?? null;
  const told = f?.studioId === s.playerId;
  const link = f ? { filmId: f.id, studioId: f.studioId } : {};
  if (kind === 'viral') {
    const gain = rng.range(0.08, 0.45);
    t.followers = Math.round(t.followers * (1 + gain) + 4000);
    t.fame = clamp(t.fame + rng.range(0.5, 3), 0, 99);
    logTalent(s, t, 'Went viral.');
    if (f && tie!.phase === 'after') starTrouble(f, 0.05);
    if (t.fame > 35 || told) news(s, { kind: 'career', text: line(s, 'clip', t.id, { name: t.name, n: Math.round(gain * 100) }), talentId: t.id, ...link, weight: told ? 2 : 1 });
  } else if (kind === 'interview') {
    const good = rng.chance(0.4 + t.skills[1] / 250);
    t.reputation = clamp(t.reputation + (good ? 2 : -2.5), 1, 99);
    logTalent(s, t, good ? 'Gave an interview people quoted for weeks.' : 'Gave an interview they came to regret.');
    if (f && tie!.phase === 'after') starTrouble(f, good ? 0.05 : -0.05);
    if (t.fame > 40 || told) news(s, { kind: 'career', text: good ? `${t.name} won over a lot of people with a frank interview.` : `${t.name} is explaining an interview that went badly wrong.`, talentId: t.id, ...link, weight: told ? 2 : 1 });
  } else if (kind === 'feud') {
    const rivals = people.filter((x) => x.id !== t.id && (relValue(s, t.id, x.id) < 5 || rng.chance(0.05)) && x.fame > 20);
    if (!rivals.length) return;
    const o = rng.pick(rivals);
    bumpRel(s, t.id, o.id, -26);
    t.reputation = clamp(t.reputation - 1.5, 1, 99);
    logTalent(s, t, `Fell out publicly with ${o.name}.`);
    logTalent(s, o, `Fell out publicly with ${t.name}.`);
    const both = f && (f.directorId === o.id || f.characters.some((c) => c.actorId === o.id));
    if (t.fame > 40 || told) news(s, { kind: 'trouble', text: `${t.name} and ${o.name} are trading barbs in interviews.`, talentId: t.id, ...link, weight: told ? 2 : 1 });
    if (both && told) choose(s, f, t, tie!.phase, `${t.name} and ${o.name} have fallen out`, `They are both on ${f.title}, and neither will say sorry first.`, 0, o.id);
  } else if (kind === 'reconcile') {
    const foe = people.filter((x) => relValue(s, t.id, x.id) < -20)[0];
    if (!foe) return;
    bumpRel(s, t.id, foe.id, 38);
    logTalent(s, t, `Made peace with ${foe.name}.`);
    if (t.fame > 35) news(s, { kind: 'career', text: `${t.name} and ${foe.name} have settled their differences. They would even work together.`, talentId: t.id, weight: 1 });
  } else if (kind === 'pause') {
    const busy = t.bookings.some((b) => b.end > s.week);
    if (busy && !(told && tie!.phase === 'before')) return;
    if (busy) return choose(s, f!, t, 'before', `${t.name} wants time away`, `They are worn out and have asked to step back from ${f!.title} before it shoots.`, 0, null);
    const weeks = rng.int(20, 60);
    t.awayUntil = s.week + weeks;
    logTalent(s, t, 'Stepped away from work for a while.');
    if (t.fame > 45) news(s, { kind: 'career', text: `${t.name} is taking time away from the screen.`, talentId: t.id, weight: 1 });
  } else if (kind === 'craft') {
    t.form = clamp(t.form + 0.6, -1, 1);
    logTalent(s, t, 'Went back to the stage and came back sharper.');
  } else if (kind === 'retire') {
    if (!rng.chance(0.35)) return;
    t.retired = s.week;
    logTalent(s, t, 'Retired without warning.');
    news(s, { kind: 'career', text: `${t.name} has announced a sudden retirement.`, talentId: t.id, weight: t.fame > 40 ? 3 : 1 });
  } else if (kind === 'comeback') {
    t.form = 0.9;
    t.reputation = clamp(t.reputation + 7, 1, 95);
    t.fame = clamp(t.fame + 3, 1, 99);
    logTalent(s, t, 'Came back after years away.');
    news(s, { kind: 'career', text: `${t.name} is back after a long absence, and casting directors are interested.`, talentId: t.id, weight: 2 });
  } else {
    // An allegation is not a finding. Some are later shown to be empty; some are not.
    const serious = kind === 'misconduct';
    t.reputation = clamp(t.reputation - (serious ? rng.range(12, 24) : rng.range(3, 8)), 2, 99);
    logTalent(s, t, serious ? 'An independent review confirmed serious misconduct.' : 'Was the subject of an unverified allegation.');
    if (serious && !t.bookings.some((b) => b.end > s.week)) t.awayUntil = s.week + rng.int(40, 110);
    if (f && tie!.phase === 'after') starTrouble(f, serious ? -0.16 : -0.05);
    if (t.fame > 30 || told) news(s, { kind: 'trouble', text: serious ? `An independent review has upheld a serious misconduct complaint against ${t.name}.` : `${t.name} denies an allegation reported this week. Nothing has been verified.`, talentId: t.id, ...link, weight: 2 });
    if (told) choose(s, f!, t, tie!.phase, serious ? `Misconduct finding against ${t.name}` : `An allegation about ${t.name}`, serious ? `A review has confirmed serious misconduct by ${t.name}, who is part of ${f!.title}. Your crew is waiting to hear what you will do.` : `${t.name}, who is part of ${f!.title}, faces an allegation that nobody has verified. Reporters want a statement.`, serious ? 2 : 1, null);
  }
}

/**
 * Puts it to the player with only the responses that are possible at this point in the film's life.
 * `grade`: 0 awkward, 1 unproven, 2 proven.
 */
function choose(s: GameState, f: Film, t: Talent, phase: Phase, title: string, body: string, grade: number, other: number | null): void {
  if (hands(s, f, 'production')) return;
  const options: DecisionOption[] = [{ id: 'support', label: `Stand by ${t.name}`, detail: grade === 2 ? 'They will be grateful. Few others will.' : grade === 1 ? 'Shows loyalty before the facts are known.' : 'Give them what they need and carry on.' }];
  if (grade > 0) options.push({ id: 'review', label: 'Commission an independent review', detail: 'Costs $60K. Fair to everyone involved.' });
  if (phase === 'before') {
    options.push({ id: 'postpone', label: 'Push the shoot eight weeks', detail: 'Gives everyone room. Anyone who cannot make the new dates may have to be replaced.' });
    options.push({ id: 'recast', label: f.directorId === t.id ? 'Replace them' : 'Recast the part', detail: 'You keep the dates and lose the relationship.' });
  }
  if (phase === 'after' && f.campaign && f.release?.selfReleased.length) options.push({ id: 'quiet', label: 'Sell the film without them', detail: 'Trims the campaign by a fifth and drops their interviews. Limits the damage.' });
  options.push({ id: 'continue', label: 'Say nothing and carry on', detail: grade ? 'No cost today. Talent and press will notice.' : 'It may blow over.' });
  ask(s, { kind: 'talent', film: f, title, body, options, fallback: grade ? 'review' : 'continue', weeks: 2, data: { talentId: t.id, grade, ...(other !== null ? { other } : {}) } });
}
export function answerTalent(s: GameState, f: Film, data: Record<string, number>, choice: string, postpone: (f: Film, weeks: number) => void, payReview: (f: Film) => void): void {
  const t = s.talent[data.talentId!]!;
  const st = s.studios[f.studioId]!;
  const grade = data.grade!;
  // Dates and parts are fixed once cameras roll, and someone who has already left cannot be let go again.
  const job = f.directorId === t.id ? null : f.characters.find((x) => x.actorId === t.id)?.id;
  const early = f.stage === 'packaging' || f.stage === 'preproduction';
  if ((choice === 'postpone' || choice === 'recast') && (!early || job === undefined)) return;
  if (choice === 'support') {
    bumpRel(s, t.id, st.id, grade === 2 ? 14 : 18);
    if (grade === 2) {
      st.prestige = Math.max(0, st.prestige - 5);
      st.talentStanding = Math.max(0, st.talentStanding - 9);
      starTrouble(f, -0.1);
      news(s, { kind: 'trouble', text: `${st.name} is criticized for standing by ${t.name} after the findings became public.`, talentId: t.id, studioId: st.id, weight: 2 });
    } else {
      st.talentStanding = Math.min(100, st.talentStanding + 2);
      if (data.other !== undefined) {
        bumpRel(s, data.other, st.id, -8);
        f.environment = clamp(f.environment - 0.08, -1, 1);
      }
    }
  } else if (choice === 'review') {
    payReview(f);
    st.talentStanding = Math.min(100, st.talentStanding + 3);
    bumpRel(s, t.id, st.id, grade === 2 ? -10 : 4);
  } else if (choice === 'postpone') {
    postpone(f, 8);
    bumpRel(s, t.id, st.id, 8);
    if (data.other !== undefined) bumpRel(s, t.id, data.other, 10);
  } else if (choice === 'recast') {
    release(s, f, job!);
    bumpRel(s, t.id, st.id, grade === 2 ? -20 : -32);
    st.talentStanding = clamp(st.talentStanding + (grade === 2 ? 3 : -5), 0, 100);
  } else if (choice === 'quiet') {
    cutCampaign(s, f, 0.2);
    if (f.campaign) f.campaign.mix.talent = 0;
    if (f.campaign && sum(Object.values(f.campaign.mix)) <= 0) f.campaign.mix.digital = 100;
    starTrouble(f, grade === 2 ? 0.1 : 0.03);
    bumpRel(s, t.id, st.id, -12);
  } else {
    st.talentStanding = clamp(st.talentStanding - grade * 2, 0, 100);
    if (data.other !== undefined) f.environment = clamp(f.environment - 0.15, -1, 1);
  }
}

/** Career turns that follow from results. Called when a run closes. */
export function careerNews(s: GameState, f: Film): void {
  const recent = (t: Talent) => t.films.slice(-3).map((id) => s.films[id]).filter((x): x is Film => !!x && x.stage === 'library');
  const d = f.directorId !== null ? s.talent[f.directorId]! : null;
  if (d) {
    const last = recent(d);
    if (last.length === 3 && last.every((x) => x.digitalOnly || sum(x.gross) < sum(Object.values(x.costs)) * 1.2) && !d.log.some((l) => l.text.startsWith('Three disappointments') && s.week - l.week < 156)) {
      d.reputation = clamp(d.reputation - 5, 2, 99);
      d.form = clamp(d.form - 0.3, -1, 1);
      logTalent(s, d, 'Three disappointments in a row.');
      if (d.fame > 25) news(s, { kind: 'career', text: line(s, 'slump', d.id, { name: d.name }), talentId: d.id, filmId: f.id, weight: 2 });
    }
  }
  for (const fr of seriesOf(s, f)) {
    for (const c of f.characters) {
      if (c.actorId === null || c.originId === null || c.importance === 'minor') continue;
      const e = fr.characters.find((x) => x.id === c.originId);
      const t = s.talent[c.actorId]!;
      if (e && e.actorId === t.id && e.appearances === 3 && fr.popularity > 45 && !t.log.some((l) => l.text.includes(`as ${e.name}`))) {
        logTalent(s, t, `Now known everywhere as ${e.name} from ${fr.name}.`);
        news(s, { kind: 'career', text: `For most people, ${t.name} simply is ${e.name}. Recasting the role in ${fr.name} would be a risk.`, talentId: t.id, franchiseId: fr.id, weight: 1 });
      }
    }
  }
}
