const trim = (x: number, d: number) => (d ? x.toFixed(d).replace(/\.?0+$/, '') : x.toFixed(0));
/** $1.45M, $850K, $12.3M, -$3.4B. Two decimals below ten million, where the second one is real money to a small studio. */
export function usd(x: number): string {
  const a = Math.abs(x);
  const s = x < 0 && a >= 0.5 ? '-' : '';
  if (a >= 999.5e6) return `${s}$${trim(a / 1e9, a >= 1e10 ? 1 : 2)}B`;
  if (a >= 999_500) return `${s}$${trim(a / 1e6, a >= 99.95e6 ? 0 : a >= 9.995e6 ? 1 : 2)}M`;
  if (a >= 1000) return `${s}$${Math.round(a / 1000)}K`;
  return `${s}$${Math.round(a)}`;
}

const share = (x: number) => `${Math.round(Math.abs(x) * 100)}%`;
/** Past this many times what it was, a share says nothing and the earlier amount says everything. */
const TIMES = 10;
/** One amount after another in a table: +12%, -40%, or from $120 when it grew out of all proportion. */
export const shift = (now: number, before: number): string => (now >= before * TIMES ? `from ${usd(before)}` : `${now >= before ? '+' : now > before * 0.995 ? '' : '-'}${share(now / before - 1)}`);
/** The same in a sentence: up 12% on the week before. */
export const versus = (now: number, before: number): string => (now >= before * TIMES ? `against ${usd(before)} the week before` : `${now >= before ? 'up' : 'down'} ${share(now / before - 1)} on the week before`);
