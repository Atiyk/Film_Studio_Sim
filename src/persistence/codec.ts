/**
 * Save format: 4 magic bytes, CRC-32 of the payload, then the deflated JSON state.
 * The same bytes are stored in the browser and written to exported files.
 */
import { deflate, inflate, strFromU8, strToU8 } from 'fflate';
import type { GameState } from '../engine/types';
import { migrate, SaveError } from './migrations';

const MAGIC = [0x41, 0x54, 0x4c, 0x32]; // ATL2
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = TABLE[(c ^ data[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** The state is serialised before the first await, so the game may move on while compression runs. */
export const encode = (s: GameState): Promise<Uint8Array> => pack(strToU8(JSON.stringify(s)));

/** Entries of one table written between two pauses. */
const PIECE = 40;
/**
 * The same bytes as `encode`, worked out a little at a time so that a long career never freezes the page. `pause` hands the page back between
 * pieces. A save must be one moment of the game, so as soon as `moved` says that the state has changed this gives up and returns null.
 */
export async function encodeGently(s: GameState, moved: () => boolean, pause: () => Promise<void>): Promise<Uint8Array | null> {
  const parts: Uint8Array[] = [];
  let size = 0;
  const write = (text: string) => {
    const bytes = strToU8(text);
    parts.push(bytes);
    size += bytes.length;
  };
  let first = true;
  for (const [key, value] of Object.entries(s)) {
    if (value === undefined) continue;
    const head = `${first ? '{' : ','}${JSON.stringify(key)}:`;
    first = false;
    const table = value !== null && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value as Record<string, unknown>) : [];
    if (table.length <= PIECE) {
      write(head + JSON.stringify(value));
      await pause();
      if (moved()) return null;
      continue;
    }
    for (let i = 0; i < table.length; i += PIECE) {
      write(`${i ? ',' : `${head}{`}${JSON.stringify(Object.fromEntries(table.slice(i, i + PIECE))).slice(1, -1)}`);
      await pause();
      if (moved()) return null;
    }
    write('}');
  }
  write('}');
  const json = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    json.set(p, at);
    at += p.length;
  }
  return pack(json);
}
function pack(json: Uint8Array): Promise<Uint8Array> {
  return new Promise((resolve, reject) =>
    deflate(json, { level: 4, consume: true }, (err, packed) => {
      if (err) return reject(err);
      const out = new Uint8Array(packed.length + 8);
      out.set(MAGIC);
      new DataView(out.buffer).setUint32(4, crc32(packed));
      out.set(packed, 8);
      resolve(out);
    }),
  );
}
export const decode = async (bytes: Uint8Array): Promise<GameState> => (await unpack(bytes)).state;
/** `from`: the schema the save was written with. */
export async function unpack(bytes: Uint8Array): Promise<{ state: GameState; from: number }> {
  if (bytes.length < 9 || MAGIC.some((m, i) => bytes[i] !== m)) throw new SaveError('This file does not contain a saved game.');
  const body = bytes.slice(8);
  if (new DataView(bytes.buffer, bytes.byteOffset).getUint32(4) !== crc32(body)) throw new SaveError('This save is damaged: its contents do not match its checksum.');
  const json = await new Promise<Uint8Array>((resolve, reject) => inflate(body, (err, d) => (err ? reject(new SaveError('This save is damaged and cannot be unpacked.')) : resolve(d))));
  let raw: unknown;
  try {
    raw = JSON.parse(strFromU8(json));
  } catch {
    throw new SaveError('This save is damaged and cannot be read.');
  }
  const from = Number((raw as { schema?: unknown } | null)?.schema ?? 0);
  return { state: migrate(raw), from };
}
