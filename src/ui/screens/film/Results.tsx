import { askExpansion } from '../../../engine/commands';
import { DAY_NAMES } from '../../../engine/config/calendar';
import { REGIONS } from '../../../engine/config/regions';
import { sum } from '../../../engine/core';
import { byCountry } from '../../../engine/insight/countries';
import { postmortem } from '../../../engine/insight/postmortem';
import { FORECAST_LABEL, finalForecast, forecastRange } from '../../../engine/systems/tracking';
import type { Film, WeekResult } from '../../../engine/types';
import { Bars, Columns, LineChart } from '../../components/charts';
import { Button, Facts, Section, Segmented, Table } from '../../components/ui';
import { dateShort, num, pct, usd } from '../../format';
import { isMine, worldwide } from '../../lib';
import { act, useGame } from '../../store';
import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { OpeningEvent } from '../../components/Opening';
import { sinceOpening } from '../../../engine/insight/weekly';
import { receptionNote } from '../../../engine/systems/audience';
import { talkWord } from '../../../engine/systems/response';
import { CampaignLog, Forecasts, range, TrackingCharts } from './Forecasts';
import { Notes } from './Notes';
import { Boost, LateOffers } from './Release';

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
  const talk = talkWord(f);
  const turns = sinceOpening(f);
  const crowd = receptionNote(f);
  const [event, setEvent] = useState(false);
  return (
    <div className="stack s28">
      <Facts tour="results" items={[['Worldwide', usd(all)], ['Domestic', usd(f.gross[0]!)], ['International', usd(all - f.gross[0]!)], ['Domestic opening weekend', usd(rel.openingWeekend)], ['Domestic opening day', usd(rel.openingDay)], ...(mult > 0 && f.stage === 'library' ? [['Multiple', `${mult.toFixed(1)}x`] as [string, string]] : [])]} />
      {fc && w[0] ? <p className="prose">The {FORECAST_LABEL[fc.kind].toLowerCase()} was {range(forecastRange(fc))} worldwide in the first week. It made {usd(sum(w[0].gross))}. {w.length > 2 && holdNote(f)}</p> : w.length > 2 && <p className="prose">{holdNote(f)}</p>}
      {(talk || (f.stage === 'released' && rel.build) || turns.length > 0 || (mine && w.length > 0)) && (
        <Section title="Since it opened" action={mine && w.length > 0 ? <Button small onClick={() => setEvent(true)}>Opening weekend</Button> : undefined}>
          <div className="panel pad stack s8">
            {f.stage === 'released' && rel.build && <p className="row s6"><span className="dim"><Icon name="calendar" size={16} /></span>{BUILD[rel.build.stage]}{rel.build.stage === 'small' && rel.build.blocked && ' Theatres wanted more of it and had no screens free. They will look again.'}</p>}
            {talk && <p><span className={`strong ${talk.good ? 'good' : 'bad'}`}>{talk.word}.</span> {talk.note}</p>}
            {crowd && <p className="row s6"><span className={crowd.good ? 'good' : 'warn'}><Icon name={crowd.good ? 'up' : 'down'} size={16} /></span>{crowd.text}</p>}
            {turns.map((x) => <p key={x.text} className="row s6"><span className={x.good ? 'good' : 'warn'}><Icon name={x.good ? 'up' : 'down'} size={16} /></span>{x.text}</p>)}
            {!talk && !crowd && !turns.length && <p className="dim">{w.length < 2 ? 'The second week will say more than the first.' : 'An ordinary run. No surprises either way.'}</p>}
          </div>
        </Section>
      )}
      {event && <OpeningEvent film={f} onClose={() => setEvent(false)} />}
      <div className="two even">
        {w.length > 1 && <Section title="Week by week"><div className="panel pad"><Columns label="Weekly gross, domestic and international" show={usd} labels={w.map((_, i) => String(i + 1))} series={[{ name: 'Domestic', color: 'var(--c0)', points: w.map((x) => x.gross[0]!) }, { name: 'International', color: 'var(--c1)', points: w.map((x) => sum(x.gross) - x.gross[0]!) }]} /></div></Section>}
        {w.length > 1 && <Section title="Screens"><div className="panel pad"><LineChart label="Screens by week" show={num} labels={w.map((_, i) => String(i + 1))} series={[{ name: 'Domestic', color: 'var(--c0)', points: w.map((x) => x.screens[0]!) }, { name: 'International', color: 'var(--c1)', points: w.map((x) => sum(x.screens) - x.screens[0]!) }]} /></div></Section>}
        <Section title="Around the world" action={<Segmented label="Show by" value={map} onChange={setMap} options={[{ id: 'region', label: 'Regions' }, { id: 'country', label: 'Countries' }]} />}><div className="panel pad"><Bars show={usd} items={map === 'region' ? REGIONS.map((r, i) => ({ key: r.id, label: r.name, value: f.gross[i]! })) : byCountry(f, f.gross).filter((c) => c.value > 0).sort((a, c) => c.value - a.value).map((c) => ({ key: c.id, label: c.name, value: c.value }))} /></div></Section>
      </div>
      <LateOffers f={f} />
      <Section title="The run">
        <div className="panel">
          <Table label="Weekly results" rows={w.map((x, i) => ({ ...x, i }))} step={60} id={(x) => x.week} columns={[
            { id: 'n', label: 'Week', left: true, show: (x) => x.i + 1 },
            { id: 'd', label: 'From', left: true, hide: true, show: (x) => dateShort(s, x.week) },
            { id: 'r', label: 'Rank', show: (x) => x.rank || '-' },
            { id: 'g', label: 'Worldwide', show: (x) => usd(sum(x.gross)) },
            { id: 'c', label: 'Change', show: (x) => { const c = drop(x.i); return c === null ? '' : <span className={c > 0 ? 'good' : c < -0.6 ? 'bad' : undefined}>{c > 0 ? '+' : ''}{pct(c)}</span>; } },
            { id: 'h', label: 'Domestic', show: (x) => usd(x.gross[0]!) },
            { id: 't', label: 'So far', hide: true, show: (x) => usd(sum(w.slice(0, x.i + 1).map((y) => sum(y.gross)))) },
            { id: 's', label: 'Screens', show: (x) => num(sum(x.screens)) },
            { id: 'e', label: '', left: true, hide: true, show: (x) => <span className="small dim">{arrivals(w, x.i)}</span> },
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
/** Where a slow release has got to. */
const BUILD = { small: 'It is playing in a few theatres. If they fill, going wider comes up here.', wider: 'It filled its first theatres and has gone wider.', ending: 'You chose to let it play out where it is.' } as const;
/** Territories a film reached in a given week after its first. */
function arrivals(w: WeekResult[], i: number): string {
  if (!i) return '';
  const now = REGIONS.flatMap((x, r) => (w[i]!.screens[r]! > 0 && !w.slice(0, i).some((y) => y.screens[r]! > 0) ? [x.name] : []));
  return now.length ? `Opened in ${now.join(', ')}` : '';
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
