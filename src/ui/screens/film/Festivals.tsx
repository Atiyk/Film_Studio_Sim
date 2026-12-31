import { useState } from 'react';
import { sendToFestival, uncovered } from '../../../engine/commands';
import { FESTIVAL, FESTIVAL_RULES, FESTIVALS } from '../../../engine/config/festivals';
import { festivalBlock, nextHeld, pending, roomWord, shownAt } from '../../../engine/systems/festivals';
import type { Film } from '../../../engine/types';
import { Button, Confirm, Section } from '../../components/ui';
import { dateShort, exact, plural, usd } from '../../format';
import { act, useGame } from '../../store';

/** The answers a festival can give, as the film's own record of where it has been. */
export function FestivalRecord({ f }: { f: Film }) {
  const { s } = useGame();
  if (!f.festivals.length) return null;
  return (
    <ul className="panel rows">
      {f.festivals.map((r) => (
        <li key={r.id} className="item"><span className="grow"><span className="strong" style={{ display: 'block' }}>{FESTIVAL[r.id]!.name}</span><span className="small dim">{
          r.status === 'sent' ? `Sent. It answers ${dateShort(s, r.answer)}, and shows its films ${dateShort(s, r.week)}.`
          : r.status === 'chosen' ? `Chosen. It plays ${dateShort(s, r.week)}.`
          : r.status === 'shown' ? `Played ${dateShort(s, r.week)}. ${r.critics}% of critics approve of it.`
          : r.status === 'passed' ? 'Not chosen.' : 'Withdrawn, because the film was no longer free to go.'}</span></span>
          {r.status === 'shown' && <span className="strong">{roomWord(r.room!)} reception</span>}
          <span className="small dim num">{usd(r.paid)}</span></li>
      ))}
    </ul>
  );
}
/** An optional way to begin: show the film to strangers before selling it. It costs weeks and a little money, and it can go badly. */
export function Festivals({ f }: { f: Film }) {
  const { s } = useGame();
  const [ask, setAsk] = useState<string | null>(null);
  const open = pending(f) || shownAt(f) ? [] : FESTIVALS.filter((x) => festivalBlock(s, f, x) === null).sort((a, b) => nextHeld(s, a) - nextHeld(s, b));
  if (!open.length && !f.festivals.length) return null;
  const sold = uncovered(f).length === 0;
  const x = ask !== null ? FESTIVAL[ask] : undefined;
  return (
    <Section title={f.festivals.length ? 'Festivals' : 'Show it at a festival first'}>
      <div className="stack s8">
        <FestivalRecord f={f} />
        {open.length > 0 && (
          <>
            <p className="dim">Optional. {sold ? 'People hear about the film.' : 'Buyers who are there may bid afterwards, and people hear about the film.'} It may also be turned down, or play to a cool room.</p>
            <ul className="panel rows">
              {open.map((y) => (
                <li key={y.id} className="item"><span className="grow"><span className="strong" style={{ display: 'block' }}>{y.name}</span><span className="small dim">{y.note} Next one {dateShort(s, nextHeld(s, y))}, {plural(nextHeld(s, y) - s.week, 'week')} from now.</span></span><Button small onClick={() => setAsk(y.id)}>Send it</Button></li>
              ))}
            </ul>
          </>
        )}
      </div>
      {x && (
        <Confirm title={`Send ${f.title} to ${x.name}?`} yes={`Pay ${exact(x.fee)}`} onClose={() => setAsk(null)} onYes={() => act((g) => sendToFestival(g, f.id, x.id), `${f.title} is on its way to ${x.name}.`)}>
          <div className="stack s8">
            <p>{exact(x.fee)} today, and {exact(x.travel)} more for prints and travel if it is chosen. The answer comes {dateShort(s, nextHeld(s, x) - FESTIVAL_RULES.answers)}.</p>
            <p>{f.stage === 'scheduled' ? 'The release date stands.' : 'Offers you already have still lapse on their own dates. Signing one, or picking a date after the festival, does not stop the film from going.'} If it opens before {dateShort(s, nextHeld(s, x))} the place is given up and the money is not returned.</p>
          </div>
        </Confirm>
      )}
    </Section>
  );
}
