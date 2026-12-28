import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

export interface Series {
  name: string;
  color: string;
  points: (number | null)[];
}
/** Charts are drawn at the size they appear, so labels stay readable on a phone. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => el.clientWidth && setWidth(el.clientWidth);
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, width] as const;
}
function ticks(max: number, min = 0): number[] {
  const span = max - min || 1;
  const raw = span / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((x) => x >= raw)!;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max * 1.001; v += step) out.push(v);
  return out;
}
/** Lines share one axis. Hovering or touching reads every series at that point. */
export function LineChart({ series, labels, show, height = 190, floor = 0, label, base }: { series: Series[]; labels: string[]; show: (v: number) => string; height?: number; floor?: number; label: string; base?: number }) {
  const [at, setAt] = useState<number | null>(null);
  const [box, W] = useWidth();
  const n = labels.length;
  const all = series.flatMap((s) => s.points.filter((p): p is number => p !== null));
  const top = Math.max(...all, floor + 1e-9);
  const min = Math.min(floor, ...all);
  const tk = ticks(top, min);
  const hi = Math.max(top, tk[tk.length - 1] ?? top);
  const [l, r, t, b] = [44, 10, 10, 22];
  const x = (i: number) => l + (n > 1 ? (i / (n - 1)) * (W - l - r) : (W - l - r) / 2);
  const y = (v: number) => t + (1 - (v - min) / (hi - min || 1)) * (height - t - b);
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    setAt(Math.max(0, Math.min(n - 1, Math.round(((px - l) / (W - l - r)) * (n - 1)))));
  };
  const every = Math.max(1, Math.ceil(n / Math.max(1, Math.floor((W - l) / Math.max(48, 22 + 6.4 * Math.max(...labels.map((s) => s.length)))))));
  return (
    <figure className="stack s8">
      <div className="chart" ref={box}>
        <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} style={{ touchAction: 'pan-y' }}>
          {tk.map((v) => (
            <g key={v}>
              <line x1={l} x2={W - r} y1={y(v)} y2={y(v)} stroke={v === base ? 'var(--line-strong)' : 'var(--line)'} />
              <text x={l - 7} y={y(v) + 4} textAnchor="end">{show(v)}</text>
            </g>
          ))}
          {labels.map((s, i) => (i % every === 0 && (i === n - 1 || i + every < n) ? <text key={i} x={x(i)} y={height - 5} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}>{s}</text> : null))}
          {at !== null && <line x1={x(at)} x2={x(at)} y1={t} y2={height - b} stroke="var(--line-strong)" />}
          {series.map((s) => {
            let d = '';
            s.points.forEach((p, i) => p !== null && (d += `${d && s.points[i - 1] !== null ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p).toFixed(1)}`));
            return <path key={s.name} d={d} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />;
          })}
          {(at !== null || n === 1) && series.map((s) => { const i = at ?? 0; const p = s.points[i]; return p === null || p === undefined ? null : <circle key={s.name} cx={x(i)} cy={y(p)} r="4.5" fill={s.color} stroke="var(--surface)" strokeWidth="2" />; })}
        </svg>
        {at !== null && (
          <div className="tip" style={{ left: `clamp(80px, ${(x(at) / W) * 100}%, calc(100% - 80px))`, top: 20 }}>
            <b>{labels[at]}</b>
            {series.map((s) => s.points[at] !== null && <div key={s.name} className="row s6"><i style={{ width: 8, height: 8, borderRadius: 2, background: s.color }} />{series.length > 1 && `${s.name} `}{show(s.points[at]!)}</div>)}
          </div>
        )}
      </div>
      {series.length > 1 && <Legend items={series} />}
    </figure>
  );
}
export const Legend = ({ items, square }: { items: { name: string; color: string }[]; square?: boolean }) => (
  <figcaption className="legend">{items.map((s) => <span key={s.name}><i className={square ? 'sq' : undefined} style={{ background: s.color }} />{s.name}</span>)}</figcaption>
);
/** Stacked columns with a table underneath the picture for exact values. */
export function Columns({ series, labels, show, height = 190, label }: { series: Series[]; labels: string[]; show: (v: number) => string; height?: number; label: string }) {
  const [at, setAt] = useState<number | null>(null);
  const [box, W] = useWidth();
  const n = labels.length;
  const totals = labels.map((_, i) => series.reduce((a, s) => a + (s.points[i] ?? 0), 0));
  const tk = ticks(Math.max(...totals, 1));
  const hi = Math.max(...totals, tk[tk.length - 1] ?? 1);
  const [l, t, b] = [44, 10, 22];
  const slot = (W - l) / n;
  const bw = Math.min(24, slot * 0.66);
  const y = (v: number) => (v / hi) * (height - t - b);
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(W / 50))));
  return (
    <figure className="stack s8">
      <div className="chart" ref={box}>
        <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label} onPointerLeave={() => setAt(null)}>
          {tk.map((v) => (
            <g key={v}>
              <line x1={l} x2={W} y1={height - b - y(v)} y2={height - b - y(v)} stroke="var(--line)" />
              <text x={l - 7} y={height - b - y(v) + 4} textAnchor="end">{show(v)}</text>
            </g>
          ))}
          {labels.map((name, i) => {
            const cxm = l + slot * (i + 0.5);
            let base = height - b;
            const last = series.reduce((k, s, j) => ((s.points[i] ?? 0) > 0 ? j : k), -1);
            return (
              <g key={i} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}>
                <rect x={l + slot * i} y={t} width={slot} height={height - t - b} fill={at === i ? 'var(--sunken)' : 'transparent'} />
                {series.map((s, j) => {
                  const h = y(s.points[i] ?? 0);
                  if (h <= 0) return null;
                  const gap = j > 0 && base < height - b ? 2 : 0;
                  base -= h;
                  const hh = Math.max(0.6, h - gap);
                  const rr = j === last ? Math.min(4, bw / 2, hh) : 0;
                  return <path key={s.name} fill={s.color} d={`M${cxm - bw / 2} ${base + hh}V${base + rr}q0 ${-rr} ${rr} ${-rr}h${bw - rr * 2}q${rr} 0 ${rr} ${rr}V${base + hh}z`} />;
                })}
                {i % every === 0 && <text x={cxm} y={height - 5} textAnchor="middle">{name}</text>}
              </g>
            );
          })}
          <line x1={l} x2={W} y1={height - b} y2={height - b} stroke="var(--line-strong)" />
        </svg>
        {at !== null && at < n && (
          <div className="tip" style={{ left: `clamp(80px, ${((l + slot * (at + 0.5)) / W) * 100}%, calc(100% - 80px))`, top: 24 }}>
            <b>{labels[at]}: {show(totals[at]!)}</b>
            {series.length > 1 && series.map((s) => <div key={s.name} className="row s6"><i style={{ width: 8, height: 8, borderRadius: 2, background: s.color }} />{s.name} {show(s.points[at] ?? 0)}</div>)}
          </div>
        )}
      </div>
      {series.length > 1 && <Legend items={series} square />}
    </figure>
  );
}
/** Labelled horizontal bars. Values are printed, so nothing depends on hovering. */
export function Bars({ items, show, max, color = 'var(--c0)' }: { items: { label: ReactNode; value: number; key: string | number; title?: string; color?: string }[]; show: (v: number) => string; max?: number; color?: string }) {
  const hi = max ?? Math.max(...items.map((i) => i.value), 1e-9);
  return (
    <div className="hbars">
      {items.map((i) => (
        <div key={i.key} title={i.title}>
          <span className="clip">{i.label}</span>
          <span className="track"><i style={{ width: `${Math.max(0, Math.min(1, i.value / hi)) * 100}%`, background: i.color ?? color }} /></span>
          <b>{show(i.value)}</b>
        </div>
      ))}
    </div>
  );
}
