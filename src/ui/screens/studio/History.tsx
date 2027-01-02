import { useMemo, useState } from 'react';
import { player, sum } from '../../../engine/core';
import { milestones } from '../../../engine/insight/studio';
import { shareTable } from '../../../engine/systems/shares';
import { showName } from '../../../engine/systems/awards';
import { Columns, LineChart } from '../../components/charts';
import { Icon } from '../../components/Icon';
import { Empty, Section, Table } from '../../components/ui';
import { dateShort, pct, signed, usd, yearShort, yearText } from '../../format';
import { FilmLink, isOut, profitTone } from '../../lib';
import { href, swap } from '../../router';
import { useGame } from '../../store';
import { recordBook } from '../../../engine/insight/records';
import { showRecord } from '../industry/Records';
import { YearInReview } from './Review';

export function History({ year }: { year: number }) {
  const { s, v } = useGame();
  const [all, setAll] = useState(false);
  const st = player(s);
  const years = st.yearly;
  const list = milestones(s);
  const bests = useMemo(() => recordBook(s, null).filter((r) => r.own && !r.key.startsWith('genre:')), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const ended = years.filter((y) => y.standing);
  const share = (year: number) => shareTable(s, [year]).find((r) => r.studioId === st.id)?.share ?? 0;
  const place = (year: number) => { const i = shareTable(s, [year]).findIndex((r) => r.studioId === st.id); return i < 0 ? null : i + 1; };
  const awards = Object.values(s.films).filter((f) => f.studioId === st.id && isOut(f)).flatMap((f) => f.awards.map((a) => ({ a, f }))).sort((x, y) => Number(y.a.won) - Number(x.a.won) || y.a.year - x.a.year);
  return (
    <div className="stack s28">
      <div id="year"><YearInReview year={year} /></div>
      <div className="two">
        <div className="stack s28">
          <Section title="Year by year">
            <div className="panel">{years.length ? <Table label="Results by year" rows={[...years].reverse()} id={(y) => y.year} columns={[
              { id: 'y', label: 'Year', left: true, show: (y) => (s.yearbooks.some((b) => b.studio && b.year === y.year) ? <button type="button" className="link" aria-label={`The year in review for ${yearText(y.year)}`} onClick={() => { swap('studio', 'history', y.year); document.getElementById('year')?.scrollIntoView({ block: 'start' }); }}>{yearText(y.year)}</button> : yearText(y.year)) }, { id: 'f', label: 'Films', show: (y) => y.films || '-' }, { id: 'g', label: 'Worldwide', show: (y) => (y.gross ? usd(y.gross) : '-') }, { id: 'n', label: 'Result', show: (y) => <span className={profitTone(y.revenue - y.costs)}>{signed(y.revenue - y.costs)}</span> },
              { id: 's', label: 'Domestic share', hide: true, show: (y) => (share(y.year) >= 0.0005 ? pct(share(y.year), 1) : share(y.year) > 0 ? 'Under 0.1%' : '-') }, { id: 'p', label: 'Domestic rank', hide: true, show: (y) => place(y.year) ?? '-' }, { id: 'c', label: 'Cash at end', show: (y) => usd(y.cash) },
            ]} /> : <Empty title="The first year has just begun" />}</div>
            <p className="small dim" style={{ marginTop: 8 }}>Result is income less spending in the year. It leaves out investor money and loans. Domestic share and rank count only films you released yourself.</p>
          </Section>
          {ended.length > 1 && <Section title="Reputation"><div className="panel pad"><LineChart label="Reputation at the end of each year" show={(x) => String(Math.round(x))} labels={ended.map((y) => yearShort(y.year))} series={[{ name: 'Recognition', color: 'var(--c0)', points: ended.map((y) => y.standing!.recognition) }, { name: 'Prestige', color: 'var(--c1)', points: ended.map((y) => y.standing!.prestige) }, { name: 'Commercial', color: 'var(--c2)', points: ended.map((y) => y.standing!.commercial) }]} /></div></Section>}
          {years.filter((y) => y.gross > 0).length > 1 && <Section title="Worldwide gross"><div className="panel pad"><Columns label="Worldwide gross by year" show={usd} labels={years.map((y) => yearShort(y.year))} series={[{ name: 'Worldwide gross', color: 'var(--c0)', points: years.map((y) => y.gross) }]} /></div></Section>}
          {bests.length > 0 && <Section title="Your own best"><ul className="panel rows">{bests.map((r) => <li key={r.key} className="item" style={{ minHeight: 44 }}><span className="grow"><FilmLink f={r.own!.film} /><span className="small dim" style={{ display: 'block' }}>{r.label}{r.industry?.film === r.own!.film && '. The industry record'}</span></span><b className="num">{showRecord(r, r.own!.value)}</b></li>)}</ul></Section>}
        </div>
        <div className="stack s28">
          <Section title="Milestones" action={<a className="link small" href={href('industry', 'rankings', 'records')}>Records</a>}>
            <ol className="timeline">{(all ? list : list.slice(0, 12)).map((m, i) => <li key={i}><span className="small dim num">{dateShort(s, m.week)}</span><span>{m.talentId !== undefined ? <a href={href('person', m.talentId)}>{m.text}</a> : m.filmId !== undefined ? <a href={href('film', m.filmId)}>{m.text}</a> : m.text}</span></li>)}</ol>
            {list.length > 12 && !all && <button type="button" className="link" onClick={() => setAll(true)}>Show all {list.length}</button>}
          </Section>
          <Section title="Awards">
            <div className="panel rows">
              {awards.slice(0, 8).map(({ a, f }, i) => <div key={i} className="item" style={{ minHeight: 44 }}><span className={a.won ? 'warn' : 'dimmer'}><Icon name="award" size={18} /></span><span className="grow"><FilmLink f={f} /><span className="small dim" style={{ display: 'block' }}>{a.category}, {showName(a.show)}</span></span><span className="small dim nowrap">{a.won ? 'Won' : 'Nominated'}, {yearText(a.year)}</span></div>)}
              {!awards.length && <Empty title="No nominations yet">Awards honor the best films of the year before.</Empty>}
            </div>
            {sum(awards.map((x) => Number(x.a.won))) > 0 && <p className="small dim" style={{ marginTop: 8 }}>{sum(awards.map((x) => Number(x.a.won)))} won from {awards.length} nominations. {awards.length > 8 && <a className="link" href={href('industry', 'awards', 'ceremonies')}>All ceremonies</a>}</p>}
          </Section>
        </div>
      </div>
    </div>
  );
}
