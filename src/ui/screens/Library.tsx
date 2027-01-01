import { useState } from 'react';
import { buyFranchise, franchisePrice, haggleFranchise, listFranchise, unlistFranchise } from '../../engine/commands';
import { listingOf, seriesValue } from '../../engine/systems/rights';
import { ARCHETYPES, RELATION_TYPES } from '../../engine/config/story';
import { outWeek } from '../../engine/core';
import { MODE_LABEL, modesFor, rebootBlock } from '../../engine/systems/franchise';
import { characterWord, eras, partnersFor, sharedWith } from '../../engine/insight/lineage';
import { partOf, seriesStatus } from '../../engine/systems/series';
import type { Film, Franchise, FranchiseCharacter, FranchiseMode } from '../../engine/types';
import { Back } from '../components/Back';
import { FollowButton } from '../components/Follow';
import { Icon } from '../components/Icon';
import { Poster } from '../components/Poster';
import { Portrait } from '../components/Portrait';
import { MODE_NOTE, Roadmap } from '../components/Roadmap';
import { Button, Confirm, Empty, Facts, LinkButton, MoneyInput, More, Section, Sheet, SubTabs, Table } from '../components/ui';
import { dateShort, exact, plural, signed, usd, yearAt } from '../format';
import { FilmLink, genreName, isOut, isPublic, myCatalogue, myFilms, outlook, profitTone, reviewsOf, StudioLink, TalentLink, worldwide } from '../lib';
import { href, swap } from '../router';
import { act, useGame } from '../store';
import { Awards } from './Awards';
import { AllFilms } from './library/AllFilms';

const TABS = [{ id: 'mine', label: 'My films' }, { id: 'all', label: 'All films' }, { id: 'series', label: 'Franchises' }, { id: 'awards', label: 'Awards' }];
export function Library({ tab }: { tab: string }) {
  const at = TABS.some((t) => t.id === tab) ? tab : 'mine';
  return (
    <>
      <header className="pagehead"><h1 className="grow">Library</h1></header>
      <SubTabs label="Library" value={at} tabs={TABS} onChange={(t) => swap('library', t)} />
      {at === 'mine' && <Mine />}
      {at === 'all' && <AllFilms />}
      {at === 'series' && <SeriesList />}
      {at === 'awards' && <Awards />}
    </>
  );
}
const SORTS = { new: 'By year', gross: 'Gross', profit: 'Profit', critics: 'Reviews' } as const;
/** Everything the studio has finished, newest year first. */
function Mine() {
  const { s } = useGame();
  const [by, setBy] = useState<keyof typeof SORTS>('new');
  const [q, setQ] = useState('');
  const [n, setN] = useState(60);
  const key: Record<keyof typeof SORTS, (f: Film) => number> = { new: (f) => outWeek(f), gross: worldwide, profit: (f) => outlook(f).now, critics: (f) => f.reception?.critics ?? 0 };
  const all = myCatalogue(s);
  if (!all.length) return <div className="panel"><Empty title="Your first film goes here" action={<LinkButton kind="primary" to={myFilms(s).length ? href('projects') : href('new')}>{myFilms(s).length ? 'See your projects' : 'Create a film'}</LinkButton>}>Everything the studio releases stays in the library and keeps earning for years.</Empty></div>;
  const text = q.trim().toLowerCase();
  const films = all.filter((f) => !text || f.title.toLowerCase().includes(text)).sort((a, b) => key[by](b) - key[by](a) || b.id - a.id);
  const shown = films.slice(0, n);
  const shelved = (f: Film) => f.stage === 'shelved';
  const years = by === 'new' ? [...new Set(shown.filter((f) => !shelved(f)).map((f) => yearAt(s, outWeek(f))))] : [];
  const group = (title: string, list: Film[]) => list.length > 0 && <section key={title}><h2>{title}<span className="small dim">{plural(list.length, 'film')}</span></h2><ul>{list.map((f) => <li key={f.id}><Shelf f={f} /></li>)}</ul></section>;
  return (
    <div className="stack s20">
      <Facts items={[['Films', all.length], ['Worldwide gross', usd(all.reduce((a, f) => a + worldwide(f), 0))], ['Profit so far', signed(all.reduce((a, f) => a + outlook(f).now, 0))], ['Awards', all.reduce((a, f) => a + f.awards.filter((x) => x.won).length, 0)]]} />
      {all.length > 3 && <div className="row between wrap">
        <div className="chips" role="group" aria-label="Order">{(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((k) => <button key={k} type="button" className="chip" aria-pressed={k === by} onClick={() => setBy(k)}>{SORTS[k]}</button>)}</div>
        {all.length > 12 && <input className="input" style={{ maxWidth: 240 }} type="search" placeholder="Find a film" aria-label="Find a film" value={q} onChange={(e) => { setQ(e.target.value); setN(60); }} />}
      </div>}
      <div className="shelf">
        {by === 'new' ? <>{group('Not released', shown.filter(shelved))}{years.map((y) => group(y, shown.filter((f) => !shelved(f) && yearAt(s, outWeek(f)) === y)))}</> : <ul>{shown.map((f) => <li key={f.id}><Shelf f={f} year /></li>)}</ul>}
        {!films.length && <Empty title="No film by that name" />}
        {films.length > n && <More left={films.length - n} onClick={() => setN(n + 120)} />}
      </div>
      <p className="small dim">The last figure is profit so far, or what is left before the film has paid for itself. Home income keeps adding to it.</p>
    </div>
  );
}
function Shelf({ f, year }: { f: Film; year?: boolean }) {
  const { s } = useGame();
  const now = outlook(f).now;
  const won = f.awards.filter((a) => a.won).length;
  return (
    <a className="shelf-row" href={href('film', f.id)}>
      <Poster f={f} width={34} />
      <span style={{ minWidth: 0 }}><span className="strong clip" style={{ display: 'block' }}>{f.title}</span><span className="small dim clip" style={{ display: 'block' }}>{genreName(f)}{f.stage !== 'shelved' && `, ${year ? dateShort(s, outWeek(f)) : dateShort(s, outWeek(f)).replace(/, .+$/, '')}`}{won > 0 && `, ${plural(won, 'award')}`}</span></span>
      {f.stage === 'shelved' ? <span className="small dim">Shelved</span> : (
        <span className="figs small num">
          <span style={{ display: 'block' }}>{f.digitalOnly ? 'Digital' : usd(worldwide(f))}</span>
          <span className="dim" style={{ display: 'block' }}>{f.reception ? `${f.reception.critics}%` : ''}</span>
          <span style={{ display: 'block' }} className={profitTone(now)}>{now >= 0 ? `${usd(now)} profit` : `${usd(-now)} to go`}</span>
        </span>
      )}
    </a>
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
    return <a key={x.id} className="item" href={href('series', x.id)}>{f && <Poster f={f} width={40} />}<span className="grow"><span className="strong" style={{ display: 'block' }}>{x.name}</span><span className="small dim">{seriesStatus(s, x).word}. {plural(x.films.length, 'film')}, {usd(x.films.reduce((a, id) => a + (s.films[id] ? worldwide(s.films[id]!) : 0), 0))}{x.ownerId !== s.playerId && `, ${s.studios[x.ownerId]!.name}`}</span></span>{x.ownerId !== s.playerId && price !== null && <span className="small dim nowrap">For sale</span>}</a>;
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
  const making = Object.values(s.films).filter((f) => partOf(f, fr.id) && !isOut(f) && f.stage !== 'abandoned' && (mine || isPublic(f)));
  const price = mine ? null : franchisePrice(s, fr);
  const listing = listingOf(s, fr.id);
  const won = films.reduce((a, f) => a + f.awards.filter((x) => x.won).length, 0);
  const who = (id: number) => fr.characters.find((c) => c.id === id)?.name ?? '';
  return (
    <>
      <Back to="library" title={fr.name} />
      <div className="row wrap" style={{ marginBottom: 16 }}><p className="dim grow">{genreName(fr)}. Owned by <StudioLink st={s.studios[fr.ownerId]!} />.{fr.concluded && ' The story has been brought to a close.'}</p><FollowButton kind="franchise" id={fr.id} name={fr.name} /></div>
      <Facts items={[['Films', films.length], ['Worldwide', usd(films.reduce((a, f) => a + worldwide(f), 0))], ['Per film', films.length ? usd(films.reduce((a, f) => a + worldwide(f), 0) / films.length) : 'None'], ['Critics, average', films.length ? `${Math.round(films.reduce((a, f) => a + (f.reception?.critics ?? 0), 0) / films.length)}%` : 'None'], ['Awards', won], ['Last film', yearAt(s, fr.lastRelease)]]} />
      <div className="two" style={{ marginTop: 24 }}>
        <div className="stack s28">
          {!mine && price !== null && <div className="nextup"><p>{s.studios[fr.ownerId]!.name} would sell the rights for {usd(price)}.{listing && ` ${listing.why}`}</p><div className="actions"><Button kind="primary" onClick={() => setBuy(true)}>Buy the franchise</Button>{!listing?.countered && <Haggle fr={fr} price={price} />}</div></div>}
          {mine && <NextFilm fr={fr} />}
          <Roadmap fr={fr} />
          {making.length > 0 && <Section title="In the works"><div className="panel rows">{making.map((f) => <a key={f.id} className="item" href={href('film', f.id)}><Poster f={f} width={40} /><span className="grow strong">{f.title}</span><span className="small dim">{f.mode && MODE_LABEL[f.mode]}</span></a>)}</div></Section>}
          {eras(s, fr).map((e, _, list) => (
            <Section key={e.films[0]!.id} title={list.length > 1 ? e.title : 'Films'}>
              <div className="stack s8">
                {e.note && <p className="small dim">{e.note}</p>}
                <div className="panel"><Table label={`${fr.name}: ${e.title}`} rows={e.films} id={(f) => f.id} go={(f) => href('film', f.id)} columns={[
                  { id: 't', label: 'Film', left: true, main: true, show: (f) => { const o = sharedWith(s, f, fr); return <><FilmLink f={f} /><div className="small dim">{f.mode && f.franchiseId === fr.id ? MODE_LABEL[f.mode] : f.crossId !== null ? 'Crossover' : 'Original'}{o && `, shared with ${o.name}`}</div></>; } },
                  { id: 'y', label: 'Year', show: (f) => (f.release ? yearAt(s, f.release.week) : '') }, { id: 'c', label: 'Critics', show: (f) => (reviewsOf(s, f) ? `${reviewsOf(s, f)!.critics}%` : '') }, { id: 'a', label: 'Audience', hide: true, show: (f) => reviewsOf(s, f)?.audience.toFixed(1) ?? '' }, { id: 'w', label: 'Worldwide', show: (f) => usd(worldwide(f)) },
                ]} /></div>
              </div>
            </Section>
          ))}
          <Section title="Characters">
            <div className="panel rows">
              {[...fr.characters].sort((a, b) => b.generation - a.generation || b.popularity - a.popularity).map((c) => <Role key={c.id} fr={fr} c={c} />)}
              {!fr.characters.length && <p className="pad dim">No continuing characters.</p>}
            </div>
          </Section>
          {fr.relations.length > 0 && <Section title="Who they are to each other"><ul className="panel rows">{fr.relations.map((r) => <li key={`${r.a}-${r.b}`} className="pad" style={{ paddingBlock: 9 }}>{who(r.a)} and {who(r.b)} <span className="small dim">{RELATION_TYPES[r.type].label.toLowerCase()}</span></li>)}</ul></Section>}
        </div>
        <div className="stack s28">
          <Section title="Audience"><Standing fr={fr} /></Section>
          <Promised fr={fr} />
          {mine && <Section title="The rights"><SellSeries fr={fr} busy={making.length > 0} /></Section>}
        </div>
      </div>
      {buy && price !== null && <Confirm title={`Buy ${fr.name}?`} yes={`Pay ${usd(price)}`} onClose={() => setBuy(false)} onYes={() => act((g) => buyFranchise(g, fr.id), `${fr.name} is yours.`)}><p>You get the characters, their history and the right to continue the story. Past films stay with the studio that made them.</p></Confirm>}
    </>
  );
}
/** One character: what audiences make of them, and everyone who has played them. */
function Role({ fr, c }: { fr: Franchise; c: FranchiseCharacter }) {
  const { s } = useGame();
  const t = c.actorId !== null ? s.talent[c.actorId] : null;
  const word = characterWord(c);
  const faces = [...c.faces].sort((a, b) => a.last - b.last).filter((x) => s.talent[x.actorId]);
  return (
    <div className="item">
      {t && <Portrait s={s} t={t} size={40} />}
      <div className="grow">
        <div className="row s6 wrap"><span className="strong">{c.name}</span><span className={`tag ${word.tone}`}>{word.word}</span>{c.generation < fr.generation && <span className="small dimmer">Earlier version</span>}</div>
        <div className="small dim">{ARCHETYPES[c.archetype].label}{c.appearances > 1 && `, ${plural(c.appearances, 'film')}`}</div>
        {faces.length > 0 && <div className="small dim">{faces.map((x, i) => <span key={x.actorId}>{i ? ', then ' : 'Played by '}<TalentLink t={s.talent[x.actorId]!} />{faces.length > 1 && x.films.length > 0 && ` (${x.films.length})`}</span>)}</div>}
      </div>
      {c.status !== 'alive' && <span className={`tag ${c.status === 'dead' ? 'bad' : 'warn'}`}>{c.status === 'dead' ? 'Dead' : 'Fate unknown'}</span>}
    </div>
  );
}
/** How people feel about the series now, in the words the trade would use. Earned from the films already out. */
function Standing({ fr }: { fr: Franchise }) {
  const { s } = useGame();
  const x = seriesStatus(s, fr);
  return <div className="panel pad stack s8"><p className={`strong ${x.tone}`} style={{ fontSize: 18 }}>{x.word}</p><p className="dim">{x.note}</p></div>;
}
const LEADS: FranchiseMode[] = ['sequel', 'prequel', 'standalone', 'spinoff', 'crossover', 'generation', 'reboot', 'finale'];
/** The way into the next film. A sequel is one press; everything else sits beside it. */
function NextFilm({ fr }: { fr: Franchise }) {
  const { s } = useGame();
  const [open, setOpen] = useState(false);
  const [cross, setCross] = useState(false);
  const busy = Object.values(s.films).some((f) => partOf(f, fr.id) && !isOut(f) && f.stage !== 'abandoned');
  const modes = modesFor(s, fr);
  const list = LEADS.filter((m) => modes.includes(m));
  if (!list.length) return null;
  const first = list[0]!;
  return (
    <div className="nextup">
      <h2>The next film</h2>
      <p className="dim">{busy ? 'One is in the works already. You can still start another.' : 'You choose the story, the people and the budget, as with any film. People who loved the last one will want its cast back.'}</p>
      <div className="actions"><LinkButton kind={busy ? '' : 'primary'} to={href('new', `${fr.id}-${first}`)}>Create {/^[aeiou]/i.test(MODE_LABEL[first]) ? 'an' : 'a'} {MODE_LABEL[first].toLowerCase()}</LinkButton>{list.length > 1 && <Button onClick={() => setOpen(!open)}>{open ? 'Fewer choices' : 'Another kind of film'}</Button>}</div>
      {open && <div className="panel rows">{list.slice(1).map((m) => m === 'crossover' ? <button key={m} type="button" className="item" onClick={() => setCross(true)}><span className="grow"><span className="strong" style={{ display: 'block' }}>{MODE_LABEL[m]}</span><span className="small dim">{MODE_NOTE[m]}</span></span><Icon name="right" size={16} /></button> : <a key={m} className="item" href={href('new', `${fr.id}-${m}`)}><span className="grow"><span className="strong" style={{ display: 'block' }}>{MODE_LABEL[m]}</span><span className="small dim">{MODE_NOTE[m]}</span></span><Icon name="right" size={16} /></a>)}</div>}
      {cross && (
        <Sheet title="Who do they meet?" onClose={() => setCross(false)}>
          <div className="stack">
            <p className="dim">Both casts need real parts. The film counts as a chapter of both franchises, and tires both a little.</p>
            <div className="panel rows">{partnersFor(s, fr).map((p) => <a key={p.fr.id} className="item" href={href('new', `${fr.id}-crossover-${p.fr.id}`)}><span className="grow"><span className="strong" style={{ display: 'block' }}>{p.fr.name}</span><span className="small dim">{genreName(p.fr)}. {p.note}</span></span><span className={`tag ${p.tone}`}>{p.word}</span><Icon name="right" size={16} /></a>)}</div>
          </div>
        </Sheet>
      )}
      {open && rebootBlock(s, fr) && <p className="small dim">No reboot yet. {rebootBlock(s, fr)}</p>}
    </div>
  );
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
