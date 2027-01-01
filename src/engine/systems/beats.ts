import { hands } from './authority';
import { filmCost, isPublic, news, spendable } from '../core';
import { payAds, unplanned } from './approval';
import { A_GENRE_FILM } from '../config/genres';
import { line } from '../config/lines';
import { clamp } from '../rng';
import type { Campaign, Beat, Deal, Film, GameState } from '../types';
import { addBuzz } from './buzz';
import { castFame, roundMoney } from './filmmath';
import { baseAwareness, reached, trailerPull } from './marketing';

export const BEATS: Record<Beat, { label: string; note: string }> = {
  announcement: { label: 'Announcement', note: 'Tells the world the film exists. Worth more with known names or a known franchise.' },
  trailer: { label: 'First trailer', note: 'Makes people want it, if the film looks good. The biggest single moment before opening.' },
  launch: { label: 'Main campaign', note: 'Paid advertising begins. Starting earlier spreads the same money over more weeks.' },
  final: { label: 'Final push', note: 'A last burst in the two weeks before opening, on top of the campaign budget.' },
  extension: { label: 'After opening', note: 'More money in the first month of the run. Pays off when word of mouth is good.' },
  awards: { label: 'Awards campaign', note: 'Offered when the film is nominated.' },
};
export const BEAT_IDS = Object.keys(BEATS) as Beat[];

export interface BeatState {
  done: number | null;
  /** Why it cannot happen now. Null when it can. */
  why: string | null;
  cost: number;
}
const making = (f: Film) => Math.max(filmCost(f) - f.costs.marketing, f.budget.physical + f.budget.post);
/** What a campaign moment costs the studio. */
export function beatCost(f: Film, beat: Beat): number {
  const made = making(f);
  return beat === 'announcement' ? roundMoney(clamp(made * 0.002, 10_000, 250_000)) : beat === 'trailer' ? roundMoney(clamp(made * 0.006, 20_000, 1_500_000)) : beat === 'final' ? roundMoney(clamp((f.campaign?.budget ?? 0) * 0.08, 20_000, 8e6)) : 0;
}
/** Whether a campaign moment is open to a film today. Reading it commits nothing. */
export function beatState(s: GameState, f: Film, beat: Beat): BeatState {
  const done = f.beats[beat] ?? null;
  const away = f.release && f.stage !== 'released' ? f.release.week - s.week : null;
  const cost = beatCost(f, beat);
  let why: string | null = null;
  if (done !== null) why = 'Done.';
  else if (f.stage === 'released' && beat !== 'extension' && beat !== 'awards') why = 'The film is already out.';
  else if (beat === 'announcement') why = !isPublic(f) ? 'Greenlight the film first.' : f.beats.trailer !== undefined ? 'The trailer has already told everyone.' : null;
  else if (beat === 'trailer') why = !['post', 'finished', 'scheduled'].includes(f.stage) ? 'There is nothing to show until filming ends.' : away !== null && away < 2 ? 'Too close to opening to matter.' : null;
  else if (beat === 'launch') why = f.stage !== 'scheduled' ? 'Confirm a release plan first.' : !f.campaign ? 'Plan the campaign first.' : null;
  else if (beat === 'final') why = f.stage !== 'scheduled' || !f.release?.selfReleased.length ? 'For films you are releasing yourself.' : !f.campaign ? 'Plan the campaign first.' : away! > 2 ? `Opens ${away! - 2} week${away! - 2 > 1 ? 's' : ''} from now.` : null;
  else if (beat === 'extension') why = f.stage !== 'released' ? 'Opens with the film.' : !f.release!.selfReleased.length ? 'Your distributor is running this campaign.' : s.week - f.release!.week > 3 ? 'The first month is over.' : null;
  else why = 'Waits for a nomination.';
  return { done, why, cost };
}

/** Takes what one distributor has just spent out of its own part of the campaign, so that a second one is not left with less to spend and the first with more than it promised. */
function charge(c: Campaign, payer: Deal, cost: number): void {
  const left = c.budget - c.spent;
  const theirs = payer.regions.reduce((x, r) => x + c.regions[r]!, 0) * left;
  c.spent += cost;
  if (left - cost <= 1 || theirs <= 0) return;
  const k = Math.max(0, theirs - cost) / theirs;
  const rest = c.regions.map((x, r) => (payer.regions.includes(r) ? x * k : x));
  const all = rest.reduce((a, b) => a + b, 0);
  if (all > 0) c.regions = rest.map((x) => x / all) as Campaign['regions'];
}

/** `payer`: the deal whose distributor runs this campaign. Its share comes out of the marketing it promised. */
export function runBeat(s: GameState, f: Film, beat: Beat, payer?: Deal): void {
  const { cost } = beatState(s, f, beat);
  if (payer) {
    payer.marketingSpent += cost;
    s.distributors[payer.distributorId]!.cash -= cost;
    if (f.campaign) charge(f.campaign, payer, cost);
  } else payAds(s, f, cost);
  f.beats[beat] = s.week;
  const st = s.studios[f.studioId]!;
  const fr = f.franchiseId !== null ? s.franchises[f.franchiseId] : undefined;
  const lift = (x: number) => {
    for (let r = 0; r < f.awareness.length; r++) {
      const was = Math.max(f.awareness[r]!, baseAwareness(s, f, r));
      f.awareness[r] = 1 - (1 - was) * (1 - x);
      if (f.stage === 'released') reached(s, f, r, f.awareness[r]! - was);
    }
  };
  const known = castFame(f, s.talent) / 100 + (fr ? fr.awareness / 160 : 0);
  if (beat === 'announcement') {
    lift(0.004 + known * 0.022);
    if (st.isPlayer || known > 0.55) news(s, { kind: 'release', text: announced(s, f), filmId: f.id, studioId: st.id, weight: 1 });
  } else if (beat === 'trailer') {
    const pull = trailerPull(f);
    lift(0.01 + known * 0.03 + Math.max(0, pull) * 0.06);
    if (st.isPlayer) news(s, { kind: pull > 0.12 ? 'hit' : 'release', text: pull > 0.2 ? `The first trailer for ${f.title} has people talking.` : pull > 0.06 ? `The first trailer for ${f.title} is out.` : `The first trailer for ${f.title} came and went.`, filmId: f.id, studioId: st.id, weight: 1 });
  } else if (beat === 'launch') {
    if (f.campaign!.startWeek > s.week) f.campaign!.startWeek = s.week;
  } else if (beat === 'final') {
    addBuzz(f, 0.06);
  }
}
/** What an announcement leads with: the series, a face people know, the person directing, or the kind of film it is. */
function announced(s: GameState, f: Film): string {
  const base = { film: f.title, studio: s.studios[f.studioId]!.name };
  const fr = f.franchiseId !== null ? s.franchises[f.franchiseId] : undefined;
  if (fr && fr.films.length > 1 && fr.name !== f.title) return line(s, 'announceSeries', f.id, { ...base, name: fr.name });
  const cast = f.characters.filter((c) => c.importance === 'lead' && c.actorId !== null).map((c) => s.talent[c.actorId!]!).filter(Boolean).sort((a, b) => b.fame - a.fame);
  const kind = A_GENRE_FILM[f.genre];
  if (cast[0] && cast[0].fame >= 45) return line(s, cast[1] && cast[1].fame >= 40 ? 'announcePair' : 'announceStar', f.id, { ...base, kind, name: cast[0].name, other: cast[1]?.name ?? '' });
  const boss = f.directorId !== null ? s.talent[f.directorId] : undefined;
  if (boss && boss.reputation >= 55) return line(s, 'announceDirector', f.id, { ...base, kind, name: boss.name });
  return line(s, 'announce', f.id, { ...base, kind });
}
/** Rivals, distributors and delegated films work through the same moments at the same prices, without being asked. */
export function autoBeats(s: GameState, f: Film): void {
  // Once every territory is sold, the campaign and its cost belong to the distributor.
  const theirs = f.release?.selfReleased.length ? undefined : f.deals[0];
  const mine = f.studioId === s.playerId && !hands(s, f, 'release') && !hands(s, f, 'marketing') && !theirs;
  if (f.stage === 'scheduled' && f.campaign && f.beats.launch === undefined && s.week >= f.campaign.startWeek) f.beats.launch = s.week;
  if (mine) return;
  const go = (beat: Beat) => {
    const { why, cost } = beatState(s, f, beat);
    if (why === null && cost <= (theirs ? theirs.marketing - theirs.marketingSpent : Math.min(unplanned(s, f), spendable(s, s.studios[f.studioId]!)))) runBeat(s, f, beat, theirs);
  };
  if (f.beats.announcement === undefined && f.budget.physical > 8e6) go('announcement');
  if (f.stage === 'scheduled' && f.beats.trailer === undefined && f.release!.week - s.week <= 14) go('trailer');
}
