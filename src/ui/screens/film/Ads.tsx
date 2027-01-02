import { useState } from 'react';
import { redirectCampaign, setDelegation } from '../../../engine/commands';
import { PRIORITIES, PRIORITY_IDS, SPLITS } from '../../../engine/config/marketing';
import { player, spendable } from '../../../engine/core';
import { campaignReport, signals } from '../../../engine/insight/marketing';
import { leftToSpend, planned } from '../../../engine/systems/approval';
import { shiftSplit, splitMoney, suggestBudget } from '../../../engine/systems/brief';
import type { Film, Split } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { Button, KV, MoneyInput, Section, Sheet, Slider } from '../../components/ui';
import { pct, usd } from '../../format';
import { act, useGame } from '../../store';

/** The one figure nobody may go over. Left alone it is nothing at all, and nothing is an answer too. */
export function AdMoney({ f, value, onChange, label = 'Approved for advertising' }: { f: Film; value?: number | null; onChange?: (x: number) => void; label?: string }) {
  const { s } = useGame();
  const now = value === undefined ? f.brief.budget : value;
  const set = onChange ?? ((x: number) => void act((g) => setDelegation(g, f.id, {}, { brief: { ...f.brief, budget: x } })));
  const most = Math.max(0, Math.floor(f.adsPaid + spendable(s, player(s))));
  const ready = f.stage === 'finished' || f.stage === 'scheduled';
  return (
    <div className="stack s8">
      <MoneyInput label={label} value={now} blank="Not decided" min={Math.ceil(f.adsPaid)} max={Math.min(200e6, most)} onChange={set} hint={now === null ? 'Nothing is spent until you decide. None at all is an answer too.' : now <= 0 ? 'No paid advertising, $0 approved. Reviews, news and word of mouth do the work.' : `Nobody spends more than this without asking you.${f.adsPaid ? ` ${usd(f.adsPaid)} spent, ${usd(Math.max(0, now - f.adsPaid))} left.` : ''}`} />
      <div className="actions">
        {ready && <Button small onClick={() => set(Math.max(Math.ceil(f.adsPaid), Math.min(most, suggestBudget(s, f))))}>Suggest a figure</Button>}
        {now === null && <Button small kind="quiet" onClick={() => set(Math.ceil(f.adsPaid))}>{f.adsPaid > 0 ? 'Spend no more' : 'No paid advertising'}</Button>}
      </div>
    </div>
  );
}
/** What the money is for. Moving one share moves the others, so they always come to the whole budget. */
export function Shares({ value, money, onChange }: { value: Split; money: number; onChange: (x: Split) => void }) {
  const amounts = splitMoney(money, value);
  const same = (x: Split) => PRIORITY_IDS.every((k) => x[k] === value[k]);
  return (
    <fieldset className="stack" data-part="shares">
      <legend className="flabel">What it is for</legend>
      <div className="chips" role="group" aria-label="Starting points">{Object.entries(SPLITS).map(([id, x]) => <button key={id} type="button" className="chip" aria-pressed={same(x.split)} onClick={() => onChange({ ...x.split })}>{x.label}</button>)}</div>
      <div className="shares">{PRIORITY_IDS.map((k) => <Slider key={k} label={PRIORITIES[k].label} value={value[k]} min={0} max={100} onChange={(x) => onChange(shiftSplit(value, k, x))} show={(x) => (money > 0 ? `${x}%, ${usd(amounts[k])}` : `${x}%`)} note={PRIORITIES[k].note} />)}</div>
      <p className="small dim">{money > 0 ? 'The shares always add up to 100%.' : 'Shares of nothing are nothing. They count once there is a budget.'}</p>
    </fieldset>
  );
}
/** What was paid, what it went to and who had heard of the film, with what is left still open to change. */
export function CampaignSoFar({ f }: { f: Film }) {
  const [move, setMove] = useState<Split | null>(null);
  const r = campaignReport(f);
  if (!r) return null;
  const heard = signals(f);
  const free = planned(f);
  const open = !!f.release?.selfReleased.length && (f.stage === 'scheduled' || (f.stage === 'released' && f.release.weeks.length < 4)) && free >= 1;
  const none = r.approved !== null && r.approved <= 0 && !r.spent;
  return (
    <Section title={f.stage === 'released' || f.stage === 'library' ? 'The campaign' : 'The campaign so far'} action={open ? <Button small onClick={() => setMove(f.brief.split)}>Move what is left</Button> : undefined}>
      <div className="panel pad stack" data-part="campaign-report">
        {none ? <p>No paid advertising, $0 approved.</p> : (
          <KV items={[
            ['You approved', r.approved === null ? 'Not decided' : usd(r.approved)],
            (r.spent > 0 || r.approved !== null) && ['Spent by you', usd(r.spent)],
            r.left > 0 && f.stage !== 'library' && ['Approved and unspent', usd(r.left)],
            r.theirs > 0 && ['Spent by distributors, under contract', usd(r.theirs)],
          ]} />
        )}
        {r.funded.length > 0 && <div className="stack s4"><h3>What yours went to</h3><KV items={[...r.funded.map((x): [string, string] => [PRIORITIES[x.id].label, usd(x.amount)]), ...(r.once >= 1000 ? [['Trailer, premiere and other moments', usd(r.once)] as [string, string]] : [])]} /></div>}
        {r.aware.length > 0 && <div className="stack s4"><h3>Who had heard of it</h3><KV items={r.aware.map((x): [string, string] => [x.place, x.open !== null && f.release!.weeks.length ? `${pct(x.first)} at first, ${pct(x.open)} when it opened${x.now > x.open + 0.01 ? `, ${pct(x.now)} now` : ''}` : `${pct(x.first)} at first, ${pct(x.now)} now`])} /></div>}
        {heard.map((x) => <div key={x.text} className="row s6 top"><span className={x.good ? 'good' : 'warn'} style={{ paddingTop: 2 }}><Icon name={x.good ? 'up' : 'down'} size={16} /></span><span className="grow">{x.text}</span>{open && x.split && <Button small onClick={() => setMove(x.split)}>Answer it</Button>}</div>)}
      </div>
      {move && <Move f={f} start={move} money={Math.min(free, leftToSpend(f))} onClose={() => setMove(null)} />}
    </Section>
  );
}
function Move({ f, start, money, onClose }: { f: Film; start: Split; money: number; onClose: () => void }) {
  const [x, setX] = useState(start);
  return (
    <Sheet title="Move what is left" onClose={onClose} footer={<div className="actions"><Button kind="primary" once onClick={() => { if (act((g) => redirectCampaign(g, f.id, x), 'The rest of the campaign follows the new plan.')) onClose(); }}>Use these shares</Button><Button onClick={onClose}>Cancel</Button></div>}>
      <div className="stack"><p className="dim">{usd(money)} has not been spent. The total stays the same, and what is already paid for stays where it went.</p><Shares value={x} money={money} onChange={setX} /></div>
    </Sheet>
  );
}
