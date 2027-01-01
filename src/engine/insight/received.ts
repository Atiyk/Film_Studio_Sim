import { NA, REGIONS } from '../config/regions';
import { sum } from '../core';
import { isCore } from '../systems/audience';
import { segmentAppeal } from '../systems/filmmath';
import { heartOf, keyParts } from '../systems/weights';
import type { Film, GameState } from '../types';
import { reportedBudget } from './market';
import { seen } from './performances';

/** The kinds of moviegoer, in the order of `SEGMENTS`, as somebody would say it in a sentence. */
const CROWD = ['families', 'teenagers', 'couples', 'thrill seekers', 'horror fans', 'older audiences', 'film lovers', 'people who come out for big films'];
/** Who is speaking. Critics have seen it before it opens, audiences once it has, and the box office only when there are weeks to count. */
export type Voice = 'Critics' | 'Audiences' | 'Box office';
export interface Said { who: Voice; text: string; good: boolean }

/**
 * What was particular about how one film was received, in a few sentences. Each is read from something already settled: the finished performances, the
 * reasons the reviews were written from, who bought tickets and where. Nothing here is rolled, and nothing says why a film made what it made.
 */
export function received(s: GameState, f: Film): Said[] {
  const r = f.reception;
  if (!r || !seen(s, f)) return [];
  const out: Said[] = [];
  const say = (who: Voice, good: boolean, text: string) => out.push({ who, good, text });
  const name = (id: number | null | undefined) => (id === null || id === undefined ? null : s.talent[id]?.name ?? null);
  const why = (key: string, good: boolean) => r.reasons.find((x) => x.key === key && x.good === good);

  // The work.
  const played = f.characters.filter((c) => c.actorId !== null && c.importance !== 'minor' && c.perf !== undefined);
  const lead = played.find((c) => c.importance === 'lead');
  const best = played.filter((c) => c.importance === 'supporting').sort((a, b) => b.perf! - a.perf! || a.id - b.id)[0];
  const pair = f.chem?.slice().sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0];
  const two = pair && [pair.a, pair.b].map((id) => name(f.characters.find((c) => c.id === id)?.actorId));
  const group = heartOf(f) === 'group' ? keyParts(f).filter((c) => c.perf !== undefined) : [];
  if (lead && best && best.perf! >= 70 && best.perf! - lead.perf! >= 12) say('Critics', true, `${name(best.actorId)} stood out in a supporting part${lead.perf! < 52 ? `, and ${name(lead.actorId)} was uneven in the lead` : ''}.`);
  else if (group.length >= 5 && group.every((c) => c.perf! >= 62)) say('Critics', true, 'The whole group was good, down to the smaller parts.');
  else if (lead && lead.perf! >= 80) say('Critics', true, `${name(lead.actorId)} gave the performance they wrote about.`);
  const director = name(f.directorId);
  if (director && why('direction', true) && why('script', false)) say('Critics', true, `They praised how ${director} directed it and thought less of the writing.`);
  else if (director && why('script', true) && why('direction', false)) say('Critics', true, `They admired the writing more than the way ${director} filmed it.`);
  const known = pair && two?.[0] && two[1] && f.characters.filter((c) => c.id === pair.a || c.id === pair.b).every((c) => c.importance !== 'minor');
  const love = known && ['romanticInterest', 'romanticPartner', 'exPartner'].includes(f.relations.find((x) => (x.a === pair.a && x.b === pair.b) || (x.a === pair.b && x.b === pair.a))?.type ?? '');
  if (known && pair.v > 0.58) say(r.votes ? 'Audiences' : 'Critics', true, love ? `They believed in ${two[0]} and ${two[1]} as a couple.` : `They liked ${two[0]} and ${two[1]} best when the two were together.`);
  else if (known && pair.v < -0.5) say(r.votes ? 'Audiences' : 'Critics', false, love ? `Few believed in ${two[0]} and ${two[1]} as a couple.` : `Few felt much between ${two[0]} and ${two[1]}.`);

  // The public.
  const weeks = f.release?.weeks.length ?? 0;
  if (r.votes && r.critics >= 65 && r.audience < 6) say('Audiences', false, 'They liked it far less than critics did.');
  else if (r.votes && r.critics < 50 && r.audience >= 7) say('Audiences', true, 'They liked it far more than critics did.');
  const c = r.crowd;
  if (c && weeks >= 3) {
    const all = sum(c.saw);
    const core = isCore(segmentAppeal(f));
    const typical = all > 0 ? sum(c.liked.map((x, i) => x * c.saw[i]!)) / all : 0;
    const i = c.liked.map((x, g) => ({ x, g })).filter(({ g }) => !core[g] && c.saw[g]! / Math.max(1, all) >= 0.06).sort((a, b) => b.x - a.x)[0];
    if (i && i.x >= 7 && i.x - typical >= 0.45) say('Audiences', true, `It was not made for ${CROWD[i.g]}, and they were among those who liked it most.`);
  }

  // The tickets, once most of them have been sold.
  const gross = sum(f.gross);
  if (weeks >= 6 || (f.stage === 'library' && weeks > 0)) {
    const budget = Math.max(1, reportedBudget(s, f));
    if (gross > Math.max(20e6, budget * 4) && r.critics >= 35 && r.critics <= 58) say('Box office', true, 'It sold a great many tickets, and critics never agreed about it.');
    else if (r.critics >= 80 && gross < budget * 1.2) say('Box office', false, 'Critics admired it, and not many people went to see it.');
    else {
      const far = f.gross.map((x, i) => ({ i, x })).filter((x) => x.i !== NA).sort((a, b) => b.x - a.x)[0];
      if (far && gross > 5e6 && f.release!.bookings.some((b) => b.region === NA) && far.x > f.gross[NA]! * 1.15) say('Box office', true, `It took more in ${REGIONS[far.i]!.name} than at home.`);
    }
  }
  return out.slice(0, 4);
}
