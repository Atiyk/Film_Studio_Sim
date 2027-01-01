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
  lamp: (p, r) => (
    <>
      <path d={`M100 74 L${210} ${30 + r(1) * 20} V${104 + r(1) * 20}z M100 74 L-10 ${44 + r(2) * 20} V${96 + r(2) * 20}z`} fill={p[2]} opacity=".55" />
      <path d="M84 92 h32 l12 134 h-56z" fill={p[3]} />
      <path d="M81 124 l38 0 3 26 -44 0z M75 176 h50 l3 26 h-56z" fill={p[1]} />
      <path d="M78 84 h44 v9 h-44z M84 58 h32 v26 h-32z M80 58 q20 -30 40 0z" fill={p[3]} />
      <rect x="90" y="62" width="20" height="20" fill={p[2]} />
      <path d="M0 226 q50 -26 100 -16 t100 4 V300 H0z" fill={p[1]} />
    </>
  ),
  boat: (p, r) => (
    <>
      <circle cx={r(1) > 0.5 ? 150 : 48} cy="58" r="26" fill={p[2]} />
      <path d="M36 150 h128 q-8 40 -34 44 h-62 q-26 -4 -32 -44z" fill={p[3]} />
      <path d="M98 44 v98 h-52z" fill={p[1]} />
      <path d="M104 62 v80 h42z" fill={p[2]} />
      <rect x="99" y="40" width="4" height="112" fill={p[3]} />
      {range(3).map((i) => <path key={i} d={`M-10 ${182 + i * 17} q25 -12 50 0 t50 0 50 0 50 0 50 0 V300 H-10z`} fill={i % 2 ? p[0] : p[1]} />)}
    </>
  ),
  train: (p, r) => (
    <>
      <circle cx={100} cy={r(1) * 20 + 60} r="44" fill={p[1]} />
      <path d="M58 82 q0 -26 42 -26 t42 26 v96 h-84z" fill={p[3]} />
      <path d="M68 86 h28 v30 h-28z M104 86 h28 v30 h-28z" fill={p[0]} />
      <path d="M58 128 h84 v10 h-84z" fill={p[1]} />
      <circle cx="78" cy="156" r="8" fill={p[2]} />
      <circle cx="122" cy="156" r="8" fill={p[2]} />
      <path d="M52 178 h96 l8 14 h-112z" fill={p[1]} />
      <path d="M74 192 L40 226 h14 L84 192z M126 192 L160 226 h-14 L116 192z" fill={p[3]} />
      <path d="M62 204 h76 v5 h-76z M50 216 h100 v6 h-100z" fill={p[3]} />
    </>
  ),
  letter: (p, r) => (
    <g transform={`rotate(${-12 + r(1) * 24} 100 118)`}>
      <rect x="30" y="70" width="140" height="94" fill={p[3]} />
      <path d="M30 70 L100 126 170 70 v8 L100 136 30 78z" fill={p[0]} />
      <path d="M30 164 L82 118 M170 164 L118 118" stroke={p[0]} strokeWidth="3" />
      <circle cx="100" cy="128" r="14" fill={p[2]} />
      <rect x="20" y="180" width={90 + r(2) * 50} height="5" fill={p[1]} />
      <rect x="20" y="193" width={60 + r(3) * 40} height="5" fill={p[1]} />
    </g>
  ),
  clock: (p, r) => (
    <>
      <circle cx="100" cy="114" r="82" fill={p[1]} />
      <circle cx="100" cy="114" r="68" fill={p[3]} />
      {range(12).map((i) => <rect key={i} x="98" y="52" width="4" height={i % 3 ? 7 : 14} fill={p[0]} transform={`rotate(${i * 30} 100 114)`} />)}
      <rect x="96.5" y="76" width="7" height="42" fill={p[0]} transform={`rotate(${r(1) * 360} 100 114)`} />
      <rect x="98" y="60" width="4" height="58" fill={p[2]} transform={`rotate(${r(2) * 360} 100 114)`} />
      <circle cx="100" cy="114" r="6" fill={p[2]} />
    </>
  ),
  flower: (p, r) => (
    <>
      <path d="M97 110 q-8 60 0 116 h7 q-8 -60 0 -116z" fill={p[3]} />
      <path d="M98 178 q-44 -6 -52 -38 q42 0 52 38z M100 196 q40 -8 48 -40 q-40 4 -48 40z" fill={p[3]} opacity=".9" />
      {range(8).map((i) => <ellipse key={i} cx="100" cy="58" rx="17" ry="32" fill={i % 2 ? p[1] : p[2]} transform={`rotate(${i * 45 + r(1) * 20} 100 92)`} />)}
      <circle cx="100" cy="92" r="15" fill={p[3]} />
    </>
  ),
  crown: (p, r) => (
    <>
      <circle cx="100" cy="116" r={78 + r(1) * 14} fill={p[1]} />
      <path d="M44 158 L36 84 68 116 100 62 132 116 164 84 156 158z" fill={p[2]} />
      <path d="M44 166 h112 v14 h-112z" fill={p[2]} />
      <circle cx="36" cy="80" r="7" fill={p[3]} />
      <circle cx="100" cy="57" r="8" fill={p[3]} />
      <circle cx="164" cy="80" r="7" fill={p[3]} />
    </>
  ),
  car: (p, r) => (
    <>
      <circle cx={52 + r(1) * 96} cy="76" r="34" fill={p[2]} />
      <path d="M0 168 h200 v58 h-200z" fill={p[1]} />
      <path d="M22 178 v-24 q2 -10 26 -13 l20 -26 q3 -5 10 -5 h42 q7 0 12 6 l20 24 q26 2 28 18 v20z" fill={p[3]} />
      <path d="M62 140 l14 -20 h20 v20z M102 120 h18 l16 20 h-34z" fill={p[0]} />
      <circle cx="58" cy="180" r="16" fill={p[0]} />
      <circle cx="144" cy="180" r="16" fill={p[0]} />
      <circle cx="58" cy="180" r="8" fill={p[2]} />
      <circle cx="144" cy="180" r="8" fill={p[2]} />
    </>
  ),
  peak: (p, r) => (
    <>
      <circle cx={r(1) > 0.5 ? 156 : 44} cy="54" r="22" fill={p[2]} />
      <path d={`M-20 226 L${58 + r(2) * 14} 110 130 226z M90 226 L${160 + r(3) * 14} 130 230 226z`} fill={p[1]} />
      <path d="M20 226 L104 56 188 226z" fill={p[3]} />
      <path d="M104 56 L126 100 112 92 102 106 92 92 81 102z" fill={p[2]} />
    </>
  ),
  bell: (p, r) => (
    <g transform={`rotate(${-16 + r(1) * 32} 100 40)`}>
      <circle cx="100" cy="40" r="9" fill="none" stroke={p[3]} strokeWidth="6" />
      <path d="M100 48 q36 4 38 54 q2 40 22 56 h-120 q20 -16 22 -56 q2 -50 38 -54z" fill={p[2]} />
      <path d="M40 158 h120 v10 h-120z" fill={p[1]} />
      <circle cx="100" cy="180" r="12" fill={p[3]} />
    </g>
  ),
  bird: (p, r) => (
    <>
      <circle cx="100" cy="104" r={64 + r(1) * 14} fill={p[1]} />
      {range(3).map((i) => {
        const x = [100, 46, 156][i]!;
        const y = [104, 58 + r(2) * 14, 168 - r(3) * 20][i]!;
        return <path key={i} transform={`translate(${x} ${y}) scale(${i ? 0.42 : 1})`} d="M0 14 q-26 -42 -74 -40 q40 10 56 52 q10 14 18 14 t18 -14 q16 -42 56 -52 q-48 -2 -74 40z" fill={i ? p[2] : p[3]} />;
      })}
    </>
  ),
  ring: (p, r) => (
    <>
      <circle cx={76 + r(1) * 10} cy="140" r="46" fill="none" stroke={p[2]} strokeWidth="11" />
      <circle cx={126 - r(1) * 10} cy="140" r="46" fill="none" stroke={p[1]} strokeWidth="11" />
      <path d={`M${76 + r(1) * 10} 92 l-22 -22 10 -14 h24 l10 14z`} fill={p[3]} />
    </>
  ),
  book: (p, r) => (
    <g transform={`rotate(${-8 + r(1) * 16} 100 120)`}>
      <path d="M100 76 q-36 -22 -78 -10 v106 q42 -12 78 10z" fill={p[3]} />
      <path d="M100 76 q36 -22 78 -10 v106 q-42 -12 -78 10z" fill={p[2]} />
      {range(5).map((i) => <path key={i} d={`M34 ${88 + i * 15} q28 -5 54 6`} fill="none" stroke={p[0]} strokeWidth="3.5" />)}
      <path d="M130 66 l16 -3 v60 l-8 -9 -8 11z" fill={p[1]} />
    </g>
  ),
  balloon: (p, r) => (
    <>
      <circle cx={r(1) > 0.5 ? 162 : 38} cy="52" r="16" fill={p[2]} />
      <path d="M100 26 q54 0 54 54 q0 40 -40 78 h-28 q-40 -38 -40 -78 q0 -54 54 -54z" fill={p[1]} />
      <path d="M100 26 q22 0 22 54 q0 42 -14 78 h-16 q-14 -36 -14 -78 q0 -54 22 -54z" fill={p[2]} />
      <path d="M88 158 l2 22 M112 158 l-2 22" stroke={p[3]} strokeWidth="2.5" />
      <path d="M86 180 h28 l-3 20 h-22z" fill={p[3]} />
    </>
  ),
  piano: (p, r) => (
    <g transform={`skewY(${-9 + r(1) * 18})`}>
      <rect x="-10" y="84" width="220" height="104" fill={p[3]} />
      {range(9).map((i) => <rect key={i} x={i * 24 - 8} y="84" width="22" height="104" fill={i === Math.floor(r(2) * 7) + 1 ? p[2] : p[3]} stroke={p[0]} strokeWidth="2.5" />)}
      {range(8).map((i) => (i % 7 === 2 || i % 7 === 6 ? null : <rect key={i} x={i * 24 + 8} y="84" width="14" height="62" fill={p[0]} />))}
      <rect x="-10" y="66" width="220" height="18" fill={p[1]} />
    </g>
  ),
  mask: (p, r) => (
    <>
      <circle cx="100" cy="112" r={84 + r(1) * 10} fill={p[1]} />
      <path d="M44 70 q56 -22 112 0 q8 84 -56 124 q-64 -40 -56 -124z" fill={p[3]} />
      <path d="M100 63 q30 0 56 7 q8 84 -56 124z" fill={p[2]} />
      <path d="M60 104 q14 -12 28 0 q-14 10 -28 0z M112 104 q14 -12 28 0 q-14 10 -28 0z" fill={p[0]} />
      <path d={r(2) > 0.5 ? 'M76 146 q24 22 48 0 q-24 12 -48 0z' : 'M76 158 q24 -22 48 0 q-24 -12 -48 0z'} fill={p[0]} />
    </>
  ),
  suitcase: (p, r) => (
    <g transform={`rotate(${-6 + r(1) * 12} 100 130)`}>
      <path d="M78 84 v-20 q0 -8 8 -8 h28 q8 0 8 8 v20 h-9 v-19 h-26 v19z" fill={p[3]} />
      <rect x="32" y="84" width="136" height="100" rx="8" fill={p[2]} />
      <path d="M52 84 h12 v100 h-12z M136 84 h12 v100 h-12z" fill={p[1]} />
      <rect x="92" y="78" width="16" height="16" fill={p[3]} />
    </g>
  ),
  umbrella: (p, r) => (
    <>
      {range(16).map((i) => <rect key={i} x={r(i) * 200} y={r(i + 20) * 200} width="2" height="16" fill={p[1]} transform="rotate(12 100 100)" />)}
      <path d="M26 122 q8 -72 74 -72 t74 72 q-12 -12 -25 0 q-12 -12 -25 0 q-12 -12 -24 0 q-12 -12 -24 0 q-13 -12 -25 0 q-13 -12 -25 0z" fill={p[2]} />
      <path d="M97 118 h6 v70 q0 16 -16 16 t-16 -14 h6 q0 8 10 8 t10 -10z M98 40 h4 v12 h-4z" fill={p[3]} />
    </>
  ),
};
/** Things a title can name that there is art for. The first one before a preposition wins. */
const NAMED: [string, string][] = [
  ['lamp|lantern|lighthouse|flare|beacon', 'lamp'],
  ['boat|canoe|ferry|ferryman|ship|sailor|harbor|voyage|captain|castaway|yacht|castoff', 'boat'],
  ['train|railroad|railway|platform|subway|depot|conductor|spur line', 'train'],
  ['letter|envelope|parcel|postcard|mail|airmail|stamp|postmaster|reply|return address|telegram', 'letter'],
  ['clock|watch|stopwatch|watchmaker|seconds?|minutes?|midnight|timetable', 'clock'],
  ['bouquet|flowers?|florist|peonies|roses?|orchid|garden|greenhouse', 'flower'],
  ['crown|queen|king|prince|duchess|throne', 'crown'],
  ['car|cab|taxi|truck|bus|fare|getaway|garage|meter', 'car'],
  ['summit|mountain|climber|glacier|hill|peak|ice core', 'peak'],
  ['bell|toll|church', 'bell'],
  ['birds?|goose|feather|flock|falconer|falcon', 'bird'],
  ['wedding|ring|vow|bride|groom|honeymoon|necklace', 'ring'],
  ['book|diary|notebook|manuscript|library|librarian|ledger|logbook', 'book'],
  ['balloon|airship', 'balloon'],
  ['piano', 'piano'],
  ['mask|impostor|puppet|puppeteer|jester', 'mask'],
  ['suitcases?|lodger|luggage', 'suitcase'],
  ['umbrella', 'umbrella'],
  ['key|keys|vault|safecracker|lock', 'key'],
  ['house|mansion|tenant', 'house'],
  ['trees?|orchard|forest|woods|pines|treehouse', 'trees'],
  ['moon|planet|orbit', 'planet'],
  ['eye|witness|blind spot', 'eye'],
  ['glove|hand|hands', 'hand'],
  ['understudy|audition|solo|talent show|leading role|stage', 'stage'],
  ['projector|matinee|marquee|photograph|negative|tape', 'film'],
  ['waves?|sea|ocean|storm|flood|water|river|tide', 'waves'],
  ['road|route|miles', 'road'],
  ['elevator|stairs|ledge', 'stairs'],
  ['portrait|likeness|sketch', 'portrait'],
];
const ART = NAMED.map(([words, motif]) => [new RegExp(`\\b(?:${words})s?\\b`, 'i'), motif] as const);
/** The motif for the main thing a title names, or null when it names nothing there is art for. */
function named(title: string): string | null {
  const find = (text: string) => ART.map(([re, motif]) => ({ at: text.search(re), motif })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at)[0]?.motif ?? null;
  return find(title.split(/ (?:of|at|on|in|under|from|for|behind|beneath|to|with)\b/i)[0]!) ?? find(title);
}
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
  const draw = M[named(f.title) ?? list[h % list.length]!]!;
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
