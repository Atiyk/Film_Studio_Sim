import { GENRES } from '../config/genres';
import { isOut, newId, player, relValue, rngFor } from '../core';
import { clamp } from '../rng';
import type { Film, GameState, PropertyOffer, Talent } from '../types';
import { isFree, nice } from './casting';
import { suggestedTotal } from './budget';
import { genreIdx } from './filmmath';
import { asWritten, makeProperty, sized, usualSize } from './properties';

/**
 * People bring their own projects to studios they want to work with. It is the same offer as any other script, with one owner, one deadline and one place on the
 * desk. What is different is why it came: they have made something here before, or the studio has shown it can make this kind of film.
 */
const P = { base: 0.004, tie: 0.011, most: 0.045, again: 156 };

const ours = (s: GameState, t: Talent): Film[] => t.films.map((id) => s.films[id]).filter((f): f is Film => !!f && f.studioId === s.playerId && isOut(f) && !!f.reception);
/** How strongly somebody is drawn here: films made together that worked, and how the last one ended. Below zero they would sooner not. */
export function drawn(s: GameState, t: Talent): number {
  const films = ours(s, t);
  const rel = relValue(s, t.id, s.playerId);
  return rel / 25 + films.reduce((a, f) => a + 0.4 + clamp((f.craft!.total - 62) / 30, -0.3, 0.5), 0);
}
/** Why they came, from the record. Null when the record has nothing to say. */
export function whyHere(s: GameState, t: Talent, genre: string): { film: Film; kind: 'together' | 'genre' } | null {
  const last = ours(s, t).at(-1);
  if (last) return { film: last, kind: 'together' };
  const shown = Object.values(s.films).filter((f) => f.studioId === s.playerId && isOut(f) && f.genre === genre && (f.reception?.critics ?? 0) >= 60).at(-1);
  return shown ? { film: shown, kind: 'genre' } : null;
}
/** The studio's own film that explains why a script of this kind was sent to it. Null for one that came for no reason the record gives. */
export const sentFor = (s: GameState, genre: string): Film | null => Object.values(s.films).filter((f) => f.studioId === s.playerId && isOut(f) && f.genre === genre && f.release && s.week - f.release.week <= 520 && ((f.reception?.critics ?? 0) >= 65 || (f.reception?.audience ?? 0) >= 7)).at(-1) ?? null;
/** The genre somebody most wants to work in, leaning on what they are good at. */
const calling = (t: Talent) => GENRES[t.pref.reduce((b, x, i) => (x * 40 + t.prof[i]! > t.pref[b]! * 40 + t.prof[b]! ? i : b), 0)]!;
export function stepPitches(s: GameState): void {
  if (s.propertyOffers.some((o) => o.by !== undefined && (o.status === 'open' || o.status === 'final'))) return;
  const me = player(s);
  const rng = rngFor(s, 'offers');
  const lately = new Set(Object.values(s.properties).flatMap((p) => (p.broughtBy !== undefined && s.week - p.created < P.again ? [p.broughtBy] : [])));
  const reach = 30 + (me.prestige + me.commercial) * 0.35;
  const near = Object.values(s.talent).filter((t) => t.retired === null && t.awayUntil <= s.week && t.pact === null && !lately.has(t.id) && relValue(s, t.id, me.id) > -10 && (relValue(s, t.id, me.id) >= 12 || (t.kind === 'director' && t.fame < reach && whyHere(s, t, calling(t)) !== null)) && isFree(t, s.week + 14, s.week + 30));
  if (!near.length || !rng.chance(Math.min(P.most, P.base + P.tie * near.reduce((a, t) => a + clamp(drawn(s, t), 0, 1), 0)))) return;
  pitch(s, rng.weighted(near, (t) => Math.exp(clamp(drawn(s, t), -1, 3)) * (t.kind === 'actor' ? 0.35 : 1)));
}
/** One person's project. They want to do the job they are known for, and nothing is signed until the studio signs it. */
export function pitch(s: GameState, t: Talent): PropertyOffer {
  const rng = rngFor(s, 'offers');
  const me = player(s);
  const genre = calling(t);
  const usual = usualSize(s, me);
  const scope = rng.weighted(['contained', 'moderate', 'epic'] as const, (x) => sized(suggestedTotal({ genre, genre2: null, theme: 'mystery', theme2: null, format: 'live', scope: x, characters: [], runtime: 110 }), usual));
  const g = genreIdx(genre);
  const p = makeProperty(s, rng, { genre, scope, kind: t.kind === 'writer' ? 'screenplay' : 'pitch', quality: t.kind === 'writer' ? t.skills[0] * 0.7 + t.prof[g]! * 0.25 : 50 + t.reputation * 0.12 });
  p.broughtBy = t.id;
  if (t.kind === 'writer') p.writerId = t.id;
  else {
    const total = suggestedTotal(asWritten(p));
    const firm = rng.chance(0.55);
    p.attached = [{ talentId: t.id, role: t.kind === 'director' ? 'director' : 'lead', status: firm ? 'conditional' : 'interested', budget: firm ? nice(total * 0.61 * rng.range(0.7, 1)) : null, fee: 0, until: s.week + rng.int(26, 46) }];
  }
  const o: PropertyOffer = { id: newId(s), propertyId: p.id, from: t.name, by: t.id, ask: p.ask, floor: p.ask * rng.range(0.75, 0.92), countered: false, rival: null, status: 'open', expires: s.week + rng.int(7, 11), note: '' };
  s.propertyOffers.push(o);
  return o;
}
