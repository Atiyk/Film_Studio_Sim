import { line } from '../config/lines';
import { BAL } from '../config/balance';
import { GENRE_FILMS, GENRES, NG } from '../config/genres';
import { NR, REGIONS, type RegionVec } from '../config/regions';
import { TRAIT_IDS, type Trait } from '../config/story';
import { ageOf, bumpRel, news, newId, rngFor, sum } from '../core';
import { personName } from '../gen/names';
import { clamp, type Rng } from '../rng';
import { isPartnership, noteTeam } from './partners';
import type { CareerNote, Film, GameState, Gender, Talent, TalentKind } from '../types';
import { genreIdx } from './filmmath';

const OPPOSED: [Trait, Trait][] = [
  ['easygoing', 'temperamental'],
  ['easygoing', 'perfectionist'],
  ['outgoing', 'private'],
  ['outgoing', 'reserved'],
  ['loyal', 'mercenary'],
];

/** Share of newcomers who are already very good at the job, by kind. Nobody has heard of them, and nothing marks them out except their work. */
const READY: Record<TalentKind, number> = { actor: 0.14, director: 0.27, writer: 0.12 };
const readySkill = (rng: Rng) => clamp(rng.normal(74, 4), 68, 85);
/**
 * Makes a few people nobody knows as able as they might be, so a small studio has someone to find in Year 1. Their names, ages and looks
 * stay, and so does everybody who is known or already at work.
 */
export function hideTalent(s: GameState, rng: Rng, want: Record<TalentKind, number>): void {
  for (const kind of ['actor', 'director', 'writer'] as const) {
    const quiet = livingTalent(s, kind).filter((t) => (kind === 'writer' ? t.reputation < 52 : t.fame < 16) && !t.bookings.length && !t.films.length && t.pact === null && ageOf(s, t) < 60);
    const have = quiet.filter((t) => t.skills[0] >= 70).length;
    for (const t of rng.sample(quiet.filter((x) => x.skills[0] < 64), Math.max(0, want[kind] - have))) {
      const up = readySkill(rng) - t.skills[0];
      t.skills[0] = r1(t.skills[0] + up);
      if (kind !== 'actor') t.skills[1] = r1(clamp(t.skills[1] + up * 0.6, 12, 90));
      t.prof = t.prof.map((x) => r1(clamp(x + up * 0.85, 8, 96)));
      snapshot(t);
    }
  }
}

export function makeTalent(s: GameState, rng: Rng, kind: TalentKind, opts: { age?: number; newcomer?: boolean } = {}): Talent {
  const gender: Gender = rng.chance(0.5) ? 'f' : 'm';
  const age = opts.age ?? (opts.newcomer ? Math.round(clamp(rng.normal(kind === 'actor' ? 23 : 30, 4), 18, 48)) : Math.round(clamp(rng.normal(kind === 'actor' ? 38 : 45, 12), 19, 78)));
  const career = Math.max(0, age - (kind === 'actor' ? 20 : 27)) * rng.range(0.5, 1);
  // Experience lifts the average a little. It does not decide anyone's level.
  const mean = 47 + Math.min(9, career * 0.55);
  const sk = (m = mean, sd = 14) => clamp(rng.normal(m, sd), 12, 97);
  const main = opts.newcomer && rng.chance(READY[kind]) ? readySkill(rng) : sk(mean, 14.5);
  const skills: Talent['skills'] = [main, kind === 'actor' ? sk(50, 16) : sk(mean * 0.6 + main * 0.4, 12), kind === 'director' ? sk(52, 14) : sk(48, 15), sk(60, 15)];
  // Fame is drawn separately: career length and luck matter much more than ability.
  const luck = Math.pow(rng.next(), 2.6);
  const exposure = Math.min(1, career / 9);
  let fame = clamp((luck * 92 + (main - 50) * 0.12 + (skills[1] - 50) * 0.16) * exposure + rng.range(1, 9), 1, 97);
  if (kind === 'director') fame *= 0.78;
  if (kind === 'writer') fame *= 0.35;
  if (opts.newcomer) fame = rng.range(0.5, 6);
  const reputation = clamp(34 + (main - 50) * 0.55 * (0.3 + exposure) + fame * 0.22 + rng.normal(0, 7), 8, 96);
  const homeRegion = rng.weighted(REGIONS, (r) => (r.domestic ? 5 : 1.2));
  const regional = REGIONS.map((r) => clamp(rng.normal(r === homeRegion ? 118 : 95, 13), 55, 165)) as RegionVec;
  const strong = rng.sample(GENRES, rng.int(1, 3)).map(genreIdx);
  const prof = GENRES.map((_, g) => clamp(rng.normal(strong.includes(g) ? main + 11 : main - 10, 10), 8, 98));
  const pref = GENRES.map((_, g) => clamp(rng.normal(strong.includes(g) ? 0.25 : -0.05, 0.4), -1, 1));
  const known = rng.pick(strong);
  const assoc = GENRES.map((_, g) => clamp((g === known ? 0.55 : g === strong[0] ? 0.35 : 0.08) * fame + rng.range(0, 6), 0, 95));
  const traits: Trait[] = [rng.pick(TRAIT_IDS)];
  if (rng.chance(0.6)) {
    const second = rng.pick(TRAIT_IDS);
    if (second !== traits[0] && !OPPOSED.some(([a, b]) => traits.includes(a) && b === second) && !OPPOSED.some(([a, b]) => traits.includes(b) && a === second)) traits.push(second);
  }
  const t: Talent = {
    id: newId(s),
    kind,
    name: personName(rng, gender, s.usedNames, homeRegion.id),
    gender,
    born: s.week - age * 52 - rng.int(0, 51),
    debut: s.week - Math.round(career * 52),
    retired: null,
    skills: skills.map(r1) as Talent['skills'],
    fame: r1(fame),
    reputation: r1(reputation),
    followers: 0,
    prof: prof.map(r1),
    assoc: assoc.map(r1),
    pref: pref.map((x) => hundredth(x)),
    regional: regional.map(Math.round) as RegionVec,
    traits,
    form: hundredth(rng.bounded(0, 0.4, -1, 1)),
    lastSalary: 0,
    bookings: [],
    films: [],
    awayUntil: 0,
    log: [],
    pact: null,
    prev: [0, 0, 0, 0, 0],
  };
  t.followers = followersFor(t, rng.range(0.4, 1.8));
  snapshot(t);
  s.talent[t.id] = t;
  return t;
}

/** Never minus zero, which a save file cannot keep. */
const hundredth = (x: number) => Math.round(x * 100) / 100 + 0;
const r1 = (x: number) => Math.round(x * 10) / 10;
const snapshot = (t: Talent) => (t.prev = [...t.skills, t.fame].map(r1) as Talent['prev']);

/** An equilibrium follower count. Outgoing people run ahead of their fame, private ones behind. */
function followersFor(t: Talent, luck: number): number {
  const k = t.traits.includes('outgoing') ? 1.7 : t.traits.includes('private') ? 0.35 : 1;
  const kind = t.kind === 'actor' ? 1 : t.kind === 'director' ? 0.18 : 0.04;
  return Math.round(900 * Math.exp(t.fame * BAL.talent.followersPerFame) * k * kind * luck * (0.6 + t.skills[1] / 125));
}

export function logTalent(s: GameState, t: Talent, text: string, more: Pick<CareerNote, 'kind' | 'filmId'> = {}): void {
  t.log.push({ week: s.week, text, ...more });
  if (t.log.length > 24) t.log.shift();
}

const ageFactor = (age: number) => (age < 22 ? 1.35 : age < 30 ? 1.2 : age < 40 ? 0.95 : age < 52 ? 0.7 : age < 64 ? 0.42 : 0.2);

/**
 * Growth from one film. Nothing here reads or stores a ceiling: progress slows with current ability,
 * age and complacency, and speeds up with good collaborators, new kinds of work and a healthy set.
 */
export function developFromFilm(s: GameState, film: Film): void {
  const rng = rngFor(s, 'talent');
  const director = film.directorId !== null ? s.talent[film.directorId]! : null;
  const actors = film.characters.filter((c) => c.actorId !== null && c.importance !== 'minor').map((c) => ({ c, t: s.talent[c.actorId!]! }));
  const castAvg = actors.length ? sum(actors.map((a) => a.t.skills[0])) / actors.length : 50;
  const g = genreIdx(film.genre);
  const grow = (t: Talent, weight: number, collaborator: number, stretch: number) => {
    const pro = t.kind === 'director' ? 55 : t.skills[3];
    const base = BAL.talent.growth * weight * ageFactor(ageOf(s, t)) * (0.55 + pro / 110) * (1 + t.form * 0.5) * (1 + film.environment * 0.25);
    const lift = 1 + clamp((collaborator - t.skills[0]) / 60, -0.35, 0.5);
    for (let i = 0; i < 4; i++) {
      const slow = Math.pow(Math.max(0, 1 - t.skills[i]! / 103), 1.1) * 1.7;
      const focus = i === 0 ? 1 : i === 2 ? 0.4 + stretch * 0.6 : 0.4;
      t.skills[i] = r1(clamp(t.skills[i]! + base * lift * slow * focus * Math.max(-0.5, rng.normal(0.55, 0.75)), 5, 99));
    }
    t.prof[g] = r1(clamp(t.prof[g]! + weight * 3.4 * Math.max(0, 1 - t.prof[g]! / 104) * rng.range(0.4, 1.6), 5, 99));
    if (film.genre2) {
      const g2 = genreIdx(film.genre2);
      t.prof[g2] = r1(clamp(t.prof[g2]! + weight * 1.4 * Math.max(0, 1 - t.prof[g2]! / 104) * rng.range(0.4, 1.6), 5, 99));
    }
    if (rng.chance(BAL.talent.breakthrough * (t.skills[0] < 70 ? 1.4 : 0.5) * weight)) {
      const jump = rng.range(4, 10);
      t.skills[0] = r1(clamp(t.skills[0] + jump, 5, 97));
      logTalent(s, t, `Made a striking leap in craft while working on ${film.title}.`, { kind: 'craft', filmId: film.id });
    }
  };
  for (const { c, t } of actors) {
    const stretch = clamp(1 - t.assoc[g]! / Math.max(12, Math.max(...t.assoc)), 0, 1);
    grow(t, c.importance === 'lead' ? 1 : 0.6, ((director?.skills[0] ?? 50) + castAvg) / 2, stretch);
  }
  if (director) grow(director, 1, (castAvg + film.script.quality) / 2, 0.5);
  if (film.script.writerId !== null) grow(s.talent[film.script.writerId]!, 0.85, director?.skills[0] ?? 50, 0.5);
}

/** What release week and the final result do to reputations and fame. Runs once, when the run closes. */
export function careerEffects(s: GameState, film: Film): void {
  const rng = rngFor(s, 'talent');
  const gross = sum(film.gross);
  const rec = film.reception!;
  const seen = clamp(Math.log10(Math.max(1, gross) / 1e5) / 4, 0, 1); // 100K..1B
  const g = genreIdx(film.genre);
  const hit = film.receipts > 0 ? clamp(gross / Math.max(1, sum(Object.values(film.costs)) * 2.2) - 1, -1, 3) : -0.6;
  const people: { t: Talent; weight: number; perf: number }[] = film.characters.filter((c) => c.actorId !== null).map((c) => ({ t: s.talent[c.actorId!]!, weight: c.importance === 'lead' ? 1 : c.importance === 'supporting' ? 0.5 : 0.12, perf: c.perf ?? 55 }));
  if (film.directorId !== null) people.push({ t: s.talent[film.directorId]!, weight: 0.75, perf: film.craft?.direction ?? 55 });
  if (film.script.writerId !== null) people.push({ t: s.talent[film.script.writerId]!, weight: 0.4, perf: film.script.quality });
  for (const { t, weight, perf } of people) {
    if (t.retired !== null) continue;
    // Being in a film everyone saw is not the same as being the reason they remember it.
    const noticed = clamp(0.55 + (perf - 50) / 45, 0.35, 1.45);
    // Exposure pulls fame toward what this audience size supports. Skill is not an input; charisma is.
    const reach = clamp(Math.pow(seen, 2.1) * 100 * (0.45 + 0.55 * weight) * (0.75 + t.skills[1] / 240) * (t.kind === 'actor' ? 1 : t.kind === 'director' ? 0.92 : 0.3), 0, 98);
    if (reach > t.fame) t.fame += (reach - t.fame) * 0.3 * rng.range(0.4, 1.6) * (0.35 + 0.65 * weight) * noticed;
    else if (hit < -0.4 && weight > 0.7 && gross > 0) t.fame -= Math.min(5, -hit * 3.2) * rng.range(0.4, 1.2);
    t.fame = r1(clamp(t.fame, 0.5, 99));
    t.reputation = r1(clamp(t.reputation + ((perf - 57) * 0.13 + (rec.critics - 52) * 0.035 + hit * 0.9) * weight * rng.range(0.6, 1.3), 3, 99));
    t.assoc = t.assoc.map((x, i) => r1(clamp(i === g ? x + (100 - x) * 0.22 * weight * seen * (0.6 + hit * 0.2) : x * (1 - 0.05 * weight * seen), 0, 99)));
    // People come to like the kind of film they have done well in, and go off one that went badly. It takes several to change anybody's mind.
    if (weight >= 0.4) t.pref[g] = hundredth(clamp(t.pref[g]! + clamp((perf - 60) / 30, -0.6, 0.8) * 0.14 * weight * (1 - Math.abs(t.pref[g]!)), -1, 1));
    for (let r = 0; r < NR; r++) {
      const share = gross > 0 ? film.gross[r]! / gross : 0;
      const norm = [0.42, 0.2, 0.2, 0.06, 0.08, 0.04][r]!;
      if (gross > 5e6) t.regional[r] = Math.round(clamp(t.regional[r]! + clamp(share / norm - 1, -0.8, 1.6) * 5 * weight * seen, 40, 180));
    }
    const target = followersFor(t, 1);
    if (target > t.followers) t.followers = Math.round(t.followers + (target - t.followers) * 0.55);
    turningPoint(s, film, t, weight, perf, seen, rng);
  }
  // How the work went between people counts for much more than how it sold.
  const studio = film.studioId;
  const mood = film.environment * 12 + clamp(hit, -1, 1.5) * 1.6 + (rec.critics - 50) * 0.05;
  for (const { t, weight } of people) if (weight > 0.2) bumpRel(s, t.id, studio, mood * (0.6 + weight * 0.4) * (t.traits.includes('loyal') ? 1.35 : 1) + 2, 1);
  const core = people.filter((p) => p.weight > 0.3);
  for (let i = 0; i < core.length; i++)
    for (let j = i + 1; j < core.length; j++) {
      const [a, b] = [core[i]!.t.id, core[j]!.t.id];
      const was = isPartnership(s, a, b);
      bumpRel(s, a, b, film.environment * 13 + clamp(hit, -0.6, 1) * 1 + (rec.critics - 50) * 0.03 + rng.normal(0, 5) + (core[i]!.t.traits.includes('reserved') ? -1 : 1.5), 1);
      noteTeam(s, film, a, b, was);
    }
}

/**
 * The film that changes how someone is seen. It takes ability, a part that suited them, work that came off, enough of the film to be noticed
 * in and an audience to notice it, and then some luck. The same rules hold for everyone, whoever they work for.
 */
function turningPoint(s: GameState, film: Film, t: Talent, weight: number, perf: number, seen: number, rng: Rng): void {
  if (weight < 0.35) return;
  const g = genreIdx(film.genre);
  const rec = film.reception!;
  const mine = film.studioId === s.playerId;
  const been = (kind: CareerNote['kind']) => t.log.some((l) => l.kind === kind && s.week - l.week < 52 * 6);
  const shone = clamp((perf - 64) / 20, 0, 1);
  if (!shone) return;
  const able = clamp((t.skills[0] - 42) / 30, 0.05, 1);
  if (t.kind !== 'writer' && t.fame < 48 && !been('breakout')) {
    const drawn = t.kind === 'actor' ? clamp((t.skills[1] - 40) / 35, 0.08, 1) : 0.7;
    const p = 1.15 * shone * able * drawn * clamp((seen - 0.38) / 0.42, 0, 1) * (0.35 + weight * 0.65) * clamp((rec.audience - 5.6) / 1.6, 0.1, 1);
    if (rng.chance(clamp(p, 0, 0.75))) {
      t.fame = r1(clamp(t.fame + rng.range(12, 24) * (1 - t.fame / 95), 1, 78));
      t.followers = Math.max(t.followers, followersFor(t, rng.range(1, 1.8)));
      logTalent(s, t, `Broke out with ${film.title}.`, { kind: 'breakout', filmId: film.id });
      return news(s, { kind: 'breakout', text: line(s, t.kind === 'director' ? 'breakoutDirector' : 'breakout', t.id, { name: t.name, film: film.title }), filmId: film.id, talentId: t.id, weight: mine || t.fame >= 42 ? 3 : 2 });
    }
  }
  const fresh = t.prof[g]! < 74 && t.assoc[g]! < 42;
  const kind = GENRE_FILMS[film.genre];
  // After years of being one thing, a known name being very good at another is a bigger story than a newcomer trying things out. It is earned by the work, in any job.
  const known = Math.max(...t.assoc.filter((_, i) => i !== g));
  if (fresh && t.films.length >= 6 && known >= 42 && perf >= 70 && rec.critics >= 62 && !been('reinvention') && rng.chance(0.55 * shone * able * (0.5 + weight * 0.5))) {
    t.prof[g] = r1(clamp(t.prof[g]! + rng.range(7, 15), 5, 92));
    t.assoc = t.assoc.map((x, i) => r1(i === g ? clamp(x + 12 + seen * 14, 0, 95) : x * 0.85));
    t.pref[g] = hundredth(clamp(t.pref[g]! + 0.2, -1, 1));
    t.reputation = r1(clamp(t.reputation + rng.range(4, 9), 1, 92));
    logTalent(s, t, `Reinvented themselves in ${kind} with ${film.title}.`, { kind: 'reinvention', filmId: film.id });
    if (mine || t.fame > 30) news(s, { kind: 'career', text: line(s, 'reinvents', t.id, { name: t.name, film: film.title, kind }), filmId: film.id, talentId: t.id, weight: mine ? 3 : 2 });
    return;
  }
  if (t.reputation < 66 && !been('acclaim') && rec.critics >= 70 && rng.chance(0.42 * shone * able * clamp((rec.critics - 62) / 25, 0, 1) * (0.5 + weight * 0.5))) {
    t.reputation = r1(clamp(t.reputation + rng.range(7, 14), 1, 88));
    // Superb work in a small film is seen by the people who hire, and a little by everybody else.
    if (t.kind !== 'writer' && t.fame < 40 && rec.critics >= 80) t.fame = r1(t.fame + rng.range(2, 5) * (0.5 + weight * 0.5));
    logTalent(s, t, `Won over the critics with ${film.title}.`, { kind: 'acclaim', filmId: film.id });
    if (mine || t.fame > 22) news(s, { kind: 'breakout', text: line(s, 'acclaim', t.id, { name: t.name, film: film.title }), filmId: film.id, talentId: t.id, weight: mine ? 3 : 1 });
  } else if (fresh && !been('genre') && rng.chance(0.3 * shone * able)) {
    // A kind of film nobody had thought of them for. What they were good at before is untouched.
    t.prof[g] = r1(clamp(t.prof[g]! + rng.range(7, 15), 5, 92));
    t.assoc[g] = r1(clamp(t.assoc[g]! + 12 + seen * 14, 0, 95));
    logTalent(s, t, `Found a new side of themselves in ${kind} with ${film.title}.`, { kind: 'genre', filmId: film.id });
    if (mine || t.fame > 38) news(s, { kind: 'career', text: line(s, 'newGenre', t.id, { name: t.name, film: film.title, kind }), filmId: film.id, talentId: t.id, weight: mine ? 2 : 1 });
  }
}

/** Once a year: aging, drift, fading fame, retirements and arrivals. */
export function yearlyTalent(s: GameState): void {
  const rng = rngFor(s, 'talent');
  const T = BAL.talent;
  const counts: Record<TalentKind, number> = { actor: 0, director: 0, writer: 0 };
  for (const t of Object.values(s.talent)) {
    if (t.retired !== null) continue;
    snapshot(t);
    const age = ageOf(s, t);
    const recent = t.films.filter((id) => (s.films[id]?.release?.week ?? -999) > s.week - 104).length;
    const idle = recent === 0;
    t.form = hundredth(clamp(t.form * 0.55 + rng.normal(0, 0.38), -1, 1));
    for (let i = 0; i < 4; i++) {
      let d = rng.normal(t.form * 0.5, T.drift) - (t.skills[i]! - 54) * T.fade;
      if (age > T.declineAge) d -= (age - T.declineAge) * 0.05 + T.declinePerYear * rng.range(0, 1.6);
      if (idle) d -= 0.5;
      t.skills[i] = r1(clamp(t.skills[i]! + d, 5, 99));
    }
    t.prof = t.prof.map((x) => r1(x - Math.max(0, x - 58) * T.genreFade));
    t.fame = r1(Math.max(0.5, t.fame * (1 - T.fameDecayPerYear * (idle ? 1.7 : 0.55))));
    t.reputation = r1(t.reputation + (45 - t.reputation) * (idle ? 0.05 : 0.02));
    t.followers = Math.round(t.followers * (idle ? 0.93 : 1.01));
    if (t.lastSalary) t.lastSalary = Math.round(t.lastSalary * (idle ? 0.82 : 1));
    // Tastes wander.
    const g = rng.int(0, NG - 1);
    t.pref[g] = hundredth(clamp(t.pref[g]! + rng.normal(0, 0.35), -1, 1));
    const busy = t.bookings.some((b) => b.end > s.week);
    const chance = age < 34 ? (idle && t.fame < 8 ? 0.05 : 0.002) : age < T.retireFrom ? (idle && t.fame < 12 ? 0.055 : 0.004) : 0.03 + (age - T.retireFrom) * 0.013 + (idle ? 0.06 : 0);
    if (!busy && rng.chance(chance)) {
      t.retired = s.week;
      logTalent(s, t, `Retired at ${age}.`);
      if (t.fame > 45) news(s, { kind: 'career', text: line(s, 'retires', t.id, { name: t.name, n: t.films.length > 1 ? t.films.length : 'a handful of' }), talentId: t.id, weight: 2 });
      continue;
    }
    // Comebacks.
    if (idle && age > 45 && t.films.length > 3 && t.fame > 12 && rng.chance(0.03)) {
      t.form = 0.9;
      t.reputation = r1(Math.min(90, t.reputation + 8));
      logTalent(s, t, 'Returned from the wilderness with new energy.');
      news(s, { kind: 'career', text: line(s, 'comeback', t.id, { name: t.name }), talentId: t.id, weight: 2 });
    }
    counts[t.kind]++;
  }
  const targets: Record<TalentKind, number> = { actor: BAL.world.actors, director: BAL.world.directors, writer: BAL.world.writers };
  for (const kind of ['actor', 'director', 'writer'] as const) {
    const n = Math.max(T.entrantRange[kind][0], Math.min(T.entrantRange[kind][1], Math.round((targets[kind] - counts[kind]) * 0.5 + T.entrantsPerYear[kind] * 0.5)));
    for (let i = 0; i < n; i++) makeTalent(s, rng, kind, { newcomer: rng.chance(0.86) });
  }
}

export const livingTalent = (s: GameState, kind?: TalentKind) => Object.values(s.talent).filter((t) => t.retired === null && (!kind || t.kind === kind));
