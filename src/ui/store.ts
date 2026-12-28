import { useSyncExternalStore } from 'react';
import { advanceUntil, advanceWeek, type NewGameOptions, type Stop } from '../engine/game';
import type { Result } from '../engine/commands';
import type { GameState } from '../engine/types';
import { decode, deleteSave, encode, listSaves, readSave, type SlotMeta, writeSave } from '../persistence/store';
import WorldWorker from './worldWorker?worker';

export interface Toast {
  id: number;
  text: string;
  tone: 'plain' | 'good' | 'bad';
}
export interface Digest {
  from: number;
  to: number;
  stops: Stop[];
}
interface AppState {
  /** Bumped after every change. The game itself is mutated in place by the engine. */
  v: number;
  game: GameState | null;
  career: string;
  toasts: Toast[];
  digest: Digest | null;
  building: number | null;
  saving: 'idle' | 'saving' | 'saved' | 'failed';
  savedAt: number | null;
  saveError: string | null;
}
let app: AppState = { v: 0, game: null, career: '', toasts: [], digest: null, building: null, saving: 'idle', savedAt: null, saveError: null };
const subs = new Set<() => void>();
const set = (patch: Partial<AppState>) => {
  app = { ...app, ...patch, v: app.v + 1 };
  subs.forEach((f) => f());
};
export const useApp = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => app);
/** The running game. Only rendered below a check that one is loaded. */
export function useGame(): { s: GameState; v: number } {
  const a = useApp();
  if (!a.game) throw new Error('No game is loaded.');
  return { s: a.game, v: a.v };
}

let toastId = 0;
export function toast(text: string, tone: Toast['tone'] = 'plain'): void {
  const t = { id: ++toastId, text, tone };
  set({ toasts: [t] }); // one at a time: a stack would hide the page underneath
  setTimeout(() => dismissToast(t.id), tone === 'bad' ? 6500 : 4200);
}
export const dismissToast = (id: number) => set({ toasts: app.toasts.filter((t) => t.id !== id) });

/** Runs an engine command, re-renders, and explains a refusal. Returns the value, or null when refused. */
export function act<T>(run: (s: GameState) => Result<T>, done?: string | ((value: T) => string)): { value: T } | null {
  const r = run(app.game!);
  if (!r.ok) {
    toast(r.error, 'bad');
    return null;
  }
  dirty = true;
  if (done) toast(typeof done === 'function' ? done(r.value) : done, 'good');
  else set({});
  return { value: r.value };
}
/** For small direct edits that have no command, such as text being typed. */
export const touch = () => {
  dirty = true;
  set({});
};

// ---------------------------------------------------------------- time

export type Span = { kind: 'weeks'; n: number } | { kind: 'decision' } | { kind: 'film'; filmId: number };
export function advance(span: Span): void {
  const s = app.game!;
  if (s.gameOver) return;
  const from = s.week;
  const stops: Stop[] = [];
  if (span.kind === 'weeks' && span.n === 1) stops.push(...advanceWeek(s).stops);
  else for (const r of advanceUntil(s, span.kind === 'weeks' ? span.n : span.kind === 'decision' ? 52 : 104, span.kind === 'film' ? { filmId: span.filmId } : undefined)) stops.push(...r.stops);
  dirty = true;
  set({ digest: { from, to: s.week, stops } });
  if (s.settings.autosave && (s.week - lastAuto >= 4 || stops.some((x) => x.kind !== 'production') || s.gameOver)) void autosave();
}

// ---------------------------------------------------------------- saves

let dirty = false;
let lastAuto = 0;
let writing: Promise<unknown> = Promise.resolve();
export const autoId = (career: string) => `auto-${career}`;
export function autosave(): Promise<void> {
  const s = app.game;
  if (!s) return Promise.resolve();
  lastAuto = s.week;
  dirty = false;
  return save({ id: autoId(app.career), career: app.career, kind: 'auto', label: 'Autosave' });
}
export async function save(slot: Pick<SlotMeta, 'id' | 'career' | 'kind' | 'label'>): Promise<void> {
  const s = app.game;
  if (!s) return;
  set({ saving: 'saving' });
  // Writes queue behind each other so an older state can never land last.
  const mine = writing.then(() => writeSave(s, slot));
  writing = mine.catch(() => undefined);
  try {
    await mine;
    set({ saving: 'saved', savedAt: Date.now(), saveError: null });
  } catch (e) {
    dirty = true;
    const text = e instanceof Error ? e.message : 'The save could not be written.';
    if (app.saveError !== text) toast(text, 'bad');
    set({ saving: 'failed', saveError: text });
  }
}
export const manualSave = (label: string) => save({ id: `m-${app.career}-${Date.now().toString(36)}`, career: app.career, kind: 'manual', label });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && dirty && app.game?.settings.autosave) void autosave();
});

function adopt(s: GameState, career: string): void {
  dirty = false;
  lastAuto = s.week;
  set({ game: s, career, digest: null, building: null, saving: 'idle', savedAt: null, saveError: null });
}
export async function load(meta: SlotMeta): Promise<void> {
  const { state, recovered } = await readSave(meta.id);
  adopt(state, meta.career);
  if (recovered) toast('The latest copy of this save was damaged. The copy before it has been opened.', 'bad');
}
export async function importFile(file: File): Promise<void> {
  const s = await decode(new Uint8Array(await file.arrayBuffer()));
  adopt(s, newCareer());
  await autosave();
}
export async function exportGame(): Promise<void> {
  const s = app.game!;
  const bytes = await encode(s);
  const url = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${s.studios[s.playerId]!.name.replace(/[^\w]+/g, '-').toLowerCase()}-${s.epoch + Math.floor(s.week / 52)}-w${(s.week % 52) + 1}.studio`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export function closeGame(): Promise<void> {
  const last = dirty && app.game?.settings.autosave ? autosave() : Promise.resolve();
  return last.then(() => set({ game: null, digest: null }));
}
const newCareer = () => `${Date.now().toString(36)}${crypto.getRandomValues(new Uint32Array(1))[0]!.toString(36)}`;

let worker: Worker | null = null;
export function startGame(o: NewGameOptions): Promise<void> {
  worker?.terminate();
  set({ building: 0 });
  return new Promise((resolve, reject) => {
    const w = (worker = new WorldWorker());
    const fail = (text: string) => {
      w.terminate();
      set({ building: null });
      reject(new Error(text));
    };
    w.onerror = () => fail('World building failed. Reload the page and try again.');
    w.onmessage = (e: MessageEvent<{ progress?: number; state?: string; error?: string }>) => {
      if (e.data.error) return fail(e.data.error);
      if (e.data.progress !== undefined) return set({ building: e.data.progress });
      w.terminate();
      adopt(JSON.parse(e.data.state!) as GameState, newCareer());
      void navigator.storage?.persist?.();
      void autosave();
      resolve();
    };
    w.postMessage(o);
  });
}
export function cancelBuild(): void {
  worker?.terminate();
  worker = null;
  set({ building: null });
}
export { listSaves, deleteSave as removeSave };

// ---------------------------------------------------------------- appearance

export type Theme = 'system' | 'light' | 'dark';
const THEME_KEY = 'above-the-line:theme';
export function getTheme(): Theme {
  try {
    return (localStorage.getItem(THEME_KEY) as Theme | null) ?? 'system';
  } catch {
    return 'system';
  }
}
export function setTheme(t: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch {
    /* private windows may refuse; the choice then lasts for this visit */
  }
  applyTheme(t);
  set({});
}
export function applyTheme(t: Theme = getTheme()): void {
  if (t === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
}
