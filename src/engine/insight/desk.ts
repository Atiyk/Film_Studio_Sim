import { HURT, MANNER, QUARREL, REFUSAL } from '../config/voices';
import { usd } from '../usd';
import { TRAITS } from '../config/story';
import { relValue } from '../core';
import { genreIndex, GENRE_DEFS } from '../config/genres';
import type { Decision, Film, GameState, Talent } from '../types';

export interface Voice {
  t: Talent;
  job: string;
  line: string;
  /** Who they are and how they feel about the studio, from what is on their page. */
  about: string;
  /** The answer that sides with them, when there is one. */
  side: string | null;
}
/** Questions that come from a set, and so are answered at the desk. */
export const onSet = (d: Decision): boolean => ['onset', 'creative', 'injury', 'overrun'].includes(d.kind) && d.filmId !== null;

const jobOf = (f: Film, t: Talent): string => (f.directorId === t.id ? 'Your director' : f.script.writerId === t.id ? 'Your writer' : (() => { const c = f.characters.find((x) => x.actorId === t.id); return c ? (c.importance === 'lead' ? `Your lead, ${c.name}` : `Plays ${c.name}`) : 'On the film'; })());
function about(s: GameState, f: Film, t: Talent): string {
  const v = relValue(s, t.id, f.studioId);
  const known = t.assoc[genreIndex[f.genre]]!;
  return `${t.traits.map((x) => TRAITS[x].label).join(', ')}. ${known >= 60 ? `Known for ${GENRE_DEFS[f.genre].label.toLowerCase()}. ` : ''}${v >= 25 ? 'Likes working with you.' : v <= -20 ? 'Has not forgiven your studio.' : 'No strong feelings about your studio.'}`;
}
/**
 * What each side says. The lines follow from the quarrel and from who the people are. They turn over from film to film, so a career hears all of a
 * quarrel's lines before it hears one again, and asking twice gives the same answer.
 */
export function voices(s: GameState, d: Decision): Voice[] {
  const f = d.filmId === null ? undefined : s.films[d.filmId];
  if (!f || !onSet(d)) return [];
  const n = Object.values(s.films).filter((x) => x.studioId === f.studioId && x.id < f.id && !x.archival).length;
  const say = (t: Talent, own: string, other: Talent | null): string => {
    const trait = t.traits[n % Math.max(1, t.traits.length)];
    return `${own.replaceAll('{other}', other?.name ?? 'They')}${trait ? ` ${MANNER[trait][Math.floor(n / Math.max(1, t.traits.length)) % 3]}` : ''}`;
  };
  if (d.kind === 'injury') {
    const t = s.talent[d.data.talentId!];
    return t ? [{ t, job: jobOf(f, t), line: say(t, HURT[n % HURT.length]!, null), about: about(s, f, t), side: null }] : [];
  }
  const [a, b] = [s.talent[d.data.a!], s.talent[d.data.b!]];
  const lines = QUARREL[d.kind === 'onset' ? 0 : d.data.id!];
  if (!a || !b || !lines) return [];
  return [
    { t: a, job: jobOf(f, a), line: say(a, lines[0][n % lines[0].length]!, b), about: about(s, f, a), side: 'backA' },
    { t: b, job: jobOf(f, b), line: say(b, lines[1][n % lines[1].length]!, a), about: about(s, f, b), side: 'backB' },
  ];
}
/** Why an offer was turned down, from who they are and how they see the studio. The same talks always get the same answer. */
export function refusal(s: GameState, t: Talent, attempt: number, ask: number): string {
  const v = relValue(s, t.id, s.playerId);
  const own = t.traits[attempt % Math.max(1, t.traits.length)];
  const key = v <= -20 ? 'cold' : v >= 35 && attempt === 1 ? 'warm' : (own ?? 'plain');
  return REFUSAL[key][(t.id + attempt) % 2]!.replaceAll('{fee}', usd(ask));
}
