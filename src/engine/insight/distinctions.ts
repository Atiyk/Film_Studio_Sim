import { player } from '../core';
import { LEGACY } from '../systems/legacy';
import type { Film, GameState, Legacy } from '../types';
import { usd } from '../usd';

/** What one film meant to its studio: the words it earned and the records it took, with when and on what. Read from what was written down at the time. */
export interface Distinction {
  label: string;
  /** What it was given for, in one sentence. */
  why: string;
  week: number;
  /** True for a record another film has since taken. */
  past: boolean;
}
const many = (x: number) => (x >= 1e6 ? `${Math.round(x / 1e5) / 10} million` : `${Math.round(x / 1000)},000`);
function legacyWhy(s: GameState, f: Film, x: Legacy): string {
  const than = x.filmId !== null ? s.films[x.filmId]?.title : undefined;
  switch (x.kind) {
    case 'favorite': return `Audiences gave it ${x.a.toFixed(1)} out of 10, among the highest of any film released around then, and ${many(x.b)} tickets were sold.`;
    case 'cult': return `It sold ${many(x.a)} tickets in theatres, and was still being licensed ${x.b} years after it reached homes.`;
    case 'breakthrough': return than ? `It took ${usd(x.a)} worldwide. The most any earlier film from ${s.studios[f.studioId]!.name} had taken was ${usd(x.b)}, with ${than}.` : `It took ${usd(x.a)} worldwide, from a studio with hardly a film behind it.`;
    case 'awards': return `It won ${x.a} awards from ${x.b} nominations.`;
    case 'defining': return `It took ${usd(x.a)}, more than any other of the ${x.b} films then in the series, and audiences liked none of them better.`;
  }
}
/** Records that pass from one film to another. The latest line of each kind is the one that stands. */
const RECORD: Record<string, string> = { record: 'Highest-grossing film', opening: 'Biggest opening', liked: 'Best-liked film', praised: 'Best-reviewed film', origin: 'Most profitable original', chapter: 'Most profitable series film' };
export function distinctions(s: GameState, f: Film): Distinction[] {
  const out: Distinction[] = (f.legacy ?? []).map((x) => ({ label: LEGACY[x.kind], why: legacyWhy(s, f, x), week: x.week, past: false }));
  if (f.studioId !== s.playerId) return out;
  const name = player(s).name;
  for (const x of s.feats ?? []) {
    if (x.filmId !== f.id || x.talentId !== null) continue;
    const kind = x.key.split(':')[0]!;
    const label = RECORD[kind];
    if (label) {
      const next = s.feats!.slice(s.feats!.indexOf(x) + 1).find((y) => y.key.startsWith(`${kind}:`));
      const by = next && s.films[next.filmId!];
      out.push({ label: by ? `Once the studio's ${label.toLowerCase()}` : `${name}'s ${label.toLowerCase()}`, why: by ? `${x.text.replace(' is now ', ' was then ').replace(' has now made ', ' had then made ').replace(' has the ', ' had the ')} ${by.title} took the record.` : x.text, week: x.week, past: !!by });
    } else if (kind === 'profit') out.push({ label: 'First profit', why: x.text, week: x.week, past: false });
    else if (kind === 'first') out.push({ label: 'First number one', why: x.text, week: x.week, past: false });
    else if (kind === 'gross' || kind === 'entry') out.push({ label: kind === 'gross' ? `First past ${Number(x.key.split(':')[1]) >= 1e9 ? '$1 billion' : '$100 million'}` : 'First of its series that big', why: x.text, week: x.week, past: false });
  }
  return out;
}
/** The one word worth a place beside a title in a long list. Most films have none. */
export function distinction(s: GameState, f: Film): string | null {
  if (f.legacy?.length) return LEGACY[f.legacy[0]!.kind];
  const x = f.studioId === s.playerId ? distinctions(s, f).filter((d) => !d.past) : [];
  return x.find((d) => /grossing|profitable/.test(d.label))?.label.replace(`${player(s).name}'s h`, 'H').replace(`${player(s).name}'s m`, 'M') ?? null;
}
