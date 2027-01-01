import { useSyncExternalStore } from 'react';

/** Whether the window is at least this wide, for the few layouts that are built differently and not only styled differently. */
export function useWide(px: number): boolean {
  return useSyncExternalStore((f) => { const m = matchMedia(`(min-width: ${px}px)`); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, () => matchMedia(`(min-width: ${px}px)`).matches);
}
/** From here up the desk shows a question beside the list, and casting is one table. */
export const DESK = 1000;
/** From here up there is room for the other films beside the one that is open. */
export const RAIL = 1120;
