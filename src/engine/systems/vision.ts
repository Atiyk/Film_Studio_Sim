import { DIRECTIONS, DIRECTION_IDS } from '../config/direction';
import { bumpRel } from '../core';
import { clamp, noiseN } from '../rng';
import type { Direction, Film, GameState, Heart, Reading, Talent } from '../types';
import { hands } from './authority';
import { spectacleOf } from './filmmath';
import { ask } from './production';
import { HEARTS, heartOf, heartsFor } from './weights';

/**
 * What a writer or a director sees in a film that the studio did not ask for. It comes from who they are and what they have made, and most people simply
 * make the film they were hired for. Agreeing changes the film they make. Holding them to the brief keeps it. Neither is the right answer for every film.
 */
const DIRECTING = { asks: 20, leaves: 6 };
/** How strongly each way of making this film pulls at this director. */
function pulls(s: GameState, t: Talent, f: Film): Record<Direction, number> {
  const show = spectacleOf(f);
  const serious = f.genre === 'drama' || f.genre === 'documentary';
  const past = t.films.slice(-6).map((id) => s.films[id]?.direction);
  const own = (d: Direction) => past.filter((x) => x === d).length * 5 + noiseN(s.seedNum, t.id, DIRECTION_IDS.indexOf(d), 141) * 9;
  return {
    balanced: 8,
    filmmaker: 0,
    artistic: f.franchiseId !== null ? -40 : (t.skills[1] - 58) * 0.6 + (t.traits.includes('creative') ? 9 : 0) + (serious ? 6 : 0) + own('artistic'),
    character: (t.skills[2] - 54) * 0.6 + (t.traits.includes('reserved') || t.traits.includes('private') ? 5 : 0) + (f.scope === 'epic' ? -12 : 8) + own('character'),
    commercial: serious ? -40 : 6 + (t.skills[3] - 54) * 0.5 + (t.traits.includes('outgoing') || t.traits.includes('mercenary') ? 6 : 0) + own('commercial'),
    spectacle: show < 0.4 ? -40 : show * 26 - 4 + (t.traits.includes('ambitious') ? 8 : 0) + own('spectacle'),
  };
}
/** The direction a filmmaker would rather take, when they feel it strongly enough to say so. Null for most films. */
export function directorReads(s: GameState, t: Talent, f: Film): Direction | null {
  if (f.direction === 'filmmaker') return null;
  const p = pulls(s, t, f);
  const top = (Object.keys(p) as Direction[]).sort((a, b) => p[b] - p[a])[0]!;
  return top !== f.direction && top !== 'balanced' && p[top] - Math.max(0, p[f.direction]) > DIRECTING.asks ? top : null;
}
/** Whose story a writer thinks it really is. Only readings the parts on the page can carry. */
export function writerReads(s: GameState, t: Talent, f: Film): Heart | null {
  const now = heartOf(f);
  const eager = (t.skills[1] - 56) / 30 + (t.traits.includes('creative') ? 0.35 : 0) + noiseN(s.seedNum, t.id, f.id, 143) * 0.45;
  if (eager < 0.6) return null;
  const other = heartsFor(f).filter((h) => h !== now);
  return other.length ? other[Math.floor((noiseN(s.seedNum, t.id, f.id, 144) * 0.5 + 0.5) * 0.999 * other.length)] ?? other[0]! : null;
}
/** What believing in it is worth to the work. A strong mind makes more of its own idea, and a weak one should have kept to the brief. */
const worth = (t: Talent) => Math.round(clamp((t.skills[1] - 58) / 16, -1, 1.2) * 10) / 10;
const note = (f: Film, x: Reading) => { f.readings = [...(f.readings ?? []).filter((y) => y.kind !== x.kind), x]; };

/** Called once, when a writer or a director signs. */
export function hearReading(s: GameState, f: Film, t: Talent): void {
  if (t.kind !== 'director' && t.kind !== 'writer') return;
  if (f.readings?.some((x) => x.talentId === t.id)) return;
  const kind = t.kind;
  const take = kind === 'director' ? directorReads(s, t, f) : writerReads(s, t, f);
  if (!take) return;
  const x: Reading = { kind, talentId: t.id, week: s.week, take, was: kind === 'director' ? f.direction : heartOf(f), answer: 'open' };
  note(f, x);
  // Every other company has its own habits with the people it hires. The player's team goes with somebody known for ideas.
  if (f.studioId !== s.playerId) return settle(s, f, x, noiseN(s.seedNum, f.studioId, t.id, 145) > 0);
  if (hands(s, f, kind === 'director' ? 'casting' : 'writing')) return settle(s, f, x, t.skills[1] >= 62);
  const label = (v: string) => (kind === 'director' ? DIRECTIONS[v as Direction].label.toLowerCase() : HEARTS[v as Heart].short);
  ask(s, {
    kind: 'vision', film: f, weeks: 4, fallback: 'brief', data: { talentId: t.id },
    title: `${t.name} sees ${f.title} another way`,
    body: kind === 'director'
      ? `You asked for ${label(x.was)}. ${t.name} would take it towards ${label(take)}. ${DIRECTIONS[take as Direction].note}`
      : `On the page it is ${label(x.was)}. ${t.name} wants to write it as ${label(take)}. ${HEARTS[take as Heart].note}`,
    options: [
      { id: 'trust', label: `Go with ${t.name}`, detail: kind === 'director' ? `The creative direction becomes ${label(take)}, and they make the film they believe in.` : 'The parts stay the same. The ones it leans on change, and so does who you most need to cast well.' },
      { id: 'brief', label: 'Keep to the brief', detail: `They make the film you asked for.${t.traits.includes('temperamental') ? ' They will not be happy about it.' : ''}` },
      ...(kind === 'director' ? [{ id: 'part', label: 'Look for another director', detail: 'They leave the film. A tenth of their fee is paid, and they will remember it.' }] : []),
    ],
  });
}
function settle(s: GameState, f: Film, x: Reading, yes: boolean): void {
  x.answer = yes ? 'taken' : 'brief';
  if (!yes) return void bumpRel(s, x.talentId, f.studioId, s.talent[x.talentId]!.traits.includes('temperamental') ? -DIRECTING.leaves : -2);
  if (x.kind === 'director') f.direction = x.take as Direction;
  else f.heart = x.take as Heart;
  bumpRel(s, x.talentId, f.studioId, 3);
}
/** The player's answer, if the person is still on the film and it is not too late. `part` is carried out by the caller, which owns contracts. */
export function answerReading(s: GameState, f: Film, talentId: number, choice: string): void {
  const x = f.readings?.find((r) => r.talentId === talentId && r.answer === 'open');
  const on = f.directorId === talentId || f.script.writerId === talentId;
  if (x && on && f.craft === null && f.stage !== 'shooting' && f.stage !== 'post') settle(s, f, x, choice === 'trust');
}
/** The studio changed the brief by hand. An open question about it is over, and a promise to a director may have been broken. */
export function briefChanged(s: GameState, f: Film): void {
  const x = f.readings?.find((r) => r.kind === 'director' && r.talentId === f.directorId);
  if (!x) return;
  s.decisions = s.decisions.filter((d) => !(d.kind === 'vision' && d.filmId === f.id && d.data.talentId === x.talentId));
  if (x.answer === 'open') settle(s, f, x, f.direction === x.take);
  else if (x.answer === 'taken' && f.direction !== x.take) { x.answer = 'brief'; bumpRel(s, x.talentId, f.studioId, -4); }
}
/** Points a reading adds to or takes from the work of the person who had it, as long as they are still the one doing it. */
export function belief(s: GameState, f: Film): { direction: number; script: number } {
  const of = (kind: Reading['kind'], id: number | null) => {
    const x = f.readings?.find((r) => r.kind === kind && r.talentId === id);
    if (!x || id === null) return 0;
    const t = s.talent[id]!;
    if (x.answer === 'taken') return worth(t);
    return t.traits.includes('temperamental') ? -0.8 : 0;
  };
  return { direction: of('director', f.directorId), script: of('writer', f.script.writerId) };
}
