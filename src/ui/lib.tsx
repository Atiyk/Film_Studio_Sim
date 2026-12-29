import type { ReactNode } from 'react';
import { useGame } from './store';
import { activeFilms, filmCost, filmProfit, isOut, isPublic, player, sum } from '../engine/core';
import { DOC_ARCHETYPES } from '../engine/config/story';
import { GENRE_DEFS } from '../engine/config/genres';
import { THEME_DEFS } from '../engine/config/themes';
import { greenlightProblems, uncovered } from '../engine/commands';
import { missingRoles } from '../engine/systems/production';
import type { Film, GameState, Stage, Studio, Talent } from '../engine/types';
import { Icon } from './components/Icon';
import { StudioMark } from './components/Logo';
import { Portrait } from './components/Portrait';
import { Poster } from './components/Poster';
import { dateShort, inWeeks, STAGE_LABEL, usd } from './format';
import { href } from './router';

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

// ---------------------------------------------------------------- what to do next

export interface Step {
  title: string;
  detail: string;
  /** Part of the film page that handles it. */
  tab: string | null;
  cta: string | null;
  /** Waiting on the player, as opposed to on time. */
  mine: boolean;
}
export function nextStep(s: GameState, f: Film): Step {
  const go = (title: string, detail: string, tab: string, cta: string): Step => ({ title, detail, tab, cta, mine: true });
  const wait = (title: string, detail: string, tab: string | null = null): Step => ({ title, detail, tab, cta: null, mine: false });
  const writer = f.script.writerId !== null ? s.talent[f.script.writerId]! : null;
  switch (f.stage) {
    case 'concept':
      if (f.delegate.writing) return wait('Your team is hiring a writer', 'They keep trying each week.', 'script');
      return go('Hire a writer', 'Shape the idea and its characters first. They are fixed once writing begins.', 'script', 'Find a writer');
    case 'writing':
      return wait(f.revision ? 'The screenplay is being revised' : 'The screenplay is being written', `${writer?.name ?? 'The writer'} delivers ${inWeeks(f.weeksLeft)}.`, 'script');
    case 'packaging': {
      const roles = missingRoles(f);
      if (f.delegate.casting && (roles.length || f.directorId === null)) return wait('Your casting team is working', `${f.directorId === null ? 'A director and ' : ''}${roles.length} role${roles.length === 1 ? '' : 's'} still to fill. They keep trying each week.`, 'cast');
      if (f.directorId === null) return go('Hire a director', 'The script is ready. A director first makes casting easier.', 'cast', 'Find a director');
      if (roles.length) return go(`Cast ${roles.length === 1 ? roles[0]!.name : `${roles.length} more roles`}`, 'Roles marked minor fill themselves with day players.', 'cast', 'Open casting');
      const p = greenlightProblems(s, f);
      return p.length ? go('Almost ready to greenlight', p[0]!, 'budget', 'Review the package') : go('Ready to greenlight', 'The package is complete. Check the budget and dates, then commit.', 'budget', 'Review and greenlight');
    }
    case 'preproduction': {
      const roles = missingRoles(f);
      if (f.directorId === null) return go('The film has lost its director', 'Shooting cannot start without one.', 'cast', 'Find a director');
      if (roles.length) return go(`${roles[0]!.name} needs an actor`, 'Shooting cannot start with a role open.', 'cast', 'Recast');
      return wait('Preparing to shoot', `Cameras roll ${inWeeks(f.plan.start - s.week)}, ${dateShort(s, f.plan.start)}.`, 'budget');
    }
    case 'shooting':
      return wait('Shooting', `About ${f.weeksLeft} week${f.weeksLeft === 1 ? '' : 's'} of photography left.`, 'budget');
    case 'post':
      return wait('In the edit', `A finished film ${inWeeks(f.weeksLeft)}. Critics see it first.`, 'budget');
    case 'finished': {
      if (f.screened === null) return wait('Finished', 'Critics see it next week.');
      if (f.delegate.release) return wait('Your team is arranging the release', 'They will pick the best route they can find.', 'release');
      const live = s.distributionOffers.filter((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final'));
      if (f.deals.length && uncovered(f).length === 0) return go('Set the release date', 'Every territory is sold. Pick a date and confirm.', 'release', 'Plan the release');
      if (live.length) return go(`${live.length} distribution offer${live.length === 1 ? '' : 's'}`, `Good until ${dateShort(s, Math.min(...live.map((o) => o.expires)))}. You can also release it yourself.`, 'release', 'Compare offers');
      return go('Plan the release', f.deals.length ? 'Some territories are still unsold.' : 'No distributor is bidding. Release it yourself or sell it to digital.', 'release', 'Plan the release');
    }
    case 'scheduled':
      return wait(`Opens ${dateShort(s, f.release!.week)}`, f.campaign && f.release!.selfReleased.length ? `Campaign running, ${usd(f.campaign.spent)} of ${usd(f.campaign.budget)} spent.` : 'Your distributor is running the campaign.', 'release');
    case 'released':
      return wait('In theatres', `Week ${f.release!.weeks.length + 1} begins now. ${usd(worldwide(f))} so far.`, 'results');
    case 'shelved':
      return go('On the shelf', 'You can bring it back or sell it to a digital service.', 'release', 'Decide its future');
    default:
      return wait(STAGE_LABEL[f.stage], '', null);
  }
}
/** Where a film stands inside its stage, in a few words. */
export function progressOf(s: GameState, f: Film): string {
  switch (f.stage) {
    case 'concept': return f.delegate.writing ? 'Your team is looking for a writer' : 'No writer yet';
    case 'writing': return `${f.revision ? 'Next draft' : 'Draft'} due ${inWeeks(f.weeksLeft)}`;
    case 'packaging': { const jobs = f.characters.filter((c) => c.importance !== 'minor').length + 1; const open = missingRoles(f).length + (f.directorId === null ? 1 : 0); return `${jobs - Math.min(jobs, open)} of ${jobs} jobs filled`; }
    case 'preproduction': return `Cameras roll ${inWeeks(f.plan.start - s.week)}`;
    case 'shooting': { const all = Math.max(f.plan.shootWeeks, s.week - f.plan.start + f.weeksLeft); return `Week ${Math.max(1, Math.min(all, all - f.weeksLeft + 1))} of ${all}`; }
    case 'post': return `Finished ${inWeeks(f.weeksLeft)}`;
    case 'finished': { const n = s.distributionOffers.filter((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final')).length; return f.screened === null ? 'Critics see it next week' : n ? `${n} offer${n === 1 ? '' : 's'}` : f.deals.length ? 'Sold, not dated' : 'No distributor yet'; }
    case 'scheduled': return `Opens ${dateShort(s, f.release!.week)}`;
    case 'released': return f.release!.weeks.length ? `Week ${f.release!.weeks.length}, ${usd(worldwide(f))}` : 'Opens this week';
    default: return '';
  }
}
export const myFilms = (s: GameState) => activeFilms(s).filter((f) => f.studioId === s.playerId);
export const myCatalogue = (s: GameState) => Object.values(s.films).filter((f) => f.studioId === s.playerId && (isOut(f) || f.digitalOnly || f.stage === 'shelved'));
/** Films stalled until the player acts, not counting decision cards. */
export const waitingFilms = (s: GameState) => myFilms(s).filter((f) => nextStep(s, f).mine);
export const STAGES: { id: Stage; label: string }[] = [
  { id: 'concept', label: 'Idea' }, { id: 'writing', label: 'Script' }, { id: 'packaging', label: 'Cast' }, { id: 'preproduction', label: 'Prep' }, { id: 'shooting', label: 'Shoot' }, { id: 'post', label: 'Edit' }, { id: 'finished', label: 'Sell' }, { id: 'scheduled', label: 'Dated' }, { id: 'released', label: 'Run' }, { id: 'library', label: 'Library' },
];
export const Track = ({ f }: { f: Film }) => { const at = STAGES.findIndex((x) => x.id === f.stage); return <div className="stagebar" aria-hidden="true">{STAGES.map((x, i) => <span key={x.id}>{i <= at && <i />}</span>)}</div>; };
export function StageBar({ f }: { f: Film }) {
  const { s } = useGame();
  const at = STAGES.findIndex((x) => x.id === f.stage);
  if (at < 0) return null;
  return (
    <div className="stack s4">
      <Track f={f} />
      <div className="small dim">{STAGE_LABEL[f.stage]}{progressOf(s, f) && `. ${progressOf(s, f)}`}</div>
    </div>
  );
}
export function relationWord(v: number): string {
  return v >= 60 ? 'Devoted' : v >= 30 ? 'Warm' : v >= 10 ? 'Friendly' : v > -10 ? 'Neutral' : v > -30 ? 'Cool' : v > -60 ? 'Strained' : 'Hostile';
}
export const score5 = (x: number) => x.toFixed(1);
export const Chevron = () => <span className="dimmer"><Icon name="right" size={18} /></span>;
export const me = player;
