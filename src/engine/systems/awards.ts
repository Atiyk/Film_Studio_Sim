import { yearIndex } from '../config/calendar';

import { bumpRel, calendarYear, news, rngFor, sum } from '../core';
import { clamp } from '../rng';
import type { AwardRecord, Film, GameState } from '../types';
import { ask } from './production';

export const CEREMONY = 'The Lanterns';

type Nominee = { filmId: number; talentId: number | null };
const inYear = (f: Film, y: number) => f.release !== null && f.reception !== null && f.release.weeks.length > 0 && yearIndex(f.release.week) === y;

/** Nominations for the previous year's releases. Winners are drawn at the ceremony. */
export function nominate(s: GameState): void {
  const y = yearIndex(s.week) - 1;
  const films = Object.values(s.films).filter((f) => inYear(f, y) && !f.archival && f.craft);
  if (films.length < 8) return;
  const rng = rngFor(s, 'reception');
  const lean = (f: Film) => ({ drama: 5, musical: 2, documentary: 1, thriller: 0, scifi: -2, comedy: -3, action: -5, horror: -6 })[f.genre] + (['serious', 'inspirational'].includes(f.tone) ? 2 : 0) + (f.franchiseId ? -4 : 0);
  const seen = (f: Film) => clamp(Math.log10(Math.max(1, sum(f.gross)) / 1e6) * 2, -2, 5);
  const top = <T extends Nominee>(list: { n: T; v: number }[], k = 5): Nominee[] => list.sort((a, b) => b.v - a.v).slice(0, k).map((x) => ({ filmId: x.n.filmId, talentId: x.n.talentId }));
  const film = (score: (f: Film) => number, filter: (f: Film) => boolean = () => true) => top(films.filter(filter).map((f) => ({ n: { filmId: f.id, talentId: null }, v: score(f) + rng.normal(0, 3) })));
  const roles = (importance: 'lead' | 'supporting', gender: 'f' | 'm') =>
    top(
      films.flatMap((f) =>
        f.characters
          .filter((c) => c.importance === importance && c.actorId !== null && s.talent[c.actorId]!.gender === gender && f.format === 'live' && f.genre !== 'documentary')
          .map((c) => ({ n: { filmId: f.id, talentId: c.actorId }, v: (c.perf ?? 0) + (f.reception!.critics - 50) * 0.14 + lean(f) * 0.7 + s.talent[c.actorId!]!.reputation * 0.06 + rng.normal(0, 3) })),
      ),
    );
  const quality = (f: Film) => f.craft!.total + (f.reception!.critics - 50) * 0.22 + lean(f) + seen(f);
  const cats: [string, Nominee[]][] = [
    ['Best Picture', film(quality, (f) => f.genre !== 'documentary')],
    ['Best Director', top(films.map((f) => ({ n: { filmId: f.id, talentId: f.directorId }, v: f.craft!.direction + quality(f) * 0.25 + rng.normal(0, 3) })))],
    ['Best Actor', roles('lead', 'm')],
    ['Best Actress', roles('lead', 'f')],
    ['Best Supporting Actor', roles('supporting', 'm')],
    ['Best Supporting Actress', roles('supporting', 'f')],
    ['Best Screenplay', top(films.map((f) => ({ n: { filmId: f.id, talentId: f.script.writerId }, v: f.script.quality + f.script.originality * 0.12 + lean(f) * 0.5 + rng.normal(0, 3) })))],
    ['Best Documentary', film(quality, (f) => f.genre === 'documentary')],
    ['Best Animated Feature', film(quality, (f) => f.format === 'animation')],
    ['Best Comedy', film((f) => f.craft!.total * 0.5 + f.craft!.crowd * 0.5, (f) => f.genre === 'comedy' || f.genre2 === 'comedy')],
    ['Best Action Film', film((f) => f.craft!.total * 0.5 + f.craft!.crowd * 0.5, (f) => f.genre === 'action')],
    ["People's Choice", film((f) => f.reception!.audience * 8 + Math.log10(Math.max(10, sum(f.gross))) * 6)],
    ['Breakout Performer', top(films.flatMap((f) => f.characters.filter((c) => c.importance !== 'minor' && c.actorId !== null && s.week - s.talent[c.actorId]!.debut < 52 * 7).map((c) => ({ n: { filmId: f.id, talentId: c.actorId }, v: (c.perf ?? 0) + seen(f) * 1.5 + rng.normal(0, 4) }))))],
  ];
  const rec: AwardRecord = { year: calendarYear(s) - 1, week: s.week, categories: [] };
  for (const [name, list] of cats) {
    const uniq = list.filter((n, i) => list.findIndex((m) => (n.talentId !== null ? m.talentId === n.talentId : m.filmId === n.filmId)) === i);
    if (uniq.length < 2) continue;
    rec.categories.push({ name, nominees: uniq, winner: -1 });
    for (const n of uniq) s.films[n.filmId]!.awards.push({ year: rec.year, category: name, talentId: n.talentId, won: false });
  }
  s.awards.push(rec);
  const pic = rec.categories.find((c) => c.name === 'Best Picture');
  if (pic) news(s, { kind: 'award', text: `Nominations for ${CEREMONY} are out. ${s.films[pic.nominees[0]!.filmId]!.title} leads the Best Picture field.`, filmId: pic.nominees[0]!.filmId, weight: 2 });
  const mine = new Map<number, number>();
  for (const c of rec.categories) for (const n of c.nominees) if (s.films[n.filmId]!.studioId === s.playerId) mine.set(n.filmId, (mine.get(n.filmId) ?? 0) + 1);
  for (const [id, count] of mine) {
    const f = s.films[id]!;
    ask(s, {
      kind: 'awardpush',
      film: f,
      title: `${f.title} has ${count} nomination${count > 1 ? 's' : ''}`,
      body: `Voters decide in six weeks. A campaign puts the film and its people in front of them, but rivals are spending too.`,
      options: [
        { id: 'big', label: 'Full campaign, $2.5M', detail: 'Screenings, ads and dinners. The best odds money can buy.' },
        { id: 'small', label: 'Modest campaign, $400K', detail: 'Screeners and a few interviews.' },
        { id: 'none', label: 'Let the work speak', detail: 'No cost.' },
      ],
      fallback: 'none',
      weeks: 5,
    });
  }
}

export function ceremony(s: GameState): AwardRecord | null {
  const rec = s.awards[s.awards.length - 1];
  if (!rec || rec.categories.every((c) => c.winner >= 0)) return null;
  const rng = rngFor(s, 'reception');
  for (const c of rec.categories) {
    const v = c.nominees.map((n, i) => {
      const f = s.films[n.filmId]!;
      const rich = s.studios[f.studioId]!.ai ? clamp(s.studios[f.studioId]!.prestige / 60, 0, 1.4) : 0;
      return (c.nominees.length - i) * 1.5 + (f.awardPush + rich) * 2.1 + rng.normal(0, 3.4);
    });
    c.winner = v.indexOf(Math.max(...v));
    const w = c.nominees[c.winner]!;
    const f = s.films[w.filmId]!;
    const st = s.studios[f.studioId]!;
    const entry = f.awards.find((a) => a.category === c.name && a.year === rec.year && a.talentId === w.talentId);
    if (entry) entry.won = true;
    const major = ['Best Picture', 'Best Director', 'Best Actor', 'Best Actress', 'Best Screenplay'].includes(c.name);
    st.prestige = clamp(st.prestige + (c.name === 'Best Picture' ? 6 : major ? 2.4 : 1.2) * (1 - st.prestige / 120), 0, 100);
    if (w.talentId !== null) {
      const t = s.talent[w.talentId]!;
      t.reputation = clamp(t.reputation + (major ? 8 : 5) * (1 - t.reputation / 115), 0, 99);
      t.fame = clamp(t.fame + (major ? 6 : 3) * (1 - t.fame / 110), 0, 99);
      bumpRel(s, t.id, f.studioId, 6);
      t.log.push({ week: s.week, text: `Won ${c.name} for ${f.title}.` });
    }
  }
  for (const c of rec.categories) for (const n of c.nominees) {
    const st = s.studios[s.films[n.filmId]!.studioId]!;
    st.prestige = clamp(st.prestige + 0.25 * (1 - st.prestige / 110), 0, 100);
    if (n.talentId !== null) s.talent[n.talentId]!.reputation = clamp(s.talent[n.talentId]!.reputation + 0.8, 0, 99);
  }
  const pic = rec.categories.find((c) => c.name === 'Best Picture');
  if (pic) {
    const f = s.films[pic.nominees[pic.winner]!.filmId]!;
    news(s, { kind: 'award', text: `${f.title} wins Best Picture at ${CEREMONY}.`, filmId: f.id, studioId: f.studioId, weight: 4 });
  }
  return rec;
}
