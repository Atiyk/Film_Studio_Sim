/**
 * How the votes behind an average are spread. The game keeps the average and the count. This rebuilds a believable
 * spread from them: a bell of moderate opinions, plus the people who only ever give top or bottom marks.
 * The average of the spread is always the score shown beside it.
 */
export function spread(mean: number, lowest: number, highest: number, step: number): { mark: number; share: number }[] {
  const n = Math.round((highest - lowest) / step) + 1;
  const marks = Array.from({ length: n }, (_, i) => lowest + i * step);
  const shape = marks.map((_, i) => {
    const x = i / (n - 1);
    return Math.exp(-(((x - 0.64) / 0.24) ** 2) / 2) + (i === 0 ? 0.12 : i === n - 1 ? 0.22 : 0.02);
  });
  const target = Math.min(highest - step * 0.02, Math.max(lowest + step * 0.02, mean));
  const tilt = (k: number) => {
    const w = shape.map((b, i) => b * Math.exp(k * (i / (n - 1) - 0.5)));
    const all = w.reduce((a, b) => a + b, 0);
    return w.map((x) => x / all);
  };
  const average = (w: number[]) => w.reduce((a, x, i) => a + x * marks[i]!, 0);
  let [lo, hi] = [-60, 60];
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (average(tilt(mid)) < target) lo = mid;
    else hi = mid;
  }
  return tilt((lo + hi) / 2).map((share, i) => ({ mark: marks[i]!, share }));
}
