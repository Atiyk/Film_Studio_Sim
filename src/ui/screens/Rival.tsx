import { useMemo } from 'react';
import { REGIONS } from '../../engine/config/regions';
import { regionalScore, relValue } from '../../engine/core';
import type { Studio } from '../../engine/types';
import { Back } from '../components/Back';
import { Bars, Columns } from '../components/charts';
import { Empty, Facts, Meter, Section, Table } from '../components/ui';
import { dateShort, STAGE_LABEL, usd, yearOf } from '../format';
import { FilmItem, FilmLink, genreName, isOut, isPublic, Mark, relationWord, worldwide } from '../lib';
import { href } from '../router';
import { useGame } from '../store';
import { Identity } from './Studio';

export function Rival({ st }: { st: Studio }) {
  const { s, v } = useGame();
  const films = useMemo(() => Object.values(s.films).filter((f) => f.studioId === st.id), [s, v, st.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const out = films.filter((f) => isOut(f));
  const coming = films.filter((f) => !isOut(f) && isPublic(f) && f.stage !== 'shelved').sort((a, b) => (a.release?.week ?? 1e9) - (b.release?.week ?? 1e9));
  const series = Object.values(s.franchises).filter((x) => x.ownerId === st.id);
  const yrs = st.yearly.slice(-10);
  const y = s.years[s.years.length - 1];
  const share = y ? (y.studioGross[st.id] ?? 0) / Math.max(1, Object.values(y.studioGross).reduce((a, b) => a + b, 0)) : 0;
  const arm = st.distributorId !== null ? s.distributors[st.distributorId] : null;
  return (
    <>
      <Back to="industry" />
      <div className="row" style={{ gap: 16, marginBottom: 18 }}><Mark st={st} size={68} /><div className="stack s4"><h1>{st.name}</h1><p className="dim">{st.closed !== null ? `Closed in ${yearOf(s, st.closed)}.` : arm ? 'Makes and distributes its own films.' : 'Makes films. Sells them to distributors.'} With you: {relationWord(relValue(s, st.id, s.playerId)).toLowerCase()}.</p></div></div>
      <Facts items={[['Films released', out.length], ['Share this year', `${(share * 100).toFixed(1)}%`], ['Best film', out.length ? usd(Math.max(...out.map(worldwide))) : 'None'], ['Awards', out.reduce((a, f) => a + f.awards.filter((x) => x.won).length, 0)]]} />
      <div className="two" style={{ marginTop: 24 }}>
        <div className="stack s28">
          <Section title="Coming up"><div className="panel rows">{coming.length ? coming.map((f) => <FilmItem key={f.id} f={f} sub={genreName(f)} right={<span className="small dim">{f.release ? dateShort(s, f.release.week) : STAGE_LABEL[f.stage]}</span>} />) : <Empty title="Nothing announced" />}</div></Section>
          <Section title="Films"><div className="panel">{out.length ? <Table label="Films" rows={out} sort="y" step={20} go={(f) => href('film', f.id)} id={(f) => f.id} columns={[{ id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{genreName(f)}</div></> }, { id: 'y', label: 'Released', key: (f) => f.release?.week ?? f.created, show: (f) => yearOf(s, f.release?.week ?? f.created) }, { id: 'c', label: 'Critics', key: (f) => f.reception?.critics ?? 0, show: (f) => (f.reception ? `${f.reception.critics}%` : '') }, { id: 'w', label: 'Worldwide', key: worldwide, show: (f) => usd(worldwide(f)) }]} /> : <Empty title="No releases yet" />}</div></Section>
          {yrs.length > 1 && <Section title="Worldwide gross by year"><div className="panel pad"><Columns label="Gross by year" show={usd} labels={yrs.map((x) => String(x.year))} series={[{ name: 'Worldwide gross', color: 'var(--c0)', points: yrs.map((x) => x.gross) }]} /></div></Section>}
        </div>
        <div className="stack s28">
          <Section title="Reputation"><div className="panel pad stack"><Meter label="Prestige" value={st.prestige} /><Meter label="Commercial" value={st.commercial} /><Meter label="Treatment of talent" value={st.talentStanding} /></div></Section>
          <Identity id={st.id} />
          <Section title="Recognition by region"><div className="panel pad"><Bars max={100} show={(x) => String(Math.round(x))} items={REGIONS.map((r, i) => ({ key: r.id, label: r.name, value: regionalScore(st.recognition, st.regional, i) }))} /></div></Section>
          {series.length > 0 && <Section title="Series"><div className="panel rows">{series.map((x) => <a key={x.id} className="item" href={href('series', x.id)}><span className="grow strong">{x.name}</span><span className="small dim">{x.films.length} film{x.films.length === 1 ? '' : 's'}</span></a>)}</div></Section>}
        </div>
      </div>
    </>
  );
}
