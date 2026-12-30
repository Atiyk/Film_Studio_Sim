import { calendarYear, news, newId, rngFor, yearName } from '../core';
import { franchiseTitle } from '../gen/titles';
import { clamp, type Rng } from '../rng';
import type { Film, Franchise, FranchiseMode, GameState, NewsItem, RoadmapItem } from '../types';
import { MODE_LABEL, modesFor, tiring } from './franchise';

export type RoadmapStatus = 'proposed' | 'development' | 'greenlit' | 'production' | 'announced' | 'released' | 'cancelled';
export const STATUS_LABEL: Record<RoadmapStatus, string> = { proposed: 'Proposed', development: 'In development', greenlit: 'Greenlit', production: 'In production', announced: 'Announced', released: 'Released', cancelled: 'Cancelled' };
/** Read from the film itself, so a roadmap can never disagree with the slate. */
export function statusOf(s: GameState, i: RoadmapItem): RoadmapStatus {
  if (i.status === 'cancelled') return 'cancelled';
  const f = i.filmId !== null ? s.films[i.filmId] : undefined;
  if (!f) return i.announced ? 'announced' : 'proposed';
  if (f.stage === 'abandoned') return 'cancelled';
  if (f.stage === 'released' || f.stage === 'library') return 'released';
  if (f.stage === 'preproduction') return 'greenlit';
  if (['shooting', 'post', 'finished', 'shelved', 'scheduled'].includes(f.stage)) return 'production';
  return 'development';
}
export const chaptersFor = (s: GameState, franchiseId: number): RoadmapItem[] => s.roadmap.filter((x) => x.franchiseId === franchiseId).sort((a, b) => a.target - b.target || a.id - b.id);
export const itemOf = (s: GameState, f: Film): RoadmapItem | undefined => s.roadmap.find((x) => x.filmId === f.id);

export function planChapter(s: GameState, rng: Rng, fr: Franchise, mode: FranchiseMode, target: number, title?: string): RoadmapItem {
  const ahead = s.roadmap.filter((x) => x.franchiseId === fr.id && x.status === 'planned').length;
  const lead = fr.characters.slice().sort((a, b) => b.popularity - a.popularity)[mode === 'spinoff' ? 1 : 0]?.name ?? fr.name;
  const item: RoadmapItem = { id: newId(s), franchiseId: fr.id, mode, title: title ?? franchiseTitle(rng, fr.name, mode, fr.films.length + ahead, lead, s.usedTitles, fr.genre), note: '', target: Math.round(target), announced: false, filmId: null, status: 'planned', created: s.week };
  s.roadmap.push(item);
  return item;
}
/** Going public builds anticipation, and makes a change of mind visible. */
export function announceChapter(s: GameState, i: RoadmapItem): void {
  if (i.announced) return;
  const fr = s.franchises[i.franchiseId]!;
  // Only the first promise is news to the fans. A longer list does not make a series worth more.
  if (!s.roadmap.some((x) => x.franchiseId === fr.id && x.status === 'planned' && x.announced)) fr.popularity = clamp(fr.popularity + 1.5 * (1 - fr.fatigue / 100), 3, 98);
  i.announced = true;
  news(s, { kind: 'franchise', text: `${s.studios[fr.ownerId]!.name} announces ${i.title}, planned for ${yearName(s, calendarYear(s, i.target))}.`, franchiseId: fr.id, studioId: fr.ownerId, weight: fr.popularity > 60 ? 2 : 1 });
}
export function cancelChapter(s: GameState, i: RoadmapItem): void {
  i.status = 'cancelled';
  if (!i.announced) return;
  const fr = s.franchises[i.franchiseId]!;
  const st = s.studios[fr.ownerId]!;
  fr.loyalty = Math.max(0, fr.loyalty - 4);
  fr.popularity = Math.max(3, fr.popularity - 2.5);
  st.reliability = Math.max(0, st.reliability - 1.5);
  news(s, { kind: 'franchise', text: `${st.name} has dropped ${i.title}.`, franchiseId: fr.id, studioId: st.id, weight: 2 });
}
/** Twice a year, studios with a healthy series think about where it goes next. */
export function stepRoadmaps(s: GameState): void {
  for (const i of s.roadmap) {
    const st = statusOf(s, i);
    if (st === 'cancelled' && i.status !== 'cancelled') i.status = 'cancelled';
    if (i.status === 'planned' && s.studios[s.franchises[i.franchiseId]!.ownerId]!.ai && i.target < s.week) i.target = s.week + 60;
  }
  if (s.week % 26 !== 13) return;
  s.roadmap = s.roadmap.filter((i) => s.franchises[i.franchiseId] && !(i.status !== 'planned' && s.week - i.target > 260) && !(i.status === 'cancelled' && s.week - i.created > 156));
  const rng = rngFor(s, 'ai');
  const before = s.news.length;
  for (const fr of Object.values(s.franchises)) {
    const st = s.studios[fr.ownerId]!;
    if (!st.ai || st.closed !== null) continue;
    const planned = s.roadmap.filter((x) => x.franchiseId === fr.id && x.status === 'planned');
    if ((fr.fatigue > 65 || fr.popularity < 28) && planned.length) {
      cancelChapter(s, planned[planned.length - 1]!);
      continue;
    }
    if (planned.length || fr.popularity < 48 || fr.fatigue > 45 || !rng.chance(0.25 + st.ai.series * 0.6)) continue;
    const n = fr.popularity > 70 ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const mode = rng.weighted(modesFor(s, fr), (m) => ({ sequel: fr.concluded ? 0.2 : 6, prequel: 0.8, spinoff: k ? 3 : 1, crossover: 0.5, generation: tiring(s, fr) ? 1.2 : 0.1, reboot: 0.05, finale: 0.1, standalone: 0.3 })[m]);
      const i = planChapter(s, rng, fr, mode, s.week + 80 + k * 70 + rng.int(0, 26));
      if (fr.popularity > 58) announceChapter(s, i);
    }
  }
  gather(s, before);
}
/** A studio lays out its plans in one announcement, not one for each film. */
function gather(s: GameState, before: number): void {
  const fresh = s.news.splice(before);
  const plans = (n: NewsItem) => fresh.filter((x) => x.studioId === n.studioId && x.kind === 'franchise' && x.text.includes(' announces '));
  for (const n of fresh) {
    const all = plans(n);
    if (all.length < 2 || !all.includes(n)) s.news.push(n);
    else if (n === all[0]) {
      const titles = all.map((x) => x.text.split(' announces ')[1]!.replace(/, planned for [^,]*$/, ''));
      const shown = titles.slice(0, 3);
      const rest = titles.length - shown.length;
      const list = rest ? `${shown.join(', ')} and ${rest} more` : `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`;
      s.news.push({ ...n, text: `${s.studios[n.studioId!]!.name} announces its next series films: ${list}.`, weight: Math.max(...all.map((x) => x.weight)) });
    }
  }
}
/** The chapter a studio should start on now: the earliest planned one that is close enough to need it. */
export const nextChapter = (s: GameState, fr: Franchise): RoadmapItem | undefined => chaptersFor(s, fr.id).find((x) => x.status === 'planned' && x.target - s.week < 110);
export function linkChapter(i: RoadmapItem, f: Film): void {
  i.filmId = f.id;
  i.status = 'started';
}
export const chapterNote = (i: RoadmapItem) => MODE_LABEL[i.mode];
