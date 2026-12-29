import type { ReactNode } from 'react';
import { initialsOf } from '../../engine/gen/world';

/**
 * Studio logos, drawn here for the game. Everything sits on a 48 by 48 tile in the studio's color. `ink` is the
 * main shape, `hi` the studio's second color, `bg` the tile, for cutting one shape out of another.
 */
type Draw = (c: { ink: string; hi: string; bg: string }) => ReactNode;
const line = (d: string, stroke: string, w = 2.6) => <path d={d} fill="none" stroke={stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
const at = (n: number, r: number, i: number, off = 0) => { const a = ((i + off) / n) * Math.PI * 2 - Math.PI / 2; return [24 + Math.cos(a) * r, 24 + Math.sin(a) * r] as const; };

const CINEMA: Record<number, [string, Draw]> = {
  30: ['Filmstrip', ({ ink, hi, bg }) => <g transform="rotate(-12 24 24)"><path d="M13 5h22v38H13z" fill={ink} /><path d="M18 9h12v8H18zM18 31h12v8H18z" fill={bg} /><path d="M18 20h12v8H18z" fill={hi === ink ? bg : hi} />{[8, 14, 20, 26, 32, 38].map((y) => <path key={y} d={`M14.700 ${y}h1.700v2.600h-1.700zM31.600 ${y}h1.700v2.600h-1.700z`} fill={bg} />)}</g>],
  31: ['Reel', ({ ink, hi, bg }) => <><circle cx="24" cy="24" r="16" fill={ink} />{[0, 1, 2, 3, 4].map((i) => { const [x, y] = at(5, 9, i); return <circle key={i} cx={x} cy={y} r="3.700" fill={bg} />; })}<circle cx="24" cy="24" r="2.600" fill={hi === ink ? bg : hi} />{line('M24 40h15', ink, 3)}</>],
  32: ['Aperture', ({ ink, hi }) => <><circle cx="24" cy="24" r="16" fill="none" stroke={ink} strokeWidth="2.600" />{[0, 1, 2, 3, 4, 5].map((i) => { const [x, y] = at(6, 16, i); const [u, v] = at(6, 8, i, 1.500); return <path key={i} d={`M${x} ${y}L${u} ${v}`} stroke={i % 2 ? hi : ink} strokeWidth="2.600" strokeLinecap="round" />; })}</>],
  33: ['Clapperboard', ({ ink, hi, bg }) => <><path d="M9 21h30v19H9z" fill={ink} /><g transform="rotate(-14 9 20)"><path d="M9 12h30v7H9z" fill={hi} />{[13, 21, 29].map((x) => <path key={x} d={`M${x} 12h4l-3 7h-4z`} fill={bg} />)}</g><path d="M14 27h20v2H14zM14 33h12v2H14z" fill={bg} /></>],
  34: ['Projector', ({ ink, hi, bg }) => <><circle cx="16" cy="15" r="6.500" fill={ink} /><circle cx="28" cy="16" r="5" fill={ink} /><circle cx="16" cy="15" r="2" fill={bg} /><circle cx="28" cy="16" r="1.600" fill={bg} /><path d="M9 23h23v14H9z" fill={ink} /><path d="M33 27l8-5v16l-8-5z" fill={hi} /><path d="M14 38h3l-2 4h-3zM25 38h3l2 4h-3z" fill={ink} /></>],
  35: ['Marquee', ({ ink, hi, bg }) => <><path d="M8 18h32v14H8z" fill={ink} /><path d="M14 10h20l4 7H10z" fill={hi} /><path d="M13 23h22v1.800H13zM16 27h16v1.800H16z" fill={bg} />{[10, 16, 22, 28, 34].map((x) => <circle key={x} cx={x + 2} cy="37" r="1.700" fill={hi} />)}</>],
  36: ['Spotlight', ({ ink, hi }) => <><path d="M18 17L6 42h30L27 13z" fill={hi} opacity="0.450" /><path d="M17 8l13-2 3 9-14 5z" fill={ink} /><path d="M17 8l-4 4 4 9 3-1z" fill={ink} />{line('M30 6l6-1M36 5v6', ink, 2.400)}<ellipse cx="21" cy="41" rx="14" ry="2.600" fill={ink} /></>],
  37: ['Camera', ({ ink, hi, bg }) => <><path d="M7 19h23v17H7z" fill={ink} /><path d="M32 25l9-5v15l-9-5z" fill={hi} /><circle cx="13" cy="13" r="5" fill={ink} /><circle cx="24" cy="13" r="5" fill={ink} /><circle cx="13" cy="13" r="1.700" fill={bg} /><circle cx="24" cy="13" r="1.700" fill={bg} /><circle cx="18.500" cy="27.500" r="4" fill={bg} /></>],
  38: ['Ticket', ({ ink, hi, bg }) => <g transform="rotate(-18 24 24)"><path d="M7 15h34v6a3 3 0 0 0 0 6v6H7v-6a3 3 0 0 0 0-6z" fill={ink} /><path d="M30 16v3M30 21.500v3M30 27v3" stroke={bg} strokeWidth="2" /><path d="M18.500 18.500l1.700 3.500 3.800.5-2.800 2.700.7 3.800-3.400-1.800-3.400 1.800.7-3.800-2.800-2.700 3.800-.5z" fill={hi === ink ? bg : hi} /></g>],
};
const CLASSIC: Record<number, [string, Draw]> = {
  40: ['Mountain', ({ ink, hi, bg }) => <><path d="M4 38L19 13l9 14 4-6 12 17z" fill={ink} /><path d="M19 13l-5 8.500 3.500-1.500 2 3 2.500-2.500 1.500 1z" fill={hi === ink ? bg : hi} /></>],
  41: ['Sunrise', ({ ink, hi }) => <><path d="M12 31a12 12 0 0 1 24 0z" fill={hi} />{[-60, -30, 0, 30, 60].map((a) => <path key={a} d="M24 8v6" stroke={ink} strokeWidth="2.600" strokeLinecap="round" transform={`rotate(${a} 24 31)`} />)}{line('M6 33h36M12 38h24', ink)}</>],
  42: ['Lighthouse', ({ ink, hi, bg }) => <><path d="M20 17h8l3 24H17z" fill={ink} /><path d="M19 11h10v5H19zM20 10l4-4 4 4z" fill={ink} /><path d="M18 13L4 8v10zM30 13l14-5v10z" fill={hi} opacity="0.800" /><path d="M19 24h10l.5 4h-11zM18 33h12l.5 4h-13z" fill={bg} /></>],
  43: ['Star', ({ ink, hi }) => <><path d="M24 7l5 11 12 1.300-9 8.100 2.600 11.800L24 33l-10.600 6.200L16 27.400l-9-8.100L19 18z" fill={ink} /><path d="M24 7v26l-10.600 6.200L16 27.400l-9-8.100L19 18z" fill={hi} opacity="0.550" /></>],
  44: ['Moon', ({ ink, hi }) => <><path d="M29 8a16.500 16.500 0 1 0 10 25A14 14 0 0 1 29 8z" fill={ink} /><path d="M36 13l1.300 3 3.200.3-2.400 2.200.7 3.200-2.800-1.700-2.800 1.700.7-3.200-2.400-2.200 3.200-.3z" fill={hi} /></>],
  45: ['Ocean', ({ ink, hi }) => <><circle cx="24" cy="17" r="8" fill={hi} />{line('M5 28c4-4 8-4 12 0s8 4 12 0 8-4 14 0', ink, 3)}{line('M5 35c4-4 8-4 12 0s8 4 12 0 8-4 14 0', ink, 3)}</>],
  46: ['Compass', ({ ink, hi }) => <><circle cx="24" cy="24" r="16" fill="none" stroke={ink} strokeWidth="2.600" /><path d="M31 15l-4 12-5-5z" fill={hi} /><path d="M17 33l4-12 5 5z" fill={ink} />{line('M24 5v4M24 39v4M5 24h4M39 24h4', ink)}</>],
  47: ['Crown', ({ ink, hi }) => <><path d="M8 34L6 15l10 8 8-13 8 13 10-8-2 19z" fill={ink} /><path d="M8 37h32v4H8z" fill={hi} /></>],
  48: ['Forest', ({ ink, hi }) => <><path d="M15 11l8 13h-4l6 10H5l6-10H7z" fill={ink} /><path d="M33 8l8 14h-4l6 12H26l-3-5 3-7h-1z" fill={hi} /><path d="M13.500 34h3v6h-3zM32 34h3v6h-3z" fill={ink} /></>],
  49: ['Arch', ({ ink, hi, bg }) => <><path d="M8 41V22a16 16 0 0 1 32 0v19z" fill={ink} /><path d="M14 41V22a10 10 0 0 1 20 0v19z" fill={bg} /><path d="M18 41V23a6 6 0 0 1 12 0v18z" fill={hi} /></>],
};
const ABSTRACT: Record<number, [string, Draw]> = {
  50: ['Prism', ({ ink, hi }) => <><path d="M24 7l16 28H24z" fill={ink} /><path d="M24 7L8 35h16z" fill={hi} opacity="0.700" /></>],
  51: ['Orbit', ({ ink, hi }) => <><circle cx="24" cy="24" r="6.500" fill={ink} /><ellipse cx="24" cy="24" rx="18" ry="7.500" fill="none" stroke={ink} strokeWidth="2.400" transform="rotate(-28 24 24)" /><circle cx="38.500" cy="14.500" r="3.600" fill={hi} /></>],
  52: ['Wave', ({ ink, hi }) => <>{line('M6 18c6-9 12-9 18 0s12 9 18 0', ink, 4)}{line('M6 31c6-9 12-9 18 0s12 9 18 0', hi, 4)}</>],
  53: ['Horizon', ({ ink, hi }) => <><path d="M9 23a15 15 0 0 1 30 0z" fill={hi} /><path d="M7 26h34v3H7zM11 32h26v3H11zM16 38h16v3H16z" fill={ink} /></>],
  54: ['Single line', ({ ink, hi }) => <><path d="M22.500 8h3v32h-3z" fill={ink} /><circle cx="33" cy="33" r="3.500" fill={hi} /></>],
  0: ['Peak', ({ ink }) => <path d="M10 34 24 12l14 22z" fill={ink} />],
  1: ['Ring', ({ ink }) => <circle cx="24" cy="24" r="11" fill="none" stroke={ink} strokeWidth="5" />],
  2: ['Bars', ({ ink }) => <path d="M12 13h24v5H12zM12 21.500h24v5H12zM12 30h24v5H12z" fill={ink} />],
  3: ['Diamond', ({ ink }) => <path d="M24 11 37 24 24 37 11 24z" fill={ink} />],
  4: ['Blocks', ({ ink }) => <path d="M12 12h10v24H12zM26 22h10v14H26z" fill={ink} />],
  5: ['Doorway', ({ ink }) => <path d="M12 36V19a12 12 0 0 1 24 0v17h-8V19a4 4 0 0 0-8 0v17z" fill={ink} />],
  6: ['Half disc', ({ ink }) => <path d="M24 10a14 14 0 1 0 0 28V10z" fill={ink} />],
  7: ['Corner', ({ ink }) => <path d="M12 12h24L12 36z" fill={ink} />],
  8: ['Pinwheel', ({ ink }) => <path d="M20.500 11h7v9.500H37v7h-9.500V37h-7v-9.500H11v-7h9.500z" fill={ink} />],
  9: ['Dome', ({ ink }) => <path d="M11 29c0-7.200 5.800-13 13-13s13 5.800 13 13zM22.500 9h3v5h-3zM11 31.500h26V36H11z" fill={ink} />],
};
/** Lettered logos: the style, and how the letters sit. */
const LETTERS: Record<number, string> = { 20: 'Bold letters', 21: 'Ringed letters', 22: 'Classic letters', 23: 'Split letters', 24: 'Name in full' };

export interface LogoGroup {
  id: string;
  label: string;
  marks: { id: number; label: string }[];
}
const list = (x: Record<number, [string, Draw]>, order = Object.keys(x).map(Number)) => order.map((id) => ({ id, label: x[id]![0] }));
export const LOGO_GROUPS: LogoGroup[] = [
  { id: 'letters', label: 'Letters', marks: Object.entries(LETTERS).map(([id, label]) => ({ id: Number(id), label })) },
  { id: 'cinema', label: 'Cinema', marks: list(CINEMA) },
  { id: 'classic', label: 'Classic', marks: list(CLASSIC) },
  { id: 'abstract', label: 'Abstract', marks: list(ABSTRACT, [50, 51, 52, 53, 54, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) },
];
export const isLettered = (mark: number) => LETTERS[mark] !== undefined;
const lum = (hex: string) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!; };
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
/** Cream on a dark tile, near-black on a pale one, so any color the player picks stays readable. */
const inkOn = (bg: string) => (contrast(bg, '#f6f4ee') >= contrast(bg, '#1c1b1f') ? '#f6f4ee' : '#1c1b1f');

/** Breaks a name over at most three lines of similar length. */
function lines(name: string): string[] {
  const words = name.toUpperCase().replace(/\b(PICTURES|FILMS|FILM|COMPANY|STUDIOS?)\b/g, '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= 3) return words.length ? words : [name.toUpperCase()];
  const out = ['', '', ''];
  const each = words.join(' ').length / 3;
  let i = 0;
  for (const w of words) {
    if (out[i] && out[i]!.length + w.length > each * 1.25 && i < 2) i++;
    out[i] = `${out[i]} ${w}`.trim();
  }
  return out.filter(Boolean);
}
function Letters({ mark, text, name, ink, hi }: { mark: number; text: string; name: string; ink: string; hi: string; bg: string }) {
  const n = Math.max(1, text.length);
  const mid = { textAnchor: 'middle' as const, fill: ink };
  if (mark === 24) {
    const rows = lines(name);
    const size = Math.min(17, 38 / rows.length);
    return <>{rows.map((r, i) => <text key={i} {...mid} className="logo-sans" x="24" y={24 + (i - (rows.length - 1) / 2) * size * 0.92 + size * 0.35} fontSize={size} {...(r.length * size * 0.36 > 40 ? { textLength: 40, lengthAdjust: 'spacingAndGlyphs' as const } : {})}>{r}</text>)}<path d="M8 43h32" stroke={hi} strokeWidth="1.800" /></>;
  }
  if (mark === 21) return <><circle cx="24" cy="24" r="17.500" fill="none" stroke={hi} strokeWidth="2.200" /><text {...mid} className="logo-sans" x="24" y={24 + [24, 21, 17, 14][n - 1]! * 0.35} fontSize={[24, 21, 17, 14][n - 1]}>{text}</text></>;
  if (mark === 22) return <><text {...mid} className="logo-serif" x="24" y={24 + [30, 22, 16, 13][n - 1]! * 0.35} fontSize={[30, 22, 16, 13][n - 1]}>{text}</text><path d="M12 39.500h24M12 8.500h24" stroke={hi} strokeWidth="1.600" /></>;
  if (mark === 23) return <><path d="M10 0h38L0 48V10A10 10 0 0 1 10 0z" fill={hi} /><text x="13" y="24" className="logo-sans" textAnchor="middle" fontSize="23" fill={inkOn(hi)}>{text[0]}</text><text x="34" y="42" className="logo-sans" textAnchor="middle" fontSize={n > 2 ? 15 : 23} fill={ink}>{n > 1 ? text.slice(1) : name.trim().split(/\s+/).at(-1)?.[0]?.toUpperCase()}</text></>;
  return <text {...mid} className="logo-sans" x="24" y={24 + [40, 32, 24, 19][n - 1]! * 0.35} fontSize={[40, 32, 24, 19][n - 1]}>{text}</text>;
}
export interface LogoLook {
  mark: number;
  color: string;
  accent?: string;
  initials?: string;
  name?: string;
}
export function StudioMark({ mark, color, accent = '#ffffff', initials, name = '', size = 28, title }: LogoLook & { size?: number; title?: string }) {
  const ink = inkOn(color);
  // A second color too close to the tile would vanish, so the main ink stands in for it.
  const hi = contrast(accent, color) < 1.6 ? ink : accent;
  const draw = CINEMA[mark] ?? CLASSIC[mark] ?? ABSTRACT[mark] ?? ABSTRACT[((mark % 10) + 10) % 10]!;
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 48 48" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <rect width="48" height="48" rx="10" fill={color} />
      {isLettered(mark) ? <Letters mark={mark} text={(initials || initialsOf(name)).slice(0, 4)} name={name || 'Studio'} ink={ink} hi={hi} bg={color} /> : draw[1]({ ink, hi, bg: color })}
    </svg>
  );
}
