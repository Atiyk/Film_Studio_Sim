import { useState } from 'react';
import { observed, type Seen } from '../../../engine/insight/marketing';
import { FORECAST_LABEL, forecastRange } from '../../../engine/systems/tracking';
import type { Film } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { LineChart } from '../../components/charts';
import { Button, Section, Table } from '../../components/ui';
import { dateShort, num, pct, usd } from '../../format';
import { useGame } from '../../store';

export const range = ([a, b]: readonly [number, number]) => `${usd(a)} to ${usd(b)}`;
/** Every forecast filed for the film, so a change always has a reason beside it. */
export function Forecasts({ f }: { f: Film }) {
  const { s } = useGame();
  if (!f.forecasts.length) return null;
  const rows = f.forecasts.map((x, i) => ({ x, i }));
  return (
    <Section title="Forecasts">
      <div className="panel">
        <Table label="Forecast history" rows={[...rows].reverse()} step={6} id={(r) => r.i} columns={[
          { id: 'd', label: 'Filed', left: true, show: ({ x }) => dateShort(s, x.week) },
          { id: 'k', label: 'Basis', left: true, show: ({ x }) => FORECAST_LABEL[x.kind] },
          { id: 'o', label: 'First week, worldwide', show: ({ x }) => range(forecastRange(x)) },
          { id: 's', label: 'Screens', hide: true, show: ({ x }) => (x.screens ? num(x.screens) : '-') },
          { id: 'w', label: 'What changed', left: true, main: true, show: ({ x }) => <span className="small">{x.why}</span> },
        ]} />
      </div>
      <p className="small dim" style={{ marginTop: 8 }}>The last forecast before opening is the one the result is judged by. Earlier ones stay here for the record.</p>
    </Section>
  );
}
/** How many people know about the film and how many of them want it, week by week. */
export function TrackingCharts({ f }: { f: Film }) {
  const { s } = useGame();
  const t = f.tracking;
  if (t.length < 2) return null;
  const labels = t.map((x) => dateShort(s, x.week));
  const lines = (get: (x: (typeof t)[number]) => [number, number]) => [{ name: 'North America', color: 'var(--c0)', points: t.map((x) => get(x)[0]) }, { name: 'International', color: 'var(--c1)', points: t.map((x) => get(x)[1]) }];
  return (
    <div className="two even">
      <Section title="Know about it"><div className="panel pad"><LineChart label="Awareness by week" height={160} labels={labels} show={pct} series={lines((x) => x.aware)} /></div></Section>
      <Section title="Want to see it"><div className="panel pad"><LineChart label="Interest by week" height={160} labels={labels} show={pct} series={lines((x) => x.want)} /></div></Section>
    </div>
  );
}
/** What happened along the way and what the counts showed, each with its week. */
export function CampaignLog({ f }: { f: Film }) {
  const { s } = useGame();
  const [all, setAll] = useState(false);
  const log: Seen[] = [...observed(f), ...(f.campaign?.log ?? [])].sort((a, b) => b.week - a.week);
  if (!log.length) return null;
  return (
    <Section title="What was seen along the way" action={log.length > 6 ? <Button small kind="quiet" onClick={() => setAll(!all)}>{all ? 'Show less' : `Show all ${log.length}`}</Button> : undefined}>
      <ul className="panel rows">{log.slice(0, all ? undefined : 6).map((x, i) => <li key={i} className="item" style={{ minHeight: 44 }}><span className={x.good === null ? 'dimmer' : x.good ? 'good' : 'warn'}><Icon name={x.good === null ? 'minus' : x.good ? 'up' : 'down'} size={16} /></span><span className="grow">{x.text}<span className="small dim" style={{ display: 'block' }}>{dateShort(s, x.week)}</span></span></li>)}</ul>
    </Section>
  );
}
