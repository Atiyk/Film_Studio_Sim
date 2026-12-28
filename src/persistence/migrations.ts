import { linkNames } from '../engine/gen/synopsis';
import { SCHEMA } from '../engine/gen/world';
import type { GameState } from '../engine/types';

type Raw = Record<string, unknown> & { schema?: unknown };
/** Each entry lifts a save from the schema in its key to the next one. Never edit a shipped entry; add another. */
const STEPS: Record<number, (s: Raw) => void> = {
  // 1 -> 2: critics and audiences began grading against recent films.
  1: (s) => {
    const market = s.market as Record<string, unknown>;
    market.standard ??= { craft: 63, crowd: 64 };
  },
  // 2 -> 3: the shared starting world, long-term agreements, roadmaps, exact budgets, two awards seasons.
  // Games begun earlier keep their own world, calendar years and history.
  2: (s) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const zero = () => [0, 0, 0, 0, 0, 0];
    const each = (x: unknown) => Object.values((x ?? {}) as Record<string, Any>);
    Object.assign(s, { agreements: {}, roadmap: [], listings: [], filmMarket: [], shortlist: [], worldVersion: 0 });
    for (const t of each(s.talent)) t.pact ??= null;
    for (const st of each(s.studios)) {
      st.home ??= 0;
      st.identity.pair ??= {};
      const ai = st.ai as Any | null;
      if (!ai) continue;
      const slate = Number(ai.slate) || 4;
      const mid = Math.exp(Number(ai.budgetMu) || 15);
      const wide = Math.exp((Number(ai.budgetSigma) || 0.6) * 1.6);
      ai.archetype ??= st.tag;
      ai.plan ??= '';
      ai.share ??= 0;
      ai.releases ??= [Math.max(1, Math.round(slate * 0.8)), Math.max(2, Math.round(slate * 1.25))];
      ai.range ??= [Math.round(mid / wide), Math.round(mid * wide)];
      ai.themes ??= [];
      ai.animation ??= 0.08;
      ai.adapt ??= 0.35;
      ai.series ??= 0.35;
    }
    for (const d of each(s.distributors)) {
      d.acquire ??= d.kind === 'major' ? 3 : d.kind === 'specialty' ? 8 : 12;
      d.pickups ??= [];
    }
    for (const f of each(s.films)) {
      f.synopsis = linkNames(f.synopsis, f.characters);
      f.releaseStyle ??= 'return';
      f.origin ??= 0;
      f.people ??= { development: Math.round(f.costs.development), director: Math.round(f.directorFee), cast: f.characters.reduce((a: number, c: Any) => a + Math.round(c.salary), 0) };
      // No budget was ever approved in the old sense, so none is enforced on these films.
      f.authorized ??= null;
      f.tracking ??= [];
      f.forecasts ??= f.expected > 0 && f.release ? [{ week: f.release.week, kind: 'final', opening: Math.round(f.expected), total: 0, domestic: 0, marketing: Math.round(f.campaign?.budget ?? 0), screens: 0, spread: 0.3, why: 'Opening-day estimate.' }] : [];
      f.delegate.writing ??= false;
      if (f.campaign) {
        f.campaign.buzz ??= zero();
        f.campaign.log ??= [];
      }
      for (const a of f.awards) a.show ??= 'lanterns';
    }
    // Runs already under way keep the screens they have; a minimum above that was never promised.
    for (const f of each(s.films)) {
      const now = f.release?.weeks?.[f.release.weeks.length - 1]?.screens;
      for (const b of f.release?.bookings ?? []) b.floor = Math.min(b.floor ?? Math.floor(b.base * 0.55), now && f.stage === 'released' ? now[b.region] : Infinity);
    }
    for (const o of s.exhibitionOffers as Any[]) {
      o.floor ??= Math.floor(o.screens * 0.55);
      o.limitFloor ??= 0.7;
    }
    for (const a of s.awards as Any[]) a.show ??= 'lanterns';
    for (const y of s.years as Any[]) {
      y.distGross ??= {};
      y.distFilms ??= {};
      y.genreGross ??= [0, 0, 0, 0, 0, 0, 0, 0];
      y.genreFilms ??= [0, 0, 0, 0, 0, 0, 0, 0];
    }
    const m = s.market as Any;
    m.genreDrift ??= m.genre.map(() => 0);
    m.themeTarget ??= m.theme.map(() => 1);
    m.themeDrift ??= m.theme.map(() => 0);
    m.told ??= m.genre.map(() => -999);
    for (const h of m.history) h.theme ??= m.theme.map(() => 1);
  },
};

export class SaveError extends Error {}

/** Brings a parsed save up to date, or explains why it cannot be used. */
export function migrate(raw: unknown): GameState {
  if (!raw || typeof raw !== 'object') throw new SaveError('This file does not contain a saved game.');
  const s = raw as Raw;
  if (typeof s.schema !== 'number') throw new SaveError('This file does not contain a saved game.');
  if (s.schema > SCHEMA) throw new SaveError('This save comes from a newer version of the game.');
  while ((s.schema as number) < SCHEMA) {
    const step = STEPS[s.schema as number];
    if (!step) throw new SaveError('This save is too old to open.');
    step(s);
    s.schema = (s.schema as number) + 1;
  }
  const g = s as unknown as GameState;
  const shape = g.talent && g.studios && g.films && g.rng && g.market && Array.isArray(g.active) && Number.isFinite(g.week) && g.studios[g.playerId];
  if (!shape) throw new SaveError('This save is missing part of its data.');
  return g;
}
