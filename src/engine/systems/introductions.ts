import { activeFilms, isOut, news, outWeek, relOf, relValue } from '../core';
import { heldElsewhere } from './agreements';
import { noise01 } from '../rng';
import type { Character, Film, GameState, Introduction, Talent } from '../types';
import { interest, isFree, roleFit, shootWindow } from './casting';
import { genreProf } from './filmmath';
import { PARTNER_BOND } from './partners';
import { missingRoles } from './production';
import { BAL } from '../config/balance';

/**
 * Somebody on a film who has worked well with somebody else, and says so when there is a job for them. It is always a real film they made together, a part the
 * other person could play and dates they could make. A word from a friend makes them more ready to talk about this one job. It signs nobody and moves no date
 * or budget, and it is the same for every studio. Nothing about it is rolled for: who speaks up is read from the people and the week.
 */
const INTRO = {
  /** What it adds to somebody's interest in the job, in the same points as a liked script or a good director. */
  worth: 8,
  /** Weeks it stands. After that it was a nice idea somebody had once. */
  stands: 10,
  /** For one film, and weeks between two. */
  most: 2, apart: 4,
  /** How often somebody who could speak up does, each week. */
  chance: 0.3,
  /** How well two people have to get on, and how good their film and its part in it had to be. */
  bond: 9, critics: 58, audience: 6.4, perf: 62,
  fit: 62,
};
const people = (f: Film) => [f.directorId, f.script.writerId, ...f.characters.filter((c) => c.importance !== 'minor').map((c) => c.actorId)].filter((x): x is number => x !== null);
/** The best film two people have both made, if it went well enough to bring up. */
function proof(s: GameState, by: Talent, who: Talent): Film | null {
  let best: Film | null = null;
  for (const id of who.films) {
    const f = s.films[id];
    if (!f || !by.films.includes(id) || !isOut(f) || !f.reception || (f.reception.critics < INTRO.critics && f.reception.audience < INTRO.audience)) continue;
    const part = f.characters.find((c) => c.actorId === who.id);
    if (part && (part.importance === 'minor' || (part.perf ?? 0) < INTRO.perf)) continue;
    if (!best || outWeek(f) > outWeek(best)) best = f;
  }
  return best;
}
/** Somebody the studio has made a film with before and parted from on good terms. A stranger's advice is only advice. */
const trusted = (s: GameState, f: Film, t: Talent): boolean => relValue(s, t.id, f.studioId) > 0 && t.films.some((id) => s.films[id]?.studioId === f.studioId && isOut(s.films[id]!));
/** The introduction that still counts for somebody and a job on this film. */
export const introOf = (s: GameState, f: Film, talentId: number, characterId: number | null): Introduction | undefined =>
  f.intros?.find((x) => x.who === talentId && x.role === characterId && s.week - x.week <= INTRO.stands && people(f).includes(x.by));
/** What it is worth when they are asked. */
export const introPull = (s: GameState, f: Film, t: Talent, c: Character | null): { x: number; by: string } | null => {
  const i = t.kind === 'writer' ? undefined : introOf(s, f, t.id, c?.id ?? null);
  return i ? { x: INTRO.worth, by: s.talent[i.by]!.name } : null;
};
/** The same, in the words a list of people uses. */
export function introLine(s: GameState, f: Film, talentId: number, characterId: number | null): string | null {
  const i = introOf(s, f, talentId, characterId);
  return i ? `${s.talent[i.by]!.name} suggests them, from ${s.films[i.film]!.title}` : null;
}
/** Who somebody on the film would name for a job, if there is anybody. */
function named(s: GameState, f: Film, by: Talent, c: Character | null): { t: Talent; film: Film } | null {
  const [a, b] = shootWindow(f);
  const on = new Set(people(f));
  let best: { t: Talent; film: Film; x: number } | null = null;
  for (const id of new Set(by.films.slice(-14).flatMap((x) => (s.films[x] ? people(s.films[x]!) : [])))) {
    const t = s.talent[id];
    if (!t || t.id === by.id || on.has(t.id) || t.retired !== null || t.kind !== (c ? 'actor' : 'director')) continue;
    const bond = relOf(s, by.id, t.id);
    if (!bond || bond.v < INTRO.bond) continue;
    const fit = c ? roleFit(s, t, c, f) : t.skills[0] * 0.6 + genreProf(t, f) * 0.4;
    if (fit < INTRO.fit || !isFree(t, a, b, f.id) || heldElsewhere(s, t, f.studioId) || s.negotiations[`${f.id}:${t.id}`]) continue;
    // Nobody embarrasses a friend by sending them something they would never do.
    if (interest(s, t, f, s.studios[f.studioId]!, c).score < BAL.willingness.threshold - INTRO.worth) continue;
    const film = proof(s, by, t);
    const x = fit + Math.min(bond.v, PARTNER_BOND) * 0.5;
    if (film && (!best || x > best.x)) best = { t, film, x };
  }
  return best;
}
/** Once a week, for every film being put together. */
export function stepIntroductions(s: GameState): void {
  for (const f of activeFilms(s)) {
    if (f.stage !== 'packaging') continue;
    const had = f.intros ?? [];
    if (had.length >= INTRO.most || had.some((x) => s.week - x.week < INTRO.apart) || noise01(s.seedNum, f.id, s.week, 611) > INTRO.chance) continue;
    const open: (Character | null)[] = f.directorId === null ? [null] : missingRoles(f).slice().sort((a, b) => Number(b.importance === 'lead') - Number(a.importance === 'lead'));
    const jobs = open.filter((c) => !had.some((x) => x.role === (c?.id ?? null)));
    if (!jobs.length) continue;
    const voices = people(f).map((id) => s.talent[id]!).filter((t) => t.retired === null && trusted(s, f, t));
    search: for (const c of jobs) for (const by of voices) {
      const hit = named(s, f, by, c);
      if (!hit) continue;
      (f.intros ??= []).push({ by: by.id, who: hit.t.id, role: c?.id ?? null, film: hit.film.id, week: s.week });
      if (f.studioId === s.playerId) news(s, { kind: 'career', text: `${by.name} suggests ${hit.t.name} ${c ? `as ${c.name} in` : 'to direct'} ${f.title}. They made ${hit.film.title} together.`, talentId: hit.t.id, filmId: f.id, studioId: f.studioId, weight: 1 });
      break search;
    }
  }
}
