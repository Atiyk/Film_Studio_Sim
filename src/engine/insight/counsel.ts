import { advises } from '../systems/authority';
import { exposure } from '../systems/budget';
import type { Decision, GameState } from '../types';

/**
 * What the production team would do about a problem on set, when it may advise and not decide. It reads what the player can read: the budget that is left, who
 * the people are and what a test audience said. It is an opinion, and nothing here knows how the answer will turn out.
 */
export function counsel(s: GameState, d: Decision): { pick: string; why: string } | null {
  const f = d.filmId !== null ? s.films[d.filmId] : undefined;
  if (f && d.kind === 'vision') {
    const t = s.talent[d.data.talentId!];
    if (!t || !advises(s, f, t.kind === 'director' ? 'casting' : 'writing')) return null;
    return t.skills[1] >= 62 ? { pick: 'trust', why: `Ideas are what ${t.name} is known for.` } : { pick: 'brief', why: `${t.name} is stronger at carrying out a brief than at changing one.` };
  }
  if (!f || !advises(s, f, 'production')) return null;
  const has = (id: string) => d.options.some((o) => o.id === id);
  const say = (pick: string, why: string) => (has(pick) ? { pick, why } : null);
  const room = exposure(f).room;
  switch (d.kind) {
    case 'overrun': return room >= (d.data.cost ?? 0) ? say('pay', 'The contingency covers it.') : say('trim', 'The contingency does not cover it.');
    case 'injury': return say('wait', 'The part cannot be shot properly without them.');
    case 'onset': return f.weeksLeft > 2 ? say('mediate', 'There are weeks of shooting left for it to get worse.') : say('ignore', 'The shoot is nearly over.');
    case 'creative': {
      const [a, b] = [s.talent[d.data.a!], s.talent[d.data.b!]];
      if (!a || !b) return null;
      const gap = a.skills[0] - b.skills[0];
      return gap > 12 ? say('backA', `${a.name} has the stronger record.`) : gap < -12 ? say('backB', `${b.name} has the stronger record.`) : say('middle', 'Neither is clearly the better judge.');
    }
    case 'test': {
      const t = f.test;
      if (!t?.weak) return say('keep', 'The room found nothing that is clearly broken.');
      return t.weak === 'post' ? say('recut', 'The trouble is in the edit, and a new cut is the cheaper way at it.') : room > 0 ? say('reshoot', 'A new cut cannot mend what the room disliked.') : say('keep', 'There is no budget left for changes.');
    }
    case 'talent': return (d.data.grade ?? 0) > 0 ? say('review', 'It is fair to everybody while the facts are open.') : say('support', 'It costs nothing and they will remember it.');
    default: return null;
  }
}
