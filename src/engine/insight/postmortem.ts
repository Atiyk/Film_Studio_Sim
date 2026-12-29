import { SEASON_DEMAND, weekOfYear } from '../config/calendar';
import { IMPORTANCE } from '../config/story';
import { filmCost, filmProfit, sum } from '../core';
import { castChemistry } from '../systems/casting';
import { adequacy, complexity, crowding, overlap, productionNeeds, seasonBoost, segmentAppeal, teamCapacity } from '../systems/filmmath';
import { carry, legs, resonance, turnout } from '../systems/response';
import { finalForecast } from '../systems/tracking';
import type { Film, GameState } from '../types';
import { reportedBudget } from './market';

export type Verdict = 'good' | '' | 'warn' | 'bad';
export interface Finding {
  key: string;
  label: string;
  word: string;
  tone: Verdict;
  note: string;
}
export interface Postmortem {
  creative: Finding[];
  /** Why the money came out the way it did, most important first. */
  commercial: { good: boolean; text: string }[];
  forecast: { kind: string; low: number; high: number; expected: number; actual: number; word: string; tone: Verdict } | null;
  marketing: Finding[];
}
const say = (x: number): [string, Verdict] => (x >= 78 ? ['Excellent', 'good'] : x >= 66 ? ['Strong', 'good'] : x >= 54 ? ['Solid', ''] : x >= 42 ? ['Uneven', 'warn'] : ['Weak', 'bad']);
const add = (list: Finding[], key: string, label: string, x: number, note: string) => {
  const [word, tone] = say(x);
  list.push({ key, label, word, tone, note });
};
const people = 210e6;

/**
 * What the studio can learn from a finished film. Built from the film's own record, in bands rather than
 * figures: luck stays unexplained, and nothing here is a formula to solve.
 */
export function postmortem(s: GameState, f: Film): Postmortem {
  const out: Postmortem = { creative: [], commercial: [], forecast: null, marketing: [] };
  const c = f.craft;
  const rec = f.reception;
  const rel = f.release;
  if (!c || !rec) return out;
  const name = (id: number | null | undefined) => (id !== null && id !== undefined ? (s.talent[id]?.name ?? 'Someone') : 'Nobody');
  const played = f.characters.filter((x) => x.actorId !== null && x.perf !== undefined);
  const avg = (list: typeof played) => sum(list.map((x) => x.perf! * IMPORTANCE[x.importance].weight)) / Math.max(0.01, sum(list.map((x) => IMPORTANCE[x.importance].weight)));
  const leads = played.filter((x) => x.importance === 'lead');
  const rest = played.filter((x) => x.importance !== 'lead');
  const cx = complexity(f);
  const over = cx - teamCapacity((c.direction + c.script) / 2);
  const crowd = crowding(f);
  add(out.creative, 'script', 'Screenplay', c.script, `${name(f.script.writerId)}, ${f.script.drafts} draft${f.script.drafts === 1 ? '' : 's'}. ${c.script >= 66 ? 'It gave everyone something to work with.' : c.script < 48 ? 'The film could not rise far above it.' : 'Serviceable.'}`);
  add(out.creative, 'direction', 'Direction', c.direction, `${name(f.directorId)}. ${over > 0.8 && c.direction < 66 ? 'There was more story here than they could control.' : c.direction >= 66 ? 'Firm control of tone and pace.' : 'Competent more often than inspired.'}`);
  if (leads.length) {
    const top = leads.reduce((a, b) => (b.perf! > a.perf! ? b : a));
    const low = leads.reduce((a, b) => (b.perf! < a.perf! ? b : a));
    add(out.creative, 'leads', 'Lead performances', avg(leads), leads.length > 1 && top.perf! - low.perf! > 14 ? `${name(top.actorId)} was well ahead of ${name(low.actorId)}.` : `Led by ${name(top.actorId)}.`);
  }
  if (rest.length) {
    const top = rest.reduce((a, b) => (b.perf! > a.perf! ? b : a));
    add(out.creative, 'support', 'Supporting performances', avg(rest), top.perf! >= 68 ? `${name(top.actorId)} stood out.` : 'Nobody stole a scene.');
  }
  const chem = castChemistry(s, f);
  if (played.length > 1 && (chem.best || chem.worst)) {
    const good = chem.value >= 0;
    const pair = good ? chem.best : chem.worst;
    out.creative.push({ key: 'chemistry', label: 'Chemistry', word: chem.value > 0.35 ? 'Electric' : chem.value > 0.1 ? 'Good' : chem.value > -0.12 ? 'Ordinary' : 'Poor', tone: chem.value > 0.1 ? 'good' : chem.value > -0.12 ? '' : 'bad', note: pair ? `${name(pair[0])} and ${name(pair[1])} ${good ? 'brought out the best in each other.' : 'never clicked.'}` : 'No pairing made much difference.' });
  }
  out.creative.push(crowd > 0.8 ? { key: 'story', label: 'Pacing', word: 'Crowded', tone: 'bad', note: `Too many characters for ${f.runtime} minutes.` } : over > 0.8 ? { key: 'story', label: 'Pacing', word: 'Overreached', tone: 'warn', note: 'The structure asked for more than the team could manage.' } : { key: 'story', label: 'Pacing', word: cx >= 7 ? 'Ambitious and clear' : 'Clear', tone: 'good', note: cx >= 7 ? 'A complex story that audiences could follow.' : 'A simple shape, cleanly told.' });
  const need = productionNeeds(f);
  const money = adequacy(f.costs.physical, need.physical);
  add(out.creative, 'production', 'Production', c.production, money >= 82 ? 'Spent beyond what the story needed.' : money >= 62 ? 'The budget suited the story.' : 'The budget was thin for this story.');
  add(out.creative, 'post', 'Post-production', c.post, adequacy(f.costs.post, need.post) >= 62 ? 'Enough time and money in the edit.' : 'The edit and effects were short of money.');
  if (!rel?.weeks.length) return out;

  const w = rel.weeks;
  const first = sum(w[0]!.gross);
  const gross = sum(f.gross);
  const reasons: { good: boolean; text: string; k: number }[] = [];
  const why = (k: number, up: string, down: string) => Math.abs(k) >= 0.12 && reasons.push({ good: k > 0, text: k > 0 ? up : down, k: Math.abs(k) });
  const fc = finalForecast(f);
  if (fc && fc.opening > 0) {
    const low = fc.opening / (1 + fc.spread);
    const high = fc.opening * (1 + fc.spread);
    const x = first / fc.opening;
    out.forecast = { kind: fc.kind, low, high, expected: fc.opening, actual: first, word: first > high ? 'Well above the forecast' : first < low ? 'Well below the forecast' : x > 1.12 ? 'Above the midpoint' : x < 0.88 ? 'Below the midpoint' : 'On forecast', tone: first > high ? 'good' : first < low ? 'bad' : '' };
  }
  // Marketing: who heard of it, who wanted it, and who turned up.
  const before = f.tracking.filter((t) => t.week <= rel.week).at(-1);
  if (before) {
    const [aware, want] = [before.aware[0], before.want[0]];
    out.marketing.push({ key: 'aware', label: 'Awareness', word: `${Math.round(aware * 100)}%`, tone: aware >= 0.4 ? 'good' : aware >= 0.15 ? '' : 'warn', note: aware < 0.15 ? 'Most people never heard of it.' : aware >= 0.4 ? 'Few people missed the campaign.' : 'A respectable reach for the money.' });
    out.marketing.push({ key: 'want', label: 'Interest', word: `${Math.round(want * 100)}%`, tone: want >= 0.22 ? 'good' : want >= 0.1 ? '' : 'warn', note: want < 0.1 ? 'Those who knew about it were not curious.' : want >= 0.22 ? 'The idea sold itself.' : 'Some interest, not a must-see.' });
    const came = w[0]!.tickets[0] / Math.max(1, people * aware * want);
    if (w[0]!.screens[0] > 0) out.marketing.push({ key: 'came', label: 'Turnout', word: came >= 0.32 ? 'High' : came >= 0.16 ? 'Normal' : 'Low', tone: came >= 0.32 ? 'good' : came >= 0.16 ? '' : 'warn', note: came < 0.16 ? 'People who wanted to see it did not get around to it in the first week.' : 'Of the people who wanted to see it at home, a healthy share came in the first week.' });
    why((aware - 0.24) * 1.6, 'The campaign reached far more people than most.', 'Too few people had heard of it.');
    why((want - 0.15) * 4, 'People liked the idea of it before it opened.', 'The idea did not appeal to enough people.');
  }
  if (f.campaign && f.campaign.mismatch > 0.35) reasons.push({ good: false, text: 'The campaign promised a different film, and audiences noticed.', k: 0.6 });
  const played0 = w[0]!;
  const per = sum(played0.screens) ? sum(played0.tickets) / 7 / sum(played0.screens) : 0;
  if (rel.unserved > sum(played0.tickets) * 0.2) reasons.push({ good: false, text: 'Showings sold out. More screens would have sold more tickets.', k: 0.5 });
  else if (per < 30 && sum(played0.screens) > 1500) reasons.push({ good: false, text: `It played to half-empty rooms, with ${Math.round(per)} tickets a screen each day.`, k: 0.35 });
  const season = SEASON_DEMAND[weekOfYear(rel.week) - 1]!;
  why((season - 1) * 1.6, 'It opened in a busy week for theatres.', 'It opened in a quiet week for theatres.');
  const fit = seasonBoost(f, rel.week) - 1;
  why(fit * 3, 'The season suited this kind of film.', 'It was the wrong time of year for this kind of film.');
  const me = { seg: segmentAppeal(f), genre: f.genre, genre2: f.genre2, theme: f.theme, theme2: f.theme2 };
  const rivals = Object.values(s.films).filter((g) => g.id !== f.id && g.release && g.release.weeks.length > 0 && Math.abs(g.release.week - rel.week) <= 1 && (g.gross[0] > f.gross[0] * 0.6 || g.budget.physical > f.budget.physical)).map((g) => ({ g, o: overlap(me, { seg: segmentAppeal(g), genre: g.genre, genre2: g.genre2, theme: g.theme, theme2: g.theme2 }) })).sort((a, b) => b.o - a.o);
  if (rivals[0] && rivals[0].o > 0.55) reasons.push({ good: false, text: `${rivals[0].g.title} was after the same audience that week.`, k: rivals[0].o * 0.6 });
  if (w.length > 1) {
    const hold = sum(w[1]!.gross) / Math.max(1, first);
    why((hold - 0.58) * 2.6, `Word of mouth carried it. Audiences rated it ${rec.audience.toFixed(1)} out of 10.`, rec.audience < 6 ? `Word of mouth was poor, at ${rec.audience.toFixed(1)} out of 10, and it fell fast.` : 'It fell fast after opening. The people who wanted it came at once.');
  }
  // What audiences made of it. Nobody could have known these beforehand, but afterwards anyone can see them.
  const caught = resonance(s, f);
  why(Math.abs(caught) > 0.45 ? caught * 0.7 : 0, 'The idea caught on while it was being sold, beyond what anyone paid for.', 'The idea never caught on, however it was sold.');
  const night = turnout(s, f, rel.bookings[0]?.region ?? 0) - 1;
  if (Math.abs(night) > 0.18) reasons.push(night > 0 ? { good: true, text: 'More people turned up on opening night than the tracking said would.', k: 0.42 } : { good: false, text: 'People told the tracking they would come, and stayed at home.', k: 0.42 });
  const run = legs(f);
  if (w.length > 5 && run > 4.6) reasons.push({ good: true, text: `It kept finding new people for ${w.length} weeks and made ${run.toFixed(1)} times its first week.`, k: 0.8 });
  else if (f.stage === 'library' && run < 1.9 && w.length > 1) reasons.push({ good: false, text: 'Nobody was still talking about it after two weeks, and theatres moved on.', k: 0.5 });
  if (w.length > 3 && carry(s, f) > 0.7) reasons.push({ good: true, text: f.script.originality >= 62 ? 'It gave people something they had not seen before, and they passed it on.' : 'It gave people a performance to talk about, and they did.', k: 0.45 });
  const cost = filmCost(f);
  const mult = gross / Math.max(1, reportedBudget(s, f));
  if (f.stage === 'library' || w.length > 4) {
    if (mult >= 4) reasons.push({ good: true, text: `It took ${mult.toFixed(1)} times what it cost to make.`, k: 0.7 });
    else if (mult < 1.6) reasons.push({ good: false, text: 'It cost a lot to make for the size of audience it found.', k: 0.75 });
    if (f.studioId === s.playerId && f.costs.marketing > cost * 0.5 && filmProfit(f) < 0) reasons.push({ good: false, text: 'More than half of what you spent went on marketing and release.', k: 0.45 });
  }
  if (sum(f.gross.slice(1)) > gross * 0.7 && gross > 5e6) reasons.push({ good: true, text: 'Most of its audience was abroad.', k: 0.3 });
  out.commercial = reasons.sort((a, b) => b.k - a.k).slice(0, 6).map(({ good, text }) => ({ good, text }));
  return out;
}
