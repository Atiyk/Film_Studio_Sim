import { useSyncExternalStore } from 'react';
import { type Goal, weeksTo } from '../engine/advance';
import { calendarYear } from '../engine/core';
import type { NewGameOptions } from '../engine/gen/world';
import type { Stop } from '../engine/tick';
import { closeRun, type Result } from '../engine/commands';
import { before } from '../engine/insight/period';
import type { GameState } from '../engine/types';
import { decode, deleteSave, encode, listSaves, readSave, type SlotMeta, writeSave, prepareSave } from '../persistence/store';
import WorldWorker from './worldWorker?worker';

export interface Toast {
  id: number;
  text: string;
  tone: 'plain' | 'good' | 'bad';
}
export interface Digest {
  from: number;
  to: number;
  /** Weeks asked for, when the jump had a length. */
  of: number | null;
  stops: Stop[];
}
interface AppState {
  /** Bumped after every change. The game itself is mutated in place by the engine. */
  v: number;
  game: GameState | null;
  career: string;
  toasts: Toast[];
  digest: Digest | null;
  building: boolean;
  saving: 'idle' | 'saving' | 'saved' | 'failed';
  savedAt: number | null;
  saveError: string | null;
  /** A jump under way. */
  busy: { done: number; of: number | null } | null;
  /** The list of open decisions is on screen. */
  asking: boolean | number;
  /** The inbox, when it is open, and whether it opened on what needs attention. */
  inbox: 'all' | 'marked' | null;
}
let app: AppState = { v: 0, game: null, career: '', toasts: [], digest: null, building: false, saving: 'idle', savedAt: null, saveError: null, busy: null, asking: false, inbox: null };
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
export const openInbox = (inbox: AppState['inbox']) => set({ inbox });
/** Opens the questions, with one of them first when its id is given. */
export const ask = (asking: boolean | number = true) => set({ asking });
export const dismissToast = (id: number) => set({ toasts: app.toasts.filter((t) => t.id !== id) });

/** Runs an engine command, re-renders, and explains a refusal. Returns the value, or null when refused. */
export function act<T>(run: (s: GameState) => Result<T>, done?: string | ((value: T) => string)): { value: T } | null {
  if (app.busy) return null;
  const r = run(app.game!);
  if (!r.ok) {
    toast(r.error, 'bad');
    return null;
  }
  changed();
  rest();
  if (done) toast(typeof done === 'function' ? done(r.value) : done, 'good');
  else set({});
  return { value: r.value };
}
/** For small direct edits that have no command, such as text being typed. */
export const touch = () => {
  changed();
  rest();
  set({});
};

// ---------------------------------------------------------------- time

/**
 * Runs a jump one real week at a time and hands the page back in between, so a long one never freezes it. One week is done before the press is over.
 * Until it ends nothing else can change the game, and a second press asks it to stop after the week it is on.
 */
export async function advance(goal: Goal): Promise<void> {
  const s = app.game!;
  if (s.gameOver) return;
  if (app.busy) return stopAdvance();
  const from = s.week;
  const was = before(s);
  const of = goal.kind === 'weeks' ? goal.n : goal.kind === 'date' ? goal.week - s.week : null;
  const stops: Stop[] = [];
  halted = false;
  let shown = performance.now();
  const end = () => {
    if (s.week === from) return set({ busy: null });
    closeRun(s, was, of);
    set({ busy: null, digest: { from, to: s.week, of, stops } });
    if (s.settings.autosave && (s.week - lastAuto >= 4 || stops.some((x) => x.kind !== 'production') || s.gameOver)) saveSoon(s);
    else rest();
  };
  try {
    for (const r of weeksTo(s, goal)) {
      stops.push(...r.stops);
      changed();
      if (of === 1) continue;
      if (halted || app.game !== s) break;
      if (!app.busy || performance.now() - shown > 140) {
        set({ busy: { done: s.week - from, of } });
        shown = performance.now();
      }
      since = 0;
      await breathe();
      if (halted || app.game !== s) break;
    }
  } finally {
    if (app.game === s) end();
    else set({ busy: null });
  }
}
let halted = false;
export const stopAdvance = (): void => { halted = true; };

// ---------------------------------------------------------------- saves

let dirty = false;
/** Goes up with every change and every full save, so a save being put together in the background knows that it is out of date. */
let edits = 0;
let full = 0;
function changed(): void {
  dirty = true;
  edits++;
}
let waiting: ReturnType<typeof setTimeout> | undefined;
/** Packing a long career takes a moment, so the new week is drawn first. Until then `dirty` keeps it from being lost. */
function saveSoon(s: GameState): void {
  clearTimeout(waiting);
  waiting = setTimeout(() => {
    if (app.game === s && dirty) void quietSave();
  }, 120);
}
let lastAuto = 0;
let resting: ReturnType<typeof setTimeout> | undefined;
/**
 * A pause is a good moment to save, so closing the tab a little later loses nothing.
 */
function rest(): void {
  clearTimeout(resting);
  resting = setTimeout(() => {
    if (dirty && app.game?.settings.autosave && app.saving !== 'failed') void quietSave();
  }, 2500);
}
let writing: Promise<unknown> = Promise.resolve();
export const autoId = (career: string) => `auto-${career}`;
export function autosave(): Promise<boolean> {
  const s = app.game;
  if (!s) return Promise.resolve(true);
  lastAuto = s.week;
  dirty = false;
  edits++;
  full++;
  return save({ id: autoId(app.career), career: app.career, kind: 'auto', label: 'Autosave' });
}
/** Hands the page back when 12 milliseconds have gone, which leaves time to draw a frame. A message arrives sooner than a timer would. */
let since = 0;
const line = new MessageChannel();
const woken: (() => void)[] = [];
line.port1.onmessage = () => {
  since = performance.now();
  for (const go of woken.splice(0)) go();
};
const breathe = (): Promise<void> => (performance.now() - since < 12 ? Promise.resolve() : new Promise((r) => { woken.push(r); line.port2.postMessage(0); }));
let quiet = false;
/**
 * The autosave of ordinary play. A long career is tens of megabytes, and writing it out in one go would stop the page for a third of a second,
 * so it is written between frames. Pressing on makes it start again, and after twelve weeks without one the plain autosave runs.
 */
async function quietSave(): Promise<void> {
  const s = app.game;
  if (!s) return;
  if (s.week - lastAuto >= 12) return void autosave();
  if (quiet) return rest();
  quiet = true;
  const [at, others] = [edits, full];
  const week = s.week;
  try {
    const write = await prepareSave(s, { id: autoId(app.career), career: app.career, kind: 'auto', label: 'Autosave' }, () => app.game !== s || edits !== at, breathe);
    // Whatever overtook it has asked for a save of its own, and an older state must never land on a newer one.
    if (!write || app.game !== s || full !== others) return;
    if (edits === at) dirty = false;
    lastAuto = week;
    await settle(write);
  } catch (e) {
    failed(e);
  } finally {
    quiet = false;
  }
}
/** False when the save could not be written. The reason has been shown by then. */
export async function save(slot: Pick<SlotMeta, 'id' | 'career' | 'kind' | 'label'>): Promise<boolean> {
  const s = app.game;
  if (!s) return false;
  return settle(() => writeSave(s, slot));
}
async function settle(write: () => Promise<unknown>): Promise<boolean> {
  set({ saving: 'saving' });
  // Writes queue behind each other so an older state can never land last.
  const mine = writing.then(write);
  writing = mine.catch(() => undefined);
  try {
    await mine;
    set({ saving: 'saved', savedAt: Date.now(), saveError: null });
    return true;
  } catch (e) {
    failed(e);
    return false;
  }
}
function failed(e: unknown): void {
  dirty = true;
  const text = e instanceof Error ? e.message : 'The save could not be written.';
  if (app.saveError !== text) toast(text, 'bad');
  set({ saving: 'failed', saveError: text });
}
export const manualSave = (label: string) => save({ id: `m-${app.career}-${Date.now().toString(36)}`, career: app.career, kind: 'manual', label });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && dirty && app.game?.settings.autosave) void autosave();
});

function adopt(s: GameState, career: string): void {
  dirty = false;
  lastAuto = s.week;
  set({ game: s, career, digest: null, building: false, saving: 'idle', savedAt: null, saveError: null });
}
export async function load(meta: SlotMeta): Promise<void> {
  await writing;
  const { state, recovered, kept } = await readSave(meta.id);
  adopt(state, meta.career);
  if (kept) toast('This game now runs on the new version. The original is still in your saves.', 'good');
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
  a.download = `${s.studios[s.playerId]!.name.replace(/[^\w]+/g, '-').toLowerCase()}-${s.epoch < 1000 ? 'year-' : ''}${calendarYear(s)}-w${(s.week % 52) + 1}.studio`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
/** Leaves the game once everything is on disk. When that fails the game stays open, so nothing is lost. */
export async function closeGame(): Promise<void> {
  await writing;
  if (dirty && app.game?.settings.autosave && !(await autosave())) {
    toast('This game could not be saved, so it is still open. Export it to a file, or turn autosave off to leave anyway.', 'bad');
    return;
  }
  set({ game: null, digest: null });
}
const newCareer = () => `${Date.now().toString(36)}${crypto.getRandomValues(new Uint32Array(1))[0]!.toString(36)}`;

let worker: Worker | null = null;
export function startGame(o: NewGameOptions): Promise<void> {
  worker?.terminate();
  set({ building: true });
  return new Promise((resolve, reject) => {
    const w = (worker = new WorldWorker());
    const fail = (text: string) => {
      w.terminate();
      set({ building: false });
      reject(new Error(text));
    };
    w.onerror = () => fail('The game could not be loaded. Check your connection and try again.');
    w.onmessage = (e: MessageEvent<{ state?: string; error?: string }>) => {
      if (e.data.error) return fail(e.data.error);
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
  set({ building: false });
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

// ---------------------------------------------------------------- habits of this device, never of a game

const read = (key: string): string | null => { try { return localStorage.getItem(`above-the-line:${key}`); } catch { return null; } };
const keep = (key: string, value: string): void => { try { localStorage.setItem(`above-the-line:${key}`, value); } catch { /* the choice then lasts for this visit */ } };
export type StartMode = 'guided' | 'standard' | 'none';
export const getStart = (): StartMode => { const x = read('start'); return x === 'none' || x === 'standard' ? x : x === 'free' ? 'none' : 'guided'; };
export const keepStart = (m: StartMode) => keep('start', m);
