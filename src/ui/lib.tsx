import type { ReactNode } from 'react';
import { useGame } from './store';
import { activeFilms, filmCost, filmProfit, isOut, isPublic, player, sum } from '../engine/core';
import { DOC_ARCHETYPES } from '../engine/config/story';
import { GENRE_DEFS } from '../engine/config/genres';
import { THEME_DEFS } from '../engine/config/themes';
import type { Film, GameState, Stage, Studio, Talent } from '../engine/types';
import { Icon } from './components/Icon';
import { StudioMark } from './components/Logo';
import { Portrait } from './components/Portrait';
import { Poster } from './components/Poster';
import { STAGE_LABEL } from './format';
import { href } from './router';
import { nextStep, progressOf } from './steps';

export { type Act, nextStep, primaryStep, progressOf, type Step } from './steps';

export const genreName = (f: { genre: string; genre2: string | null }) => [f.genre, f.genre2].filter(Boolean).map((g) => GENRE_DEFS[g as keyof typeof GENRE_DEFS].label).join(' / ');
export const themeName = (f: { theme: string; theme2: string | null }) => [f.theme, f.theme2].filter(Boolean).map((t) => THEME_DEFS[t!]!.label).join(' and ');
export const isDoc = (f: { genre: string }) => f.genre === 'documentary';
export const isDocRole = (a: string) => (DOC_ARCHETYPES as string[]).includes(a);
export const worldwide = (f: Film) => sum(f.gross);
export const isMine = (s: GameState, f: Film) => f.studioId === s.playerId;
export { isOut, isPublic };

export const FilmLink = ({ f, children }: { f: Film; children?: ReactNode }) => <a className="strong" href={href('film', f.id)}>{children ?? f.title}</a>;
export const TalentLink = ({ t }: { t: Talent }) => <a className="strong" href={href('person', t.id)}>{t.name}</a>;
export const StudioLink = ({ st }: { st: Studio }) => <a href={st.isPlayer ? href('studio') : href('rival', st.id)}>{st.name}</a>;
export const MiniPoster = ({ f, width = 34 }: { f: Film; width?: number }) => <Poster f={f} width={width} />;
export const Mark = ({ st, size = 22 }: { st: Studio; size?: number }) => <StudioMark mark={st.mark} color={st.color} accent={st.accent} initials={st.initials} name={st.name} size={size} />;

export function FilmItem({ f, sub, right }: { f: Film; sub: ReactNode; right?: ReactNode }) {
  return (
    <a className="item" href={href('film', f.id)}>
      <MiniPoster f={f} />
      <div className="grow">
        <div className="strong clip">{f.title}</div>
        <div className="small dim clip">{sub}</div>
      </div>
      {right && <div className="num" style={{ textAlign: 'right' }}>{right}</div>}
    </a>
  );
}
export function TalentItem({ s, t, sub, right }: { s: GameState; t: Talent; sub: ReactNode; right?: ReactNode }) {
  return (
    <a className="item" href={href('person', t.id)}>
      <Portrait s={s} t={t} size={40} />
      <div className="grow">
        <div className="strong clip">{t.name}</div>
        <div className="small dim clip">{sub}</div>
      </div>
      {right && <div className="num" style={{ textAlign: 'right' }}>{right}</div>}
    </a>
  );
}
/** Reviews another studio has not published yet stay out of sight. Your own film's reviews reach you first. */
export const reviewsOf = (s: GameState, f: Film): Film['reception'] => (isOut(f) || f.digitalOnly || f.studioId === s.playerId ? f.reception : null);
export function CriticScore({ f }: { f: Film }) {
  const { s } = useGame();
  const c = reviewsOf(s, f)?.critics;
  return c === undefined ? <span className="dimmer">None yet</span> : <span className="num">{c}%</span>;
}
export const profitTone = (x: number) => (x >= 0 ? 'good' : 'bad');
/** The money line for a finished run: what is in the bank so far and what home release is still expected to bring. */
export function outlook(f: Film): { now: number; toCome: number; total: number } {
  const now = filmProfit(f);
  const gross = f.library ? f.library.total - f.library.paid : 0;
  const toCome = Math.round(gross * (1 - f.equity.share));
  return { now, toCome, total: now + toCome };
}
export { filmCost };

export const myFilms = (s: GameState) => activeFilms(s).filter((f) => f.studioId === s.playerId);
export const myCatalogue = (s: GameState) => Object.values(s.films).filter((f) => f.studioId === s.playerId && (isOut(f) || f.digitalOnly || f.stage === 'shelved'));
/** Films stalled until the player acts, not counting decision cards. */
export const waitingFilms = (s: GameState) => myFilms(s).filter((f) => nextStep(s, f).mine);
export const STAGES: { id: Stage; label: string }[] = [
  { id: 'concept', label: 'Idea' }, { id: 'writing', label: 'Script' }, { id: 'packaging', label: 'Cast' }, { id: 'preproduction', label: 'Prep' }, { id: 'shooting', label: 'Shoot' }, { id: 'post', label: 'Edit' }, { id: 'finished', label: 'Sell' }, { id: 'scheduled', label: 'Dated' }, { id: 'released', label: 'Run' }, { id: 'library', label: 'Library' },
];
export const Track = ({ f }: { f: Film }) => { const at = STAGES.findIndex((x) => x.id === f.stage); return <div className="stagebar" aria-hidden="true">{STAGES.map((x, i) => <span key={x.id}>{i <= at && <i />}</span>)}</div>; };
const NEXT: Partial<Record<Stage, string>> = { concept: 'writing', writing: 'casting', packaging: 'preparing the shoot', preproduction: 'shooting', shooting: 'the edit', post: 'the first reviews', finished: 'a release date', scheduled: 'opening weekend', released: 'home release' };
export function StageBar({ f }: { f: Film }) {
  const { s } = useGame();
  const at = STAGES.findIndex((x) => x.id === f.stage);
  if (at < 0) return null;
  return (
    <div className="stack s4">
      <Track f={f} />
      <div><span className="strong">{STAGE_LABEL[f.stage]}</span><span className="dim">{progressOf(s, f) && `. ${progressOf(s, f)}`}{NEXT[f.stage] && `. Next: ${NEXT[f.stage]}`}</span></div>
    </div>
  );
}
export function relationWord(v: number): string {
  return v >= 60 ? 'Devoted' : v >= 30 ? 'Warm' : v >= 10 ? 'Friendly' : v > -10 ? 'Neutral' : v > -30 ? 'Cool' : v > -60 ? 'Strained' : 'Hostile';
}
export const score5 = (x: number) => x.toFixed(1);
export const Chevron = () => <span className="dimmer"><Icon name="right" size={18} /></span>;
export const me = player;
