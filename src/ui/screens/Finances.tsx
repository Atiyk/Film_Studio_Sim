import { useMemo, useState } from 'react';
import { debtRoom } from '../../engine/commands';
import { player } from '../../engine/core';
import { weeklyOverhead } from '../../engine/tick';
import type { LedgerEntry } from '../../engine/types';
import { Columns } from '../components/charts';
import { Check, Empty, Facts, More, Section, Segmented, Table } from '../components/ui';
import { dateShort, signed, usd, yearOf } from '../format';
import { FilmLink, myCatalogue, myFilms, outlook, profitTone, worldwide } from '../lib';
import { useGame } from '../store';
import { filmCost } from '../../engine/core';
import { Back } from '../components/Back';

const KIND: Record<LedgerEntry['kind'], string> = { production: 'Production', talent: 'Talent and scripts', rights: 'Rights', marketing: 'Marketing and release', receipts: 'Theatrical receipts', library: 'Home and television', finance: 'Investors and interest', overhead: 'Overhead', other: 'Other' };
export function Finances() {
  const { s, v } = useGame();
  const st = player(s);
  const [show, setShow] = useState(30);
  const [span, setSpan] = useState<'year' | 'all'>('year');
  const from = span === 'year' ? s.week - (s.week % 52) : s.playerStart;
  const byKind = useMemo(() => {
    const m = new Map<LedgerEntry['kind'], { in: number; out: number }>();
    for (const e of s.ledger) if (e.week >= from) {
      const x = m.get(e.kind) ?? { in: 0, out: 0 };
      if (e.amount > 0) x.in += e.amount;
      else x.out -= e.amount;
      m.set(e.kind, x);
    }
    return [...m].map(([kind, x]) => ({ kind, ...x })).sort((a, b) => b.in + b.out - (a.in + a.out));
  }, [s, v, from]); // eslint-disable-line react-hooks/exhaustive-deps
  const films = [...myFilms(s), ...myCatalogue(s).filter((f) => f.stage !== 'released')].filter((f) => filmCost(f) > 0 || f.receipts > 0);
  const [rent, setRent] = useState(false);
  const entries = rent ? s.ledger : s.ledger.filter((e) => e.kind !== 'overhead');
  const recent = entries.slice(-show).reverse();
  const tot = byKind.reduce((a, x) => ({ in: a.in + x.in, out: a.out + x.out }), { in: 0, out: 0 });
  const yrs = st.yearly.slice(-12);
  return (
    <>
      <Back to="studio" title="Finances" />
      <div className="stack s28">
        <Facts items={[['Cash', <span key="c" className={st.cash < 0 ? 'bad' : ''}>{usd(st.cash)}</span>], ['Credit line', usd(debtRoom(s).limit)], ['Overhead', `${usd(weeklyOverhead(s, st))}/wk`], ['Home and television still to come', usd(films.reduce((a, f) => a + outlook(f).toCome, 0))]]} />
        <Section title="In and out" action={<div style={{ width: 210 }}><Segmented label="Period" value={span} onChange={setSpan} options={[{ id: 'year', label: String(yearOf(s, s.week)) }, { id: 'all', label: 'All years' }]} /></div>}>
          <div className="panel">
            {byKind.length ? (
              <Table label="Income and spending by kind" rows={[...byKind, { kind: 'total' as const, ...tot }]} id={(x) => x.kind} me={(x) => x.kind === 'total'} columns={[
                { id: 'k', label: 'Kind', left: true, main: true, show: (x) => (x.kind === 'total' ? 'Total' : KIND[x.kind]) },
                { id: 'in', label: 'In', show: (x) => (x.in ? usd(x.in) : '') },
                { id: 'out', label: 'Out', show: (x) => (x.out ? usd(x.out) : '') },
                { id: 'net', label: 'Net', show: (x) => <span className={profitTone(x.in - x.out)}>{signed(x.in - x.out)}</span> },
              ]} />
            ) : <Empty title="Nothing booked yet" />}
          </div>
        </Section>
        {yrs.length > 1 && (
          <Section title="Year by year">
            <div className="panel pad">
              <Table label="Results by year" rows={[...yrs].reverse()} id={(y) => y.year} columns={[
                { id: 'y', label: 'Year', left: true, show: (y) => y.year }, { id: 'r', label: 'Income', show: (y) => usd(y.revenue) }, { id: 'c', label: 'Spending', show: (y) => usd(y.costs) }, { id: 'n', label: 'Net', show: (y) => <span className={profitTone(y.revenue - y.costs)}>{signed(y.revenue - y.costs)}</span> }, { id: 'e', label: 'Cash at end', hide: true, show: (y) => usd(y.cash) },
              ]} />
              <Columns label="Worldwide gross by year" show={usd} labels={yrs.map((y) => String(y.year))} series={[{ name: 'Worldwide gross', color: 'var(--c0)', points: yrs.map((y) => y.gross) }]} />
              <p className="small dim">Worldwide gross of your films. Your studio receives only part of it.</p>
            </div>
          </Section>
        )}
        <Section title="Film by film">
          <div className="panel">
            {films.length ? (
              <Table label="Profit and loss by film" rows={films} id={(f) => f.id} columns={[
                { id: 't', label: 'Film', left: true, main: true, show: (f) => <FilmLink f={f} /> },
                { id: 'c', label: 'Spent', key: filmCost, show: (f) => usd(filmCost(f)) },
                { id: 'g', label: 'Gross', hide: true, key: worldwide, show: (f) => (worldwide(f) ? usd(worldwide(f)) : '') },
                { id: 'r', label: 'Received', key: (f) => f.receipts, show: (f) => (f.receipts ? usd(f.receipts) : '') },
                { id: 'p', label: 'Profit so far', key: (f) => outlook(f).now, show: (f) => <span className={profitTone(outlook(f).now)}>{signed(outlook(f).now)}</span> },
                { id: 'e', label: 'Still to come', key: (f) => outlook(f).toCome, show: (f) => (outlook(f).toCome ? usd(outlook(f).toCome) : '') },
              ]} />
            ) : <Empty title="No films yet">Each film gets its own account here, from the first script payment to the last television sale.</Empty>}
          </div>
        </Section>
        <Section title="Ledger" action={<Check label="Show overhead" checked={rent} onChange={setRent} />}>
          <div className="panel">
            {recent.length ? <Table label="Ledger entries" rows={recent} step={show} id={(e) => `${e.week}${e.label}${e.filmId}${e.amount}`} columns={[
              { id: 'd', label: 'Week', left: true, show: (e) => <span className="dim">{dateShort(s, e.week)}</span> },
              { id: 'l', label: 'Entry', left: true, main: true, show: (e) => <>{e.label}{e.filmId !== undefined && s.films[e.filmId] && <span className="small dim">, {s.films[e.filmId]!.title}</span>}</> },
              { id: 'a', label: 'Amount', show: (e) => <span className={e.amount > 0 ? 'good' : undefined}>{signed(e.amount)}</span> },
            ]} /> : <Empty title="Nothing booked yet" />}
            {entries.length > show && <More left={entries.length - show} onClick={() => setShow(show + 60)} />}
          </div>
        </Section>
      </div>
    </>
  );
}
