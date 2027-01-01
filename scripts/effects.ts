/**
 * Measures what single decisions are worth, holding everything else still.
 *   npx tsx scripts/effects.ts pairs 6 [prefix]     the same film twice in identical copies of several worlds
 *   npx tsx scripts/effects.ts ratings 6 [prefix]   the same film, sold the same way, with only the audience's verdict changed
 *   npx tsx scripts/effects.ts years 10 [prefix]    how often things happen when the industry runs itself
 */
import { ANGLES } from '../src/engine/config/marketing';
import { boostCampaign } from '../src/engine/commands';
import { sum } from '../src/engine/core';
import { advanceWeek } from '../src/engine/game';
import { applyScreening, runScreening } from '../src/engine/systems/screening';
import { assembleCraft } from '../src/engine/systems/production';
import { directionLean } from '../src/engine/systems/direction';
import { foundFranchise } from '../src/engine/systems/franchise';
import { angleFit } from '../src/engine/systems/marketing';
import type { Angle, Direction, Film, GameState } from '../src/engine/types';
import { copy, gross, lab, type Lab, run, world } from '../tests/helpers';

const [mode = 'pairs', count = '6', prefix = 'fx'] = process.argv.slice(2);
const n = Number(count);
const at = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))] ?? 0;
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Gross of B over gross of A, film by film. */
function pair(name: string, base: Partial<Lab>, a: (s: GameState, f: Film) => void, b: (s: GameState, f: Film) => void, during?: (s: GameState, f: Film) => void): void {
  if (only && !name.includes(only)) return;
  const ratios: number[] = [];
  for (let i = 0; i < n; i++) {
    for (const [genre, theme] of [['horror', 'survival'], ['comedy', 'romance'], ['drama', 'family'], ['thriller', 'crime']] as const) {
      const start = opened(`${prefix}${i}`);
      const one = (change: (s: GameState, f: Film) => void, late: boolean) => {
        const s = copy(start);
        const f = lab(s, { quality: 74, crowd: 76, marketing: 20e6, week: s.week + 6, ...base, prefs: { genre, theme, ...base.prefs } });
        change(s, f);
        for (let w = 0; w < 70 && f.stage !== 'library'; w++) {
          advanceWeek(s);
          if (late) during?.(s, f);
        }
        return gross(f);
      };
      const x = one(a, false);
      if (x > 0) ratios.push(one(b, true) / x);
    }
  }
  console.log(`${name.padEnd(58)} ${String(ratios.length).padStart(3)} pairs  median x${at(ratios, 0.5).toFixed(2)}  p10 x${at(ratios, 0.1).toFixed(2)}  p90 x${at(ratios, 0.9).toFixed(2)}  better in ${pct(ratios.filter((r) => r > 1).length / ratios.length)}`);
}
const kept = new Map<string, GameState>();
/** A world with the better part of a year of releases behind it, so audiences have something to compare with. */
function opened(seed: string): GameState {
  if (!kept.has(seed)) {
    const s = world(seed);
    run(s, 40);
    kept.set(seed, s);
  }
  return kept.get(seed)!;
}
const others = (s: GameState, f: Film) => Object.values(s.films).filter((x) => x.id !== f.id && x.release && x.stage !== 'scheduled');
const only = process.argv[5];
const nothing = () => undefined;

if (mode === 'pairs') {
  const recent = (full: boolean) => (s: GameState, f: Film) => {
    // Films whose runs are over, so nothing here is head-to-head competition. Only what people have lately been given differs.
    const past = others(s, f).filter((x) => x.stage === 'library' && (x.reception?.audience ?? 0) >= 6.8).sort((x, y) => y.release!.week - x.release!.week || gross(y) - gross(x));
    for (const x of past) if (x.genre === f.genre || x.genre2 === f.genre || x.theme === f.theme || x.theme2 === f.theme) Object.assign(x, { genre: 'action', genre2: null, theme: 'heist', theme2: null });
    if (full) for (const x of past.slice(0, 8)) Object.assign(x, { genre: f.genre, theme: f.theme });
  };
  pair('Nothing like it lately, against plenty', {}, recent(true), recent(false));
  pair('The same, small film', { prefs: { scope: 'contained' }, marketing: 6e6 }, recent(true), recent(false));
  const fit = (s: GameState, f: Film, dir: 1 | -1) => (f.campaign!.angle = (Object.keys(ANGLES) as Angle[]).filter((a) => a !== 'franchise').sort((a, b) => dir * (angleFit(s, f, b) - angleFit(s, f, a)))[0]!);
  pair('Campaign promises the film it is, against one it is not', {}, (s, f) => void fit(s, f, -1), (s, f) => void fit(s, f, 1));
  pair('A film people love (90) against a fair one (70)', {}, (_, f) => { f.craft!.crowd = 70; }, (_, f) => { f.craft!.crowd = 90; });
  const push = (s: GameState, f: Film) => { if (f.release?.weeks.length === 1 && f.stage === 'released') boostCampaign(s, f.id, 6e6); };
  pair('$6M more after opening, loved film', { quality: 84, crowd: 88 }, nothing, nothing, push);
  pair('$6M more after opening, disliked film', { quality: 48, crowd: 44 }, nothing, nothing, push);
  /** `gone` of the loved parts, biggest first, have somebody new in them. The newcomers are as well known as whoever left. */
  const chapter = (hunger: number, gone: number, loved = 75) => (s: GameState, f: Film) => {
    const old = Object.values(s.films).find((x) => x.release && x.stage === 'library' && x.characters.length > 1 && x.studioId !== s.playerId && !x.franchiseId)!;
    const fr = foundFranchise(s, old);
    Object.assign(fr, { ownerId: s.playerId, hunger });
    // People are attached to an actor's version of a part as well as to the part.
    for (const c of fr.characters) {
      c.popularity = loved;
      for (const face of c.faces) face.love = loved;
    }
    f.franchiseId = fr.id;
    f.mode = 'sequel';
    const busy = new Set(fr.characters.map((c) => c.actorId));
    f.characters.forEach((c, i) => {
      const was = fr.characters[i];
      if (!was || was.actorId === null) return;
      c.originId = was.id;
      const them = s.talent[was.actorId]!;
      const like = Object.values(s.talent).filter((x) => x.kind === 'actor' && x.gender === them.gender && !busy.has(x.id)).sort((x, y) => Math.abs(x.fame - them.fame) - Math.abs(y.fame - them.fame))[0]!;
      c.actorId = i < gone ? like.id : them.id;
      busy.add(c.actorId);
    });
  };
  pair('Sequel with one loved lead recast, against everybody back', {}, chapter(60, 0), chapter(60, 1));
  pair('Sequel with everybody recast, against everybody back', {}, chapter(60, 0), chapter(60, 9));
  pair('The same for characters nobody was attached to', {}, chapter(60, 0, 35), chapter(60, 9, 35));
  pair('Sequel after a long wait, against straight after', {}, chapter(20, 0), chapter(90, 0));
} else if (mode === 'ratings') {
  const scores = [5, 6, 6.5, 7, 7.5, 8, 8.1, 8.4, 8.5, 9, 9.4];
  const got: Record<string, Record<number, number>> = {};
  for (let i = 0; i < n; i++) {
    for (const [genre, theme, scope, type] of [['horror', 'survival', 'contained', 'wide'], ['comedy', 'romance', 'moderate', 'wide'], ['drama', 'family', 'contained', 'limited'], ['action', 'heist', 'epic', 'wide']] as const) {
      const s = copy(opened(`${prefix}${i}`));
      const f = lab(s, { quality: 74, crowd: 76, marketing: scope === 'epic' ? 70e6 : scope === 'moderate' ? 20e6 : 5e6, week: s.week + 6, type, prefs: { genre, theme, scope } });
      while (s.week < f.release!.week) advanceWeek(s);
      // Everything up to opening night is shared. Only what people think when they come out differs.
      const verdict = (crowd: number, weeks: number) => {
        const t = copy(s);
        const g = t.films[f.id]!;
        g.craft!.crowd = crowd;
        for (let w = 0; w < weeks && g.stage !== 'library'; w++) advanceWeek(t);
        return g;
      };
      const probe = verdict(70, 1).reception!.history[0]!.audience;
      const row: Record<number, number> = (got[`${prefix}${i} ${genre}`] = {});
      for (const x of scores) row[x] = gross(verdict(70 + (x - probe) * 8.4, 60));
    }
  }
  if (process.argv.includes('--raw')) for (const [k, row] of Object.entries(got)) console.log(`RAW ${k} ${scores.map((x) => row[x]).join(' ')}`);
  for (const [a, b] of [[8, 8.1], [8.4, 8.5], [8.5, 9.4], [7, 9], [6, 7], [7, 8], [8, 9], [5, 7]] as const) {
    const r = Object.values(got).map((row) => row[b]! / Math.max(1, row[a]!));
    console.log(`${a} to ${b}`.padEnd(14), `${r.length} films  p10 x${at(r, 0.1).toFixed(2)}  median x${at(r, 0.5).toFixed(2)}  p90 x${at(r, 0.9).toFixed(2)}`);
  }
} else {
  const c = { films: 0, clash: 0, tested: 0, recut: 0, reshoot: 0, digital: 0, chosen: 0, late: 0, played: 0, windows: 0 };
  const moments: Record<string, number> = {};
  const breaks = new Map<string, [number, number]>();
  const gains: Record<string, number[]> = { recut: [], reshoot: [] };
  const lean: Record<string, number[]> = {};
  const nominated: number[] = [];
  const s = world(`${prefix}0`);
  const seen = new Set<number>();
  const young = new Map<number, { skill: number; week: number }>();
  for (let w = 0; w < n * 52; w++) {
    for (const f of Object.values(s.films)) {
      if (f.stage === 'post' && f.weeksLeft === 3 && !f.test && !f.recut) {
        // What each answer to a test audience would have done to this very film.
        for (const how of ['recut', 'reshoot'] as const) {
          const make = (h: string) => {
            const t: GameState = { ...s, films: { ...s.films }, rng: structuredClone(s.rng), relations: structuredClone(s.relations), decisions: [], ledger: [], studios: structuredClone(s.studios), settings: { ...s.settings, modes: {} }, playerId: f.studioId };
            const g = structuredClone(f);
            t.films[g.id] = g;
            // Shown to the room as a player's film would be, so the answer is still open.
            t.studios[g.studioId]!.isPlayer = true;
            g.modes.production = 'manual';
            g.test = { state: 'booked', ready: 0, cost: 0, weeks: 1, notes: [], weak: null, fix: null };
            runScreening(t, g);
            const weak = g.test.weak;
            if (how === 'recut' ? weak !== 'post' : weak !== 'script' && weak !== 'cast') return null;
            applyScreening(t, g, h);
            assembleCraft(t, g);
            return g;
          };
          const [x, y] = [make('keep'), make(how)];
          if (x && y) gains[how]!.push(y.craft!.total - x.craft!.total);
        }
      }
      if (f.stage === 'finished' && !seen.has(f.id)) {
        seen.add(f.id);
        c.films++;
        if (f.clash) c.clash++;
        if (f.test) c.tested++;
        if (f.test?.fix === 'recut') c.recut++;
        if (f.test?.fix === 'reshoot') c.reshoot++;
        // Points on the finished film, for critics and for the crowd, kept apart because a direction usually trades one for the other.
        for (const d of ['commercial', 'artistic', 'character', 'spectacle', 'filmmaker'] as Direction[]) {
          const l = directionLean(s, { ...f, direction: d });
          (lean[`${d}, craft`] ??= []).push(l.script * 0.32 + l.direction * 0.28 + l.cast * 0.22 + l.production * 0.18);
          (lean[`${d}, crowd`] ??= []).push(l.crowd);
        }
        for (const k of f.characters) {
          const t = k.actorId === null ? null : s.talent[k.actorId];
          if (t && k.importance !== 'minor' && t.fame < 25 && !young.has(t.id)) young.set(t.id, { skill: t.skills[0], week: s.week });
        }
      }
    }
    advanceWeek(s);
  }
  for (const f of Object.values(s.films)) {
    if (f.moment) moments[f.moment.kind] = (moments[f.moment.kind] ?? 0) + 1;
    if (f.digitalOnly) c.digital++;
    if (f.digitalOnly && f.digitalWhy !== 'unwanted') c.chosen++;
    if (f.release?.weeks.length) c.played++;
    if (f.release && Object.keys(f.release.joined).length) c.late++;
    if (f.window && !f.digitalOnly) c.windows++;
  }
  for (const [id, y] of young) {
    if (s.week - y.week < 104) continue;
    const t = s.talent[id];
    const band = y.skill < 50 ? 'under 50' : y.skill < 60 ? '50 to 60' : y.skill < 70 ? '60 to 70' : y.skill < 80 ? '70 to 80' : '80 and over';
    const e = breaks.get(band) ?? [0, 0];
    e[1]++;
    if (t && t.fame >= 45) e[0]++;
    breaks.set(band, e);
  }
  for (const r of s.awards) for (const k of r.categories) if (k.name === 'Best Picture') for (const x of k.nominees) {
    const f = s.films[x.filmId]!;
    const weeks = f.release?.weeks ?? [];
    const i = weeks.findIndex((_, j) => f.release!.week + j === r.week);
    if (i > 2 && weeks[i + 1]) nominated.push(sum(weeks[i + 1]!.gross) / Math.max(1, sum(weeks[i]!.gross)));
  }
  const per = (x: number, of: number) => `${x} (${(100 * x / Math.max(1, of)).toFixed(1)}%)`;
  console.log(JSON.stringify({ years: n, films: c.films, disagreements: per(c.clash, c.films), tested: per(c.tested, c.films), recut: c.recut, reshot: c.reshoot }));
  for (const how of ['recut', 'reshoot']) console.log(`${how} where the room found that fault: craft change p10 ${at(gains[how]!, 0.1).toFixed(1)}, median ${at(gains[how]!, 0.5).toFixed(1)}, p90 ${at(gains[how]!, 0.9).toFixed(1)}, worse in ${pct(gains[how]!.filter((x) => x < 0).length / Math.max(1, gains[how]!.length))} of ${gains[how]!.length}`);
  for (const [d, x] of Object.entries(lean)) console.log(`direction ${d.padEnd(18)} p10 ${at(x, 0.1).toFixed(1)} median ${at(x, 0.5).toFixed(1)} p90 ${at(x, 0.9).toFixed(1)}`);
  console.log('cultural moments', JSON.stringify(moments), 'in', c.played, 'films played');
  console.log('straight to digital', per(c.digital, c.digital + c.played), 'by choice', per(c.chosen, c.digital), 'late territories', per(c.late, c.played), 'windows sold after a run', per(c.windows, c.played));
  console.log('unknown actors in a real part who are well known two years on or later:', [...breaks].sort().map(([k, [a, b]]) => `${k}: ${per(a, b)} of ${b}`).join('; '));
  const notes: Record<string, number> = {};
  for (const t of Object.values(s.talent)) for (const x of t.log) if (x.kind) notes[x.kind] = (notes[x.kind] ?? 0) + 1;
  console.log('career notes still on record', JSON.stringify(notes));
  console.log('week after a Best Picture nomination or win, against the week before: median', at(nominated, 0.5).toFixed(2), 'of', nominated.length);
}
