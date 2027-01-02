import { useMemo } from 'react';
import { REGIONS } from '../../engine/config/regions';
import { outWeek, regionalScore, relValue } from '../../engine/core';
import type { Studio } from '../../engine/types';
import { studioRecord } from '../../engine/insight/people';
import { PLANS, planOf } from '../../engine/systems/playbook';
import { STANCE_LABEL } from '../../engine/systems/rivals';
import { releasedBy, shareTable } from '../../engine/systems/shares';
import { Back } from '../components/Back';
import { identityOf } from '../../engine/systems/brand';
import { showName } from '../../engine/systems/awards';
import { honoursOf } from '../../engine/insight/records';
import { FollowButton } from '../components/Follow';
import { Icon } from '../components/Icon';
import { Rivalries } from '../components/Rivalries';
import { Bars, Columns } from '../components/charts';
import { Empty, Facts, Meter, Section, Table } from '../components/ui';
import { dateShort, pct, STAGE_LABEL, usd, yearAt, yearShort, yearText } from '../format';
import { FilmItem, FilmLink, genreName, isOut, isPublic, Mark, relationWord, worldwide } from '../lib';
import { href } from '../router';
import { useGame } from '../store';
import { KnownFor, StandsOut } from './studio/Identity';

export function Rival({ st }: { st: Studio }) {
  const { s, v } = useGame();
  const films = useMemo(() => Object.values(s.films).filter((f) => f.studioId === st.id), [s, v, st.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const out = films.filter((f) => isOut(f));
  const coming = films.filter((f) => !isOut(f) && isPublic(f) && f.stage !== 'shelved').sort((a, b) => (a.release?.week ?? 1e9) - (b.release?.week ?? 1e9));
  // Only the ones big enough for the trade to have written about.
  const unsold = films.filter((f) => f.stage === 'shelved' && f.budget.physical > 8e6).slice(-6);
  const series = Object.values(s.franchises).filter((x) => x.ownerId === st.id);
  const yrs = st.yearly.slice(-10);
  const identity = identityOf(s, st);
  const won = honoursOf(s, { studioId: st.id }).filter((h) => h.won);
  const rec = studioRecord(s, st, films);
  const shares = s.years.map((y) => ({ y: y.year, x: shareTable(s, [y.year]).find((r) => r.studioId === st.id) })).filter((r) => r.x && r.x.gross > 0);
  const now = shares[shares.length - 1];
  // Films by others that this company put into theatres at home.
  const carried = st.distributorId === null ? [] : Object.values(s.films).filter((f) => isOut(f) && f.studioId !== st.id && f.release?.weeks.length && releasedBy(s, f) === st.distributorId);
  const arm = st.distributorId !== null ? s.distributors[st.distributorId] : null;
  return (
    <>
      <Back to="industry" />
      <div className="row wrap" style={{ gap: 16, marginBottom: 18 }}><Mark st={st} size={68} /><div className="stack s4 grow" style={{ minWidth: 220 }}><h1>{st.name}</h1>{identity.main && <p className="strong">{identity.main}{identity.second && <span className="dim">, {identity.second.toLowerCase()}</span>}</p>}<p className="dim">{st.closed !== null ? `Closed in ${yearAt(s, st.closed)}.` : arm ? 'Makes and distributes its own films.' : 'Makes films. Sells them to distributors.'} With you: {relationWord(relValue(s, st.id, s.playerId)).toLowerCase()}.</p></div>{st.closed === null && <FollowButton kind="studio" id={st.id} name={st.name} />}</div>
      <Facts items={[['Films released', out.length], ['Domestic share', now ? `${pct(now.x!.share, 1)}` : st.ai?.share ? `${pct(st.ai.share / 100)} expected` : 'None yet'], ['Best film', out.length ? usd(Math.max(...out.map(worldwide))) : 'None'], ['Critics, on average', rec.critics === null ? 'None yet' : `${Math.round(rec.critics)}%`], ['Awards', rec.wins]]} />
      <div className="two" style={{ marginTop: 24 }}>
        <div className="stack s28">
          <Section title="Coming up"><div className="panel rows">{coming.length ? coming.map((f) => <FilmItem key={f.id} f={f} sub={genreName(f)} right={<span className="small dim">{f.release ? dateShort(s, f.release.week) : STAGE_LABEL[f.stage]}</span>} />) : <Empty title="Nothing announced" />}</div></Section>
          <Section title="Films"><div className="panel">{out.length ? <Table label="Films" rows={out} sort="y" step={20} go={(f) => href('film', f.id)} id={(f) => f.id} columns={[{ id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{genreName(f)}</div></> }, { id: 'y', label: 'Released', key: (f) => outWeek(f), show: (f) => yearAt(s, outWeek(f)) }, { id: 'c', label: 'Critics', key: (f) => f.reception?.critics ?? 0, show: (f) => (f.reception ? `${f.reception.critics}%` : '') }, { id: 'w', label: 'Worldwide', key: worldwide, show: (f) => usd(worldwide(f)) }]} /> : <Empty title="No releases yet" />}</div></Section>
          {unsold.length > 0 && <Section title="Finished and never released"><div className="panel rows">{unsold.map((f) => <FilmItem key={f.id} f={f} sub={genreName(f)} right={<span className="small dim">Nobody took it</span>} />)}</div></Section>}
          {carried.length > 0 && <Section title="Released for others"><div className="panel"><Table label="Films distributed for other studios" rows={carried} sort="y" step={10} id={(f) => f.id} go={(f) => href('film', f.id)} columns={[{ id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">Made by {s.studios[f.studioId]!.name}</div></> }, { id: 'y', label: 'Released', key: (f) => f.release!.week, show: (f) => yearAt(s, f.release!.week) }, { id: 'd', label: 'Domestic', key: (f) => f.gross[0], show: (f) => usd(f.gross[0]) }]} /></div></Section>}
          {shares.length > 1 && <Section title="Share of the domestic market"><div className="panel"><Table label="Share by year" rows={[...shares].reverse()} id={(r) => r.y} columns={[{ id: 'y', label: 'Year', left: true, show: (r) => yearText(r.y) }, { id: 's', label: 'Share', show: (r) => pct(r.x!.share, 1) }, { id: 'f', label: 'Films released', show: (r) => r.x!.films }, { id: 'g', label: 'Domestic gross', show: (r) => usd(r.x!.gross) }]} /></div></Section>}
          {yrs.length > 1 && <Section title="Worldwide gross by year"><div className="panel pad"><Columns label="Gross by year" show={usd} labels={yrs.map((x) => yearShort(x.year))} series={[{ name: 'Worldwide gross', color: 'var(--c0)', points: yrs.map((x) => x.gross) }]} /></div></Section>}
        </div>
        <div className="stack s28">
          <Section title="Reputation"><div className="panel pad stack"><Meter label="Prestige" value={st.prestige} /><Meter label="Commercial" value={st.commercial} /><Meter label="Treatment of talent" value={st.talentStanding} /></div></Section>
          {st.ai && <Section title="How they work"><div className="panel pad stack s8"><p>{PLANS[planOf(st)!].note}</p>{st.ai.plan && <p className="small">{st.ai.plan}</p>}<p className="small dim">Usually {st.ai.releases[0]} to {st.ai.releases[1]} films a year. The trade puts most of its budgets between {usd(st.ai.base.range[0])} and {usd(st.ai.base.range[1])}.</p>{st.ai.stance !== 'steady' && <p className="small"><span className="dim">Lately:</span> {STANCE_LABEL[st.ai.stance].toLowerCase()}.</p>}</div></Section>}
          <StandsOut st={st} />
          <KnownFor id={st.id} />
          <Rivalries id={st.id} />
          <Section title="Recognition by region"><div className="panel pad"><Bars max={100} show={(x) => String(Math.round(x))} items={REGIONS.map((r, i) => ({ key: r.id, label: r.name, value: regionalScore(st.recognition, st.regional, i) }))} /></div></Section>
          {won.length > 0 && <Section title="Awards won"><ul className="panel rows">{won.slice(0, 6).map((h, i) => <li key={i} className="item" style={{ minHeight: 44 }}><span className="warn"><Icon name="award" size={18} /></span><span className="grow">{h.category}<span className="small dim" style={{ display: 'block' }}>{h.film.title}, {showName(h.show)}, {yearText(h.year)}</span></span></li>)}</ul></Section>}
          {series.length > 0 && <Section title="Franchises"><div className="panel rows">{series.map((x) => <a key={x.id} className="item" href={href('series', x.id)}><span className="grow strong">{x.name}</span><span className="small dim">{x.films.length} film{x.films.length === 1 ? '' : 's'}</span></a>)}</div></Section>}
        </div>
      </div>
    </>
  );
}
