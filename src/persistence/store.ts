/** Save slots in IndexedDB. Every write keeps the slot's previous contents, so a bad write never costs a career. */
import { calendarYear, player } from '../engine/core';
import type { GameState } from '../engine/types';
import { SCHEMA } from '../engine/gen/world';
import { decode, encode, encodeGently, unpack } from './codec';
import { SaveError } from './migrations';

export interface SlotMeta {
  id: string;
  /** All saves of one playthrough share a career id. */
  career: string;
  kind: 'auto' | 'manual';
  label: string;
  studio: string;
  color: string;
  mark: number;
  /** Absent on saves listed before logos had them. */
  accent?: string;
  initials?: string;
  seed: string;
  difficulty: string;
  year: number;
  week: number;
  cash: number;
  films: number;
  over: boolean;
  savedAt: number;
  bytes: number;
}

const DB = 'above-the-line';
let opening: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new SaveError('This browser cannot store saves. Export your game to keep it.'));
    const q = indexedDB.open(DB, 1);
    q.onupgradeneeded = () => {
      q.result.createObjectStore('meta', { keyPath: 'id' });
      q.result.createObjectStore('data');
    };
    q.onsuccess = () => {
      q.result.onversionchange = () => {
        q.result.close();
        opening = null;
      };
      resolve(q.result);
    };
    q.onerror = () => reject(new SaveError('Saves are not available in this browser window. Export your game to keep it.'));
  }).catch((e: unknown) => {
    opening = null;
    throw e;
  });
  return opening;
}
const done = (t: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    t.oncomplete = () => resolve();
    t.onabort = t.onerror = () => reject(new SaveError(t.error?.name === 'QuotaExceededError' ? 'There is no storage space left. Delete an old save or export this one.' : 'The save could not be written.'));
  });
const ask = <T>(q: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => reject(new SaveError('The save could not be read.'));
  });

export async function listSaves(): Promise<SlotMeta[]> {
  const db = await open();
  const all = await ask(db.transaction('meta').objectStore('meta').getAll() as IDBRequest<SlotMeta[]>);
  return all.sort((a, b) => b.savedAt - a.savedAt);
}
export function describe(s: GameState, slot: Pick<SlotMeta, 'id' | 'career' | 'kind' | 'label'>, bytes: number): SlotMeta {
  const st = player(s);
  return { ...slot, studio: st.name, color: st.color, mark: st.mark, accent: st.accent, initials: st.initials, seed: s.seed, difficulty: s.difficulty, year: calendarYear(s), week: s.week, cash: st.cash, films: Object.values(s.films).filter((f) => f.studioId === s.playerId && f.stage !== 'abandoned').length, over: s.gameOver !== null, savedAt: Date.now(), bytes };
}
export async function writeSave(s: GameState, slot: Pick<SlotMeta, 'id' | 'career' | 'kind' | 'label'>): Promise<SlotMeta> {
  const packed = encode(s);
  return store(describe(s, slot, 0), await packed);
}
/** `writeSave` in small steps. Returns what is left to do, or null when the game moved on first and there is nothing whole to write. */
export async function prepareSave(s: GameState, slot: Pick<SlotMeta, 'id' | 'career' | 'kind' | 'label'>, moved: () => boolean, pause: () => Promise<void>): Promise<(() => Promise<SlotMeta>) | null> {
  const meta = describe(s, slot, 0);
  const bytes = await encodeGently(s, moved, pause);
  return bytes && (() => store(meta, bytes));
}
async function store(meta: SlotMeta, bytes: Uint8Array): Promise<SlotMeta> {
  meta.bytes = bytes.length;
  const db = await open();
  const t = db.transaction(['meta', 'data'], 'readwrite');
  const data = t.objectStore('data');
  // One transaction: either the old copy moves aside and the new one lands, or nothing changes.
  const old = data.get(meta.id);
  old.onsuccess = () => {
    if (old.result) data.put(old.result, `${meta.id}:previous`);
    data.put(bytes, meta.id);
    t.objectStore('meta').put(meta);
  };
  await done(t);
  return meta;
}
const ORIGINAL = ':original';
/**
 * The first time an older game is opened, its file is copied to a slot of its own exactly as it was. Playing on
 * then overwrites the working save as usual, and the original can still be exported.
 */
async function keepOriginal(id: string, bytes: Uint8Array): Promise<boolean> {
  const db = await open();
  const meta = await ask(db.transaction('meta').objectStore('meta').get(id) as IDBRequest<SlotMeta | undefined>);
  if (!meta || id.endsWith(ORIGINAL)) return false;
  const t = db.transaction(['meta', 'data'], 'readwrite');
  t.objectStore('data').put(bytes, id + ORIGINAL);
  t.objectStore('meta').put({ ...meta, id: id + ORIGINAL, kind: 'manual', label: 'Before the update' } satisfies SlotMeta);
  await done(t);
  return true;
}
/** Loads a slot. When its newest copy is damaged, falls back to the one before it and says so. */
export async function readSave(id: string): Promise<{ state: GameState; recovered: boolean; kept: boolean }> {
  const db = await open();
  const get = (key: string) => ask(db.transaction('data').objectStore('data').get(key) as IDBRequest<Uint8Array | undefined>);
  const bytes = await get(id);
  try {
    if (!bytes) throw new SaveError('This save no longer exists.');
    const { state, from } = await unpack(bytes);
    // Failing to make the copy must never stop someone from opening their game.
    const kept = from < SCHEMA && (await keepOriginal(id, bytes).catch(() => false));
    return { state, recovered: false, kept };
  } catch (e) {
    const before = await get(`${id}:previous`);
    if (before) return { state: await decode(before), recovered: true, kept: false };
    throw e;
  }
}
export async function deleteSave(id: string): Promise<void> {
  const db = await open();
  const t = db.transaction(['meta', 'data'], 'readwrite');
  t.objectStore('meta').delete(id);
  t.objectStore('data').delete(id);
  t.objectStore('data').delete(`${id}:previous`);
  await done(t);
}
/** For tests: puts arbitrary bytes in a slot, the way a failed disk would. */
export async function corruptSave(id: string, bytes: Uint8Array): Promise<void> {
  const db = await open();
  const t = db.transaction('data', 'readwrite');
  t.objectStore('data').put(bytes, id);
  await done(t);
}
export { decode, encode, encodeGently, SaveError };
