/**
 * The house picture: light from a projector, printed the way a newspaper prints a photograph. The dots are worked out once, from the shape of the beam alone,
 * so it is the same picture everywhere and costs one path to draw.
 */
const [W, H, STEP] = [1200, 640, 15];
function dots(): string {
  let d = '';
  // The lamp sits off the top right corner and the light opens toward the lower left.
  const [lx, ly] = [1130, 40];
  for (let row = -1; row * STEP * 0.5 < H + STEP; row++) {
    for (let col = -1; col * STEP < W + STEP; col++) {
      const x = col * STEP + (row % 2 ? STEP / 2 : 0);
      const y = row * STEP * 0.5;
      const [dx, dy] = [lx - x, y - ly];
      const far = Math.hypot(dx, dy) / 1150;
      const a = Math.atan2(dy, dx);
      // Three shafts of different width, brightest near the lamp.
      const shaft = (mid: number, half: number, much: number) => much * Math.max(0, 1 - Math.abs((a - mid) / half) ** 3);
      const light = Math.max(shaft(0.44, 0.13, 1), shaft(0.2, 0.06, 0.62), shaft(0.68, 0.045, 0.5)) * (1.08 - far * 0.86) * (dx > 0 ? 1 : 0);
      const lamp = Math.max(0, 1 - Math.hypot(dx, dy) / 44) * 2;
      const r = Math.min(1, light + lamp) * STEP * 0.42;
      if (r < 0.7) continue;
      const [p, q] = [r.toFixed(1), (r * 2).toFixed(1)];
      d += `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${p} ${p} 0 1 0 ${q} 0a${p} ${p} 0 1 0-${q} 0`;
    }
  }
  return d;
}
const PATH = dots();
export const Halftone = () => (
  <svg className="halftone" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMaxYMin slice" aria-hidden="true"><path d={PATH} fill="currentcolor" /></svg>
);
