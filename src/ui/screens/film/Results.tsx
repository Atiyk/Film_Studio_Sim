import { BAL } from '../../../engine/config/balance';
import { askExpansion, homeRightsValue, sellHomeRights } from '../../../engine/commands';
import { DAY_NAMES } from '../../../engine/config/calendar';
import { REGIONS } from '../../../engine/config/regions';
import { filmCost, sum } from '../../../engine/core';
import { byCountry } from '../../../engine/insight/countries';
import { postmortem } from '../../../engine/insight/postmortem';
import { entitlement } from '../../../engine/systems/boxoffice';
import { FORECAST_LABEL, finalForecast, forecastRange } from '../../../engine/systems/tracking';
import type { Film } from '../../../engine/types';
import { waterfall } from '../../../engine/insight/accounts';
import { Bars, Columns } from '../../components/charts';
import { Button, Confirm, cx, Facts, KV, Note, Section, Segmented, Table } from '../../components/ui';
import { dateShort, num, pct, signed, usd } from '../../format';
import { isMine, isOut, profitTone, worldwide } from '../../lib';
import { act, useGame } from '../../store';
import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { CampaignLog, Forecasts, range, TrackingCharts } from './Forecasts';
import { Notes } from './Notes';
import { Boost } from './Release';

export function RunTab({ f }: { f: Film }) {
  const { s } = useGame();
  const rel = f.release!;
  const w = rel.weeks;
  const all = worldwide(f);
  const mult = rel.openingWeekend > 0 ? f.gross[0]! / rel.openingWeekend : 0;
  const drop = (i: number) => (i > 0 && sum(w[i - 1]!.gross) > 0 ? sum(w[i]!.gross) / sum(w[i - 1]!.gross) - 1 : null);
  const mine = isMine(s, f);
  const fc = finalForecast(f);
  const [map, setMap] = useState<'region' | 'country'>('region');
  const last = w[w.length - 1];
  return (
    <div className="stack s28">
      <Facts items={[['Worldwide', usd(all)], ['Domestic', usd(f.gross[0]!)], ['International', usd(all - f.gross[0]!)], ['Domestic opening weekend', usd(rel.openingWeekend)], ['Domestic opening day', usd(rel.openingDay)], ...(mult > 0 && f.stage === 'library' ? [['Multiple', `${mult.toFixed(1)}x`] as [string, string]] : [])]} />
      {fc && w[0] ? <p className="prose">The {FORECAST_LABEL[fc.kind].toLowerCase()} was {range(forecastRange(fc))} worldwide in the first week. It made {usd(sum(w[0].gross))}. {w.length > 2 && holdNote(f)}</p> : w.length > 2 && <p className="prose">{holdNote(f)}</p>}
      <div className="two even">
        {w.length > 1 && <Section title="Week by week"><div className="panel pad"><Columns label="Weekly gross, domestic and international" show={usd} labels={w.map((_, i) => String(i + 1))} series={[{ name: 'Domestic', color: 'var(--c0)', points: w.map((x) => x.gross[0]!) }, { name: 'International', color: 'var(--c1)', points: w.map((x) => sum(x.gross) - x.gross[0]!) }]} /></div></Section>}
        <Section title="Around the world" action={<Segmented label="Show by" value={map} onChange={setMap} options={[{ id: 'region', label: 'Regions' }, { id: 'country', label: 'Countries' }]} />}><div className="panel pad"><Bars show={usd} items={map === 'region' ? REGIONS.map((r, i) => ({ key: r.id, label: r.name, value: f.gross[i]! })) : byCountry(f, f.gross).filter((c) => c.value > 0).sort((a, c) => c.value - a.value).map((c) => ({ key: c.id, label: c.name, value: c.value }))} /></div></Section>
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
          { id: 'r', label: 'Territory', left: true, show: (b) => REGIONS[b.region]!.name }, { id: 'n', label: 'Screens now', show: (b) => num(w[w.length - 1]?.screens[b.region] ?? b.openingScreens) }, { id: 's', label: 'Your side of the gross', show: (b) => pct(b.share, 1) }, { id: 'f', label: 'Guaranteed screens', hide: true, show: (b) => (b.closed ? '-' : num(b.floor)) }, { id: 'u', label: 'Committed until', show: (b) => (b.closed ? 'Run ended' : dateShort(s, b.until)) },
          { id: 'x', label: '', show: (b) => (b.closed || !rel.selfReleased.includes(b.region) || !last ? null : <Button small onClick={() => act((g) => askExpansion(g, f.id, b.region), 'They made an offer. It is with your decisions.')}>Ask for more</Button>) },
        ]} /></div><p className="small dim" style={{ marginTop: 8 }}>Theatres add screens when the ones you have are busy. They may trim beyond the guarantee when they are not.</p></Section>
      )}
      {mine && <Boost f={f} />}
      {mine && <TrackingCharts f={f} />}
      {mine && <CampaignLog f={f} />}
      {mine && <Forecasts f={f} />}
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

/** What worked, what did not, and what to take into the next film. */
export function AnalysisTab({ f }: { f: Film }) {
  const { s } = useGame();
  const x = postmortem(s, f);
  return (
    <div className="two">
      <div className="stack s28">
        {x.forecast && (
          <Section title="Against the forecast">
            <div className="panel pad stack s8">
              <p><span className={`strong ${x.forecast.tone}`}>{x.forecast.word}.</span> The first week was forecast at {range([x.forecast.low, x.forecast.high])} and made {usd(x.forecast.actual)}.</p>
            </div>
          </Section>
        )}
        {f.release?.weeks.length ? (
          <Section title="Why it did what it did">
            {x.commercial.length ? <ul className="panel rows">{x.commercial.map((c) => <li key={c.text} className="item" style={{ minHeight: 46 }}><span className={c.good ? 'good' : 'bad'}><Icon name={c.good ? 'up' : 'down'} size={18} /></span><span className="grow">{c.text}</span></li>)}</ul> : <p className="dim">Nothing stood out. It did about what a film like this does.</p>}
          </Section>
        ) : null}
        {x.marketing.length > 0 && <Section title="Marketing"><div className="panel pad"><Notes list={x.marketing} after={<p className="small dim">North America, in the week it opened.</p>} /></div></Section>}
      </div>
      <Section title="The film itself"><div className="panel pad"><Notes list={x.creative} after={<p className="small dim">Your team's view, after seeing it with an audience. Some of what makes a film work is luck, and nobody can point to it.</p>} /></div></Section>
    </div>
  );
}
/** Trades the income still to come for one payment now. */
function HomeRights({ f }: { f: Film }) {
  const { s } = useGame();
  const [ask, setAsk] = useState(false);
  const v = homeRightsValue(s, f);
  if (!v || !isMine(s, f)) return null;
  const left = f.library!.total - f.library!.paid;
  return (
    <Section title="Sell the home rights">
      <div className="panel pad stack">
        <p>A buyer will pay {usd(v)} today for home, streaming and television income expected to bring about {usd(left)} over the coming years.{f.equity.share > 0 && ` Investors take ${pct(f.equity.share, 1)} of either.`}</p>
        <div><Button onClick={() => setAsk(true)}>Sell for {usd(v)}</Button></div>
      </div>
      {ask && <Confirm title="Sell the home rights?" yes={`Take ${usd(v)}`} onClose={() => setAsk(false)} onYes={() => act((g) => sellHomeRights(g, f.id), (x) => `Sold for ${usd(x)}.`)}><p>You give up about {usd(left - v)} over time for money now. This cannot be undone.</p></Confirm>}
    </Section>
  );
}

/** One film's money from the ticket window to the studio's account, in the order it is paid. */
export function MoneyTab({ f }: { f: Film }) {
  const { s } = useGame();
  const w = waterfall(s, f);
  const c = f.costs;
  const own = f.release?.bookings.filter((b) => f.release!.selfReleased.includes(b.region)) ?? [];
  const pending = f.deals.reduce((a, d) => a + Math.max(0, entitlement(d) - d.paidToProducer), 0);
  const gross = w.domestic + w.international;
  const spent = -(w.production + w.marketing);
  const end = w.net + w.toCome;
  const n = (x: number) => (x < 0 ? `-${usd(-x)}` : usd(x));
  const steps: ([string, number, 'sum'] | [string, number] | false)[] = [
    gross > 0 && ['Worldwide gross', gross, 'sum'], w.domestic > 0 && ['Domestic', w.domestic], w.international > 0 && ['International', w.international],
    gross > 0 && ['Kept by theatres', w.theatres], w.fees < 0 && ['Distribution fees', w.fees], w.recouped < 0 && ['Distributors recover marketing', w.recouped],
    Math.abs(w.balance) >= 1000 && [w.balance > 0 ? 'Guarantee above what it earned' : 'Not paid over yet', w.balance],
    gross > 0 && ['Paid to you from theatres', w.theatrical, 'sum'],
    ...(w.homeParts ? ([w.homeParts.digital > 0 && ['Digital and home release', w.homeParts.digital], w.homeParts.television > 0 && ['Streaming and television', w.homeParts.television], w.homeParts.licensing > 0 && ['Library licensing', w.homeParts.licensing]] as ([string, number] | false)[]) : [w.home > 0 && (['Sale of home rights', w.home] as [string, number])]),
    ['Producer receipts', w.theatrical + w.home, 'sum'],
    w.investment > 0 && ['Put in by investors', w.investment], w.investors < 0 && [`Investors' ${pct(f.equity.share, 1)} share`, w.investors], w.talent < 0 && ['Profit shares for talent', w.talent],
    w.production < 0 && ['Production cost', w.production], w.marketing < 0 && ['Your marketing and bookings', w.marketing],
    ['Studio net so far', w.net, 'sum'],
  ];
  return (
    <div className="stack s28">
      <Facts items={[['Worldwide gross', gross ? usd(gross) : 'None'], ['Producer receipts', usd(w.theatrical + w.home)], ['Studio net so far', <span key="n" className={profitTone(w.net)}>{signed(w.net)}</span>], ...(w.toCome > 0 ? [['Still to come', `About ${usd(w.toCome)}`] as [string, string], ['Expected in the end', <span key="t" className={profitTone(end)}>{signed(end)}</span>] as [string, React.ReactNode]] : []), ...(isOut(f) && spent > 0 ? [['Return on cost', <span key="r" className={profitTone(end)}>{end >= 0 ? '+' : ''}{pct(end / spent)}</span>] as [string, React.ReactNode]] : [])]} />
      {f.stage === 'released' && <Note>The run is not over. Theatres pay as they go. Distributors pay once their fee and marketing are covered.{pending > 0 && ` ${usd(pending)} is due next.`}</Note>}
      <div className="two">
        <Section title="Where the money went">
          <div className="panel pad"><table className="trail"><caption className="sr">From box office to studio net</caption><tbody>{steps.filter((x) => x !== false).map(([label, v, total]) => <tr key={label} className={total ? 'sum' : undefined}><th scope="row">{label}</th><td className={cx('num', label === 'Studio net so far' && profitTone(v))}>{n(v)}</td></tr>)}</tbody></table></div>
        </Section>
        <Section title="What it cost">
          <div className="panel pad"><KV items={[c.rights > 0 && ['Rights', usd(c.rights)], ['Script', usd(c.development)], ['Director and cast', usd(c.talent)], ['Shoot', usd(c.physical)], ['Post', usd(c.post)], c.overrun > 0 && ['Overruns', usd(c.overrun)], c.marketing > 0 && ['Marketing and bookings', usd(c.marketing)], ['Total', usd(filmCost(f)), 'total'], f.equity.amount > 0 && ['Of that, from investors', usd(f.equity.amount)]]} /></div>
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
      <HomeRights f={f} />
      {f.library && <p className="small dim prose">Home, streaming and television income is spread over {BAL.ancillary.years} years. {usd(f.library.paid)} of about {usd(f.library.total)} has been paid.</p>}
    </div>
  );
}
