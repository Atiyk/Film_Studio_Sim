import { bumpRel, news, relValue, rngFor } from '../core';
import { clamp } from '../rng';
import type { Film, GameState, Talent } from '../types';
import { ask } from './production';
import { livingTalent, logTalent } from './talent';

const attachedTo = (s: GameState, t: Talent): Film | null => {
  const b = t.bookings.find((x) => x.end > s.week && s.films[x.filmId]?.studioId === s.playerId);
  return b ? s.films[b.filmId]! : null;
};

/** Life outside the studio gates. Rates are low on purpose: about one item every few weeks across the whole industry. */
export function stepWorldEvents(s: GameState): void {
  const rng = rngFor(s, 'talent');
  if (!rng.chance(0.17)) return;
  const people = livingTalent(s, rng.chance(0.85) ? 'actor' : 'director');
  const t = rng.weighted(people, (x) => 2 + x.fame ** 1.4 * (x.traits.includes('outgoing') || x.traits.includes('temperamental') ? 1.6 : x.traits.includes('private') ? 0.35 : 1));
  const f = attachedTo(s, t);
  const kind = rng.weighted(['viral', 'feud', 'allegation', 'misconduct', 'pause', 'range'] as const, (k) => ({ viral: 4, feud: 2.4, allegation: 1.1, misconduct: 0.5, pause: 0.9, range: 1.6 })[k]);
  if (kind === 'viral') {
    const gain = rng.range(0.08, 0.45);
    t.followers = Math.round(t.followers * (1 + gain) + 4000);
    t.fame = clamp(t.fame + rng.range(0.5, 3), 0, 99);
    logTalent(s, t, 'Went viral.');
    if (t.fame > 35) news(s, { kind: 'career', text: `A clip of ${t.name} is everywhere this week. Their following is up ${Math.round(gain * 100)}%.`, talentId: t.id, weight: 1 });
  } else if (kind === 'feud') {
    const rivals = people.filter((x) => x.id !== t.id && (relValue(s, t.id, x.id) < 5 || rng.chance(0.05)) && x.fame > 20);
    if (!rivals.length) return;
    const o = rng.pick(rivals);
    bumpRel(s, t.id, o.id, -22);
    t.reputation = clamp(t.reputation - 1.5, 0, 99);
    logTalent(s, t, `Fell out publicly with ${o.name}.`);
    if (t.fame > 40) news(s, { kind: 'trouble', text: `${t.name} and ${o.name} are trading barbs in interviews. Do not seat them together.`, talentId: t.id, weight: 1 });
  } else if (kind === 'pause') {
    if (t.bookings.some((b) => b.end > s.week)) return;
    const weeks = rng.int(20, 60);
    t.awayUntil = s.week + weeks;
    logTalent(s, t, 'Stepped away from work for a while.');
    if (t.fame > 45) news(s, { kind: 'career', text: `${t.name} is taking time away from the screen.`, talentId: t.id, weight: 1 });
  } else if (kind === 'range') {
    t.form = clamp(t.form + 0.6, -1, 1);
    logTalent(s, t, 'Went back to the stage and came back sharper.');
  } else {
    // An allegation is not a finding. Some are later shown to be empty; some are not.
    const serious = kind === 'misconduct';
    const hit = serious ? rng.range(12, 24) : rng.range(3, 8);
    t.reputation = clamp(t.reputation - hit, 2, 99);
    logTalent(s, t, serious ? 'An independent review confirmed serious misconduct.' : 'Was the subject of an unverified allegation.');
    if (serious && !t.bookings.some((b) => b.end > s.week)) t.awayUntil = s.week + rng.int(40, 110);
    if (t.fame > 30 || f) news(s, { kind: 'trouble', text: serious ? `An independent review has upheld a serious misconduct complaint against ${t.name}.` : `${t.name} denies an allegation reported this week. Nothing has been verified.`, talentId: t.id, ...(f ? { filmId: f.id } : {}), weight: 2 });
    if (f && !f.delegate.production)
      ask(s, {
        kind: 'controversy',
        film: f,
        title: serious ? `Misconduct finding against ${t.name}` : `An allegation about ${t.name}`,
        body: serious ? `A review has confirmed serious misconduct by ${t.name}, who is working on ${f.title}. Your crew is waiting to hear what you will do.` : `${t.name}, who is working on ${f.title}, faces an allegation that nobody has verified. Reporters want a statement.`,
        options: [
          { id: 'support', label: `Stand by ${t.name}`, detail: serious ? 'They will be grateful. Few others will.' : 'Shows loyalty before the facts are known.' },
          { id: 'review', label: 'Commission an independent review', detail: 'Costs $60K. Fair to everyone involved.' },
          { id: 'distance', label: 'Distance the studio', detail: 'Protects the studio in the press. Ends the relationship.' },
        ],
        fallback: 'review',
        weeks: 2,
        data: { talentId: t.id, serious: serious ? 1 : 0 },
      });
  }
}
