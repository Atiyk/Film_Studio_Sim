import { useState } from 'react';
import { DIGITAL_BUYERS } from '../../../engine/config/digital';
import { BAL } from '../../../engine/config/balance';
import { homeRightsValue, sellHomeRights } from '../../../engine/commands';
import { filmPnl, type PnlGroup } from '../../../engine/insight/pnl';
import type { Film } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { Button, Confirm, cx, Note, Section } from '../../components/ui';
import { pct, usd } from '../../format';
import { profitTone } from '../../lib';
import { act, useGame } from '../../store';
import { Windows } from './Release';

const n = (x: number) => (x < 0 ? `-${usd(-x)}` : usd(x));
/** One film's money to date, from the ticket window to the studio's account. */
export function MoneyTab({ f }: { f: Film }) {
  const { s } = useGame();
  const p = filmPnl(s, f);
  const [open, setOpen] = useState<PnlGroup['id'][]>([]);
  const all = open.length === p.groups.length;
  return (
    <div className="stack s28">
      <Section title="Profit and loss" action={<Button small kind="quiet" onClick={() => setOpen(all ? [] : p.groups.map((g) => g.id))}>{all ? 'Hide detail' : 'Show detail'}</Button>}>
        <div className="panel pnl" data-tour="pnl">
          <div className="pnl-net">
            <span className="dim">{p.net >= 0 ? 'Profit' : 'Loss'}{p.over ? '' : ' so far'}</span>
            <span className={cx('num', profitTone(p.net))}>{n(p.net)}</span>
          </div>
          {p.groups.map((g) => {
            const on = open.includes(g.id);
            return (
              <div key={g.id} className={cx('pnl-group', g.kind === 'memo' && 'memo')}>
                <button type="button" aria-expanded={on} disabled={!g.lines.length} onClick={() => setOpen(on ? open.filter((x) => x !== g.id) : [...open, g.id])}>
                  <span className="grow">{g.label}</span><span className="num">{n(g.amount)}</span>{g.lines.length > 0 && <Icon name={on ? 'up' : 'down'} size={16} />}
                </button>
                {on && <dl>{g.lines.map((l) => <div key={l.label}><dt>{l.label}</dt><dd className="num">{n(l.amount)}</dd></div>)}</dl>}
              </div>
            );
          })}
        </div>
        <p className="small dim prose" style={{ marginTop: 8 }}>
          Only money already paid or received.
          {p.owed >= 1000 && ` ${usd(p.owed)} more is due from distributors.`}
          {f.equity.share > 0 && ` Investors receive ${pct(f.equity.share, 1)} of the income.`}
          {f.library && !f.library.sold && f.library.paid < f.library.total && ` Home and television income is paid over ${BAL.ancillary.years} years.`}
        </p>
      </Section>
      {f.stage === 'released' && <Note>The run is not over. Theatres pay as they go. Distributors pay once their fee and marketing are covered.</Note>}
      <Windows f={f} />
      {f.window && !f.digitalOnly && <Note tone="good">{DIGITAL_BUYERS[f.window.buyer]!.name} paid {usd(f.window.price)} for the first {Math.round((f.window.until - f.window.from) / 52)} years at home.</Note>}
      <HomeRights f={f} />
    </div>
  );
}
/** Trades the income still to come for one payment now. */
function HomeRights({ f }: { f: Film }) {
  const { s } = useGame();
  const [ask, setAsk] = useState(false);
  const v = homeRightsValue(s, f);
  if (!v || f.studioId !== s.playerId) return null;
  return (
    <Section title="Sell the home rights">
      <div className="panel pad stack">
        <p>A buyer will pay {usd(v)} today for all home, streaming and television income still to come.{f.equity.share > 0 && ` Investors take ${pct(f.equity.share, 1)} of either.`}</p>
        <div><Button onClick={() => setAsk(true)}>Sell for {usd(v)}</Button></div>
      </div>
      {ask && <Confirm title="Sell the home rights?" yes={`Take ${usd(v)}`} onClose={() => setAsk(false)} onYes={() => act((g) => sellHomeRights(g, f.id), (x) => `Sold for ${usd(x)}.`)}><p>You take less than the film would bring in over time, for money now. This cannot be undone.</p></Confirm>}
    </Section>
  );
}
