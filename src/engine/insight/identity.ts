import { GENRES, type Genre } from '../config/genres';
import { isOut, outWeek, sum } from '../core';
import type { Film, GameState, Talent } from '../types';
import { reportedBudget } from './market';

/**
 * What somebody makes, in a few words. It comes from the films they have really made once there are enough of them, and from how they work before that. It says what they are
 * like and not how good they are, and no formula reads it.
 */
export interface Identity { label: string; why: string }
const STORYTELLER: Record<Genre, string> = { drama: 'Dramatist', comedy: 'Comedy maker', action: 'Action specialist', scifi: 'Science fiction specialist', thriller: 'Thriller specialist', horror: 'Horror specialist', musical: 'Musical specialist', documentary: 'Documentarian' };
const released = (s: GameState, t: Talent) => t.films.map((id) => s.films[id]).filter((f): f is Film => !!f && isOut(f) && !!f.reception).sort((a, b) => outWeek(a) - outWeek(b));
export function identity(s: GameState, t: Talent): Identity | null {
  if (t.kind === 'actor') return null;
  const films = released(s, t).slice(-8);
  const n = films.length;
  const director = t.kind === 'director';
  if (n >= 3) {
    const of = (test: (f: Film) => boolean) => films.filter(test).length;
    const [genre, most] = GENRES.map((g) => [g, of((f) => f.genre === g)] as const).sort((a, b) => b[1] - a[1])[0]!;
    if (most >= 3 && most / n >= 0.6) return { label: STORYTELLER[genre], why: `${most} of the last ${n} films.` };
    const big = of((f) => f.scope === 'epic');
    if (director && big >= 2 && big / n >= 0.5) return { label: 'Spectacle director', why: `${big} of the last ${n} films were on a large scale.` };
    const paid = of((f) => sum(f.gross) > reportedBudget(s, f) * 3);
    if (paid >= 3 && paid / n >= 0.6) return { label: 'Commercial entertainer', why: `${paid} of the last ${n} films took three times their cost.` };
    const praised = of((f) => f.reception!.critics >= 75);
    if (praised >= 3 && praised / n >= 0.6) return { label: director ? 'Critics\u2019 favorite' : 'Admired storyteller', why: `${praised} of the last ${n} films were strongly reviewed.` };
    const crowd = of((f) => f.characters.filter((c) => c.importance !== 'minor').length >= 6);
    if (crowd >= 2 && crowd / n >= 0.5) return { label: director ? 'Ensemble director' : 'Writes for ensembles', why: `${crowd} of the last ${n} films had large casts.` };
  }
  const mean = sum(t.skills) / 4;
  const at = [1, 2, 3].reduce((a, i) => (t.skills[i]! > t.skills[a]! ? i : a), 1);
  const even = t.skills[at]! - mean < 5;
  const label = even ? 'All-round craftsperson' : director ? ['', 'Visual stylist', 'Actors\u2019 director', 'Runs a tight shoot'][at]! : ['', 'Original voice', 'At home with many characters', 'Dependable on a deadline'][at]!;
  const what = even ? 'No one side of the work stands out.' : director ? ['', 'Strongest on ideas and images.', 'Strongest with a cast.', 'Strongest at getting it done on time.'][at]! : ['', 'Strongest on new ideas.', 'Strongest when there are many voices.', 'Strongest at delivering.'][at]!;
  return { label, why: `${what}${n ? '' : ' No films in this record yet.'}` };
}
export type Suits = 'Preferred' | 'Well suited' | 'Comfortable';
/** The kinds of film somebody goes to first, in words. Wanting to make one and being good at it are both needed for the first. */
export function suits(t: Talent): { word: Suits; genres: Genre[] }[] {
  const out: Record<Suits, Genre[]> = { Preferred: [], 'Well suited': [], Comfortable: [] };
  GENRES.forEach((g, i) => {
    const [able, keen] = [t.prof[i]!, t.pref[i]!];
    if (keen >= 0.3 && able >= 52) out.Preferred.push(g);
    else if (able >= 64 && keen > -0.5) out['Well suited'].push(g);
    else if (able >= 54 && keen > -0.5) out.Comfortable.push(g);
  });
  return (Object.keys(out) as Suits[]).filter((w) => out[w].length).map((word) => ({ word, genres: out[word].sort((a, b) => t.prof[GENRES.indexOf(b)]! - t.prof[GENRES.indexOf(a)]!) }));
}
/** What this studio and somebody have made together, newest first. */
export const withUs = (s: GameState, t: Talent): Film[] => released(s, t).filter((f) => f.studioId === s.playerId).reverse();
