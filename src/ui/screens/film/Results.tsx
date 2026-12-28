import { BAL } from '../../../engine/config/balance';
import { DAY_NAMES } from '../../../engine/config/calendar';
import { REGIONS } from '../../../engine/config/regions';
import { filmCost, filmProfit, sum } from '../../../engine/core';
import { entitlement } from '../../../engine/systems/boxoffice';
import type { Film } from '../../../engine/types';
import { Bars, Columns } from '../../components/charts';
import { Facts, KV, Note, Section, Table } from '../../components/ui';
import { dateShort, num, pct, signed, usd } from '../../format';
import { isMine, outlook, profitTone, worldwide } from '../../lib';
import { useGame } from '../../store';
import { Boost } from './Release';

export function RunTab({ f }: { f: Film }) {
  const { s } = useGame();
  const rel = f.release!;
  const w = rel.weeks;
  const all = worldwide(f);
  const mult = rel.openingWeekend > 0 ? f.gross[0]! / rel.openingWeekend : 0;
  const drop = (i: number) => (i > 0 && sum(w[i - 1]!.gross) > 0 ? sum(w[i]!.gross) / sum(w[i - 1]!.gross) - 1 : null);
  const mine = isMine(s, f);
  return (
    <div className="stack s28">
      <Facts items={[['Worldwide', usd(all)], ['Domestic', usd(f.gross[0]!)], ['International', usd(all - f.gross[0]!)], ['Domestic opening weekend', usd(rel.openingWeekend)], ['Domestic opening day', usd(rel.openingDay)], ...(mult > 0 && f.stage === 'library' ? [['Multiple', `${mult.toFixed(1)}x`] as [string, string]] : [])]} />
      {f.expected > 0 && w[0] && <p className="prose">The trade expected {usd(f.expected)} worldwide in the first week. It made {usd(sum(w[0].gross))}. {w.length > 2 && holdNote(f)}</p>}
      <div className="two even">
        {w.length > 1 && <Section title="Week by week"><div className="panel pad"><Columns label="Weekly gross, domestic and international" show={usd} labels={w.map((_, i) => String(i + 1))} series={[{ name: 'Domestic', color: 'var(--c0)', points: w.map((x) => x.gross[0]!) }, { name: 'International', color: 'var(--c1)', points: w.map((x) => sum(x.gross) - x.gross[0]!) }]} /></div></Section>}
        <Section title="Around the world"><div className="panel pad"><Bars show={usd} items={REGIONS.map((r, i) => ({ key: r.id, label: r.name, value: f.gross[i]! }))} /></div></Section>
      </div>
      <Section title="The run">
        <div className="panel">
          <Table label="Weekly results" rows={w.map((x, i) => ({ ...x, i }))} step={60} id={(x) => x.week} columns={[
            { id: 'n', label: 'Week', left: true, show: (x) => x.i + 1 },
            { id: 'd', label: 'From', left: true, hide: true, show: (x) => dateShort(s, x.week) },
            { id: 'r', label: 'Rank', show: (x) => x.rank || '-' },
            { id: 'g', label: 'Worldwide', show: (x) => usd(sum(x.gross)) },
            { id: 'c', label: 'Change', show: (x) => { const c = drop(x.i); return c === null ? '' : <span className={c > 0 ? 'good' : c < -0.6 ? 'bad' : undefined}>{c > 0 ? '+' : ''}{pct(c)}</span>; } },
            { id: 'h', label: 'Domestic', show: (x) => usd(x.gross[0]!) },
            { id: 's', label: 'Screens', show: (x) => num(sum(x.screens)) },
            { id: 'p', label: 'Tickets per screen a day', hide: true, show: (x) => (sum(x.screens) ? num(sum(x.tickets) / 7 / sum(x.screens)) : '') },
          ]} />
        </div>
        {!w.length && <p className="dim">{f.archival ? 'Weekly figures for this film are no longer kept. Totals are above.' : 'Opens this week.'}</p>}
      </Section>
      {rel.daily.length > 0 && (
        <Section title="Daily, first two weeks">
          <div className="panel pad"><Columns label="Domestic gross by day" show={usd} labels={rel.daily.slice(0, 14).map((_, i) => DAY_NAMES[i % 7]!)} series={[{ name: 'Domestic', color: 'var(--c0)', points: rel.daily.slice(0, 14) }]} /></div>
        </Section>
      )}
      {mine && rel.bookings.length > 0 && f.stage === 'released' && (
        <Section title="Theatre commitments"><div className="panel"><Table label="Bookings" rows={rel.bookings} id={(b) => b.region} columns={[
          { id: 'r', label: 'Territory', left: true, show: (b) => REGIONS[b.region]!.name }, { id: 'n', label: 'Screens now', show: (b) => num(w[w.length - 1]?.screens[b.region] ?? b.openingScreens) }, { id: 's', label: 'Your side of the gross', show: (b) => pct(b.share, 1) }, { id: 'u', label: 'Committed until', show: (b) => (b.closed ? 'Run ended' : dateShort(s, b.until)) },
        ]} /></div></Section>
      )}
      {mine && <Boost f={f} />}
    </div>
  );
}
function holdNote(f: Film): string {
  const w = f.release!.weeks;
  const second = sum(w[1]!.gross) / Math.max(1, sum(w[0]!.gross));
  const a = f.reception!.audience;
  if (second > 0.75) return `It held unusually well in week two, helped by word of mouth (${a.toFixed(1)} out of 10).`;
  if (second < 0.42) return a < 5.8 ? 'It fell hard in week two as word got around.' : 'It burned through its core audience in the first week.';
  return 'It held about as well as most films do.';
}

/** Where every dollar went, in the order it is paid. */
export function MoneyTab({ f }: { f: Film }) {
  const { s } = useGame();
  const o = outlook(f);
  const c = f.costs;
  const own = f.release?.bookings.filter((b) => f.release!.selfReleased.includes(b.region)) ?? [];
  const pending = f.deals.reduce((a, d) => a + Math.max(0, entitlement(d) - d.paidToProducer), 0);
  return (
    <div className="stack s28">
      <Facts items={[['Profit so far', <span key="n" className={profitTone(o.now)}>{signed(o.now)}</span>], ...(o.toCome > 0 ? [['Home release still to come', usd(o.toCome)] as [string, string], ['Expected in the end', <span key="t" className={profitTone(o.total)}>{signed(o.total)}</span>] as [string, React.ReactNode]] : [])]} />
      {f.stage === 'released' && <Note>The run is not over. Theatres pay as they go. Distributors pay once their fee and marketing are covered.{pending > 0 && ` ${usd(pending)} is due next.`}</Note>}
      <div className="two even">
        <Section title="In">
          <div className="panel pad"><KV items={[['Theatrical', usd(f.theatrical)], ['Home, streaming and television', usd(f.ancillary)], f.equity.amount > 0 && ['Put in by investors', usd(f.equity.amount)], f.investorPaid > 0 && [`Paid to investors (${pct(f.equity.share, 1)})`, `-${usd(f.investorPaid)}`], ['Income', usd(f.receipts + f.equity.amount - f.investorPaid), 'total']]} /></div>
        </Section>
        <Section title="Out">
          <div className="panel pad"><KV items={[c.rights > 0 && ['Rights', usd(c.rights)], ['Script', usd(c.development)], ['Director and cast', usd(c.talent)], ['Shoot', usd(c.physical)], ['Post', usd(c.post)], c.overrun > 0 && ['Overruns', usd(c.overrun)], c.marketing > 0 && ['Marketing and release', usd(c.marketing)], ['Costs', usd(filmCost(f)), 'total'], ['Profit so far', <span key="p" className={profitTone(filmProfit(f))}>{signed(filmProfit(f))}</span>, 'total']]} /></div>
        </Section>
      </div>
      {f.deals.map((d) => {
        const gross = d.regions.reduce((a, r) => a + f.gross[r]!, 0);
        const spent = d.marketingSpent * d.recoupPct;
        const left = d.receipts * (1 - d.feePct) - spent;
        return (
          <Section key={d.distributorId} title={s.distributors[d.distributorId]!.name}>
            <div className="panel pad stack">
              <KV items={[['Box office in their territories', usd(gross)], ['Kept by theatres', `-${usd(gross - d.receipts)}`], [`Distribution fee (${pct(d.feePct, 1)})`, `-${usd(d.receipts * d.feePct)}`], ['Marketing recovered', `-${usd(spent)}`], ['Left for you', signed(left), 'total'], d.minimumGuarantee > 0 && ['Guaranteed to you', usd(d.minimumGuarantee)], ['Paid to you so far', usd(d.paidToProducer), 'total']]} />
              <p className="small dim">{left < d.minimumGuarantee ? (d.minimumGuarantee > 0 ? 'The guarantee is more than the film has earned out. You keep the difference.' : 'The film has not yet covered the fee and marketing. You owe nothing for that.') : 'The film is past its costs. Each new dollar is shared with you.'}</p>
            </div>
          </Section>
        );
      })}
      {own.length > 0 && (
        <Section title="Your own territories">
          <div className="panel pad stack"><KV items={own.map((b) => [`${REGIONS[b.region]!.name}, ${pct(b.share, 1)} of ${usd(f.gross[b.region]!)}`, usd(f.gross[b.region]! * b.share)])} /><p className="small dim">Theatres keep the rest.</p></div>
        </Section>
      )}
      {f.library && <p className="small dim prose">Home, streaming and television income is spread over {BAL.ancillary.years} years. {usd(f.library.paid)} of about {usd(f.library.total)} has been paid.</p>}
    </div>
  );
}
