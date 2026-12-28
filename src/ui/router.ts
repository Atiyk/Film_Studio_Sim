import { useSyncExternalStore } from 'react';

/** Hash routes keep the game playable from any static host or from disk. */
const read = () => (window.location.hash.replace(/^#\/?/, '') || 'studio').split('/').map(decodeURIComponent);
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
export const href = (...parts: (string | number)[]) => `#/${parts.map((p) => encodeURIComponent(String(p))).join('/')}`;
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
