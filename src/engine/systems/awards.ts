import { yearIndex } from '../config/calendar';
import type { Genre } from '../config/genres';
import { bumpRel, calendarYear, news, rngFor, sum } from '../core';
import { clamp, noiseN, type Rng } from '../rng';
import type { AwardRecord, AwardShow, Film, GameState } from '../types';
import { reached } from './marketing';
import { meetAtAwards } from './rivalries';
import { ask } from './production';
import { catalogueLift } from './results';

type Nominee = { filmId: number; talentId: number | null };
interface ShowDef {
  name: string;
  short: string;
  /** Week of the year the nominees are named, and the week of the ceremony. */
  nominations: number;
  ceremony: number;
  /** How much a win moves careers and studios. */
  weight: number;
  /** Extra points by genre, for a film's tone, and for being widely seen. */
  taste: Partial<Record<Genre, number>>;
  seen: number;
  original: number;
  franchise: number;
  campaign: [number, number];
}
/**
 * Two ceremonies honour the previous calendar year. Both judge the same work, so strong films tend to do
 * well at both, but the voters differ: the Meridians like films people saw, the Laurels like daring ones.
 */
export const SHOWS: Record<'meridian' | 'laurel', ShowDef> = {
  meridian: { name: 'Meridian Awards', short: 'Meridians', nominations: 52, ceremony: 2, weight: 0.6, taste: { drama: 2, musical: 2, comedy: 1 }, seen: 1, original: 0.03, franchise: -1.5, campaign: [250_000, 1_200_000] },
  laurel: { name: 'Laurel Awards', short: 'Laurels', nominations: 5, ceremony: 11, weight: 1, taste: { drama: 4, musical: 1, documentary: 1, thriller: 0, scifi: -1.5, comedy: -2.5, action: -4, horror: -4 }, seen: 0.45, original: 0.09, franchise: -4, campaign: [400_000, 2_500_000] },
};
export const showName = (x: AwardShow) => (x === 'lanterns' ? 'The Lanterns' : SHOWS[x].name);
const TOP = new Set(['Best Picture', 'Best Drama', 'Best Comedy or Musical', 'Best Director']);

const inYear = (f: Film, y: number) => f.release !== null && f.reception !== null && f.release.weeks.length > 0 && yearIndex(f.release.week) === y;
/** Comedy or musical by content, as the Meridians divide them: genre first, then how the film plays. */
export const isLight = (f: Film) => f.genre === 'musical' || f.genre === 'comedy' || (f.genre2 === 'comedy' && ['feelgood', 'satirical'].includes(f.tone)) || (f.genre2 === 'musical' && f.tone === 'feelgood');
export const isAdapted = (f: Film) => ['book', 'graphic', 'remake', 'franchise'].includes(f.source);
const isFeature = (f: Film) => f.genre !== 'documentary' && f.format === 'live';

/** Films already eligible for the next ceremony of this show, for the calendar. */
export function nextDates(week: number): { show: 'meridian' | 'laurel'; what: 'nominations' | 'ceremony'; week: number }[] {
  const y = yearIndex(week);
  const out: ReturnType<typeof nextDates> = [];
  for (const show of ['meridian', 'laurel'] as const)
    for (const what of ['nominations', 'ceremony'] as const)
      for (let k = 0; k < 3; k++) {
        const w = (y + k) * 52 + SHOWS[show][what] - 1;
        // Honours need a finished year behind them: nothing happens before the end of Year 1.
        if (w >= week && w >= 51) {
          out.push({ show, what, week: w });
          break;
        }
      }
  return out.sort((a, b) => a.week - b.week);
}

export function nominate(s: GameState, show: 'meridian' | 'laurel'): AwardRecord | null {
  const D = SHOWS[show];
  // The Meridians name their nominees in the last week of the year itself.
  const y = D.nominations > D.ceremony ? yearIndex(s.week) : yearIndex(s.week) - 1;
  const films = Object.values(s.films).filter((f) => inYear(f, y) && !f.archival && f.craft);
  if (films.length < 25) return null;
  const salt = show === 'meridian' ? 811 : 977;
  /** Buzz the whole season shares, plus this body's own view. Same work, different voters. */
  const mood = (id: number, k: number) => noiseN(s.seedNum, id, 700 + k) * 1.8 + noiseN(s.seedNum, id, salt + k) * 1.9;
  const seen = (f: Film) => clamp(Math.log10(Math.max(1, sum(f.gross)) / 1e6) * 2, -2, 5) * D.seen;
  const lean = (f: Film) => (D.taste[f.genre] ?? 0) + (['serious', 'inspirational'].includes(f.tone) ? 1.5 : 0) + (f.franchiseId ? D.franchise : 0) + (f.script.originality - 50) * D.original;
  const quality = (f: Film) => f.craft!.total + (f.reception!.critics - 50) * 0.2 + lean(f) + seen(f) + mood(f.id, 0) + push(f);
  const push = (f: Film) => (s.studios[f.studioId]!.ai ? (s.studios[f.studioId]!.ai!.taste - 0.4) * 2 : 0);
  const pick = (list: { n: Nominee; v: number }[]): Nominee[] => {
    const out: Nominee[] = [];
    for (const { n } of list.sort((a, b) => b.v - a.v)) {
      if (out.some((m) => (n.talentId !== null ? m.talentId === n.talentId : m.filmId === n.filmId))) continue;
      out.push(n);
      if (out.length === 5) break;
    }
    return out;
  };
  const film = (fits: (f: Film) => boolean, score: (f: Film) => number = quality) => pick(films.filter(fits).map((f) => ({ n: { filmId: f.id, talentId: null }, v: score(f) })));
  const person = (get: (f: Film) => number | null, score: (f: Film) => number, k: number, fits: (f: Film) => boolean = () => true) => pick(films.filter((f) => fits(f) && get(f) !== null).map((f) => ({ n: { filmId: f.id, talentId: get(f) }, v: score(f) + quality(f) * 0.25 + mood(get(f)!, k) })));
  const role = (importance: 'lead' | 'supporting', gender: 'f' | 'm', fits: (f: Film) => boolean = () => true) =>
    pick(films.filter((f) => isFeature(f) && fits(f)).flatMap((f) => f.characters.filter((c) => c.importance === importance && c.actorId !== null && s.talent[c.actorId]?.gender === gender).map((c) => ({ n: { filmId: f.id, talentId: c.actorId }, v: (c.perf ?? 0) + (f.reception!.critics - 50) * 0.13 + lean(f) * 0.6 + s.talent[c.actorId!]!.reputation * 0.05 + mood(c.actorId!, 3) }))));
  const fresh = pick(films.flatMap((f) => f.characters.filter((c) => c.importance !== 'minor' && c.actorId !== null && s.week - s.talent[c.actorId]!.debut < 52 * 6).map((c) => ({ n: { filmId: f.id, talentId: c.actorId }, v: (c.perf ?? 0) + seen(f) * 1.5 + mood(c.actorId!, 5) }))));
  const director = person((f) => f.directorId, (f) => f.craft!.direction, 1);
  const script = (fits: (f: Film) => boolean) => person((f) => f.script.writerId, (f) => f.script.quality + (f.script.originality - 50) * 0.1 + lean(f) * 0.4, 2, fits);
  const any = () => true;
  const animated = film((f) => f.format === 'animation');
  const foreign = film((f) => f.origin !== 0 && f.genre !== 'documentary');
  const factual = film((f) => f.genre === 'documentary');
  const cats: [string, Nominee[]][] =
    show === 'meridian'
      ? [
          ['Best Drama', film((f) => isFeature(f) && !isLight(f))],
          ['Best Comedy or Musical', film((f) => isFeature(f) && isLight(f), (f) => quality(f) * 0.6 + f.craft!.crowd * 0.45)],
          ['Best Animated Film', animated],
          ['Best International Film', foreign],
          ['Best Documentary', factual],
          ['Best Actor, Drama', role('lead', 'm', (f) => !isLight(f))],
          ['Best Actress, Drama', role('lead', 'f', (f) => !isLight(f))],
          ['Best Actor, Comedy or Musical', role('lead', 'm', isLight)],
          ['Best Actress, Comedy or Musical', role('lead', 'f', isLight)],
          ['Best Supporting Actor', role('supporting', 'm')],
          ['Best Supporting Actress', role('supporting', 'f')],
          ['Best Director', director],
          ['Best Screenplay', script(any)],
          ['Best Ensemble', film(isFeature, (f) => f.craft!.cast + Math.min(6, f.characters.filter((c) => c.importance !== 'minor').length) + mood(f.id, 4))],
          ['Breakthrough Performer', fresh],
          ['Outstanding Commercial Achievement', film(any, (f) => Math.log10(Math.max(10, sum(f.gross))) * 9 + f.reception!.audience * 2.5)],
        ]
      : [
          ['Best Picture', film((f) => f.genre !== 'documentary')],
          ['Best Director', director],
          ['Best Actor', role('lead', 'm')],
          ['Best Actress', role('lead', 'f')],
          ['Best Supporting Actor', role('supporting', 'm')],
          ['Best Supporting Actress', role('supporting', 'f')],
          ['Best Original Screenplay', script((f) => !isAdapted(f))],
          ['Best Adapted Screenplay', script(isAdapted)],
          ['Best Animated Film', animated],
          ['Best Documentary', factual],
          ['Best International Film', foreign],
        ];
  const rec: AwardRecord = { show, year: calendarYear(s, y * 52), week: s.week, categories: [] };
  for (const [name, list] of cats) {
    // A category with nothing to choose between is not given that year.
    if (list.length < 2) continue;
    rec.categories.push({ name, nominees: list, winner: -1 });
    for (const n of list) s.films[n.filmId]!.awards.push({ show, year: rec.year, category: name, talentId: n.talentId, won: false });
  }
  s.awards.push(rec);
  const named = new Map<number, number>();
  for (const c of rec.categories) for (const n of c.nominees) named.set(n.filmId, (named.get(n.filmId) ?? 0) + (TOP.has(c.name) ? 2 : 1));
  for (const [id, n] of named) spotlight(s, s.films[id]!, Math.min(6, n) * 0.35 * D.weight);
  const lead = rec.categories.find((c) => c.name === 'Best Picture') ?? rec.categories[0];
  if (lead) news(s, { kind: 'award', text: `${D.name} nominations are out. ${s.films[lead.nominees[0]!.filmId]!.title} leads the field for ${lead.name}.`, filmId: lead.nominees[0]!.filmId, weight: 2 });
  offerPush(s, rec, show);
  return rec;
}
function offerPush(s: GameState, rec: AwardRecord, show: 'meridian' | 'laurel'): void {
  const D = SHOWS[show];
  const mine = new Map<number, number>();
  for (const c of rec.categories) for (const n of c.nominees) if (s.films[n.filmId]!.studioId === s.playerId) mine.set(n.filmId, (mine.get(n.filmId) ?? 0) + 1);
  const usd = (x: number) => (x >= 1e6 ? `$${(x / 1e6).toFixed(1).replace('.0', '')}M` : `$${x / 1000}K`);
  const wait = show === 'meridian' ? 1 : D.ceremony - D.nominations;
  for (const [id, count] of mine) {
    const f = s.films[id]!;
    ask(s, {
      kind: 'awardpush',
      film: f,
      title: `${f.title} has ${count} ${D.short.slice(0, -1)} nomination${count > 1 ? 's' : ''}`,
      body: `The ${D.name} are handed out in ${wait === 1 ? 'two weeks' : `${wait} weeks`}. A campaign puts the film in front of voters. It helps a close race. It does not win a lost one.`,
      options: [
        { id: 'small', label: `Modest campaign, ${usd(D.campaign[0])}`, detail: 'Screeners and a few interviews.' },
        { id: 'big', label: `Full campaign, ${usd(D.campaign[1])}`, detail: 'Screenings, ads and dinners.' },
        { id: 'none', label: 'Let the work speak', detail: 'No cost.' },
      ],
      fallback: 'none',
      weeks: Math.max(1, wait - 1),
      data: { small: D.campaign[0], big: D.campaign[1] },
    });
  }
}

/**
 * What awards attention does for the film itself. In theatres, more people hear of it and may still go.
 * Finished films are worth more to anyone who licenses them, for as long as the prize is on the cover.
 */
function spotlight(s: GameState, f: Film, size: number): void {
  const fr = f.franchiseId !== null ? s.franchises[f.franchiseId] : undefined;
  if (fr) fr.awareness = Math.round(clamp(fr.awareness + size * 0.7 * (1 - fr.awareness / 110), 0, 100) * 10) / 10;
  if (f.stage === 'released' && f.release?.pool.length) {
    // Being in the running is a reason to talk about a film again, and circuits read the same papers.
    if (f.campaign) f.campaign.momentum = f.campaign.momentum.map((m) => Math.round(Math.min(1, m + Math.min(0.25, size * 0.05)) * 1000) / 1000) as typeof f.campaign.momentum;
    for (let r = 0; r < f.awareness.length; r++) {
      const was = f.awareness[r]!;
      f.awareness[r] = 1 - (1 - was) * (1 - Math.min(0.12, size * 0.02));
      reached(s, f, r, f.awareness[r]! - was);
    }
  } else if (f.stage === 'library') catalogueLift(f, size * 0.035);
}

export function ceremony(s: GameState, show: 'meridian' | 'laurel'): AwardRecord | null {
  const rec = s.awards.findLast((x) => x.show === show);
  if (!rec || rec.categories.every((c) => c.winner >= 0)) return null;
  const D = SHOWS[show];
  const rng: Rng = rngFor(s, 'reception');
  const scale = (x: number, top: number) => x * D.weight * (1 - x / 400) * top;
  for (const c of rec.categories) {
    const v = c.nominees.map((n, i) => {
      const f = s.films[n.filmId]!;
      const ai = s.studios[f.studioId]!.ai;
      const rich = ai ? clamp(s.studios[f.studioId]!.prestige / 80, 0, 0.9) : 0;
      // Nominees are listed in order of standing, so the favourite usually, not always, wins.
      return (c.nominees.length - i) * 1.9 + (f.awardPush + rich) * 1.5 + rng.normal(0, 2.9);
    });
    c.winner = v.indexOf(Math.max(...v));
    const w = c.nominees[c.winner]!;
    const f = s.films[w.filmId]!;
    const st = s.studios[f.studioId]!;
    const entry = f.awards.find((a) => a.show === show && a.category === c.name && a.year === rec.year && a.talentId === w.talentId);
    if (entry) entry.won = true;
    const major = TOP.has(c.name) || c.name.startsWith('Best Act') || c.name.includes('Screenplay');
    st.prestige = clamp(st.prestige + scale(TOP.has(c.name) ? 5.5 : major ? 2.4 : 1.4, 1 - st.prestige / 120), 0, 100);
    spotlight(s, f, (TOP.has(c.name) ? 4 : major ? 1.6 : 0.8) * D.weight);
    if (w.talentId !== null) {
      const t = s.talent[w.talentId]!;
      // A win makes an actor better known. For directors, and for writers most of all, it is standing in the business that changes.
      const [known, respect] = t.kind === 'actor' ? [1.1, 1] : t.kind === 'director' ? [0.75, 1.15] : [0.3, 1.3];
      t.reputation = clamp(t.reputation + scale(major ? 8 : 5, 1 - t.reputation / 115) * respect, 0, 99);
      t.fame = clamp(t.fame + scale(major ? 6 : 3, 1 - t.fame / 110) * known, 0, 99);
      bumpRel(s, t.id, f.studioId, 6 * D.weight);
      t.log.push({ week: s.week, text: `Won ${c.name} at the ${D.name} for ${f.title}.`, kind: 'award', filmId: f.id });
    }
  }
  for (const c of rec.categories)
    for (const n of c.nominees) {
      const st = s.studios[s.films[n.filmId]!.studioId]!;
      st.prestige = clamp(st.prestige + 0.22 * D.weight * (1 - st.prestige / 110), 0, 100);
      if (n.talentId !== null) s.talent[n.talentId]!.reputation = clamp(s.talent[n.talentId]!.reputation + 0.8 * D.weight, 0, 99);
      s.films[n.filmId]!.awardPush = 0;
    }
  meetAtAwards(s, rec);
  const top = rec.categories.find((c) => c.name === 'Best Picture') ?? rec.categories.find((c) => c.name === 'Best Drama');
  if (top) {
    const f = s.films[top.nominees[top.winner]!.filmId]!;
    news(s, { kind: 'award', text: `${f.title} wins ${top.name} at the ${D.name}.`, filmId: f.id, studioId: f.studioId, weight: show === 'laurel' ? 4 : 3 });
  }
  return rec;
}
/** Wins and nominations for a person, by ceremony. */
export function honours(s: GameState, talentId: number, films: number[]): { show: AwardShow; year: number; category: string; won: boolean; film: Film }[] {
  return films.flatMap((id) => {
    const f = s.films[id];
    return f ? f.awards.filter((a) => a.talentId === talentId).map((a) => ({ show: a.show, year: a.year, category: a.category, won: a.won, film: f })) : [];
  });
}
