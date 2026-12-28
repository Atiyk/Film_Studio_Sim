import { useMemo, useState } from 'react';
import { buyFranchise, franchisePrice, haggleFranchise, listFranchise, unlistFranchise } from '../../engine/commands';
import { listingOf, seriesValue } from '../../engine/systems/rights';
import { GENRE_DEFS, GENRES } from '../../engine/config/genres';
import { REGIONS } from '../../engine/config/regions';
import { ARCHETYPES, RELATION_TYPES } from '../../engine/config/story';
import { regionalScore } from '../../engine/core';
import { MODE_LABEL } from '../../engine/systems/franchise';
import type { Film, Franchise } from '../../engine/types';
import { Back } from '../components/Back';
import { Bars, LineChart } from '../components/charts';
import { Poster } from '../components/Poster';
import { Portrait } from '../components/Portrait';
import { Roadmap } from '../components/Roadmap';
import { Button, Confirm, Empty, Facts, LinkButton, Meter, MoneyInput, Note, Section, Select, SubTabs, Table } from '../components/ui';
import { dateShort, exact, plural, signed, usd, yearAt, yearOf, yearShort, yearText } from '../format';
import { FilmLink, genreName, isOut, isPublic, myCatalogue, myFilms, outlook, profitTone, StudioLink, TalentLink, worldwide } from '../lib';
import { href, swap } from '../router';
import { act, useGame } from '../store';

const TABS = [{ id: 'mine', label: 'Your films' }, { id: 'all', label: 'Every film' }, { id: 'series', label: 'Series' }];
export function Library({ tab }: { tab: string }) {
  const at = TABS.some((t) => t.id === tab) ? tab : 'mine';
  return (
    <>
      <header className="pagehead"><h1 className="grow">Library</h1></header>
      <SubTabs label="Library" value={at} tabs={TABS} onChange={(t) => swap('library', t)} />
      {at === 'mine' && <Mine />}
      {at === 'all' && <All />}
      {at === 'series' && <SeriesList />}
    </>
  );
}
function Mine() {
  const { s } = useGame();
  const films = myCatalogue(s).sort((a, b) => (b.release?.week ?? b.created) - (a.release?.week ?? a.created));
  if (!films.length) return <div className="panel"><Empty title="Your first film goes here" action={<LinkButton kind="primary" to={myFilms(s).length ? href('projects') : href('new')}>{myFilms(s).length ? 'See your projects' : 'Create a film'}</LinkButton>}>Everything the studio releases stays in the library and keeps earning for years.</Empty></div>;
  return (
    <div className="stack s20">
      <Facts items={[['Films', films.length], ['Worldwide gross', usd(films.reduce((a, f) => a + worldwide(f), 0))], ['Profit so far', signed(films.reduce((a, f) => a + outlook(f).now, 0))], ['Awards', films.reduce((a, f) => a + f.awards.filter((x) => x.won).length, 0)]]} />
      <div className="posters">
        {films.map((f) => (
          <a key={f.id} href={href('film', f.id)}>
            <Poster f={f} />
            <div className="strong clip">{f.title}</div>
            <div className="small dim num">{f.stage === 'shelved' ? 'Shelved' : `${f.digitalOnly ? 'Digital' : usd(worldwide(f))}, ${f.reception?.critics ?? 0}%`}</div>
            {f.stage !== 'shelved' && <div className={`small num ${profitTone(outlook(f).total)}`}>{signed(outlook(f).total)}</div>}
          </a>
        ))}
      </div>
      <p className="small dim">The last figure is profit, counting home release income still to come.</p>
    </div>
  );
}
function All() {
  const { s, v } = useGame();
  const [q, setQ] = useState('');
  const [genre, setGenre] = useState('');
  const [year, setYear] = useState(0);
  const [when, setWhen] = useState<'out' | 'coming'>('out');
  const films = useMemo(() => Object.values(s.films).filter((f) => isPublic(f)), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const text = q.trim().toLowerCase();
  const yr = (f: Film) => yearOf(s, f.release?.week ?? f.created);
  const list = films.filter((f) => isOut(f) === (when === 'out') && (!text || f.title.toLowerCase().includes(text)) && (!genre || f.genre === genre || f.genre2 === genre) && (!year || yr(f) === year));
  const years = [...new Set(films.filter(isOut).map(yr))].sort((a, b) => b - a);
  return (
    <div className="stack">
      <input className="input" type="search" placeholder="Search titles" aria-label="Search titles" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="fields">
        <Select label="Show" value={when} onChange={setWhen} options={[{ id: 'out', label: 'Released' }, { id: 'coming', label: 'In production' }]} />
        <Select label="Genre" value={genre} onChange={setGenre} options={[{ id: '', label: 'All' }, ...GENRES.map((g) => ({ id: g as string, label: GENRE_DEFS[g].label }))]} />
        {when === 'out' && <Select label="Year" value={year} onChange={setYear} options={[{ id: 0, label: 'All' }, ...years.map((y) => ({ id: y, label: yearText(y) }))]} />}
      </div>
      <p className="small dim">{plural(list.length, 'film')}</p>
      <div className="panel">
        {list.length ? <Table key={when} label="Films" rows={list} sort="y" id={(f) => f.id} go={(f) => href('film', f.id)} me={(f) => f.studioId === s.playerId} columns={[
          { id: 't', label: 'Film', left: true, main: true, up: true, key: (f) => f.title, show: (f) => <><FilmLink f={f} /><div className="small dim">{genreName(f)}, {s.studios[f.studioId]!.name}</div></> },
          { id: 'y', label: when === 'out' ? 'Released' : 'Opens', key: (f) => f.release?.week ?? (when === 'out' ? f.created : 0), show: (f) => (f.release ? (when === 'out' ? yearAt(s, f.release.week) : dateShort(s, f.release.week)) : when === 'out' ? yearText(yr(f)) : 'Undated') },
          { id: 'c', label: 'Critics', key: (f) => f.reception?.critics ?? -1, show: (f) => (f.reception && isOut(f) ? `${f.reception.critics}%` : '') },
          { id: 'a', label: 'Audience', hide: true, key: (f) => f.reception?.audience ?? -1, show: (f) => (f.reception?.votes ? f.reception.audience.toFixed(1) : '') },
          { id: 'w', label: 'Worldwide', key: worldwide, show: (f) => (worldwide(f) ? usd(worldwide(f)) : '') },
        ]} /> : <Empty title="No films match" />}
      </div>
    </div>
  );
}
function SeriesList() {
  const { s } = useGame();
  const all = Object.values(s.franchises).filter((x) => x.films.length);
  const mine = all.filter((x) => x.ownerId === s.playerId);
  const rest = all.filter((x) => x.ownerId !== s.playerId).sort((a, b) => b.popularity - a.popularity);
  const row = (x: Franchise) => {
    const f = s.films[x.films[0]!];
    const price = franchisePrice(s, x);
    return <a key={x.id} className="item" href={href('series', x.id)}>{f && <Poster f={f} width={40} />}<span className="grow"><span className="strong" style={{ display: 'block' }}>{x.name}</span><span className="small dim">{plural(x.films.length, 'film')}, popularity {Math.round(x.popularity)}{x.ownerId !== s.playerId && `, ${s.studios[x.ownerId]!.name}`}</span></span>{x.ownerId !== s.playerId && price !== null && <span className="small dim nowrap">For sale</span>}</a>;
  };
  return (
    <div className="stack s28">
      <Section title="Yours"><div className="panel rows">{mine.length ? mine.map(row) : <Empty title="No series yet">Once a film has opened you can start a series from its page, or buy one from another studio.</Empty>}</div></Section>
      <Section title="Everyone else's"><div className="panel rows">{rest.map(row)}{!rest.length && <Empty title="None" />}</div></Section>
    </div>
  );
}
export function FranchiseScreen({ fr }: { fr: Franchise }) {
  const { s } = useGame();
  const [buy, setBuy] = useState(false);
  const mine = fr.ownerId === s.playerId;
  const films = fr.films.map((id) => s.films[id]!).filter(Boolean);
  const making = Object.values(s.films).filter((f) => f.franchiseId === fr.id && !isOut(f) && f.stage !== 'abandoned' && (mine || isPublic(f)));
  const price = mine ? null : franchisePrice(s, fr);
  const listing = listingOf(s, fr.id);
  const won = films.reduce((a, f) => a + f.awards.filter((x) => x.won).length, 0);
  // How many people have played each character, for continuity.
  const cast = new Map(fr.characters.map((c) => [c.id, new Set(films.flatMap((f) => f.characters.filter((x) => (x.originId ?? x.id) === c.id && x.actorId !== null).map((x) => x.actorId))).size]));
  const who = (id: number) => fr.characters.find((c) => c.id === id)?.name ?? '';
  return (
    <>
      <Back to="library" title={fr.name} />
      <p className="dim" style={{ marginBottom: 16 }}>{genreName(fr)}. Owned by <StudioLink st={s.studios[fr.ownerId]!} />.{fr.concluded && ' The story has been brought to a close.'}</p>
      <Facts items={[['Films', films.length], ['Worldwide', usd(films.reduce((a, f) => a + worldwide(f), 0))], ['Popularity', Math.round(fr.popularity)], ['Best film', films.length ? usd(Math.max(...films.map(worldwide))) : 'None'], ['Awards', won], ['Last film', yearAt(s, fr.lastRelease)]]} />
      <div className="two" style={{ marginTop: 24 }}>
        <div className="stack s28">
          {!mine && price !== null && <div className="nextup"><p>{s.studios[fr.ownerId]!.name} would sell the rights for {usd(price)}.{listing && ` ${listing.why}`}</p><div className="actions"><Button kind="primary" onClick={() => setBuy(true)}>Buy the series</Button>{!listing?.countered && <Haggle fr={fr} price={price} />}</div></div>}
          <Roadmap fr={fr} />
          {making.length > 0 && <Section title="In the works"><div className="panel rows">{making.map((f) => <a key={f.id} className="item" href={href('film', f.id)}><Poster f={f} width={40} /><span className="grow strong">{f.title}</span><span className="small dim">{f.mode && MODE_LABEL[f.mode]}</span></a>)}</div></Section>}
          <Section title="Films"><div className="panel"><Table label="Films in the series" rows={films} id={(f) => f.id} go={(f) => href('film', f.id)} columns={[{ id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{f.mode ? MODE_LABEL[f.mode] : 'Original'}</div></> }, { id: 'y', label: 'Year', show: (f) => (f.release ? yearAt(s, f.release.week) : '') }, { id: 'c', label: 'Critics', show: (f) => (f.reception ? `${f.reception.critics}%` : '') }, { id: 'w', label: 'Worldwide', show: (f) => usd(worldwide(f)) }]} /></div></Section>
          <Section title="Characters">
            <div className="panel rows">
              {[...fr.characters].sort((a, b) => b.popularity - a.popularity).map((c) => { const t = c.actorId !== null ? s.talent[c.actorId] : null; return <div key={c.id} className="item">{t && <Portrait s={s} t={t} size={40} />}<div className="grow"><div className="strong">{c.name}</div><div className="small dim">{ARCHETYPES[c.archetype].label}{t && <>, played by <TalentLink t={t} /></>}{c.appearances > 1 && `, ${plural(c.appearances, 'film')}`}{cast.get(c.id)! > 1 && `, ${plural(cast.get(c.id)!, 'actor')} so far`}</div></div><span className={`tag ${c.status === 'dead' ? 'bad' : c.status === 'unresolved' ? 'warn' : ''}`}>{c.status === 'dead' ? 'Dead' : c.status === 'unresolved' ? 'Fate unknown' : 'Alive'}</span><span className="num small dim" title="Popularity">{c.popularity}</span></div>; })}
              {!fr.characters.length && <p className="pad dim">No continuing characters.</p>}
            </div>
          </Section>
          {fr.relations.length > 0 && <Section title="Who they are to each other"><ul className="panel rows">{fr.relations.map((r) => <li key={`${r.a}-${r.b}`} className="pad" style={{ paddingBlock: 9 }}>{who(r.a)} and {who(r.b)} <span className="small dim">{RELATION_TYPES[r.type].label.toLowerCase()}</span></li>)}</ul></Section>}
        </div>
        <div className="stack s28">
          <Section title="Audience"><div className="panel pad stack"><Meter label="Popularity" value={fr.popularity} /><Meter label="Loyalty" value={fr.loyalty} /><Meter label="Fatigue" value={fr.fatigue} tone={fr.fatigue > 45 ? 'bad' : ''} />{fr.fatigue > 45 && <Note tone="warn">People need a rest from this. Waiting a year or two helps.</Note>}</div></Section>
          {mine && <Section title="The rights"><SellSeries fr={fr} busy={making.length > 0} /></Section>}
          {fr.history.length > 1 && <Section title="Over time"><div className="panel pad"><LineChart label="Popularity and fatigue" show={(x) => String(Math.round(x))} labels={fr.history.map((h) => yearShort(yearOf(s, h.week)))} series={[{ name: 'Popularity', color: 'var(--c0)', points: fr.history.map((h) => h.popularity) }, { name: 'Fatigue', color: 'var(--c1)', points: fr.history.map((h) => h.fatigue) }]} /></div></Section>}
          <Section title="Around the world"><div className="panel pad"><Bars max={100} show={(x) => String(Math.round(x))} items={REGIONS.map((r, i) => ({ key: r.id, label: r.name, value: regionalScore(fr.popularity, fr.regional, i) }))} /></div></Section>
        </div>
      </div>
      {buy && price !== null && <Confirm title={`Buy ${fr.name}?`} yes={`Pay ${usd(price)}`} onClose={() => setBuy(false)} onYes={() => act((g) => buyFranchise(g, fr.id), `${fr.name} is yours.`)}><p>You get the characters, their history and the right to continue the story. Past films stay with the studio that made them.</p></Confirm>}
    </>
  );
}
/** One counteroffer, as with every other seller. */
function Haggle({ fr, price }: { fr: Franchise; price: number }) {
  const [bid, setBid] = useState<number | null>(null);
  if (bid === null) return <Button icon="swap" onClick={() => setBid(Math.round((price * 0.85) / 10_000) * 10_000)}>Make a counteroffer</Button>;
  return (
    <div className="stack" style={{ width: '100%' }}>
      <MoneyInput label="Your offer" value={bid} onChange={setBid} hint="One counter only. Too low and they may end the talks." />
      <div className="actions"><Button kind="primary" onClick={() => { act((g) => haggleFranchise(g, fr.id, bid), (n) => n); setBid(null); }}>Send {exact(bid)}</Button><Button onClick={() => setBid(null)}>Cancel</Button></div>
    </div>
  );
}
function SellSeries({ fr, busy }: { fr: Franchise; busy: boolean }) {
  const { s } = useGame();
  const l = listingOf(s, fr.id);
  const [ask, setAsk] = useState(Math.round((seriesValue(fr) * 1.3) / 100_000) * 100_000);
  if (l) return <div className="panel pad stack"><p>For sale at {usd(l.ask)} until {dateShort(s, l.expires)}. Offers arrive as decisions.</p><div><Button onClick={() => act((g) => unlistFranchise(g, fr.id), 'Off the market.')}>Take it off the market</Button></div></div>;
  return (
    <div className="panel pad stack">
      <p className="dim">Worth about {usd(seriesValue(fr))} to a studio that would keep making it. A sale covers the characters and every film still to come. Films you have made stay yours.</p>
      {busy ? <p className="small dim">Finish the chapter you are making before you sell.</p> : <><MoneyInput label="Asking price" value={ask} onChange={setAsk} /><div><Button onClick={() => act((g) => listFranchise(g, fr.id, ask), 'On the market.')}>Put it up for sale</Button></div></>}
    </div>
  );
}
