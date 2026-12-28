/** Save slots in IndexedDB. Every write keeps the slot's previous contents, so a bad write never costs a career. */
import { calendarYear, player } from '../engine/core';
import type { GameState } from '../engine/types';
import { decode, encode } from './codec';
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
  return { ...slot, studio: st.name, color: st.color, mark: st.mark, seed: s.seed, difficulty: s.difficulty, year: calendarYear(s), week: s.week, cash: st.cash, films: Object.values(s.films).filter((f) => f.studioId === s.playerId && f.stage !== 'abandoned').length, over: s.gameOver !== null, savedAt: Date.now(), bytes };
}
export async function writeSave(s: GameState, slot: Pick<SlotMeta, 'id' | 'career' | 'kind' | 'label'>): Promise<SlotMeta> {
  const packed = encode(s);
  const meta = describe(s, slot, 0);
  const bytes = await packed;
  meta.bytes = bytes.length;
  const db = await open();
  const t = db.transaction(['meta', 'data'], 'readwrite');
  const data = t.objectStore('data');
  // One transaction: either the old copy moves aside and the new one lands, or nothing changes.
  const old = data.get(slot.id);
  old.onsuccess = () => {
    if (old.result) data.put(old.result, `${slot.id}:previous`);
    data.put(bytes, slot.id);
    t.objectStore('meta').put(meta);
  };
  await done(t);
  return meta;
}
/** Loads a slot. When its newest copy is damaged, falls back to the one before it and says so. */
export async function readSave(id: string): Promise<{ state: GameState; recovered: boolean }> {
  const db = await open();
  const get = (key: string) => ask(db.transaction('data').objectStore('data').get(key) as IDBRequest<Uint8Array | undefined>);
  const bytes = await get(id);
  try {
    if (!bytes) throw new SaveError('This save no longer exists.');
    return { state: await decode(bytes), recovered: false };
  } catch (e) {
    const before = await get(`${id}:previous`);
    if (before) return { state: await decode(before), recovered: true };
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
export { decode, encode, SaveError };
