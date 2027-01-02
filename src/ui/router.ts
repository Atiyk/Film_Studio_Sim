import { useSyncExternalStore } from 'react';
import { href } from './href';

/** Hash routes keep the game playable from any static host or from disk. */
const read = () => moved((window.location.hash.replace(/^#\/?/, '') || 'studio').split('/').map(decodeURIComponent));
/** Pages that said the same thing twice were joined, and links to the one that went still lead somewhere. */
const MOVED: Record<string, string[]> = { 'talent/relationships': ['studio', 'relationships'], 'talent/shortlist': ['talent', 'following'], 'library/awards': ['industry', 'awards', 'ceremonies'], 'library/rankings': ['industry', 'rankings'], 'projects/releases': ['projects', 'active'], finances: ['studio', 'cash'] };
function moved(at: string[]): string[] {
  const to = MOVED[at.slice(0, 2).join('/')] ?? MOVED[at[0]!];
  return to ? [...to, ...at.slice(to === MOVED[at[0]!] ? 3 : 2)] : at;
}
let path = read();
const subs = new Set<() => void>();
/** Scroll offsets per route, so Back returns to the same place in a list. */
const offsets = new Map<string, number>();
let popping = false;
window.addEventListener('popstate', () => (popping = true));
window.addEventListener('hashchange', () => {
  path = read();
  subs.forEach((f) => f());
  const to = popping ? (offsets.get(path.join('/')) ?? 0) : 0;
  popping = false;
  requestAnimationFrame(() => window.scrollTo(0, to));
});
export { href };
export function go(...parts: (string | number)[]): void {
  offsets.set(path.join('/'), window.scrollY);
  window.location.hash = href(...parts);
}
/** Changes the address without adding a step to Back, for tabs inside a page. */
export function swap(...parts: (string | number)[]): void {
  window.history.replaceState(null, '', href(...parts));
  path = read();
  subs.forEach((f) => f());
}
export function back(fallback: string): void {
  if (window.history.length > 1) window.history.back();
  else go(fallback);
}
window.addEventListener('click', () => offsets.set(path.join('/'), window.scrollY), true);
export const useRoute = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => path);
