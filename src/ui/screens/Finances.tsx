import { useMemo, useState } from 'react';
import { debtRoom } from '../../engine/commands';
import { filmBooks, outlook as project, plannedSpend, trouble } from '../../engine/insight/finance';
import { player } from '../../engine/core';
import { weeklyOverhead } from '../../engine/tick';
import type { LedgerEntry } from '../../engine/types';
import { Columns, LineChart } from '../components/charts';
import { Check, Empty, Facts, KV, More, Note, Section, Segmented, Table } from '../components/ui';
import { dateShort, signed, STAGE_LABEL, usd, yearAt, yearShort, yearText } from '../format';
import { href } from '../router';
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
  const books = films.map((f) => filmBooks(s, f));
  const h = project(s, weeklyOverhead(s, st));
  const risk = trouble(s, h);
  const planned = plannedSpend(s);
  const series = Object.values(s.franchises).map((fr) => ({ fr, list: films.filter((f) => f.franchiseId === fr.id) })).filter((x) => x.list.length);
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
        {risk && <Note tone={risk === 'limit' ? 'bad' : 'warn'}>{risk === 'limit' ? `On current plans cash falls past your credit limit around ${dateShort(s, h.low.week)}. Delay something, find investors, or bring in a distributor.` : `On current plans you will be living on credit around ${dateShort(s, h.low.week)}, at about ${usd(h.low.cash)}.`}</Note>}
        <Section title="The year ahead">
          <div className="two even">
            <div className="panel pad stack"><LineChart label="Projected cash" floor={Math.min(0, h.low.cash)} base={0} show={usd} labels={h.points.map((p) => dateShort(s, p.week))} series={[{ name: 'Projected cash', color: 'var(--c0)', points: h.points.map((p) => p.cash) }]} /><p className="small dim">Assumes every commitment is met, films perform as the trade expects, and you start nothing new. Lowest point: {usd(h.low.cash)}, {dateShort(s, h.low.week)}.</p></div>
            <div className="panel pad"><KV items={[['Production still to pay', `-${usd(h.production)}`], ['Marketing still to pay', `-${usd(h.marketing)}`], h.retainers > 0 && ['Talent retainers', `-${usd(h.retainers)}`], ['Overhead', `-${usd(h.overhead)}`], ['From theatres you booked', usd(h.theatrical)], ['From distributors', usd(h.distribution)], ['Home and television', usd(h.library)], ['Expected change', signed(h.theatrical + h.distribution + h.library - h.production - h.marketing - h.retainers - h.overhead), 'total'], h.penalties > 0 && ['Owed to talent if promised films are never made', usd(h.penalties)], planned > 0 && ['Planned for films not yet greenlit', usd(planned)]]} /></div>
          </div>
        </Section>
        <Section title="In and out" action={<div style={{ width: 210 }}><Segmented label="Period" value={span} onChange={setSpan} options={[{ id: 'year', label: yearAt(s, s.week) }, { id: 'all', label: 'All years' }]} /></div>}>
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
                { id: 'y', label: 'Year', left: true, show: (y) => yearText(y.year) }, { id: 'r', label: 'Income', show: (y) => usd(y.revenue) }, { id: 'c', label: 'Spending', show: (y) => usd(y.costs) }, { id: 'n', label: 'Net', show: (y) => <span className={profitTone(y.revenue - y.costs)}>{signed(y.revenue - y.costs)}</span> }, { id: 'e', label: 'Cash at end', hide: true, show: (y) => usd(y.cash) },
              ]} />
              <Columns label="Worldwide gross by year" show={usd} labels={yrs.map((y) => yearShort(y.year))} series={[{ name: 'Worldwide gross', color: 'var(--c0)', points: yrs.map((y) => y.gross) }]} />
              <p className="small dim">Worldwide gross of your films. Your studio receives only part of it.</p>
            </div>
          </Section>
        )}
        <Section title="Film by film">
          <div className="panel">
            {films.length ? (
              <Table label="Profit and loss by film" rows={books} id={(x) => x.film.id} go={(x) => href('film', x.film.id)} columns={[
                { id: 't', label: 'Film', left: true, main: true, show: ({ film }) => <><FilmLink f={film} /><div className="small dim">{STAGE_LABEL[film.stage]}</div></> },
                { id: 'a', label: 'Approved', hide: true, key: (x) => x.approved ?? 0, show: (x) => (x.approved ? usd(x.approved) : '-') },
                { id: 'c', label: 'Spent', key: (x) => x.spent, show: (x) => usd(x.spent) },
                { id: 'o', label: 'Still owed', key: (x) => x.committed + x.marketing, show: (x) => (x.committed + x.marketing ? usd(x.committed + x.marketing) : '-') },
                { id: 'g', label: 'Gross', hide: true, key: (x) => worldwide(x.film), show: (x) => (worldwide(x.film) ? usd(worldwide(x.film)) : '-') },
                { id: 'r', label: 'Received', key: (x) => x.received, show: (x) => (x.received ? usd(x.received) : '-') },
                { id: 'e', label: 'Expected', key: (x) => x.toCome ?? 0, show: (x) => (x.toCome ? usd(x.toCome) : '-') },
                { id: 'p', label: 'Expected profit', key: (x) => x.result ?? -1e12, show: (x) => (x.result === null ? <span className="dim">Too early</span> : <span className={profitTone(x.result)}>{signed(x.result)}</span>) },
              ]} />
            ) : <Empty title="No films yet">Each film gets its own account here, from the first script payment to the last television sale.</Empty>}
          </div>
        </Section>
        {series.length > 0 && <Section title="Series by series"><div className="panel"><Table label="Profit by series" rows={series} id={(x) => x.fr.id} go={(x) => href('series', x.fr.id)} columns={[{ id: 'n', label: 'Series', left: true, main: true, show: (x) => <a className="strong" href={href('series', x.fr.id)}>{x.fr.name}</a> }, { id: 'f', label: 'Your films', show: (x) => x.list.length }, { id: 'g', label: 'Worldwide', show: (x) => usd(x.list.reduce((a, f) => a + worldwide(f), 0)) }, { id: 'p', label: 'Profit so far', show: (x) => { const p = x.list.reduce((a, f) => a + outlook(f).now, 0); return <span className={profitTone(p)}>{signed(p)}</span>; } }]} /></div></Section>}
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
