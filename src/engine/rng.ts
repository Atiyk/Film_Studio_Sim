/**
 * Seeded randomness. Every random draw in the engine goes through a named stream whose four-word
 * state lives inside GameState, so a save restores the exact continuation of every sequence.
 *
 * Streams are separate so that, say, one more negotiation by the player does not reshuffle the
 * whole market's future.
 */
export type RngState = [number, number, number, number];

export const STREAMS = ['world', 'talent', 'negotiation', 'production', 'reception', 'market', 'ai', 'offers', 'names'] as const;
export type StreamName = (typeof STREAMS)[number];

export function hashString(text: string): number {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export function seedState(seed: string): RngState {
  const s: RngState = [hashString(seed + '|a'), hashString(seed + '|b'), hashString(seed + '|c'), 1];
  const rng = new Rng(s);
  for (let i = 0; i < 16; i++) rng.next();
  return s;
}

export function makeStreams(seed: string): Record<StreamName, RngState> {
  const out = {} as Record<StreamName, RngState>;
  for (const name of STREAMS) out[name] = seedState(`${seed}/${name}`);
  return out;
}

/** sfc32 over a state array that it mutates in place. */
export class Rng {
  constructor(private s: RngState) {}

  next(): number {
    const s = this.s;
    const t = (((s[0] + s[1]) | 0) + s[3]) | 0;
    s[3] = (s[3] + 1) | 0;
    s[0] = s[1] ^ (s[1] >>> 9);
    s[1] = (s[2] + (s[2] << 3)) | 0;
    s[2] = (s[2] << 21) | (s[2] >>> 11);
    s[2] = (s[2] + t) | 0;
    return (t >>> 0) / 4294967296;
  }
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }
  /** Inclusive on both ends. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  normal(mean = 0, sd = 1): number {
    const u = Math.max(this.next(), 1e-12);
    const v = this.next();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  /** Normal draw that is re-centred by clamping, for bounded shocks. */
  bounded(mean: number, sd: number, min: number, max: number): number {
    return clamp(this.normal(mean, sd), min, max);
  }
  pick<T>(items: readonly T[]): T {
    return items[Math.min(items.length - 1, Math.floor(this.next() * items.length))]!;
  }
  weighted<T>(items: readonly T[], weight: (item: T, index: number) => number): T {
    let total = 0;
    const w = items.map((it, i) => {
      const x = Math.max(0, weight(it, i));
      total += x;
      return x;
    });
    if (total <= 0) return this.pick(items);
    let roll = this.next() * total;
    for (let i = 0; i < items.length; i++) {
      roll -= w[i]!;
      if (roll < 0) return items[i]!;
    }
    return items[items.length - 1]!;
  }
  shuffle<T>(items: readonly T[]): T[] {
    const a = items.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [a[i], a[j]] = [a[j]!, a[i]!];
    }
    return a;
  }
  sample<T>(items: readonly T[], n: number): T[] {
    return this.shuffle(items).slice(0, n);
  }
}

/** Stateless noise in [0,1): the same inputs always give the same value. Used for fixed facts such as pair chemistry. */
export function noise01(seed: number, a: number, b = 0, c = 0): number {
  let h = seed ^ 0x9e3779b9;
  h = Math.imul(h ^ a, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h ^ b, 0xc2b2ae35);
  h ^= h >>> 16;
  h = Math.imul(h ^ c, 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** Stateless standard normal from noise01. */
export function noiseN(seed: number, a: number, b = 0, c = 0): number {
  const u = Math.max(noise01(seed, a, b, c), 1e-9);
  const v = noise01(seed ^ 0x5bd1e995, b, c, a);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function clamp(x: number, min: number, max: number): number {
  return x < min ? min : x > max ? max : x;
}
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
export function logistic(x: number): number {
  return 1 / (1 + Math.exp(-x));
}
