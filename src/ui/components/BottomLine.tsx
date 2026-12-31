import { useState } from 'react';
import { sellHomeRights } from '../../engine/commands';
import { bottomLine } from '../../engine/insight/money';
import type { Film } from '../../engine/types';
import { pct, usd } from '../format';
import { act, useGame } from '../store';
import { Button, Confirm, cx } from './ui';

/** The sale of the home rights, wherever it is offered. */
export function RightsButton({ f, price, small }: { f: Film; price: number; small?: boolean }) {
  const [ask, setAsk] = useState(false);
  return (
    <>
      <Button {...(small ? { small } : {})} onClick={() => setAsk(true)}>Take the {usd(price)}</Button>
      {ask && <Confirm title="Sell the home rights?" yes={`Take ${usd(price)}`} onClose={() => setAsk(false)} onYes={() => act((g) => sellHomeRights(g, f.id), (x) => `Sold for ${usd(x)}.`)}><p>You take less than the film would bring in over time, for money now. This cannot be undone.</p></Confirm>}
    </>
  );
}
/**
 * Whether the film has made money, in one sentence that reads the same everywhere: what came in, what went out, what is still to come and what a
 * buyer would give for that today. It is an account and not an explanation. `quiet` leaves the sale to the page it is on.
 */
export function BottomLine({ f, quiet, level = 'h3' }: { f: Film; quiet?: boolean; level?: 'h2' | 'h3' }) {
  const { s } = useGame();
  const b = bottomLine(s, f);
  const H = level;
  const paid = b.net >= 0;
  const over = f.stage === 'library';
  const later = b.toCome === null ? (f.stage === 'released' ? 'Home and television income starts when the run ends.' : null)
    : b.toCome >= 1000 ? `About ${usd(b.toCome)} of home and television income is still to come.`
    : f.library?.sold ? 'The home rights are sold, so nothing more is due from them.' : 'Nothing more of any size is due.';
  const left = Math.max(1, Math.min(1, (b.spent + b.net) / Math.max(1, b.spent)) * 100);
  return (
    <section className={cx('bottomline', paid ? 'up' : 'down')} aria-label={`${f.title}: the money so far`}>
      <H>{paid ? `${usd(b.net)} profit${over ? '' : ' so far'}` : `${usd(-b.net)} to go before it pays for itself`}</H>
      <div className="fill" aria-hidden="true"><i style={{ width: `${left}%` }} /></div>
      <p>
        {f.equity.amount > 0 ? `It cost ${usd(b.spent)}. Investors carried ${usd(f.equity.amount)} of that. ${usd(b.received)} has come in.` : `You have received ${usd(b.received)} against the ${usd(b.spent)} you spent.`}
        {b.owed >= 1000 && ` Another ${usd(b.owed)} is due from distributors.`}{later && ` ${later}`}
      </p>
      {b.recouping && <p className="small dim">{b.recouping.who} pays you more once {usd(b.recouping.left)} more has reached it, after its fee.</p>}
      {b.rights && !quiet && (
        <div className="row wrap between">
          <p className="grow">A buyer offers {usd(b.rights.price)} today for the home rights.{f.equity.share > 0 && ` Investors take ${pct(f.equity.share, 1)} of it.`} {b.rights.net >= 0 ? `That would leave ${usd(b.rights.net)} profit.` : `That would leave it ${usd(-b.rights.net)} short.`}</p>
          <RightsButton f={f} price={b.rights.price} small />
        </div>
      )}
    </section>
  );
}
