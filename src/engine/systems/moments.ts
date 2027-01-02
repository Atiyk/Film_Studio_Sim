import { line } from '../config/lines';
import { REGIONS } from '../config/regions';
import { THEME_DEFS, themeIndex } from '../config/themes';
import { news, sum } from '../core';
import { clamp, noise01 } from '../rng';
import type { Film, GameState, Moment } from '../types';
import { audienceCeiling } from './boxoffice';

/**
 * Once in a while a film gets away from its makers: a performance everyone quotes, a dance people copy, a country that takes it to heart,
 * or word of mouth that will not stop. It has to be playing, it has to have given people a reason, and it can happen to a film once.
 * The roll belongs to the film and to how long it has been out, so moving a date, spending again or loading a save cannot buy another.
 */
export function stepMoments(s: GameState, running: Film[]): void {
  for (const f of running) {
    const rel = f.release!;
    const age = s.week - rel.week;
    if (f.moment) {
      if (s.week <= f.moment.until) spread(s, f, f.moment);
      continue;
    }
    if (age > 7 || f.reception === null || !f.craft) continue;
    const m = chance(s, f, age);
    if (!m) continue;
    f.moment = m;
    f.incidents.push({ week: s.week, text: m.text, good: true });
    spread(s, f, m);
    if (m.kind === 'topic') {
      // The subject itself is in the air for a while, for everyone.
      const t = themeIndex[f.theme]!;
      s.market.theme[t] = Math.min(1.5, s.market.theme[t]! + 0.035);
    }
    const star = f.characters.filter((c) => c.importance !== 'minor' && c.actorId !== null).sort((a, b) => (b.perf ?? 0) - (a.perf ?? 0))[0];
    news(s, { kind: 'hit', text: m.text, filmId: f.id, studioId: f.studioId, ...(m.kind === 'performance' && star ? { talentId: star.actorId! } : {}), weight: f.studioId === s.playerId || m.strength > 0.08 ? 3 : 2 });
  }
}
function chance(s: GameState, f: Film, age: number): Moment | null {
  const rec = f.reception!;
  const c = f.craft!;
  const u = (k: number) => noise01(s.seedNum, f.id, 900 + age, k);
  const liked = clamp((rec.audience - 6.4) / 2, 0, 1);
  const cast = f.characters.filter((x) => x.importance !== 'minor' && x.actorId !== null).map((x) => ({ x, t: s.talent[x.actorId!]! })).sort((a, b) => (b.x.perf ?? 0) - (a.x.perf ?? 0));
  const best = cast[0];
  const seen = sum(f.gross) > 0 ? sum(f.gross.map((g, r) => g / REGIONS[r]!.ticketPrice)) : 0;
  // Something has to have been seen by someone before it can spread.
  const crowd = clamp(Math.log10(Math.max(1, seen) / 8_000) / 2.2, 0, 1);
  const w: Record<Moment['kind'], number> = {
    performance: best ? clamp(((best.x.perf ?? 0) - 72) / 18, 0, 1) * clamp((best.t.skills[1] - 45) / 40, 0.1, 1) * 1.1 : 0,
    craze: (['comedy', 'musical', 'horror', 'action', 'scifi'].includes(f.genre) ? 1 : 0.25) * clamp((c.crowd - 63) / 16, 0, 1) * (f.script.originality > 60 ? 1.2 : 0.8),
    region: rec.audience >= 6.4 ? 0.5 : 0,
    sleeper: age >= 1 ? clamp((rec.audience - 7.1) / 1.2, 0, 1) * clamp((0.45 - f.awareness[0]) / 0.35, 0, 1) * 3 : 0,
    topic: (['documentary', 'drama', 'thriller'].includes(f.genre) ? 1 : 0.2) * clamp((rec.critics - 62) / 25, 0, 1) * 0.7,
  };
  const total = sum(Object.values(w));
  if (u(1) >= 0.0085 * total * (0.35 + liked) * (0.3 + crowd)) return null;
  let pick = u(2) * total;
  const kind = (Object.keys(w) as Moment['kind'][]).find((k) => (pick -= w[k]) <= 0) ?? 'craze';
  let region: number | null = null;
  if (kind === 'region') {
    const open = f.release!.bookings.filter((b) => !b.closed).map((b) => b.region);
    const abroad = open.filter((r) => r !== f.origin);
    const from = abroad.length ? abroad : open;
    if (!from.length) return null;
    region = from[Math.floor(u(3) * from.length)]!;
  }
  // Most are a good week. A few are the story of the year.
  const strength = Math.round(clamp(0.032 * Math.exp(u(4) ** 2 * 2.1) * (kind === 'sleeper' ? 1.35 : 1), 0.02, 0.26) * (region === null ? 1 : 1.5) * 1000) / 1000;
  const text = line(s, `moment_${kind}`, f.id, { film: f.title, name: best?.t.name ?? f.title, region: region === null ? '' : REGIONS[region]!.name, theme: THEME_DEFS[f.theme]!.label.toLowerCase() });
  return { kind, week: s.week, until: s.week + 2 + Math.floor(u(5) * 4), strength, region, text };
}
/** More people hear of the film, and some of them go. Everyone it reaches is someone who had not heard, so it can only fill the room that is left. */
function spread(s: GameState, f: Film, m: Moment): void {
  const rel = f.release!;
  // A moment is where the talk often starts. Whether it grows from there is up to the film.
  if (m.week === s.week) rel.swell = rel.swell.map((x, r) => (m.region === null || m.region === r ? Math.round((x + m.strength * 1.6) * 1000) / 1000 || 0 : x)) as typeof rel.swell;
  const fade = 1 - (s.week - m.week) / (m.until - m.week + 2);
  for (let r = 0; r < f.awareness.length; r++) {
    if (!rel.pool[r] || !rel.bookings.some((b) => b.region === r && !b.closed) || (m.region !== null && m.region !== r)) continue;
    const more = (1 - f.awareness[r]!) * m.strength * fade;
    f.awareness[r] = Math.min(0.97, f.awareness[r]! + more);
    // People who come because everyone is talking about it are keener than people who saw an ad.
    const want = Math.min(0.6, f.interest[r]! * 1.25);
    audienceCeiling(s, f, r).forEach((x, i) => (rel.pool[r]![i] = Math.round(rel.pool[r]![i]! + x * more * want)));
  }
}
