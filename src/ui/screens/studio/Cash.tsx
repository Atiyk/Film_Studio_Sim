import { useMemo, useState } from 'react';
import { borrow, debtRoom, payOff } from '../../../engine/commands';
import { player, sum } from '../../../engine/core';
import { periods } from '../../../engine/insight/accounts';
import { commitments } from '../../../engine/insight/slate';
import { outlook } from '../../../engine/insight/finance';
import { recordLine } from '../../../engine/systems/access';
import { loanTerms } from '../../../engine/systems/loans';
import type { LedgerEntry } from '../../../engine/types';
import { LineChart } from '../../components/charts';
import { Icon } from '../../components/Icon';
import { Button, Check, Empty, KV, More, MoneyInput, Section, Sheet, Table } from '../../components/ui';
import { dateShort, signed, usd, yearShort } from '../../format';
import { href } from '../../router';
import { act, useGame } from '../../store';

/** Money in the bank, what is already promised, and borrowing. Each film's own results are on the film's page. */
export function Cash() {
  const { s, v } = useGame();
  const { h, old } = useMemo(() => ({ h: outlook(s), old: periods(s, 'quarter').reverse().slice(-20) }), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const due = h.production + h.marketing + h.payroll + h.loans + h.retainers;
  return (
    <div className="stack s28">
      <div className="two even">
        <Section title="Cash in the bank"><div className="panel pad">{old.length > 1 ? <LineChart label="Cash at the end of each quarter" show={usd} floor={Math.min(0, ...old.map((q) => q.close))} base={0} labels={old.map((q) => `Q${q.quarter} ${yearShort(q.year)}`)} series={[{ name: 'Cash', color: 'var(--c0)', points: old.map((q) => q.close) }]} /> : <p className="dim">{usd(player(s).cash)} today. The chart starts after the first quarter.</p>}</div></Section>
        <Section title="Going out over the next twelve months">
          <div className="panel pad">{due > 0 ? <KV items={[h.production > 0 && ['Films in production', usd(h.production)], h.marketing > 0 && ['Campaigns', usd(h.marketing)], h.production + h.marketing > 0 && h.payroll + h.retainers + h.loans > 0 && ['Committed to films', <b key="c">{usd(h.production + h.marketing)}</b>], h.payroll > 0 && ['Departments', usd(h.payroll)], h.retainers > 0 && ['Talent agreements', usd(h.retainers)], h.loans > 0 && ['Loan payments', usd(h.loans)], ['Total', usd(due), 'total'], h.penalties > 0 && ['Owed if promised films are never made', usd(h.penalties)]]} /> : <p className="dim">Nothing. The studio owes nobody and has no running costs.</p>}</div>
        </Section>
      </div>
      <Promises />
      <Borrowing />
      <Ledger />
    </div>
  );
}
/** Agreements and options, soonest to end first. Each one links to where it is kept or used. */
function Promises() {
  const { s, v } = useGame();
  const list = useMemo(() => commitments(s), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!list.length) return null;
  return (
    <Section title="Promises and options">
      <div className="panel rows">
        {list.map((c) => (
          <a key={c.key} className="item" href={href(c.to[0], c.to[1])}>
            <span className="grow"><span className="strong" style={{ display: 'block' }}>{c.who}</span><span className="small dim">{c.text}. {c.kind === 'option' ? 'Ends' : 'Until'} {dateShort(s, c.until)}</span></span>
            {c.amount > 0 && <span className="small" style={{ textAlign: 'right' }}><span className="num strong" style={{ display: 'block' }}>{usd(c.amount)}</span><span className="dim">{c.kind === 'option' ? 'to buy it' : 'if unused'}</span></span>}
            <Icon name="right" size={16} />
          </a>
        ))}
      </div>
    </Section>
  );
}
function Borrowing() {
  const { s } = useGame();
  const [open, setOpen] = useState(false);
  const st = player(s);
  const room = debtRoom(s);
  const t = loanTerms(s);
  return (
    <Section title="Borrowing">
      <div className="panel rows">
        {st.cash < 0 && <div className="item"><span className="grow"><span className="strong" style={{ display: 'block' }}>{usd(-st.cash)} on credit</span><span className="small dim">{(room.interest * 5200).toFixed(0)}% a year, up to {usd(room.limit)}</span></span></div>}
        {s.loans.map((l) => <div key={l.id} className="item"><span className="grow"><span className="strong" style={{ display: 'block' }}>{usd(l.balance)} left of {usd(l.principal)}</span><span className="small dim">{usd(l.payment)} a week at {(l.rate * 5200).toFixed(1)}% a year{l.kind === 'rescue' && ', rescue terms'}</span></span><Button small disabled={st.cash <= 0} why="You have no cash to pay with." onClick={() => act((g) => payOff(g, l.id, Math.min(l.balance, Math.max(0, st.cash))), 'Paid.')}>{st.cash >= l.balance ? 'Pay off' : 'Pay what you can'}</Button></div>)}
        <div className="item"><span className="grow small dim">{t.most >= 100_000 ? `A bank would lend up to ${usd(t.most)} at ${(t.rate * 5200).toFixed(1)}% a year.` : 'Banks lend against a track record and home income under contract. Release something first.'}{t.most >= 100_000 && recordLine(s, s.playerId) && ` ${recordLine(s, s.playerId)}`}{s.loans.length === 0 && ' Investors, chosen on a film’s budget page, are the other way to share its cost.'}</span>{t.most >= 100_000 && s.loans.length < 4 && <Button small onClick={() => setOpen(true)}>Borrow</Button>}</div>
      </div>
      {open && <BorrowSheet onClose={() => setOpen(false)} />}
    </Section>
  );
}
function BorrowSheet({ onClose }: { onClose: () => void }) {
  const { s } = useGame();
  const t = loanTerms(s);
  const [x, setX] = useState(Math.min(t.most, Math.max(100_000, Math.round(t.most / 2 / 100_000) * 100_000)));
  const weekly = t.payment(x);
  return (
    <Sheet title="Borrow from a bank" onClose={onClose} footer={<div className="actions"><Button kind="primary" disabled={x < 100_000 || x > t.most} why={`Between $100K and ${usd(t.most)}`} onClick={() => { if (act((g) => borrow(g, x), `${usd(x)} is in the account.`)) onClose(); }}>Borrow {usd(x)}</Button><Button onClick={onClose}>Cancel</Button></div>}>
      <div className="stack">
        <MoneyInput label="Amount" value={x} onChange={setX} min={0} hint={`Up to ${usd(t.most)}.`} />
        <KV items={[['Interest', `${(t.rate * 5200).toFixed(1)}% a year`], ['Every week', usd(weekly)], ['A year', usd(weekly * 52)]]} />
        <p className="small dim">Paid back in level weekly payments over about three years, whether or not a film is earning. A loan uses up the credit line by the same amount. You can pay it off early at no cost.</p>
      </div>
    </Sheet>
  );
}
const LIMIT = 25;
function Ledger() {
  const { s } = useGame();
  const [show, setShow] = useState(LIMIT);
  const [small, setSmall] = useState(false);
  const routine = (e: LedgerEntry) => e.kind === 'payroll' || e.kind === 'overhead' || e.kind === 'interest';
  const entries = small ? s.ledger : s.ledger.filter((e) => !routine(e));
  const recent = entries.slice(-show).reverse();
  return (
    <Section title="In and out" action={s.ledger.some(routine) ? <Check label="Show weekly costs" checked={small} onChange={setSmall} /> : undefined}>
      <div className="panel">
        {recent.length ? <Table label="Money in and out" rows={recent} step={show} id={(e) => `${e.week}${e.label}${e.filmId}${e.amount}`} columns={[
          { id: 'd', label: 'Week', left: true, show: (e) => <span className="dim nowrap">{dateShort(s, e.week)}</span> },
          { id: 'l', label: 'Entry', left: true, main: true, show: (e) => <>{e.label}{e.filmId !== undefined && s.films[e.filmId] && <span className="small dim">, {s.films[e.filmId]!.title}</span>}</> },
          { id: 'a', label: 'Amount', show: (e) => <span className={e.amount > 0 ? 'good' : undefined}>{signed(e.amount)}</span> },
        ]} /> : <Empty title="Nothing yet" />}
        {entries.length > show && <More left={entries.length - show} onClick={() => setShow(show + 60)} />}
      </div>
    </Section>
  );
}
export const owedTotal = (loans: { balance: number }[], cash: number) => sum(loans.map((l) => l.balance)) + Math.max(0, -cash);
