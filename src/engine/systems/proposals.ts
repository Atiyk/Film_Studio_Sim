import { BAL } from '../config/balance';
import { GENRE_DEFS, GENRES } from '../config/genres';
import { news, newId, relOf, rngFor } from '../core';
import { clamp, type Rng } from '../rng';
import type { Film, Franchise, GameState, PactTerms, Property, Proposal, Studio, Talent } from '../types';
import { pactInterest, pactTerms } from './agreements';
import { marketRate, nice } from './casting';
import { makeProperty } from './properties';
import { livingTalent } from './talent';

const K = BAL.proposals;
/**
 * Now and then somebody the industry wants comes to the studio with several films in mind. They ask for more than an ordinary deal: a large payment today, fees that
 * rise, a share of the profit, and money for every film that never happens. What the studio gets is their time at a price agreed now, and often the story they
 * want to make first. Taking it is a choice every time. Nothing here is ever signed by a team, and passing costs nothing.
 */
export const liveProposals = (s: GameState): Proposal[] => s.proposals.filter((p) => p.status === 'open' || p.status === 'final');
/** Standing in the business, on one scale for people paid for their name and people paid for their work. */
const stature = (t: Talent) => (t.kind === 'writer' ? t.reputation : t.fame * 0.6 + t.reputation * 0.5);
const madeWith = (s: GameState, me: Studio, t: Talent): Film[] => t.films.map((id) => s.films[id]).filter((f): f is Film => !!f && f.studioId === me.id && f.reception !== null);
const tied = (s: GameState): number => Object.values(s.agreements).filter((a) => a.studioId === s.playerId).length;

export function stepProposals(s: GameState): Proposal | null {
  const me = s.studios[s.playerId];
  if (!me) return null;
  for (const p of liveProposals(s)) {
    const t = s.talent[p.talentId];
    if (s.week < p.expires && t && t.retired === null && t.pact === null) continue;
    close(s, p, 'ended', t?.pact != null ? 'They signed with another studio.' : t?.retired != null ? 'They have retired.' : 'They did not hear back in time.');
  }
  s.proposals = s.proposals.filter((p) => p.status === 'open' || p.status === 'final' || s.week - p.week < K.memory);
  if (s.week % 4 !== 2 || liveProposals(s).length || tied(s) >= 12) return null;
  if (s.proposals.some((p) => s.week - p.week < K.apart)) return null;
  const out = Object.values(s.films).filter((f) => f.studioId === me.id && f.release && f.release.weeks.length > 0);
  if (out.length < K.films) return null;
  const rng = rngFor(s, 'offers');
  if (!rng.chance(clamp(K.chance + ((me.commercial + me.prestige) / 200) * K.known, 0, K.most))) return null;
  const pool = livingTalent(s).flatMap((t) => {
    if (t.pact !== null || t.awayUntil > s.week || stature(t) < K.stature || s.proposals.some((p) => p.talentId === t.id)) return [];
    const rel = relOf(s, t.id, me.id);
    // Somebody who has worked here knows what they are asking for. A stranger has to have been won over by the studio's name.
    if ((rel?.n ?? 0) === 0 && me.prestige + me.commercial < K.stranger) return [];
    const plan = planFor(s, me, t);
    if (plan.signing > me.cash * K.cash || !pactInterest(s, t, me, 'multi', 1.1, plan).willing) return [];
    return [{ t, plan, w: (1 + (rel?.n ?? 0) * 1.5) * Math.exp((rel?.v ?? 0) / 45 + stature(t) / 60) * { director: 1.6, writer: 1.1, actor: 0.8 }[t.kind] }];
  });
  if (!pool.length) return null;
  const { t, plan } = rng.weighted(pool, (x) => x.w);
  return propose(s, rng, me, t, plan);
}

/** What they ask for: the going rate, more of it the better known they are, and longer for bigger plans. */
function planFor(s: GameState, me: Studio, t: Talent): PactTerms {
  const fr = seriesOf(s, me, t);
  const known = clamp((stature(t) - K.stature) / 45, 0, 1);
  const films = fr ? 2 : known > 0.55 ? 3 : 2;
  const role = fr && t.kind === 'actor' ? (fr.characters.find((c) => c.actorId === t.id)?.id ?? null) : null;
  const years = clamp(films + 2, 3, 6);
  const usual = pactTerms(t, 'multi', films, 1, { raise: 0.15 + known * 0.1, backend: t.kind === 'writer' ? 0 : Math.round((0.02 + known * 0.05) * 200) / 200, franchiseId: fr?.id ?? null, role, years });
  return priced(usual, nice(marketRate(t) * (K.price[0] + known * (K.price[1] - K.price[0]))));
}
/** The same terms at another fee. Everything else they are paid moves with it. */
export function priced(x: PactTerms, base: number): PactTerms {
  let fees = 0;
  for (let i = 0; i < x.films; i++) fees += base * (1 + x.raise) ** i;
  const signing = nice(fees * K.signing);
  const penalty = nice(base * K.penalty);
  return { ...x, base, signing, penalty, floor: signing + penalty * x.films, full: Math.round(signing + fees) };
}
const seriesOf = (s: GameState, me: Studio, t: Talent): Franchise | undefined => (t.kind === 'actor' ? Object.values(s.franchises).find((fr) => fr.ownerId === me.id && !fr.concluded && fr.popularity > 48 && fr.characters.some((c) => c.actorId === t.id && c.popularity > 40)) : undefined);

function propose(s: GameState, rng: Rng, me: Studio, t: Talent, terms: PactTerms): Proposal {
  const before = madeWith(s, me, t);
  const best = before.sort((a, b) => b.reception!.audience - a.reception!.audience)[0];
  const fr = terms.franchiseId !== null ? s.franchises[terms.franchiseId] : undefined;
  const story = t.kind !== 'actor' && rng.chance(K.story) ? storyOf(s, rng, t) : null;
  const p: Proposal = {
    id: newId(s), talentId: t.id, week: s.week, expires: s.week + rng.int(8, 11), status: 'open', countered: false, terms,
    propertyId: story?.id ?? null,
    // How far they would come down is their business. It is fixed when they walk in, so asking twice changes nothing.
    least: nice(terms.base * rng.range(0.78, 0.94)),
    why: fr ? `They want to see ${fr.name} through.` : best ? `You made ${best.title} together, and they want to keep going.` : 'They have watched what your studio makes and want to be part of it.',
    note: '',
  };
  s.proposals.push(p);
  news(s, { kind: 'deal', text: `${t.name} has come to ${me.name} with a plan for ${terms.films} films.`, talentId: t.id, studioId: me.id, weight: 2 });
  return p;
}
/** The film they would make first. It belongs to nobody else while they wait for an answer. */
function storyOf(s: GameState, rng: Rng, t: Talent): Property {
  const g = rng.weighted(GENRES.map((id, i) => ({ id, i })), (x) => Math.exp(t.prof[x.i]! / 14 + t.pref[x.i]!));
  const p = makeProperty(s, rng, { genre: g.id });
  p.kind = 'pitch';
  p.following = 0;
  p.sourceFilmId = null;
  p.originality = Math.round(clamp(rng.normal(66, 11), 20, 97));
  p.attached = t.kind === 'director' ? [{ talentId: t.id, role: 'director', status: 'interested', budget: null, fee: 0, until: s.week + 60 }] : [];
  p.optionUntil = s.week + 14;
  return p;
}
export function close(s: GameState, p: Proposal, status: 'signed' | 'ended', note: string): void {
  p.status = status;
  p.note = note;
  const story = p.propertyId !== null ? s.properties[p.propertyId] : undefined;
  if (status === 'ended' && story && story.ownerId === null) {
    // They take their story with them.
    delete s.properties[story.id];
    p.propertyId = null;
  }
}
/** One answer to one offer. Above what they would settle for, they shake hands. A little below, they name a last price. Far below, they leave. */
export function answerCounter(s: GameState, p: Proposal, base: number): 'agreed' | 'final' | 'gone' {
  p.countered = true;
  if (base >= p.least) {
    p.terms = priced(p.terms, base);
    p.status = 'final';
    p.note = 'They accept your figures. It is yours to sign.';
    return 'agreed';
  }
  if (base >= p.least * 0.85) {
    p.terms = priced(p.terms, nice((p.least + p.terms.base) / 2));
    p.status = 'final';
    p.note = 'They came down as far as they will.';
    return 'final';
  }
  close(s, p, 'ended', 'Your figures were too far apart, and they left.');
  return 'gone';
}
/** What they do, in a few words. */
export const trade = (t: Talent): string => (t.kind === 'actor' ? 'Actor' : t.kind === 'director' ? 'Director' : 'Writer');
export const storyLine = (s: GameState, p: Proposal): string | null => {
  const x = p.propertyId !== null ? s.properties[p.propertyId] : undefined;
  return x ? `${x.title}, ${GENRE_DEFS[x.genre].label.toLowerCase()}` : null;
};
