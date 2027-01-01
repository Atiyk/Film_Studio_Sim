import { type ReactNode, useState } from 'react';
import { isOut } from '../../engine/core';
import type { Film, GameState } from '../../engine/types';
import { moments, setMoments, useGame } from '../store';
import { Halftone } from './Halftone';
import { Poster } from './Poster';
import { Check, cx } from './ui';

/** The band across the top of a big moment: the projector's light, the poster and what has happened. */
export function Band({ f, bright, children }: { f: Film; bright?: boolean; children: ReactNode }) {
  return <div className={cx('opening band', bright && 'bright')}><Halftone /><div className="opening-top"><Poster f={f} width={148} /><div className="stack s8">{children}</div></div></div>;
}
const seenIt = (s: GameState) => Object.values(s.films).filter((f) => f.studioId === s.playerId && isOut(f)).length >= 3;
/** Offered once somebody has been through it a few times. */
export function Shorter() {
  const { s } = useGame();
  const [was] = useState(moments() === 'full');
  return was && seenIt(s) ? <Check label="Show moments like this all at once from now on" checked={moments() !== 'full'} onChange={(v) => setMoments(v ? 'short' : 'full')} /> : null;
}
