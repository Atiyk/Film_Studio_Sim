import { FESTIVAL, FESTIVAL_RULES, FESTIVALS, type Festival } from '../config/festivals';
import { news, spend, spendable } from '../core';
import { clamp, noise01, noiseN } from '../rng';
import type { Film, FestivalRun, GameState, Studio } from '../types';
import { weekOfYear } from '../config/calendar';

/**
 * A finished film can be shown at a festival before anybody has bought it. It costs money and, above all, weeks. What it can bring is a room of strangers and the companies that were in it.
 * It can also be turned down, or play to a cool room, and then the money and the weeks are gone. How a festival reads a film is fixed the day the film is finished, so sending it twice changes nothing.
 */
const R = FESTIVAL_RULES;
/** The next time a festival is held that still takes films today. */
export function nextHeld(s: GameState, x: Festival): number {
  let w = s.week + ((x.week - weekOfYear(s.week) + 52) % 52);
  if (w - s.week < R.closes) w += 52;
  return w;
}
export const pending = (f: Pick<Film, 'festivals'>): FestivalRun | undefined => f.festivals.find((x) => x.status === 'sent' || x.status === 'chosen');
export const shownAt = (f: Pick<Film, 'festivals'>): FestivalRun | undefined => f.festivals.find((x) => x.status === 'shown');

/** Why a film cannot be sent there now, or null. */
export function festivalBlock(s: GameState, f: Film, x: Festival): string | null {
  if (f.stage !== 'finished' && f.stage !== 'scheduled') return 'Only a finished film that has not opened can go.';
  if (f.screened === null || !f.reception) return 'It has to be finished first.';
  if (f.festivals.some((y) => y.id === x.id)) return 'It has already been sent there.';
  if (pending(f)) return 'It is waiting for an answer from another festival.';
  if (shownAt(f)) return 'It has had its first showing. Festivals want films nobody has seen.';
  if (f.festivals.length >= R.most) return 'It has been sent around enough.';
  if (x.only && !x.only.includes(f.genre)) return 'It shows other kinds of film.';
  if (f.budget.physical + f.budget.post > x.most) return 'It is too big a production for this festival.';
  const w = nextHeld(s, x);
  if (w - s.week > R.opens) return 'It is too early. Films can be sent about half a year ahead.';
  if (f.release && f.release.week <= w) return 'It opens in theatres before then.';
  return null;
}
/** What the programmers make of a film. Reviews and a new idea count, a chapter of a series counts against it, and tastes differ. */
const reading = (s: GameState, f: Film, x: Festival) =>
  f.reception!.critics * (1 - x.fresh) + f.script.originality * x.fresh + (x.likes.includes(f.genre) ? 4 : -4) - (f.franchiseId !== null ? 14 : 0) + noiseN(s.seedNum, f.id, x.week, 211) * 7;

export function sendTo(s: GameState, f: Film, x: Festival): FestivalRun {
  const week = nextHeld(s, x);
  const run: FestivalRun = { id: x.id, answer: week - R.answers, week, paid: x.fee, travel: x.travel, status: 'sent', room: null, critics: null };
  spend(s, f, 'marketing', x.fee);
  f.festivals.push(run);
  return run;
}
/** How a rival decides: a small film with good reviews and nobody's money behind it yet has the most to gain, and only if the wait is short. */
export function rivalSends(s: GameState, st: Studio, f: Film): boolean {
  if (f.festivals.length || f.reception!.critics < 70 || f.franchiseId !== null || f.homeFirst || f.release || st.cash < 5e5) return false;
  if (noise01(s.seedNum, f.id, 212) > 0.2 + st.ai!.taste * 0.5 + (st.distributorId === null ? 0.15 : -0.15)) return false;
  const go = FESTIVALS.filter((x) => festivalBlock(s, f, x) === null && nextHeld(s, x) - s.week <= 18 && x.likes.includes(f.genre)).sort((a, b) => nextHeld(s, a) - nextHeld(s, b))[0];
  if (!go) return false;
  sendTo(s, f, go);
  return true;
}
/** Awareness a good screening leaves behind, everywhere a little and at home more. Reviews are counted where reviews are counted. */
export function festivalWord(f: Film, r: number): number {
  const x = shownAt(f);
  return x ? 0.016 * FESTIVAL[x.id]!.reach * clamp((x.room ?? 0) - 0.25, 0, 0.75) * (r === 0 ? 1 : 0.7) : 0;
}
export const ROOM = [{ from: 0.78, word: 'Strong' }, { from: 0.55, word: 'Warm' }, { from: 0.35, word: 'Mixed' }, { from: 0, word: 'Cool' }] as const;
export const roomWord = (room: number): (typeof ROOM)[number]['word'] => ROOM.find((x) => room >= x.from)!.word;

/** Answers and screenings that fall in this week. Returns films the player should hear about, and films shown this week, whose buyers then make up their minds. */
export function stepFestivals(s: GameState): { heard: { film: Film; run: FestivalRun }[]; shown: Film[] } {
  const heard: { film: Film; run: FestivalRun }[] = [];
  const shown: Film[] = [];
  const lineup = new Map<string, Film[]>();
  for (const id of s.active) {
    const f = s.films[id]!;
    const run = f.festivals.length ? pending(f) : undefined;
    if (!run) continue;
    const x = FESTIVAL[run.id]!;
    const st = s.studios[f.studioId]!;
    const mine = st.isPlayer;
    const free = f.reception !== null && (f.stage === 'finished' || f.stage === 'scheduled') && !(f.release && f.release.week <= run.week) && s.week <= run.week;
    if (!free) {
      run.status = 'withdrawn';
      if (mine) heard.push({ film: f, run });
      continue;
    }
    if (run.status === 'sent' && s.week >= run.answer) {
      const yes = reading(s, f, x) >= x.bar && spendable(s, st) >= run.travel;
      run.status = yes ? 'chosen' : 'passed';
      if (yes) {
        spend(s, f, 'marketing', run.travel);
        run.paid += run.travel;
        lineup.set(x.id, [...(lineup.get(x.id) ?? []), f]);
      }
      if (mine) {
        heard.push({ film: f, run });
        news(s, { kind: 'release', text: yes ? `${x.name} has chosen ${f.title}.` : `${x.name} has passed on ${f.title}.`, filmId: f.id, studioId: st.id, weight: 2 });
      }
    } else if (run.status === 'chosen' && s.week >= run.week) {
      // The room is the first public that sees it: what the film really has, and the mood of one evening.
      run.room = Math.round(clamp(0.5 + (f.craft!.crowd - s.market.standard.craft - 1) / 24 + noiseN(s.seedNum, f.id, x.week, 213) * 0.15, 0, 1) * 100) / 100;
      run.critics = f.reception!.critics;
      run.status = 'shown';
      st.prestige = clamp(st.prestige + run.room * 1.2 * x.reach, 0, 100);
      shown.push(f);
      const word = roomWord(run.room);
      if (mine || word === 'Strong') news(s, { kind: 'release', text: `${f.title} played ${x.name} to a ${word.toLowerCase()} reception. ${run.critics}% of critics approve of it.`, filmId: f.id, studioId: st.id, weight: mine ? 2 : 1 });
      if (mine) heard.push({ film: f, run });
    }
  }
  for (const [id, films] of lineup) {
    const others = films.filter((f) => f.studioId !== s.playerId).map((f) => f.title);
    if (others.length > 1) news(s, { kind: 'release', text: `${FESTIVAL[id]!.name} names its films, among them ${others.slice(0, 3).join(', ').replace(/, ([^,]*)$/, ' and $1')}.`, filmId: films.find((f) => f.studioId !== s.playerId)!.id, weight: 1 });
  }
  return { heard, shown };
}
