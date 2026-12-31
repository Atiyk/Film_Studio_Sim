import { GENRE_DEFS, NS, type Genre } from '../config/genres';
import { THEME_DEFS } from '../config/themes';
import { clamp } from '../rng';
import type { Film, Studio } from '../types';
import { overlap, segmentAppeal, weekMemo } from './filmmath';

/**
 * How far people who liked a studio's earlier films expect to like this one, 0 to 1. A studio is known for kinds of film its audiences really enjoyed, and a
 * film near one of those is trusted for it: the same genre with a new subject, the same subject told another way, the same people in the room. The nearest kind counts and nothing is added
 * up, so a studio known for five things is trusted no more on one film than a studio known for that one. A film unlike anything it has made is judged on its own, and costs it nothing.
 */
const profiles = new Map<string, Parameters<typeof overlap>[0]>();
function profile(key: string): Parameters<typeof overlap>[0] {
  let p = profiles.get(key);
  if (!p) {
    const [genre, theme] = key.split('|') as [Genre, string];
    const about = THEME_DEFS[theme]!.seg;
    p = { genre, genre2: null, theme, theme2: null, seg: Array.from({ length: NS }, (_, i) => clamp(GENRE_DEFS[genre].seg[i]! + (about[i] ?? 0), 0.01, 1.3)) };
    profiles.set(key, p);
  }
  return p;
}
/** How close a film has to be before people see a likeness, and where they stop telling the two apart. */
const [FROM, TO] = [0.34, 0.92];
/**
 * How much of it a film can have for being like an earlier one without being one. At 0.8 a studio that only made small horror ended six years about twice as rich, because every new subject
 * arrived nearly as trusted as the last. The genre and the theme already count for themselves in `knownPull()`.
 */
const NEAR = 0.45;
export function trustIn(st: Studio, f: Film): number {
  const known = weekMemo.on && f.id !== undefined ? weekMemo.trust.get(f.id) : undefined;
  if (known !== undefined) return known;
  let best = st.identity.pair[`${f.genre}|${f.theme}`] ?? 0;
  let me: Parameters<typeof overlap>[0] | null = null;
  for (const key in st.identity.pair) {
    const strength = st.identity.pair[key]!;
    if (strength * NEAR <= best) continue;
    me ??= { seg: segmentAppeal(f), genre: f.genre, genre2: f.genre2, theme: f.theme, theme2: f.theme2 };
    best = Math.max(best, strength * NEAR * clamp((overlap(profile(key), me) - FROM) / (TO - FROM), 0, 1));
  }
  if (weekMemo.on && f.stage !== 'concept' && f.stage !== 'writing' && f.stage !== 'packaging') weekMemo.trust.set(f.id, best);
  return best;
}
/** The kinds of film people already go to this studio for, strongest first. */
export const followings = (st: Studio): { genre: Genre; theme: string; strong: boolean }[] =>
  Object.entries(st.identity.pair)
    .filter(([, x]) => x >= 0.12)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 4)
    .map(([k, x]) => ({ genre: k.split('|')[0] as Genre, theme: k.split('|')[1]!, strong: x >= 0.4 }));
