import type { Attachment, Film } from '../../engine/types';
import { shortOf, standing } from '../../engine/systems/attached';
import { dateShort, usd } from '../format';
import { TalentLink } from '../lib';
import { useGame } from '../store';

/** Who came with a script and what that means today. Interest, a condition and a contract are three different things, and each says which it is. */
export function Attached({ list, budget }: { list: Attachment[]; budget?: Film['budget'] }) {
  const { s } = useGame();
  const line = (a: Attachment): string => {
    const at = standing(s, a);
    const until = `until ${dateShort(s, a.until)}`;
    if (a.status === 'signed') return `Signed for ${usd(a.fee)}. ${at === 'busy' ? 'Another film is in the way for now.' : 'Joins the film when you buy it.'}`;
    if (at === 'busy') return 'Wants to do it, but another film is in the way for now.';
    if (a.status === 'conditional') {
      const short = budget ? shortOf({ budget }, a) : null;
      return `Will do it if production and post have ${usd(a.budget!)} or more, ${until}. ${short === 0 ? 'Your plan has that. ' : short ? `Your plan is ${usd(short)} short. ` : ''}No contract yet.`;
    }
    return `Interested, ${until}. No contract, and the fee is still to agree.`;
  };
  const live = list.filter((a) => standing(s, a) !== 'gone');
  if (!live.length) return null;
  return (
    <div className="stack s4">
      <span className="flabel">Came with the script</span>
      <ul className="stack s4 small">{live.map((a) => <li key={a.talentId}><TalentLink t={s.talent[a.talentId]!} /><span className="dim">, {a.role === 'director' ? 'to direct' : 'to play the lead'}. {line(a)}</span></li>)}</ul>
    </div>
  );
}
