import { COUNTRIES, COUNTRIES_BY_REGION, type CountryDef } from '../config/countries';
import type { Film } from '../types';

/** A country's part of its region for this film: its size, tilted by local taste. Parts add up to one. */
export function countrySplit(f: Pick<Film, 'genre' | 'genre2' | 'theme' | 'theme2'>, region: number): { c: CountryDef; share: number }[] {
  const list = COUNTRIES_BY_REGION[region]!.map((c) => ({ c, w: c.share * (c.lean[f.genre] ?? 1) * (c.lean[f.theme] ?? 1) * Math.sqrt(((f.genre2 && c.lean[f.genre2]) || 1) * ((f.theme2 && c.lean[f.theme2]) || 1)) }));
  const t = list.reduce((a, x) => a + x.w, 0);
  return list.map((x) => ({ c: x.c, share: x.w / t }));
}
/** Splits regional totals into countries. The last country takes the rounding, so the sum always matches. */
export function byCountry(f: Pick<Film, 'genre' | 'genre2' | 'theme' | 'theme2'>, regional: readonly number[]): { id: string; name: string; region: number; value: number }[] {
  const out: Record<string, number> = {};
  regional.forEach((total, r) => {
    let left = Math.round(total);
    const parts = countrySplit(f, r);
    parts.forEach((p, i) => {
      const x = i === parts.length - 1 ? left : Math.min(left, Math.round(total * p.share));
      out[p.c.id] = x;
      left -= x;
    });
  });
  return COUNTRIES.map((c) => ({ id: c.id, name: c.name, region: c.region, value: out[c.id] ?? 0 }));
}
