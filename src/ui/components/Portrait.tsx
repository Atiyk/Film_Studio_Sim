import { hashString } from '../../engine/rng';
import type { GameState, Talent } from '../../engine/types';
import { ageOf } from '../../engine/core';

const SKIN = ['#f3d3bd', '#e8bd9c', '#d9a27d', '#c08660', '#9c6644', '#7a4c32', '#5a3827'];
const HAIR = ['#1d1917', '#2c211b', '#4a3222', '#6f4a2c', '#9a6a35', '#c89a54', '#7e3520'];
const BACK = ['#d7dce8', '#e8d9cc', '#d3e0d6', '#e6dbe3', '#dfe0cd', '#d2dfe2', '#ead8d3', '#dcd6e6'];
const SHIRT = ['#2f3b52', '#7b3f35', '#3d5a4c', '#5a4668', '#22262b', '#8a6a35', '#38606e', '#6b2f45'];

/** A flat, faceless likeness that ages with its owner. Always the same person for the same id. */
export function Portrait({ s, t, size = 44 }: { s: GameState; t: Talent; size?: number }) {
  const h = (k: string) => hashString(`${t.id}${k}`);
  const age = ageOf(s, t);
  const skin = SKIN[h('s') % SKIN.length]!;
  const grey = age > 66 ? '#c9c5bf' : age > 56 && h('g') % 3 ? '#8f8a84' : null;
  const hair = grey ?? HAIR[h('h') % HAIR.length]!;
  const f = t.gender === 'f';
  const style = h('st') % 5;
  const bald = !f && age > 42 && h('b') % 4 === 0;
  const beard = !f && h('d') % 3 === 0;
  return (
    <svg className="portrait" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" fill={BACK[h('k') % BACK.length]} />
      {f && style < 3 && <path d={['M12 20 Q12 7 24 7 T36 20 V38 H12z', 'M13 19 Q13 7 24 7 T35 19 V30 Q36 34 33 34 H15 Q12 34 13 30z', 'M11 22 Q9 6 24 6 T37 22 Q40 34 36 40 H12 Q8 34 11 22z'][style]} fill={hair} />}
      {f && style === 3 && <circle cx="24" cy="7.5" r="5" fill={hair} />}
      <path d="M7 48 Q8 37 19 35.5 V29 H29 V35.5 Q40 37 41 48z" fill={skin} />
      <path d={h('c') % 2 ? 'M6 48 Q7.5 38 18.5 36 Q24 42 29.5 36 Q40.5 38 42 48z' : 'M6 48 Q7.5 38 18 36 L24 44 L30 36 Q40.5 38 42 48z'} fill={SHIRT[h('t') % SHIRT.length]} />
      <path d="M19 30 Q24 34.5 29 30 V33 Q24 37 19 33z" fill="#000" opacity=".12" />
      <path d="M15.5 18 Q15.5 9.5 24 9.5 T32.5 18 V22.5 Q32 32 24 32 T15.5 22.500z" fill={skin} />
      {beard && <path d="M15.5 21 Q17 25 20 25 Q24 23.5 28 25 Q31 25 32.5 21 V23 Q32 33 24 33 T15.5 23z" fill={hair} opacity=".92" />}
      {!bald && (
        <path
          d={
            f
              ? ['M15 20 Q15 9 24 9 T33 20 Q31 14 24 13.5 Q18 15 15 20z', 'M14.5 21 Q14 8.5 24 8.5 T33.5 21 L31.5 15 H16.500z', 'M14.5 22 Q14 8 25 8.5 T33.5 22 Q32 15 22 12.5 Q19 18 14.5 22z', 'M15 18 Q16 8.5 24 8.5 T33 18 Q29 12.5 24 12.5 T15 18z', 'M14 21 Q12 7 24 7 T34 21 Q33 15.5 29 15 T20 14 T14 21z'][style]
              : ['M15 18 Q14.5 8 24 8 T33 18 L31.5 14 Q24 12 16.5 14z', 'M14.8 19 Q13.5 7.5 25 7 T33.2 19 L32 13.5 Q27 14.5 21 11.5 L16 14.500z', 'M15 17 Q15 8.5 24 8.5 T33 17 Q31 12 24 12 T15 17z', 'M14.5 20 Q13 6.5 24 6.5 T33.5 20 L32 15 Q28 11 24 13 T16 15z', 'M15.2 16 Q16.5 9.2 24 9.2 T32.8 16 Q29 11.5 24 11.5 T15.2 16z'][style]
          }
          fill={hair}
        />
      )}
      {bald && <path d="M15.3 20 Q15 16 16.8 14.5 L17 21z M32.7 20 Q33 16 31.2 14.5 L31 21z" fill={hair} />}
      {h('gl') % 7 === 0 && <path d="M17 19.500h5.500v3.500H17zM25.5 19.500H31v3.500h-5.500zM22.5 20.500h3" fill="none" stroke="#1c1b1f" strokeWidth=".9" />}
    </svg>
  );
}
