import { useMemo, useState } from 'react';
import { borrow, debtRoom, payOff } from '../../engine/commands';
import { GENRE_DEFS } from '../../engine/config/genres';
import { THEME_DEFS } from '../../engine/config/themes';
import { outWeek, filmCost, player, sum } from '../../engine/core';
import { allocation, financingCash, lifetime, operatingCash, type Period, periods, statement, waterfall } from '../../engine/insight/accounts';
import { catalogueValue, filmBooks, outlook as project, plannedSpend, sustainableSpend, trouble, worth } from '../../engine/insight/finance';
import { pactPenalty } from '../../engine/systems/agreements';
import { seriesValue } from '../../engine/systems/rights';
import { yearlyLicence } from '../../engine/systems/results';
import { debt, loanTerms, weeklyLoans } from '../../engine/systems/loans';
import { weeklyPayroll } from '../../engine/systems/staff';
import type { Film, LedgerEntry, LedgerKind } from '../../engine/types';
import { LineChart } from '../components/charts';
import { Button, Check, type Column, Empty, Facts, KV, LinkButton, More, MoneyInput, Note, Section, Segmented, Select, Sheet, SubTabs, Table } from '../components/ui';
import { dateShort, pct, plural, signed, STAGE_LABEL, usd, yearShort, yearText } from '../format';
import { FilmLink, myCatalogue, myFilms, profitTone, TalentLink, worldwide } from '../lib';
import { href, swap } from '../router';
import { act, useGame } from '../store';

const TABS = [{ id: 'overview', label: 'Overview' }, { id: 'income', label: 'Income' }, { id: 'cash', label: 'Cash flow' }, { id: 'films', label: 'Films' }, { id: 'forecast', label: 'Forecast' }, { id: 'financing', label: 'Financing' }, { id: 'assets', label: 'Assets and IP' }];
export function Finances({ tab }: { tab: string }) {
  const at = TABS.some((t) => t.id === tab) ? tab : 'overview';
  return (
    <>
      <header className="pagehead"><h1 className="grow">Finances</h1></header>
      <SubTabs label="Finances" value={at} tabs={TABS} onChange={(t) => swap('finances', t)} />
      {at === 'overview' && <Overview />}
      {at === 'income' && <Income />}
      {at === 'cash' && <CashFlow />}
      {at === 'films' && <Films />}
      {at === 'forecast' && <Forecast />}
      {at === 'financing' && <Financing />}
      {at === 'assets' && <Assets />}
    </>
  );
}
const Money = ({ x }: { x: number }) => <span className={profitTone(x)}>{signed(x)}</span>;
const nameOf = (p: Period) => (p.quarter ? `Q${p.quarter}, ${yearText(p.year)}` : yearText(p.year)) + (p.now ? ' so far' : '');
const shortOf = (p: Period) => (p.quarter ? `Q${p.quarter} ${yearShort(p.year)}` : yearShort(p.year));
const owned = (s: ReturnType<typeof useGame>['s']) => [...myFilms(s), ...myCatalogue(s).filter((f) => f.stage !== 'released')];

function Overview() {
  const { s, v } = useGame();
  const st = player(s);
  const x = useMemo(() => ({ h: project(s), w: worth(s), life: lifetime(s), quarters: periods(s, 'quarter'), year: periods(s, 'year')[0] }), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const { h, w, life, quarters } = x;
  const risk = trouble(s, h);
  const now = x.year?.now ? x.year : null;
  const books = now ? statement(now) : null;
  const old = [...quarters].reverse().slice(-20);
  const planned = plannedSpend(s);
  const fixed = weeklyPayroll(s) + weeklyLoans(s);
  return (
    <div className="stack s28">
      <Facts items={[
        ['Cash', <span key="c" className={st.cash < 0 ? 'bad' : ''}>{usd(st.cash)}</span>], ['Debt', usd(debt(s))], ['Net worth', usd(w.total)],
        ['Profit this year', books ? <Money key="p" x={books.profit} /> : 'None yet'], ['Return on all films', life.back === null ? 'None yet' : <span key="r" className={profitTone(life.back)}>{pct(life.back)}</span>],
      ]} />
      {risk && <Note tone={risk === 'limit' ? 'bad' : 'warn'}>{risk === 'limit' ? `On current plans cash falls past your credit limit around ${dateShort(s, h.low.week)}. Delay something, find investors, or bring in a distributor.` : `On current plans you will be living on credit around ${dateShort(s, h.low.week)}, at about ${usd(h.low.cash)}.`}</Note>}
      <div className="two even">
        <Section title="Cash at the end of each quarter"><div className="panel pad">{old.length > 1 ? <LineChart label="Cash by quarter" show={usd} floor={Math.min(0, ...old.map((q) => q.close))} base={0} labels={old.map(shortOf)} series={[{ name: 'Cash', color: 'var(--c0)', points: old.map((q) => q.close) }]} /> : <p className="dim">The chart starts after the first quarter.</p>}</div></Section>
        <Section title="The next twelve months" action={<a className="link small" href={href('finances', 'forecast')}>Forecast</a>}>
          <div className="panel pad"><KV items={[['Committed to films', usd(-h.production - h.marketing)], (h.payroll > 0 || h.loans > 0) && ['Payroll and loans', usd(-h.payroll - h.loans)], h.retainers > 0 && ['Talent retainers', usd(-h.retainers)], ['Expected in', usd(h.theatrical + h.distribution + h.library)], ['Lowest point', `${usd(h.low.cash)}, ${dateShort(s, h.low.week)}`, 'total'], planned > 0 && ['Planned, not yet committed', usd(planned)]]} /></div>
        </Section>
      </div>
      <p className="small dim">{fixed ? `Payroll and loan payments come to ${usd(fixed)} a week.` : 'The studio has no fixed costs. Money goes out only when you commit it.'}</p>
      <Ledger limit={8} />
    </div>
  );
}
function PeriodPick({ by, onChange }: { by: 'year' | 'quarter'; onChange: (x: 'year' | 'quarter') => void }) {
  return <div className="narrow"><Segmented label="Period" value={by} onChange={onChange} options={[{ id: 'year', label: 'Years' }, { id: 'quarter', label: 'Quarters' }]} /></div>;
}
/** Statements read across periods, newest first, so a change is one glance away. */
function Sheetlike({ label, cols, rows }: { label: string; cols: Period[]; rows: { name: string; get: (p: Period) => number | null; total?: boolean; plain?: boolean }[] }) {
  const shown = rows.filter((r) => r.total || r.plain || cols.some((p) => r.get(p)));
  return (
    <div className="panel tablewrap" tabIndex={0} role="region" aria-label={label}>
      <table className="statement">
        <thead><tr><th className="l" scope="col"><span className="vh">Line</span></th>{cols.map((p) => <th key={p.id} scope="col">{nameOf(p)}</th>)}</tr></thead>
        <tbody>{shown.map((r) => <tr key={r.name} className={r.total ? 'sum' : undefined}><th scope="row" className="l">{r.name}</th>{cols.map((p) => { const x = r.get(p); return <td key={p.id}>{x === null ? <span className="dimmer">n/a</span> : x === 0 ? <span className="dimmer">-</span> : r.total && !r.plain ? <Money x={x} /> : usd(x)}</td>; })}</tr>)}</tbody>
      </table>
    </div>
  );
}
function Income() {
  const { s, v } = useGame();
  const [by, setBy] = useState<'year' | 'quarter'>('year');
  const all = useMemo(() => periods(s, by), [s, v, by]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!all.length) return <div className="panel"><Empty title="Nothing booked yet">The first entry appears when you spend or earn something.</Empty></div>;
  const line = (k: keyof NonNullable<ReturnType<typeof statement>>) => (p: Period) => statement(p)?.[k] ?? null;
  const graph = all.slice(0, by === 'year' ? 15 : 12).reverse();
  return (
    <div className="stack s28">
      <PeriodPick by={by} onChange={setBy} />
      <Sheetlike label="Income statement" cols={all.slice(0, by === 'year' ? 6 : 8)} rows={[
        { name: 'Theatres and distributors', get: line('theatrical') }, { name: 'Home, streaming and television', get: line('home') }, { name: 'Other', get: line('other') },
        { name: 'Cost of films', get: line('films') }, { name: 'Investors and profit shares', get: line('shares') }, { name: 'Payroll', get: line('payroll') }, { name: 'Interest', get: line('interest') }, { name: 'Profit', get: line('profit'), total: true },
      ]} />
      {graph.length > 1 && <Section title="Profit"><div className="panel pad"><LineChart label="Profit by period" show={usd} base={0} floor={Math.min(0, ...graph.map((p) => statement(p)?.profit ?? 0))} labels={graph.map(shortOf)} series={[{ name: 'Profit', color: 'var(--c0)', points: graph.map((p) => statement(p)?.profit ?? null) }]} /></div></Section>}
      <p className="small dim prose">A film's cost counts when the film earns, not when the money is spent, so a year of shooting is not a year of losses. Investors' money and loans are never income. See <a className="link" href={href('finances', 'cash')}>cash flow</a> for what moved in the bank.</p>
    </div>
  );
}
const KIND: Record<LedgerKind, string> = { receipts: 'Theatres and distributors', library: 'Home, streaming and television', production: 'Production', talent: 'Talent and scripts', rights: 'Rights and franchises', marketing: 'Marketing and release', payout: 'Paid to investors', participation: 'Talent profit shares', payroll: 'Payroll', interest: 'Interest', overhead: 'Overhead', other: 'Other', equity: 'Investors put in', loan: 'Loans taken, less repaid', finance: 'Investors and interest' };
function CashFlow() {
  const { s, v } = useGame();
  const [by, setBy] = useState<'year' | 'quarter'>('year');
  const all = useMemo(() => periods(s, by), [s, v, by]); // eslint-disable-line react-hooks/exhaustive-deps
  const flow = (k: LedgerKind) => ({ name: KIND[k], get: (p: Period) => p.flows[k] ?? 0 });
  return (
    <div className="stack s28">
      {all.length > 0 && <>
        <PeriodPick by={by} onChange={setBy} />
        <Sheetlike label="Cash flow" cols={all.slice(0, by === 'year' ? 6 : 8)} rows={[
          { name: 'Cash at the start', get: (p) => p.open, plain: true },
          ...(['receipts', 'library', 'production', 'talent', 'rights', 'marketing', 'payout', 'participation', 'payroll', 'interest', 'overhead', 'other'] as LedgerKind[]).map(flow),
          { name: 'From the business', get: operatingCash, total: true },
          ...(['equity', 'loan', 'finance'] as LedgerKind[]).map(flow),
          { name: 'From lenders and investors', get: financingCash, total: all.some((p) => financingCash(p) !== 0), plain: false },
          { name: 'Cash at the end', get: (p) => p.close, total: true, plain: true },
        ]} />
      </>}
      <Ledger limit={40} />
    </div>
  );
}
function Ledger({ limit }: { limit: number }) {
  const { s } = useGame();
  const [show, setShow] = useState(limit);
  const [small, setSmall] = useState(false);
  const routine = (e: LedgerEntry) => e.kind === 'payroll' || e.kind === 'overhead' || e.kind === 'interest';
  const entries = small ? s.ledger : s.ledger.filter((e) => !routine(e));
  const recent = entries.slice(-show).reverse();
  return (
    <Section title="Ledger" action={s.ledger.some(routine) ? <Check label="Show payroll and interest" checked={small} onChange={setSmall} /> : undefined}>
      <div className="panel">
        {recent.length ? <Table label="Ledger entries" rows={recent} step={show} id={(e) => `${e.week}${e.label}${e.filmId}${e.amount}`} columns={[
          { id: 'd', label: 'Week', left: true, show: (e) => <span className="dim nowrap">{dateShort(s, e.week)}</span> },
          { id: 'l', label: 'Entry', left: true, main: true, show: (e) => <>{e.label}{e.filmId !== undefined && s.films[e.filmId] && <span className="small dim">, {s.films[e.filmId]!.title}</span>}</> },
          { id: 'a', label: 'Amount', show: (e) => <span className={e.amount > 0 ? 'good' : undefined}>{signed(e.amount)}</span> },
        ]} /> : <Empty title="Nothing booked yet" />}
        {entries.length > show && <More left={entries.length - show} onClick={() => setShow(show + 60)} />}
      </div>
    </Section>
  );
}

// ---------------------------------------------------------------- films

const BAND = (f: Film) => { const x = filmCost(f) - f.costs.marketing; return x < 3e6 ? 'Under $3M' : x < 10e6 ? '$3M to $10M' : x < 30e6 ? '$10M to $30M' : x < 80e6 ? '$30M to $80M' : 'Over $80M'; };
function Films() {
  const { s } = useGame();
  const films = owned(s).filter((f) => filmCost(f) > 0 || f.receipts > 0);
  if (!films.length) return <div className="panel"><Empty title="No films yet">Each film gets its own account here, from the first script payment to the last television sale.</Empty></div>;
  return (
    <div className="stack s28">
      <Section title="Profit and loss by film">
        <div className="panel">
          <Table label="Profit and loss by film" rows={films.map((f) => ({ ...filmBooks(s, f), w: waterfall(s, f) }))} sort="s" id={(x) => x.film.id} go={(x) => href('film', x.film.id, 'money')} columns={[
            { id: 't', label: 'Film', left: true, main: true, show: ({ film }) => <><FilmLink f={film} /><div className="small dim">{STAGE_LABEL[film.stage]}</div></> },
            { id: 's', label: 'Opened', hide: true, key: (x) => x.film.release?.week ?? 1e6 + x.film.created, show: (x) => (x.film.release ? dateShort(s, x.film.release.week) : '-') },
            { id: 'c', label: 'Cost', key: (x) => x.spent, show: (x) => usd(x.spent) },
            { id: 'g', label: 'Worldwide gross', hide: true, key: (x) => worldwide(x.film), show: (x) => (worldwide(x.film) ? usd(worldwide(x.film)) : '-') },
            { id: 'r', label: 'Paid to you', hide: true, key: (x) => x.received, show: (x) => (x.received ? usd(x.received) : '-') },
            { id: 'e', label: 'To come', hide: true, key: (x) => x.toCome ?? 0, show: (x) => (x.toCome ? usd(x.toCome) : '-') },
            { id: 'p', label: 'Expected profit', key: (x) => x.result ?? -1e12, show: (x) => (x.result === null ? <span className="dim">Too early</span> : <Money x={x.result} />) },
            { id: 'o', label: 'Return', key: (x) => (x.result === null ? -9 : x.result / Math.max(1, x.spent - x.film.equity.amount)), show: (x) => (x.result === null ? '' : pct(x.result / Math.max(1, x.spent - x.film.equity.amount))) },
          ]} />
        </div>
        <p className="small dim" style={{ marginTop: 8 }}>Gross is what audiences paid. Theatres and distributors take their part before anything is paid to you. Open a film to see every step.</p>
      </Section>
      <Allocation />
    </div>
  );
}
const CUTS: { id: string; label: string; by: (f: Film, year: (w: number) => string) => string | string[] }[] = [
  { id: 'genre', label: 'Genre', by: (f) => GENRE_DEFS[f.genre].label },
  { id: 'theme', label: 'Theme', by: (f) => [f.theme, f.theme2].flatMap((t) => (t ? [THEME_DEFS[t]!.label] : [])) },
  { id: 'budget', label: 'Production budget', by: BAND },
  { id: 'series', label: 'Franchise or original', by: (f) => (f.mode ? 'Franchise film' : 'Original') },
  { id: 'route', label: 'Route to theatres', by: (f) => (f.digitalOnly ? 'Digital' : f.deals.length ? (f.release?.selfReleased.length ? 'Shared' : 'Distributor') : 'Released yourself') },
  { id: 'year', label: 'Year', by: (f, year) => year(outWeek(f)) },
];
/** Where the studio's money has worked hardest. */
function Allocation() {
  const { s, v } = useGame();
  const [cut, setCut] = useState('genre');
  const def = CUTS.find((c) => c.id === cut)!;
  const rows = useMemo(() => allocation(s, (f) => def.by(f, (w) => yearText(s.epoch + Math.floor(w / 52)))), [s, v, def]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!rows.length) return null;
  type R = (typeof rows)[number];
  const columns: Column<R>[] = [
    { id: 'k', label: def.label, left: true, main: true, show: (x) => <b>{x.key}</b> }, { id: 'n', label: 'Films', key: (x) => x.films.length, show: (x) => x.films.length }, { id: 'c', label: 'Your cost', key: (x) => x.cost, show: (x) => usd(x.cost) }, { id: 'p', label: 'Profit', key: (x) => x.profit, show: (x) => <Money x={x.profit} /> },
    { id: 'r', label: 'Return', key: (x) => x.back, show: (x) => <span className={profitTone(x.back)}>{pct(x.back)}</span> }, { id: 'h', label: 'Made money', key: (x) => x.hits, show: (x) => pct(x.hits) }, { id: 'm', label: 'Gross per $1 of marketing', hide: true, key: (x) => x.gross / Math.max(1, x.marketing), show: (x) => (x.marketing ? `$${(x.gross / x.marketing).toFixed(1)}` : '-') },
  ];
  return (
    <Section title="Where the money works" action={<div style={{ width: 190 }}><Select label="Group by" hideLabel value={cut} onChange={setCut} options={CUTS.map((c) => ({ id: c.id, label: c.label }))} /></div>}>
      <div className="panel"><Table key={cut} label="Results by group" rows={rows} id={(x) => x.key} columns={columns} /></div>
      <p className="small dim" style={{ marginTop: 8 }}>Finished runs only, counting home income still to come. {rows.every((r) => r.films.length < 3) && 'One or two films say little about a kind of film.'}</p>
    </Section>
  );
}

// ---------------------------------------------------------------- forecast

function Forecast() {
  const { s, v } = useGame();
  const [weeks, setWeeks] = useState(52);
  const [low, base, high] = useMemo(() => [0.5, 1, 1.6].map((luck) => project(s, weeks, luck)) as [ReturnType<typeof project>, ReturnType<typeof project>, ReturnType<typeof project>], [s, v, weeks]); // eslint-disable-line react-hooks/exhaustive-deps
  const planned = plannedSpend(s);
  const last = (h: typeof base) => h.points[h.points.length - 1]!.cash;
  const undated = myFilms(s).filter((f) => ['preproduction', 'shooting', 'post', 'finished'].includes(f.stage));
  return (
    <div className="stack s28">
      <div className="narrow"><Segmented label="Look ahead" value={weeks} onChange={setWeeks} options={[{ id: 26, label: 'Six months' }, { id: 52, label: 'A year' }, { id: 104, label: 'Two years' }]} /></div>
      <Facts items={[['If films disappoint', <span key="l" className={last(low) < 0 ? 'bad' : ''}>{usd(last(low))}</span>], ['Expected cash', usd(last(base))], ['If films do well', usd(last(high))], ['Lowest point, expected', `${usd(base.low.cash)}, ${dateShort(s, base.low.week)}`]]} />
      <Section title="Projected cash"><div className="panel pad"><LineChart label="Projected cash, three cases" height={230} floor={Math.min(0, low.low.cash)} base={0} show={usd} labels={base.points.map((p) => dateShort(s, p.week))} series={[{ name: 'Expected', color: 'var(--c0)', points: base.points.map((p) => p.cash) }, { name: 'Films disappoint', color: 'var(--c1)', points: low.points.map((p) => p.cash) }, { name: 'Films do well', color: 'var(--c2)', points: high.points.map((p) => p.cash) }]} /></div></Section>
      <div className="two even">
        <Section title="Certain"><div className="panel pad"><KV items={[['Production still to pay', usd(-base.production)], ['Marketing still to pay', usd(-base.marketing)], base.retainers > 0 && ['Talent retainers', usd(-base.retainers)], base.payroll > 0 && ['Payroll', usd(-base.payroll)], base.loans > 0 && ['Loan payments', usd(-base.loans)], ['Going out', usd(-(base.production + base.marketing + base.retainers + base.payroll + base.loans)), 'total'], base.penalties > 0 && ['Owed if promised films are never made', usd(-base.penalties)], planned > 0 && ['Planned for films not yet greenlit', usd(-planned)]]} /></div></Section>
        <Section title="Estimates"><div className="panel pad"><KV items={[high.theatrical > 0 && ['Theatres you booked', `${usd(low.theatrical)} to ${usd(high.theatrical)}`], high.distribution > 0 && ['Distributors', `${usd(low.distribution)} to ${usd(high.distribution)}`], ['Home and television', `${usd(low.library)} to ${usd(high.library)}`], ['Coming in, expected', usd(base.theatrical + base.distribution + base.library), 'total']]} /></div></Section>
      </div>
      <p className="small dim prose">Commitments are contracts. Income is an estimate from opening forecasts and what is already playing, with the two outer cases at half and at 1.6 times the expected audience. {undated.length > 0 && `Income from ${undated.length === 1 ? undated[0]!.title : `${undated.length} films`} is left out until there is a release date. `}Nothing new is assumed to start.</p>
    </div>
  );
}

// ---------------------------------------------------------------- financing

function Financing() {
  const { s } = useGame();
  const [open, setOpen] = useState(false);
  const st = player(s);
  const room = debtRoom(s);
  const t = loanTerms(s);
  const safe = sustainableSpend(s);
  const backed = owned(s).filter((f) => f.equity.share > 0);
  const deals = owned(s).filter((f) => f.deals.some((d) => d.minimumGuarantee > 0));
  return (
    <div className="stack s28">
      <Facts items={[['Credit line', usd(room.limit)], ['In use', usd(Math.max(0, -st.cash))], ['Loans', usd(sum(s.loans.map((l) => l.balance)))], ['Interest on credit', `${(room.interest * 5200).toFixed(0)}% a year`], ...(safe !== null ? [['Spend a year without borrowing', usd(safe)] as [string, string]] : [])]} />
      <div className="two even">
        <Section title="Loans">
          <div className="panel rows">
            {s.loans.map((l) => <div key={l.id} className="item"><span className="grow"><span className="strong" style={{ display: 'block' }}>{usd(l.balance)} left of {usd(l.principal)}</span><span className="small dim">{usd(l.payment)} a week at {(l.rate * 5200).toFixed(1)}% a year{l.kind === 'rescue' && ', rescue terms'}</span></span><Button small disabled={st.cash <= 0} why="You have no cash to pay with." onClick={() => act((g) => payOff(g, l.id, Math.min(l.balance, Math.max(0, st.cash))), 'Paid.')}>{st.cash >= l.balance ? 'Pay off' : 'Pay what you can'}</Button></div>)}
            {!s.loans.length && <Empty title="No loans">{t.most >= 100_000 ? `A bank would lend up to ${usd(t.most)} at ${(t.rate * 5200).toFixed(1)}% a year.` : 'Banks lend against a track record and home income under contract. Release something first.'}</Empty>}
            {t.most >= 100_000 && s.loans.length < 4 && <div className="pad"><Button onClick={() => setOpen(true)}>Borrow from a bank</Button></div>}
          </div>
        </Section>
        <Section title="Other ways to pay for a film">
          <ul className="panel pad stack s8">
            <li><b>Investors</b> cover part of a budget for a larger part of the profit. Choose this on the film's budget page before greenlighting.</li>
            <li><b>Guarantees</b> from distributors are paid when you sign, and are yours to keep.</li>
            <li><b>Selling territories</b> one at a time turns some of a release into cash early.</li>
            <li><b>Home rights</b> of a finished film can be sold for one payment now.</li>
          </ul>
        </Section>
      </div>
      {(backed.length > 0 || deals.length > 0) && (
        <Section title="Money from others, by film">
          <div className="panel"><Table label="Outside money by film" rows={[...new Set([...backed, ...deals])]} id={(f) => f.id} go={(f) => href('film', f.id, 'money')} columns={[
            { id: 't', label: 'Film', left: true, main: true, show: (f) => <FilmLink f={f} /> }, { id: 'i', label: 'Investors put in', show: (f) => (f.equity.amount ? usd(f.equity.amount) : '-') }, { id: 's', label: 'Their share', show: (f) => (f.equity.share ? pct(f.equity.share) : '-') }, { id: 'p', label: 'Paid to them', hide: true, show: (f) => (f.investorPaid ? usd(f.investorPaid) : '-') }, { id: 'g', label: 'Distributor guarantees', show: (f) => { const g = sum(f.deals.map((d) => d.minimumGuarantee)); return g ? usd(g) : '-'; } },
          ]} /></div>
        </Section>
      )}
      {open && <BorrowSheet onClose={() => setOpen(false)} />}
    </div>
  );
}
function BorrowSheet({ onClose }: { onClose: () => void }) {
  const { s } = useGame();
  const t = loanTerms(s);
  const [x, setX] = useState(Math.min(t.most, Math.max(100_000, Math.round(t.most / 2 / 100_000) * 100_000)));
  const weekly = t.payment(x);
  const years = 3;
  return (
    <Sheet title="Borrow from a bank" onClose={onClose} footer={<div className="actions"><Button kind="primary" disabled={x < 100_000 || x > t.most} why={`Between $100K and ${usd(t.most)}`} onClick={() => { if (act((g) => borrow(g, x), `${usd(x)} is in the account.`)) onClose(); }}>Borrow {usd(x)}</Button><Button onClick={onClose}>Cancel</Button></div>}>
      <div className="stack">
        <MoneyInput label="Amount" value={x} onChange={setX} min={0} hint={`Up to ${usd(t.most)}.`} />
        <KV items={[['Interest', `${(t.rate * 5200).toFixed(1)}% a year`], ['Every week', usd(weekly)], ['A year', usd(weekly * 52)]]} />
        <p className="small dim">Paid back in level weekly payments over about {plural(years, 'year')}, whether or not a film is earning. A loan uses up the credit line by the same amount. You can pay it off early at no cost.</p>
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------- assets

function Assets() {
  const { s } = useGame();
  const w = worth(s);
  const films = myCatalogue(s).filter((f) => f.library);
  const series = Object.values(s.franchises).filter((x) => x.ownerId === s.playerId);
  const scripts = myFilms(s).filter((f) => f.stage === 'packaging');
  const pacts = Object.values(s.agreements).filter((a) => a.studioId === s.playerId && a.status === 'active');
  return (
    <div className="stack s28">
      <Facts items={[['Net worth', usd(w.total)], ['Cash', usd(w.cash)], ['Film library', usd(w.catalogue)], ['Franchises', usd(w.series)], ['Scripts', usd(w.scripts)], ['Debt', w.debt ? usd(-w.debt) : 'None']]} />
      <p className="small dim">Estimates of what a buyer would pay today. Films still being made count for nothing until they earn.</p>
      <Section title="Film library"><div className="panel">{films.length ? <Table label="Library value by film" rows={films} sort="v" id={(f) => f.id} go={(f) => href('film', f.id, 'money')} columns={[
        { id: 't', label: 'Film', left: true, main: true, show: (f) => <FilmLink f={f} /> }, { id: 'l', label: 'Still to come', key: (f) => filmBooks(s, f).toCome ?? 0, show: (f) => usd(filmBooks(s, f).toCome ?? 0) }, { id: 'y', label: 'Then each year', hide: true, key: (f) => yearlyLicence(f), show: (f) => (yearlyLicence(f) ? usd(yearlyLicence(f)) : '-') }, { id: 'v', label: 'Worth', key: catalogueValue, show: (f) => (f.library?.sold ? 'Rights sold' : usd(catalogueValue(f))) },
      ]} /> : <Empty title="Nothing in the library yet">Films keep earning at home for years after they leave theatres. The best loved are licensed for good.</Empty>}</div></Section>
      <div className="two even">
        <Section title="Franchises you own"><div className="panel rows">{series.map((x) => <a key={x.id} className="item" href={href('series', x.id)}><span className="grow"><span className="strong" style={{ display: 'block' }}>{x.name}</span><span className="small dim">{plural(x.films.length, 'film')}, awareness {Math.round(x.awareness)}</span></span><span className="num">{usd(seriesValue(x))}</span></a>)}{!series.length && <Empty title="None" />}</div></Section>
        <Section title="Finished scripts"><div className="panel rows">{scripts.map((f) => <a key={f.id} className="item" href={href('film', f.id)}><span className="grow strong">{f.title}</span><span className="num small dim">{usd(filmCost(f))} spent</span></a>)}{!scripts.length && <Empty title="None" action={<LinkButton small to={href('projects', 'incoming')}>Scripts on offer</LinkButton>} />}</div></Section>
      </div>
      {pacts.length > 0 && <Section title="Talent under contract"><div className="panel"><Table label="Talent contracts" rows={pacts} id={(a) => a.id} columns={[
        { id: 'n', label: 'Name', left: true, main: true, show: (a) => <TalentLink t={s.talent[a.talentId]!} /> }, { id: 'f', label: 'Films left', show: (a) => (a.kind === 'multi' ? Math.max(0, a.films - a.used.length) : '-') }, { id: 'r', label: 'Every four weeks', hide: true, show: (a) => (a.retainer ? usd(a.retainer) : '-') }, { id: 'e', label: 'Until', show: (a) => dateShort(s, a.end) }, { id: 'p', label: 'Owed if films are not made', show: (a) => (pactPenalty(a) ? usd(pactPenalty(a)) : '-') },
      ]} /></div></Section>}
    </div>
  );
}
