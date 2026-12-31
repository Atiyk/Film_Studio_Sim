import { BAL } from '../config/balance';
import { activeFilms, rngFor } from '../core';
import { hashString, makeStreams } from '../rng';
import { prepareRelease, stepStudio } from '../systems/ai';
import { autoBeats } from '../systems/beats';
import { refreshInterest, stepCampaign } from '../systems/marketing';
import { stepProduction } from '../systems/production';
import { stepProperties } from '../systems/properties';
import { criticsScreening } from '../systems/reception';
import { hideTalent } from '../systems/talent';
import type { GameState } from '../types';
import { emptyState, seedWorld } from './world';

/** The people and companies stay the same when the world is rebuilt. Only the pipeline before Year 1 is worked out again. */
export const CANON_SEED = 'above-the-line/world/1';
/**
 * Which run-up to Year 1 is kept. The films in the pipeline decide who has a good first year, and one unlucky slate can leave the biggest
 * company in second place. `npm run world -- --compare 8` measures run-ups and this names the one whose first year sits closest to how the industry is
 * described. It is chosen once, offline. Nothing in play knows about it.
 */
export const RUN_UP = 3;
/** How many people nobody has heard of are very good at the job on the first day, out of about 560 actors, 105 directors and 125 writers. */
export const HIDDEN = { actor: 24, director: 6, writer: 8 };

/**
 * Builds the starting world that every standard game shares. Studios spend the weeks before Year 1
 * developing films with the same functions, people, calendars and prices they use in play, so the
 * opening pipeline is consistent by construction. No film opens before week 0, so there is no past:
 * no credits, charts, awards or accounts. The result is stored in data/world.json by `npm run world`.
 */
export function buildCanon(runUp: number = RUN_UP): GameState {
  const s = emptyState({ seed: CANON_SEED, difficulty: 'normal' });
  seedWorld(s);
  s.rng = makeStreams(`${CANON_SEED}/run-up/${runUp}`);
  const opening = Object.fromEntries(Object.values(s.studios).map((st) => [st.id, st.cash]));
  const talents = JSON.parse(JSON.stringify(Object.fromEntries(Object.values(s.talent).map((t) => [t.id, [t.skills, t.prof, t.fame, t.reputation]])))) as Record<number, [number[], number[], number, number]>;
  // Weeks before Year 1 are negative, so nobody may count as away until week 0.
  for (const t of Object.values(s.talent)) t.awayUntil = -999;
  const ai = rngFor(s, 'ai');
  for (const st of Object.values(s.studios)) st.ai!.nextProject = -BAL.world.pipelineWeeks + ai.int(0, 6);
  for (s.week = -BAL.world.pipelineWeeks; s.week < 0; s.week++) {
    for (const st of ai.shuffle(Object.values(s.studios))) stepStudio(s, st);
    for (const f of activeFilms(s)) {
      autoBeats(s, f);
      stepProduction(s, f);
      if (f.stage === 'finished' && f.screened === null && f.weeksLeft-- <= 0) {
        criticsScreening(s, f);
        refreshInterest(s, f);
      }
      if (f.stage === 'scheduled') {
        prepareRelease(s, f, ai);
        stepCampaign(s, f);
      }
    }
    stepProperties(s, BAL.world.properties);
  }
  // The books open with the game: money, abilities and standing are the published starting values.
  for (const st of Object.values(s.studios)) {
    st.cash = opening[st.id]!;
    st.yearly = [];
    st.distressWeeks = 0;
  }
  for (const d of Object.values(s.distributors)) {
    if (d.studioId !== null) d.cash = 0;
    d.pickups = [];
  }
  for (const t of Object.values(s.talent)) {
    const [skills, prof, fame, reputation] = talents[t.id]!;
    Object.assign(t, { skills, prof, fame, reputation, log: [], lastSalary: 0, awayUntil: 0, bookings: t.bookings.filter((b) => b.end > 0) });
  }
  // Anything that was sold off or dropped in the preparation is not part of the story.
  for (const f of Object.values(s.films)) if (f.stage === 'abandoned' || f.stage === 'library') delete s.films[f.id];
  for (const t of Object.values(s.talent)) {
    // A film that is finished and waiting to open stays with the people who made it.
    t.films = t.films.filter((id) => s.films[id]);
    t.bookings = t.bookings.filter((b) => s.films[b.filmId]);
  }
  for (const [k, n] of Object.entries(s.negotiations)) if (n.status !== 'open' || !s.films[n.filmId]) delete s.negotiations[k];
  hideTalent(s, rngFor(s, 'world'), HIDDEN);
  s.news = [];
  s.ledger = [];
  s.decisions = [];
  s.distributionOffers = [];
  s.exhibitionOffers = [];
  s.week = 0;
  return s;
}

/** Gives a copy of the shared world its own future. */
export function diverge(s: GameState, seed: string): void {
  s.seed = seed;
  s.seedNum = hashString(seed);
  s.rng = makeStreams(seed);
}
