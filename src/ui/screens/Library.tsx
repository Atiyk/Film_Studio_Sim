import { useState } from 'react';
import { buyFranchise, franchisePrice, haggleFranchise, listFranchise, unlistFranchise } from '../../engine/commands';
import { listingOf, seriesValue } from '../../engine/systems/rights';
import { REGIONS } from '../../engine/config/regions';
import { ARCHETYPES, RELATION_TYPES } from '../../engine/config/story';
import { outWeek, regionalScore } from '../../engine/core';
import { MODE_LABEL } from '../../engine/systems/franchise';
import type { Film, Franchise } from '../../engine/types';
import { Back } from '../components/Back';
import { Bars, LineChart } from '../components/charts';
import { Poster } from '../components/Poster';
import { Portrait } from '../components/Portrait';
import { Roadmap } from '../components/Roadmap';
import { Button, Confirm, Empty, Facts, LinkButton, Meter, MoneyInput, Note, Section, SubTabs, Table } from '../components/ui';
import { dateShort, exact, plural, signed, usd, yearAt, yearOf, yearShort } from '../format';
import { FilmLink, genreName, isOut, isPublic, myCatalogue, myFilms, outlook, profitTone, StudioLink, TalentLink, worldwide } from '../lib';
import { href, swap } from '../router';
import { act, useGame } from '../store';
import { Awards } from './Awards';
import { AllFilms } from './library/AllFilms';
import { Rankings } from './library/Rankings';

const TABS = [{ id: 'mine', label: 'My films' }, { id: 'all', label: 'All films' }, { id: 'rankings', label: 'Rankings' }, { id: 'series', label: 'Franchises' }, { id: 'awards', label: 'Awards' }];
export function Library({ tab, sub }: { tab: string; sub: string }) {
  const at = TABS.some((t) => t.id === tab) ? tab : 'mine';
  return (
    <>
      <header className="pagehead"><h1 className="grow">Library</h1></header>
      <SubTabs label="Library" value={at} tabs={TABS} onChange={(t) => swap('library', t)} />
      {at === 'mine' && <Mine />}
      {at === 'all' && <AllFilms />}
      {at === 'rankings' && <Rankings sub={sub} />}
      {at === 'series' && <SeriesList />}
      {at === 'awards' && <Awards />}
    </>
  );
}
const SORTS = { new: 'Newest', gross: 'Gross', profit: 'Profit', critics: 'Reviews' } as const;
function Mine() {
  const { s } = useGame();
  const [by, setBy] = useState<keyof typeof SORTS>('new');
  const key: Record<keyof typeof SORTS, (f: Film) => number> = { new: (f) => outWeek(f), gross: worldwide, profit: (f) => outlook(f).total, critics: (f) => f.reception?.critics ?? 0 };
  const films = myCatalogue(s).sort((a, b) => key[by](b) - key[by](a));
  if (!films.length) return <div className="panel"><Empty title="Your first film goes here" action={<LinkButton kind="primary" to={myFilms(s).length ? href('projects') : href('new')}>{myFilms(s).length ? 'See your projects' : 'Create a film'}</LinkButton>}>Everything the studio releases stays in the library and keeps earning for years.</Empty></div>;
  return (
    <div className="stack s20">
      <Facts items={[['Films', films.length], ['Worldwide gross', usd(films.reduce((a, f) => a + worldwide(f), 0))], ['Profit so far', signed(films.reduce((a, f) => a + outlook(f).now, 0))], ['Awards', films.reduce((a, f) => a + f.awards.filter((x) => x.won).length, 0)]]} />
      {films.length > 3 && <div className="chips" role="group" aria-label="Order">{(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((k) => <button key={k} type="button" className="chip" aria-pressed={k === by} onClick={() => setBy(k)}>{SORTS[k]}</button>)}</div>}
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
      <p className="small dim">The last figure is profit, counting home income still to come.</p>
    </div>
  );
}
function SeriesList() {
  const { s } = useGame();
  const all = Object.values(s.franchises).filter((x) => x.films.length);
  const mine = all.filter((x) => x.ownerId === s.playerId);
  const rest = all.filter((x) => x.ownerId !== s.playerId).sort((a, b) => b.awareness - a.awareness);
  const row = (x: Franchise) => {
    const f = s.films[x.films[0]!];
    const price = franchisePrice(s, x);
    return <a key={x.id} className="item" href={href('series', x.id)}>{f && <Poster f={f} width={40} />}<span className="grow"><span className="strong" style={{ display: 'block' }}>{x.name}</span><span className="small dim">{plural(x.films.length, 'film')}, {usd(x.films.reduce((a, id) => a + (s.films[id] ? worldwide(s.films[id]!) : 0), 0))}, awareness {Math.round(x.awareness)}{x.ownerId !== s.playerId && `, ${s.studios[x.ownerId]!.name}`}</span></span>{x.ownerId !== s.playerId && price !== null && <span className="small dim nowrap">For sale</span>}</a>;
  };
  return (
    <div className="stack s28">
      <Section title="Yours"><div className="panel rows">{mine.length ? mine.map(row) : <Empty title="No franchises yet">Once a film has opened you can start a franchise from its page, or buy one from another studio.</Empty>}</div></Section>
      <Section title="Everyone else’s"><div className="panel rows">{rest.map(row)}{!rest.length && <Empty title="None" />}</div></Section>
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
      <Facts items={[['Films', films.length], ['Worldwide', usd(films.reduce((a, f) => a + worldwide(f), 0))], ['Per film', films.length ? usd(films.reduce((a, f) => a + worldwide(f), 0) / films.length) : 'None'], ['Critics, average', films.length ? `${Math.round(films.reduce((a, f) => a + (f.reception?.critics ?? 0), 0) / films.length)}%` : 'None'], ['Awards', won], ['Last film', yearAt(s, fr.lastRelease)]]} />
      <div className="two" style={{ marginTop: 24 }}>
        <div className="stack s28">
          {!mine && price !== null && <div className="nextup"><p>{s.studios[fr.ownerId]!.name} would sell the rights for {usd(price)}.{listing && ` ${listing.why}`}</p><div className="actions"><Button kind="primary" onClick={() => setBuy(true)}>Buy the franchise</Button>{!listing?.countered && <Haggle fr={fr} price={price} />}</div></div>}
          <Roadmap fr={fr} />
          {making.length > 0 && <Section title="In the works"><div className="panel rows">{making.map((f) => <a key={f.id} className="item" href={href('film', f.id)}><Poster f={f} width={40} /><span className="grow strong">{f.title}</span><span className="small dim">{f.mode && MODE_LABEL[f.mode]}</span></a>)}</div></Section>}
          <Section title="Films"><div className="panel"><Table label="Films in the franchise" rows={films} id={(f) => f.id} go={(f) => href('film', f.id)} columns={[{ id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{f.mode ? MODE_LABEL[f.mode] : 'Original'}</div></> }, { id: 'y', label: 'Year', show: (f) => (f.release ? yearAt(s, f.release.week) : '') }, { id: 'c', label: 'Critics', show: (f) => (f.reception ? `${f.reception.critics}%` : '') }, { id: 'w', label: 'Worldwide', show: (f) => usd(worldwide(f)) }]} /></div></Section>
          <Section title="Characters">
            <div className="panel rows">
              {[...fr.characters].sort((a, b) => b.popularity - a.popularity).map((c) => { const t = c.actorId !== null ? s.talent[c.actorId] : null; return <div key={c.id} className="item">{t && <Portrait s={s} t={t} size={40} />}<div className="grow"><div className="strong">{c.name}</div><div className="small dim">{ARCHETYPES[c.archetype].label}{t && <>, played by <TalentLink t={t} /></>}{c.appearances > 1 && `, ${plural(c.appearances, 'film')}`}{cast.get(c.id)! > 1 && `, ${plural(cast.get(c.id)!, 'actor')} so far`}</div></div><span className={`tag ${c.status === 'dead' ? 'bad' : c.status === 'unresolved' ? 'warn' : ''}`}>{c.status === 'dead' ? 'Dead' : c.status === 'unresolved' ? 'Fate unknown' : 'Alive'}</span><span className="num small dim" title="Popularity">{c.popularity}</span></div>; })}
              {!fr.characters.length && <p className="pad dim">No continuing characters.</p>}
            </div>
          </Section>
          {fr.relations.length > 0 && <Section title="Who they are to each other"><ul className="panel rows">{fr.relations.map((r) => <li key={`${r.a}-${r.b}`} className="pad" style={{ paddingBlock: 9 }}>{who(r.a)} and {who(r.b)} <span className="small dim">{RELATION_TYPES[r.type].label.toLowerCase()}</span></li>)}</ul></Section>}
        </div>
        <div className="stack s28">
          <Section title="Audience"><Standing fr={fr} /></Section>
          <Next fr={fr} />
          <Promised fr={fr} />
          {mine && <Section title="The rights"><SellSeries fr={fr} busy={making.length > 0} /></Section>}
          {fr.history.length > 1 && <Section title="Over time"><div className="panel pad"><LineChart label="Affection, loyalty and fatigue after each film" show={(x) => String(Math.round(x))} labels={fr.history.map((h) => yearShort(yearOf(s, h.week)))} series={[{ name: 'Affection', color: 'var(--c0)', points: fr.history.map((h) => h.popularity) }, { name: 'Loyalty', color: 'var(--c2)', points: fr.history.map((h) => h.loyalty ?? fr.loyalty) }, { name: 'Fatigue', color: 'var(--c1)', points: fr.history.map((h) => h.fatigue) }]} /></div></Section>}
          <Section title="Around the world"><div className="panel pad"><Bars max={100} show={(x) => String(Math.round(x))} items={REGIONS.map((r, i) => ({ key: r.id, label: r.name, value: regionalScore(fr.popularity, fr.regional, i) }))} /></div></Section>
        </div>
      </div>
      {buy && price !== null && <Confirm title={`Buy ${fr.name}?`} yes={`Pay ${usd(price)}`} onClose={() => setBuy(false)} onYes={() => act((g) => buyFranchise(g, fr.id), `${fr.name} is yours.`)}><p>You get the characters, their history and the right to continue the story. Past films stay with the studio that made them.</p></Confirm>}
    </>
  );
}
const LEVEL = (x: number) => (x >= 70 ? 'high' : x >= 40 ? 'fair' : 'low');
/** What people feel about the series now. All of it is earned from the films already out. */
function Standing({ fr }: { fr: Franchise }) {
  const tired = fr.fatigue > 45;
  return (
    <div className="panel pad stack">
      <Meter label="Awareness, who knows it" value={fr.awareness} />
      <Meter label="Affection, who likes it" value={fr.popularity} />
      <Meter label="Loyalty, who comes back" value={fr.loyalty} />
      <Meter label="Anticipation for the next one" value={fr.hype} />
      <Meter label="Fatigue, who has had enough" value={fr.fatigue} tone={tired ? 'bad' : ''} />
      {tired && <Note tone="warn">People need a rest from this. A year or two away helps, and so does a much better film.</Note>}
    </div>
  );
}
/** What the standing means for the next film. An outlook, kept apart from the record. */
function Next({ fr }: { fr: Franchise }) {
  const { s } = useGame();
  if (fr.concluded || !fr.films.length) return null;
  const years = (s.week - fr.lastRelease) / 52;
  const lines = [
    `Marketing starts ${LEVEL(fr.awareness) === 'high' ? 'far ahead, because most people know the name' : LEVEL(fr.awareness) === 'fair' ? 'some way ahead, because many people know the name' : 'almost from nothing, because few people know the name'}.`,
    fr.popularity * 0.6 + fr.loyalty * 0.4 >= 55 ? 'A returning audience should make the opening bigger than a new title would get.' : 'The returning audience is small. The film has to win people over by itself.',
    fr.fatigue > 45 ? 'Fatigue would undo much of that.' : years > 7 ? 'It has been away long enough for people to forget.' : null,
    fr.popularity > 60 ? 'Theatres and distributors will give it better terms.' : null,
  ].filter(Boolean);
  return <Section title="Outlook for the next film"><ul className="panel pad stack s8">{lines.map((l) => <li key={l}>{l}</li>)}</ul></Section>;
}
/** Who has signed to come back, and on what terms. Only the owner sees contracts. */
function Promised({ fr }: { fr: Franchise }) {
  const { s } = useGame();
  const list = Object.values(s.agreements).filter((a) => a.studioId === s.playerId && a.franchiseId === fr.id);
  if (!list.length) return null;
  return (
    <Section title="Signed to return">
      <div className="panel rows">{list.map((a) => { const t = s.talent[a.talentId]!; return <a key={a.id} className="item" href={href('person', t.id)}><Portrait s={s} t={t} size={40} /><span className="grow"><span className="strong" style={{ display: 'block' }}>{t.name}</span><span className="small dim">{plural(Math.max(0, a.films - a.used.length), 'film')} left, until {dateShort(s, a.end)}</span></span>{a.backend > 0 && <span className="small dim nowrap">{Math.round(a.backend * 100)}% of profit</span>}</a>; })}</div>
    </Section>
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
  const tied = Object.values(s.agreements).filter((a) => a.franchiseId === fr.id && a.studioId === s.playerId).length;
  const [ask, setAsk] = useState(Math.round((seriesValue(fr) * 1.3) / 100_000) * 100_000);
  if (l) return <div className="panel pad stack"><p>For sale at {usd(l.ask)} until {dateShort(s, l.expires)}. Offers arrive as decisions.</p><div><Button onClick={() => act((g) => unlistFranchise(g, fr.id), 'Off the market.')}>Take it off the market</Button></div></div>;
  return (
    <div className="panel pad stack">
      <p className="dim">Worth about {usd(seriesValue(fr))} to a studio that would keep making it. A sale covers the characters and every film still to come. Films you have made stay yours.{tied > 0 && ` ${plural(tied, 'multi-picture deal')} tied to it will count for any film instead.`}</p>
      {busy ? <p className="small dim">Finish the chapter you are making before you sell.</p> : <><MoneyInput label="Asking price" value={ask} onChange={setAsk} /><div><Button onClick={() => act((g) => listFranchise(g, fr.id, ask), 'On the market.')}>Put it up for sale</Button></div></>}
    </div>
  );
}
