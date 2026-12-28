import { comboDemand } from '../config/demand';
import type { Genre } from '../config/genres';
import { GENRE_THEMES } from '../config/themes';
import { clamp, noiseN } from '../rng';
import { suggestedTotal } from '../systems/budget';
import { complexity, crowding, type FilmShape, teamCapacity } from '../systems/filmmath';
import type { Film, GameState } from '../types';

export interface Assessment {
  key: 'quality' | 'originality' | 'coherence' | 'fit' | 'ensemble' | 'risk' | 'budget';
  label: string;
  /** 0-100 where there is a scale to show. */
  score: number | null;
  word: string;
  tone: 'good' | 'warn' | 'bad' | '';
  note: string;
}
/** How far off a reader can be, in points. Shown to the player. */
export const READER_ERROR = 6;
const grade = (x: number, words: [string, string, string, string, string]) => words[x >= 76 ? 0 : x >= 64 ? 1 : x >= 52 ? 2 : x >= 40 ? 3 : 4]!;
const tone = (x: number): Assessment['tone'] => (x >= 64 ? 'good' : x >= 46 ? '' : x >= 36 ? 'warn' : 'bad');

/**
 * What a professional reader would say about the material. The opinion is fixed for each draft, and it is an
 * opinion: quality and originality can be several points out either way.
 */
export function readerReport(s: GameState, f: Film): Assessment[] {
  const out: Assessment[] = [];
  const err = (k: number) => clamp(noiseN(s.seedNum, f.id, f.script.drafts, k) * 0.5, -1, 1) * READER_ERROR;
  const cx = complexity(f);
  const crowd = crowding(f);
  if (f.script.drafts > 0) {
    const q = clamp(f.script.quality + err(301), 1, 99);
    const o = clamp(f.script.originality + err(302), 1, 99);
    out.push({ key: 'quality', label: 'Quality', score: q, word: grade(q, ['Outstanding', 'Strong', 'Professional', 'Uneven', 'Weak']), tone: tone(q), note: q >= 64 ? 'Good enough to attract people who can choose.' : q >= 46 ? 'It works. Good people could lift it.' : 'Another draft would help more than a bigger budget.' });
    out.push({ key: 'originality', label: 'Originality', score: o, word: grade(o, ['Like nothing else', 'Fresh', 'Some new ideas', 'Familiar', 'Seen before']), tone: o >= 64 ? 'good' : o < 36 ? 'warn' : '', note: o >= 64 ? 'Critics and awards voters notice this.' : o < 40 ? 'Audiences forgive it. Critics often do not.' : 'Neither a selling point nor a problem.' });
    const c = clamp(f.script.quality * 0.5 + 46 - crowd * 11 - Math.max(0, cx - teamCapacity(f.script.quality)) * 7 + err(303), 1, 99);
    out.push({ key: 'coherence', label: 'Story coherence', score: c, word: grade(c, ['Airtight', 'Clear', 'Holds together', 'Loses its way', 'Confused']), tone: tone(c), note: crowd > 0.8 ? `Too many people for ${f.runtime} minutes.` : c < 46 ? 'The threads do not all pay off.' : 'You always know whose story it is.' });
  }
  out.push(...shapeNotes(f));
  const ability = f.script.drafts > 0 ? f.script.quality : 55;
  const over = cx - teamCapacity((ability + 58) / 2);
  const risk = clamp(38 + over * 9 + crowd * 8 + (f.scope === 'epic' ? 14 : f.scope === 'contained' ? -8 : 0) + (f.format === 'animation' ? 5 : 0), 5, 96);
  out.push({ key: 'risk', label: 'Execution risk', score: risk, word: risk >= 68 ? 'High' : risk >= 45 ? 'Moderate' : 'Low', tone: risk >= 68 ? 'bad' : risk >= 45 ? 'warn' : 'good', note: risk >= 68 ? 'Needs an experienced director to hold it together.' : risk >= 45 ? 'A capable director can manage this.' : 'A newer director could handle it.' });
  if (f.authorized !== null) out.push(budgetNote(f, f.authorized));
  return out;
}
/** The parts of a report that need only the idea, not a draft. */
export function shapeNotes(f: FilmShape): Assessment[] {
  const combo = comboDemand(f.genre, f.theme);
  const usual = GENRE_THEMES[f.genre as Genre]?.includes(f.theme) ?? false;
  const cx = complexity(f);
  return [
    { key: 'fit', label: 'Genre and theme', score: null, word: combo >= 1.06 ? 'A natural pair' : combo < 0.93 ? 'A hard sell' : usual ? 'Comfortable' : 'Unusual', tone: combo >= 1.06 ? 'good' : combo < 0.93 ? 'warn' : '', note: combo >= 1.06 ? 'Audiences have a habit of liking these together.' : combo < 0.93 ? 'It has been done, rarely with success.' : usual ? 'Nobody will be confused by it.' : 'Few films try this. That cuts both ways.' },
    { key: 'ensemble', label: 'Ensemble', score: null, word: cx >= 9.5 ? 'Very complex' : cx >= 7 ? 'Complex' : cx >= 4.5 ? 'Balanced' : 'Simple', tone: cx >= 9.5 ? 'warn' : '', note: `${f.characters.length} characters and ${f.relations.length} relationships. ${cx >= 7 ? 'Rewarding in good hands, a muddle in others.' : 'Easy to follow.'}` },
  ];
}
export function budgetNote(f: FilmShape, total: number): Assessment {
  const want = suggestedTotal(f);
  const x = total / want;
  return { key: 'budget', label: 'Budget', score: null, word: x >= 1.8 ? 'More than it needs' : x >= 0.85 ? 'Suits the story' : x >= 0.55 ? 'Tight' : 'Too small', tone: x >= 1.8 ? 'warn' : x >= 0.85 ? 'good' : x >= 0.55 ? 'warn' : 'bad', note: x >= 1.8 ? 'The extra buys little on screen.' : x >= 0.85 ? 'Enough to shoot what is on the page.' : 'Expect corners to be cut, or make the story smaller.' };
}
