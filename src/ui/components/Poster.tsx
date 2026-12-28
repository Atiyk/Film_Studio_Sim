import { hashString } from '../../engine/rng';
import type { Film, GameState } from '../../engine/types';

/** Original key art, drawn from a film's genre, theme and identity. The same film always gets the same poster. */
type Pal = [bg: string, mid: string, accent: string, ink: string];
const PALETTES: Record<string, Pal[]> = {
  drama: [['#e9dcc7', '#b8705a', '#2f3c4f', '#24211f'], ['#2c3a45', '#7d9aa3', '#e6b98a', '#f3ebdd'], ['#d9cfc4', '#6d7f7a', '#a3432f', '#1f2523'], ['#4b2f38', '#a85f55', '#efc9a2', '#f8eadb']],
  comedy: [['#f7c948', '#e4572e', '#29335c', '#1d2238'], ['#8fd3c8', '#ff8a5b', '#fff3d6', '#1c3a3a'], ['#f28482', '#f6bd60', '#fdf7e3', '#40243a'], ['#3a86c8', '#ffd166', '#f7f3e8', '#10263d']],
  action: [['#1d1f24', '#d7401f', '#f2a541', '#f5efe3'], ['#c8371b', '#2a1512', '#f4c95d', '#fbeedd'], ['#11253a', '#e86a17', '#f7d08a', '#f4efe6'], ['#e8dcc6', '#2b2b2b', '#c42e1c', '#1b1a18']],
  scifi: [['#0f1b33', '#3f6fb5', '#f2d0a4', '#e9eef7'], ['#1b1033', '#7d4bb0', '#5fd0c5', '#efe9fa'], ['#d8e3e4', '#e4632d', '#17384a', '#13242f'], ['#06262b', '#1f7f7a', '#f3b562', '#e2f1ec']],
  thriller: [['#14181c', '#3d5561', '#d6b24c', '#ece8dd'], ['#d8d2c4', '#202020', '#a4161a', '#1a1a1a'], ['#23282b', '#8a2f2b', '#c9c2ae', '#efe9da'], ['#0c2a2c', '#2f6d62', '#e2d9b8', '#eae4d0']],
  horror: [['#0d0d10', '#7c0f14', '#d9cdb4', '#e9e0cc'], ['#6e0d12', '#1a0506', '#e3c9a1', '#f3e4cb'], ['#1a2417', '#5c7346', '#d9d2a5', '#e6e2c5'], ['#cfc3ad', '#1a1414', '#8d1016', '#170f0f']],
  musical: [['#3b1c6b', '#e5478e', '#ffd166', '#fdf0dd'], ['#fbe3c8', '#e4572e', '#2f4aa8', '#2a1b3d'], ['#0e3b5e', '#f29e4c', '#f7e8d0', '#fbf3e4'], ['#b8245c', '#ffc145', '#fff0e5', '#fff3e6']],
  documentary: [['#e6e2d8', '#7f8b83', '#2d3a34', '#1d2420'], ['#26313a', '#8b9aa3', '#dfb974', '#eef0ee'], ['#cdbb9a', '#6b4e36', '#273a3f', '#231a13'], ['#3f4b3b', '#b7bd9c', '#e9dfc3', '#f1edda']],
};
type Draw = (p: Pal, r: (i: number) => number, id: string) => React.ReactNode;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Compositions on a 200 x 300 sheet. The lower 78 units stay calm for the title. */
const M: Record<string, Draw> = {
  sunset: (p, r) => (
    <>
      <circle cx={60 + r(1) * 80} cy={105 + r(2) * 30} r={48 + r(3) * 18} fill={p[1]} />
      {range(5).map((i) => <rect key={i} x="0" y={128 + i * 17} width="200" height={3 + i * 2.4} fill={p[0]} />)}
      <path d={`M0 ${190 + r(4) * 14} Q60 ${165 + r(5) * 20} 110 195 T200 ${182 + r(6) * 12} V300 H0z`} fill={p[2]} />
    </>
  ),
  figures: (p, r) => {
    const a = 62 + r(1) * 14;
    const b = 128 + r(2) * 14;
    const body = (x: number, h: number, f: string) => <path d={`M${x - 25} 226 q2 -${h * 0.62} 14 -${h * 0.72} h22 q12 ${h * 0.1} 14 ${h * 0.72}z M${x} ${226 - h} a14 16 0 1 0 .1 0z`} fill={f} />;
    return (
      <>
        <rect x="0" y="0" width="200" height="226" fill={p[1]} opacity=".55" />
        <circle cx={r(3) > 0.5 ? 150 : 50} cy="64" r="26" fill={p[2]} />
        {body(a, 116 + r(4) * 20, p[2])}
        {body(b, 104 + r(5) * 26, p[3])}
      </>
    );
  },
  skyline: (p, r) => (
    <>
      <circle cx={140 - r(9) * 90} cy="62" r="24" fill={p[2]} />
      {range(9).map((i) => {
        const h = 60 + r(i + 1) * 105;
        return (
          <g key={i}>
            <rect x={i * 23 - 4} y={226 - h} width="21" height={h} fill={i % 3 === 1 ? p[2] : p[1]} opacity={i % 3 === 1 ? 0.9 : 1} />
            {range(Math.floor(h / 16)).map((k) => (r(i * 7 + k + 3) > 0.45 ? <rect key={k} x={i * 23 + 2 + (k % 2) * 7} y={232 - h + k * 14} width="4" height="6" fill={p[0]} /> : null))}
          </g>
        );
      })}
    </>
  ),
  road: (p, r) => (
    <>
      <rect width="200" height={118 + r(1) * 16} fill={p[1]} />
      <circle cx={60 + r(2) * 80} cy="96" r="27" fill={p[2]} />
      <path d="M0 226V134l40-22 34 24 42-34 46 30 38-18v112z" fill={p[3]} opacity=".32" />
      <path d="M100 134 L190 232 H10z" fill={p[3]} opacity=".88" />
      {range(4).map((i) => <path key={i} d={`M${99 - i} ${146 + i * 22} h${2 + i * 2} l${1 + i} ${10 + i * 3} h-${4 + i * 4}z`} fill={p[2]} />)}
    </>
  ),
  eye: (p, r) => (
    <>
      {range(4).map((i) => <path key={i} d={`M${-20 + i * 6} 120 Q100 ${10 + i * 16} ${220 - i * 6} 120 Q100 ${230 - i * 16} ${-20 + i * 6} 120z`} fill={[p[1], p[0], p[3], p[0]][i]} opacity={i === 2 ? 0.95 : 1} />)}
      <circle cx="100" cy="120" r={33} fill={p[2]} />
      <circle cx="100" cy="120" r={14 + r(1) * 5} fill={p[0]} />
      <circle cx="109" cy="111" r="4.5" fill={p[3]} />
    </>
  ),
  stairs: (p, r) => (
    <>
      <rect x="0" y="0" width="200" height="226" fill={p[1]} opacity=".5" />
      {range(9).map((i) => <path key={i} d={`M${r(1) > 0.5 ? 200 - i * 22 : i * 22} ${226 - i * 21} v-21 h${r(1) > 0.5 ? -200 : 200} v21z`} fill={i % 2 ? p[2] : p[3]} opacity={0.92 - i * 0.06} />)}
      <path d="M94 58 h12 l3 30 h-18z M100 40 a8 9 0 1 0 .1 0z" fill={p[0]} />
    </>
  ),
  rings: (p, r) => (
    <>
      {range(6).map((i) => <circle key={i} cx={100 + (r(1) - 0.5) * 60} cy={110 + (r(2) - 0.5) * 30} r={118 - i * 19} fill={i % 2 ? p[0] : i === 4 ? p[2] : p[1]} />)}
      <circle cx={34 + r(3) * 130} cy={34 + r(4) * 40} r={7 + r(5) * 6} fill={p[2]} />
    </>
  ),
  planet: (p, r) => (
    <>
      {range(26).map((i) => <circle key={i} cx={r(i + 10) * 200} cy={r(i + 40) * 210} r={0.7 + r(i + 70) * 1.3} fill={p[3]} />)}
      <circle cx={70 + r(1) * 60} cy="128" r={56} fill={p[1]} />
      <path d={`M${70 + r(1) * 60} 72 a56 56 0 0 1 0 112 a72 72 0 0 0 0 -112z`} fill={p[0]} opacity=".38" />
      <ellipse cx={70 + r(1) * 60} cy="132" rx="92" ry="15" fill="none" stroke={p[2]} strokeWidth="5" transform={`rotate(${-18 + r(2) * 14} ${70 + r(1) * 60} 132)`} />
    </>
  ),
  house: (p, r) => (
    <>
      <circle cx={r(1) > 0.5 ? 148 : 52} cy="66" r="32" fill={p[1]} />
      <path d="M52 226V134l48-42 48 42v92z" fill={p[3]} opacity=".92" />
      <path d="M44 138 100 86l56 52-5 6-51-46-51 46z" fill={p[1]} />
      <rect x={r(2) > 0.5 ? 70 : 112} y="150" width="18" height="24" fill={p[2]} />
      <path d="M0 226 q50 -22 100 -4 t100 -6 V300 H0z" fill={p[1]} />
    </>
  ),
  hand: (p, r) => (
    <>
      <circle cx="100" cy={70 + r(1) * 14} r="42" fill={p[1]} />
      <path d="M78 226 v-54 l-20 -30 q-4 -8 5 -9 l17 18 v-62 q0 -8 7 -8 t7 8 v44 -56 q0 -8 7 -8 t7 8 v56 -46 q0 -8 7 -8 t7 8 v52 -30 q0 -7 6 -7 t6 7 v52 q0 22 -12 34 v31z" fill={p[2]} />
    </>
  ),
  stripes: (p, r) => (
    <>
      {range(8).map((i) => <path key={i} d={`M${-90 + i * 40} 226 L${10 + i * 40} 0 h20 L${-70 + i * 40} 226z`} fill={i % 2 ? p[1] : p[2]} opacity={i % 2 ? 1 : 0.9} />)}
      <circle cx={70 + r(1) * 60} cy={90 + r(2) * 30} r={34} fill={p[3]} />
    </>
  ),
  bursts: (p, r) => (
    <>
      {range(18).map((i) => <path key={i} d={`M100 128 L${100 + Math.cos((i / 18) * 6.283) * 220} ${128 + Math.sin((i / 18) * 6.283) * 220} L${100 + Math.cos(((i + 0.5) / 18) * 6.283) * 220} ${128 + Math.sin(((i + 0.5) / 18) * 6.283) * 220}z`} fill={p[1]} />)}
      <path d={`M92 226 l-8 -62 -22 -22 6 -8 26 14 h16 l28 -20 6 8 -24 26 -6 64z M102 ${106 + r(1) * 4} a13 15 0 1 0 .1 0z`} fill={p[3]} />
    </>
  ),
  waves: (p, r) => (
    <>
      <circle cx={60 + r(1) * 80} cy="70" r="30" fill={p[2]} />
      {range(6).map((i) => <path key={i} d={`M-10 ${112 + i * 21} q25 ${-16 - r(i) * 8} 50 0 t50 0 50 0 50 0 50 0 V300 H-10z`} fill={i % 2 ? p[2] : p[1]} opacity={1 - i * 0.07} />)}
    </>
  ),
  trees: (p, r) => (
    <>
      <circle cx={100 + (r(20) - 0.5) * 70} cy="84" r="36" fill={p[2]} />
      {range(11).map((i) => {
        const x = i * 20 - 2 + r(i) * 8;
        return <path key={i} d={`M${x} 226 V${26 + r(i + 5) * 70} l${3 + r(i) * 5} -10 v${240}z M${x + 2} ${90 + r(i) * 50} l${r(i + 3) > 0.5 ? 20 : -18} -20 1 3 ${r(i + 3) > 0.5 ? -18 : 17} 22z`} fill={i % 3 ? p[3] : p[1]} opacity={i % 3 ? 0.9 : 1} />;
      })}
      <path d="M94 226 l2 -34 h8 l2 34z M100 178 a6 7 0 1 0 .1 0z" fill={p[2]} />
    </>
  ),
  film: (p, r) => (
    <>
      {range(3).map((c) => (
        <g key={c} transform={`translate(${14 + c * 62} ${-20 + r(c) * 40}) rotate(${(r(c + 4) - 0.5) * 7})`}>
          <rect width="50" height="250" fill={p[3]} opacity=".92" />
          {range(6).map((i) => <rect key={i} x="8" y={8 + i * 40} width="34" height="30" fill={(i + c) % 3 === 0 ? p[2] : p[1]} />)}
        </g>
      ))}
      <rect y="226" width="200" height="80" fill={p[0]} />
    </>
  ),
  portrait: (p, r) => (
    <>
      <rect width="200" height="226" fill={p[1]} opacity=".6" />
      <path d={`M38 226 q4 -50 44 -56 v-22 q-20 -16 -18 -52 q2 -44 40 -44 t38 44 q2 34 -18 50 v24 q40 6 44 56z`} fill={p[3]} opacity=".94" />
      <path d={r(1) > 0.5 ? 'M64 96 q2 -44 40 -44 v98 q-10 2 -22 -2 q-20 -16 -18 -52z' : 'M104 52 q36 0 38 44 q2 34 -18 50 v24 q40 6 44 56 h-64z'} fill={p[2]} />
    </>
  ),
  stage: (p, r) => (
    <>
      <path d={`M${88 + r(1) * 24} -10 L40 204 h120z`} fill={p[2]} opacity=".92" />
      <ellipse cx="100" cy="204" rx="62" ry="13" fill={p[2]} />
      <path d="M0 0h30q8 110 -14 226H0z M200 0h-30q-8 110 14 226H200z" fill={p[1]} />
      <path d="M86 202 l6 -44 -18 -26 5 -4 20 20 h6 l24 -30 5 4 -22 38 6 42z M103 128 a9 10 0 1 0 .1 0z" fill={p[0]} />
    </>
  ),
  key: (p, r) => (
    <g transform={`rotate(${-30 + r(1) * 60} 100 116)`}>
      <path d="M100 34 a30 30 0 0 1 8 59 v78 h18 v11 h-18 v9 h12 v11 h-28 V93 a30 30 0 0 1 8 -59z M100 50 a14 14 0 1 0 .1 0z" fill={p[2]} fillRule="evenodd" />
    </g>
  ),
};
const BY_THEME: Record<string, string[]> = {
  romance: ['figures', 'sunset', 'rings'], friendship: ['figures', 'road'], family: ['house', 'figures'], comingofage: ['road', 'sunset', 'portrait'], marriage: ['figures', 'house', 'key'], workplace: ['stairs', 'skyline'], school: ['stairs', 'figures'], sports: ['bursts', 'stripes'], music: ['stage', 'rings', 'stripes'], dance: ['stage', 'bursts'], medical: ['hand', 'portrait'], legal: ['stairs', 'portrait'], political: ['stage', 'portrait', 'skyline'], crime: ['skyline', 'stairs', 'eye'], mob: ['skyline', 'portrait'], heist: ['key', 'stripes', 'eye'], mystery: ['key', 'eye', 'stairs'], detective: ['eye', 'skyline', 'key'], espionage: ['eye', 'stairs', 'stripes'], revenge: ['portrait', 'bursts', 'hand'], superhero: ['bursts', 'skyline'], space: ['planet', 'rings'], dystopia: ['skyline', 'eye', 'rings'], timetravel: ['rings', 'planet', 'key'], supernatural: ['house', 'trees', 'hand'], fantasy: ['planet', 'trees', 'key'], medieval: ['trees', 'bursts'], western: ['road', 'sunset'], historical: ['portrait', 'house', 'sunset'], mythology: ['hand', 'waves', 'bursts'], war: ['sunset', 'bursts', 'trees'], rebellion: ['hand', 'bursts'], survival: ['waves', 'trees', 'sunset'], adventure: ['road', 'waves', 'planet'], exploration: ['waves', 'planet', 'road'], animals: ['trees', 'waves', 'sunset'], disaster: ['waves', 'skyline', 'bursts'], holiday: ['house', 'figures'], christmas: ['house', 'trees'], summer: ['waves', 'sunset', 'road'], redemption: ['stairs', 'portrait', 'road'], ambition: ['stairs', 'skyline', 'stage'],
};
export function paletteFor(genre: string, id: number): Pal {
  const l = PALETTES[genre] ?? PALETTES.drama!;
  return l[hashString(`p${id}`) % l.length]!;
}
function wrap(title: string, max: number): string[] {
  const out: string[] = [];
  for (const w of title.split(' ')) {
    const last = out[out.length - 1];
    if (last !== undefined && `${last} ${w}`.length <= max) out[out.length - 1] = `${last} ${w}`;
    else out.push(w);
  }
  return out;
}
export interface PosterSubject {
  id: number;
  art?: number;
  title: string;
  genre: string;
  theme: string;
}
export function Poster({ f, width, className = '' }: { f: PosterSubject; width?: number; className?: string }) {
  const seed = f.art ?? f.id;
  const h = hashString(`${seed}:${f.theme}`);
  const r = (i: number) => (hashString(`${h}:${i}`) % 10_000) / 10_000;
  const p = paletteFor(f.genre, seed);
  const list = f.genre === 'documentary' ? ['film', ...(BY_THEME[f.theme] ?? [])] : (BY_THEME[f.theme] ?? ['sunset']);
  const draw = M[list[h % list.length]!]!;
  const serif = ['drama', 'horror', 'documentary', 'musical'].includes(f.genre) && r(90) > 0.25;
  const chars = serif ? 13 : 16;
  let lines = wrap(f.title, chars);
  if (lines.length > 3) lines = wrap(f.title, chars + 8).slice(0, 3);
  const longest = Math.max(...lines.map((l) => l.length));
  const size = Math.min(serif ? 32 : 40, (serif ? 340 : 455) / Math.max(6, longest), 62 / lines.length);
  const top = 262 - ((lines.length - 1) * size * 0.95) / 2 + size * 0.32;
  return (
    <svg className={`poster ${className}`} viewBox="0 0 200 300" width={width} height={width ? width * 1.5 : undefined} role="img" aria-label={`Poster for ${f.title}`} preserveAspectRatio="xMidYMid slice">
      <clipPath id={`c${f.id}`}><rect width="200" height="226" /></clipPath>
      <rect width="200" height="300" fill={p[0]} />
      <g clipPath={`url(#c${f.id})`}>{draw(p, r, String(f.id))}</g>
      <rect y="226" width="200" height="74" fill={p[0]} />
      {lines.map((l, i) => (
        <text key={i} x="100" y={top + i * size * 0.95} textAnchor="middle" fill={p[3]} fontSize={size} className={serif ? 'poster-serif' : 'poster-sans'}>
          {serif ? l : l.toUpperCase()}
        </text>
      ))}
    </svg>
  );
}
export const FilmPoster = ({ f, width }: { f: Film; width?: number }) => <Poster f={f} {...(width ? { width } : {})} />;
export const starsOf = (s: GameState, f: Film) => f.characters.filter((c) => c.actorId !== null && c.importance === 'lead').map((c) => s.talent[c.actorId!]!);
