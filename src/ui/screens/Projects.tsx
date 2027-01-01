import { useState } from 'react';
import { filmCost } from '../../engine/core';
import { buyProperty, exerciseOption, greenlightProblems, haggleProperty, optionProperty, optionsHeld, refuseProperty } from '../../engine/commands';
import { priceToWin } from '../../engine/systems/bidding';
import { Attached } from '../components/Attached';
import { asWritten, KIND_LABEL, optionPrice } from '../../engine/systems/properties';
import { whyHere } from '../../engine/systems/pitches';
import { roughCost, scaleWord, sizeNote } from '../../engine/insight/scale';
import { synopsisText } from '../../engine/gen/synopsis';
import { SCOPE_DEFS, TONE_DEFS } from '../../engine/config/story';
import type { Film, GameState, Property, PropertyOffer, Talent } from '../../engine/types';
import { liveProposals } from '../../engine/systems/proposals';
import { Icon } from '../components/Icon';
import { Proposals } from '../components/Proposals';
import { HandOver, SlateList, slateRows, Stretched } from '../components/Slate';
import { Button, Confirm, Empty, Fold, KV, LinkButton, Meter, MoneyInput, Note, Section, Sheet, SubTabs } from '../components/ui';
import { dateShort, usd } from '../format';
import { FilmLink, genreName, myCatalogue, myFilms, TalentLink, themeName } from '../lib';
import { go, href, swap } from '../router';
import { act, useGame } from '../store';
import { Acquisitions } from './projects/Acquisitions';
import { Schedule } from './projects/Wall';

const GREENLIT: Film['stage'][] = ['preproduction', 'shooting', 'post', 'finished', 'scheduled', 'released'];
export function Projects({ tab }: { tab: string }) {
  const { s } = useGame();
  const films = myFilms(s);
  const active = films.filter((f) => GREENLIT.includes(f.stage));
  const early = films.filter((f) => !GREENLIT.includes(f.stage));
  const parked = Object.values(s.films).filter((f) => f.studioId === s.playerId && f.stage === 'held').length;
  const offers = s.propertyOffers.filter((o) => o.status === 'open' || o.status === 'final');
  const plans = liveProposals(s).length;
  const bids = s.distributionOffers.filter((o) => (o.status === 'open' || o.status === 'final') && s.films[o.filmId]?.studioId === s.playerId).length;
  const count = (label: string, n: number) => (n ? `${label} (${n})` : label);
  const tabs = [{ id: 'active', label: count('Active', active.length) }, { id: 'development', label: count('Development', early.length) }, { id: 'incoming', label: count('Incoming', offers.length + plans) }, { id: 'schedule', label: 'Schedule' }, { id: 'releases', label: count('Releases', bids) }];
  const t = tabs.some((x) => x.id === tab) ? tab : active.length || !(early.length + parked) ? 'active' : 'development';
  return (
    <>
      <header className="pagehead"><h1 className="grow">Projects</h1><LinkButton kind="primary" tour="new-film" to={href('new')}><Icon name="plus" size={18} />New film</LinkButton></header>
      <SubTabs label="Projects" value={t} onChange={(x) => swap('projects', x)} tabs={tabs} />
      {t === 'active' && <Active films={active} early={early.length + parked} />}
      {t === 'development' && <Development films={early} />}
      {t === 'incoming' && <Incoming offers={offers} />}
      {t === 'schedule' && <Schedule plans={seriesPlans(s)} />}
      {t === 'releases' && <Releases />}
    </>
  );
}
function Active({ films, early }: { films: Film[]; early: number }) {
  const { s } = useGame();
  if (!films.length) return <div className="panel"><Empty title="Nothing in production" action={early ? <LinkButton kind="primary" to={href('projects', 'development')}>Films in development</LinkButton> : <LinkButton kind="primary" to={href('new')}>Create a film</LinkButton>}>{early ? 'Films show up here once you greenlight them.' : 'Write something of your own, or look through what agents have sent you.'}</Empty></div>;
  return <div className="stack"><Stretched /><SlateList rows={slateRows(s, films)} /><div><HandOver films={films} /></div></div>;
}
function Development({ films }: { films: Film[] }) {
  const { s } = useGame();
  const shelved = myCatalogue(s).filter((f) => f.stage === 'shelved');
  const waiting = Object.values(s.films).filter((f) => f.studioId === s.playerId && f.stage === 'held');
  const scrapped = Object.values(s.films).filter((f) => f.studioId === s.playerId && f.stage === 'abandoned').sort((a, b) => b.id - a.id);
  const ready = films.filter((f) => f.stage === 'packaging' && !greenlightProblems(s, f).length);
  const rest = films.filter((f) => !ready.includes(f));
  const plans = seriesPlans(s);
  const held = optionsHeld(s);
  return (
    <div className="stack s28">
      {films.length ? <div className="stack s28">{ready.length > 0 && <Section title="Ready to greenlight"><SlateList rows={slateRows(s, ready)} tools={false} /></Section>}{rest.length > 0 && (ready.length > 0 ? <Section title="In development"><SlateList rows={slateRows(s, rest)} /></Section> : <SlateList rows={slateRows(s, rest)} />)}<div><HandOver films={films} /></div></div> : <div className="panel">
        <Empty title="No films in development" action={<LinkButton kind="primary" to={href('new')}>Create a film</LinkButton>}>Developing a script is cheap. Greenlighting is where the money goes.</Empty>
      </div>}
      {held.length > 0 && <Options held={held} />}
      {plans.length > 0 && <Section title="Planned franchise films"><div className="panel rows">{plans.map((p) => <a key={p.id} className="item" href={href('series', p.franchiseId)}><span className="grow"><span className="strong" style={{ display: 'block' }}>{p.title}</span><span className="small dim">{s.franchises[p.franchiseId]!.name}</span></span><span className="small dim nowrap">Aiming for {dateShort(s, p.target)}</span><Icon name="right" size={16} /></a>)}</div></Section>}
      {waiting.length > 0 && <Section title="On hold"><SlateList rows={slateRows(s, waiting)} tools={false} /></Section>}
      {scrapped.length > 0 && <Fold title="Projects you gave up on" note={`${scrapped.length}, ${usd(scrapped.reduce((a, f) => a + filmCost(f), 0))} spent`}><div className="panel rows">{scrapped.slice(0, 20).map((f) => <a key={f.id} className="item" href={href('film', f.id)}><span className="grow"><span className="strong" style={{ display: 'block' }}>{f.title}</span><span className="small dim">{genreName(f)}</span></span><span className="num dim">{filmCost(f) > 0 ? usd(filmCost(f)) : 'Nothing spent'}</span></a>)}</div></Fold>}
      {shelved.length > 0 && <Section title="On the shelf"><SlateList rows={slateRows(s, shelved)} tools={false} /></Section>}
    </div>
  );
}
const seriesPlans = (s: GameState) => s.roadmap.filter((i) => i.status === 'planned' && s.franchises[i.franchiseId]?.ownerId === s.playerId).sort((a, b) => a.target - b.target);
/** Everything between a finished film and a full theatre: bids to compare, dates to keep, runs to watch. */
function Releases() {
  const { s } = useGame();
  const films = myFilms(s);
  const ready = films.filter((f) => f.stage === 'finished');
  const dated = films.filter((f) => f.stage === 'scheduled').sort((a, b) => a.release!.week - b.release!.week);
  const running = films.filter((f) => f.stage === 'released');
  return (
    <div className="stack s28">
      {ready.length > 0 && (
        <Section title="Ready to release">
          <SlateList rows={slateRows(s, ready)} tools={false} />
        </Section>
      )}
      {dated.length > 0 && <Section title="Dated"><SlateList rows={slateRows(s, dated)} tools={false} /></Section>}
      {running.length > 0 && <Section title="In theatres"><SlateList rows={slateRows(s, running)} tools={false} /></Section>}
      {!ready.length && !dated.length && !running.length && <div className="panel"><Empty title="No releases coming up">Distributors make offers once a film is finished and critics have seen it.</Empty></div>}
      <p className="small dim">Everyone's dates are on the <a className="link" href={href('industry', 'calendar')}>release calendar</a>.</p>
    </div>
  );
}

function Incoming({ offers }: { offers: PropertyOffer[] }) {
  const { s } = useGame();
  const [open, setOpen] = useState<number | null>(null);
  const held = optionsHeld(s);
  const o = s.propertyOffers.find((x) => x.id === open);
  return (
    <div className="stack s28">
      <Proposals />
      <Section title="Scripts, books and remake rights">
      {offers.length ? (
        <div className="panel rows">
          {offers.map((x) => {
            const p = s.properties[x.propertyId]!;
            return (
              <button key={x.id} type="button" className="item" onClick={() => setOpen(x.id)}>
                <div className="grow">
                  <div className="strong clip">{p.title}</div>
                  <div className="small dim">{KIND_LABEL[p.kind]}, {genreName(p).toLowerCase()}. {p.kind !== 'franchise' && `${scaleWord(asWritten(p))}.`}</div>
                  <div className="small dim">{x.by !== undefined ? <span className="accent">{x.from} wants to make it with you</span> : <>From {x.from}</>}. {x.rival ? <span className="warn">{s.studios[x.rival.studioId]!.name} wants it. Until {dateShort(s, x.rival.by)}</span> : <>Until {dateShort(s, x.expires)}</>}</div>
                </div>
                <div className="ask"><span className="num strong">{usd(priceToWin(x))}</span><span className="small dim num">{p.kind === 'franchise' ? 'for the series' : `To make: ${bracket(p)}`}</span></div>
              </button>
            );
          })}
        </div>
      ) : <div className="panel"><Empty title="The desk is clear">Writers, agents and publishers get in touch more often as your reputation grows.</Empty></div>}
      </Section>
      {held.length > 0 && <Options held={held} />}
      <Acquisitions />
      {o && <OfferSheet key={o.id} o={o} onClose={() => setOpen(null)} />}
    </div>
  );
}
function Options({ held }: { held: Property[] }) {
  const { s } = useGame();
  return (
    <Section title="Options you hold">
      <div className="panel rows">
        {held.map((p) => (
          <div key={p.id} className="item">
            <div className="grow"><div className="strong clip">{p.title}</div><div className="small dim">{KIND_LABEL[p.kind]}. Yours to buy until {dateShort(s, p.optionUntil!)}</div></div>
            <Button small onClick={() => { const r = act((g) => exerciseOption(g, p.id), `${p.title} is yours.`); if (r && 'stage' in r.value) go('film', r.value.id); }}>Buy for {usd(Math.max(0, p.ask - p.optionPaid))}</Button>
          </div>
        ))}
      </div>
    </Section>
  );
}
const bracket = (p: Property) => { const [a, b] = roughCost(asWritten(p)); return `${usd(a)} to ${usd(b)}`; };
/** Who it came from, when it came from somebody who wants to be in it. */
function Brought({ t, p }: { t: Talent; p: Property }) {
  const { s } = useGame();
  const why = whyHere(s, t, p.genre);
  const job = t.kind === 'director' ? 'direct' : t.kind === 'writer' ? 'see it made' : 'play the lead';
  return <Note tone="good"><TalentLink t={t} /> brought this to you and wants to {job}. {why?.kind === 'together' ? <>You made <FilmLink f={why.film} /> together.</> : why ? <>They had seen <FilmLink f={why.film} />.</> : null} {t.kind === 'writer' ? 'The script is theirs.' : 'You would still agree a fee, and nobody has signed.'}</Note>;
}
function OfferSheet({ o, onClose }: { o: PropertyOffer; onClose: () => void }) {
  const { s } = useGame();
  const p: Property = s.properties[o.propertyId]!;
  const [bid, setBid] = useState<number | null>(null);
  const [no, setNo] = useState(false);
  const live = o.status === 'open' || o.status === 'final';
  const buy = () => {
    const r = act((g) => buyProperty(g, o.id), `${p.title} is yours.`);
    if (!r) return;
    onClose();
    if ('stage' in r.value) go('film', r.value.id);
    else go('series', r.value.id);
  };
  return (
    <Sheet title={p.title} onClose={onClose} footer={live ? (
      <div className="actions">
        <Button kind="primary" onClick={buy}>{o.rival ? 'Outbid them for' : 'Buy for'} {usd(priceToWin(o))}</Button>
        {p.kind !== 'franchise' && !o.rival && <Button onClick={() => { if (act((g) => optionProperty(g, o.id), `Optioned for a year at ${usd(optionPrice(o.ask))}.`)) onClose(); }}>Option for {usd(optionPrice(o.ask))}</Button>}
        <Button kind="quiet" onClick={() => setNo(true)}>Pass</Button>
      </div>
    ) : <Button onClick={onClose}>Close</Button>}>
      <div className="stack s20">
        <div className="hero" style={{ marginBottom: 0 }}>
          <div className="stack s8">
            <div className="strong">{KIND_LABEL[p.kind]}</div>
            <div className="dim">{genreName(p)}. {themeName(p)}. {TONE_DEFS[p.tone].label}, {SCOPE_DEFS[p.scope].label.toLowerCase()} scale.</div>
            <div className="small dim">Offered by {o.from} until {dateShort(s, o.expires)}.</div>
          </div>
        </div>
        {o.by !== undefined && s.talent[o.by] && <Brought t={s.talent[o.by]!} p={p} />}
        <p className="prose">{synopsisText(p.synopsis, p.characters ?? [])}</p>
        {p.kind !== 'franchise' && (
          <div className="stack s8">
            <KV items={[['Price of the rights', usd(priceToWin(o))], ['Rough cost to make', bracket(p)], ['Kind of production', scaleWord(asWritten(p))]]} />
            <p className="small dim">{sizeNote(s, asWritten(p)) ?? 'You set the exact budget later, and can adapt the script to a different size first.'} Buying it does not commit you to making it.</p>
          </div>
        )}
        {live && o.rival && <Note tone="warn">{s.studios[o.rival.studioId]!.name} has offered {usd(o.rival.price)}. They buy it on {dateShort(s, o.rival.by)} unless you beat that first. The sellers will take the first better offer.</Note>}
        <Attached list={p.attached} />
        <div className="stack s8">
          {(p.kind === 'screenplay' || p.kind === 'turnaround') && <Meter label="Script reader's score, give or take a few points" value={p.reader} />}
          <Meter label="Originality" value={p.originality} />
          {p.following > 0 && <Meter label="Built-in audience" value={p.following} />}
        </div>
        <p className="small dim">{p.kind === 'screenplay' || p.kind === 'turnaround' ? 'The script is finished. You can cast it straight away or pay for a revision.' : p.kind === 'franchise' ? 'Buys the whole series, with its characters and history.' : 'You get the story. You still need a writer.'}</p>
        {o.note && <Note tone={live ? 'good' : 'bad'}>{o.note}</Note>}
        {o.status === 'open' && !o.countered && (bid === null ? <div><Button icon="swap" onClick={() => setBid(Math.round((o.ask * 0.8) / 1000) * 1000)}>Make a counteroffer</Button></div> : (
          <div className="stack">
            <MoneyInput label="Your offer" value={bid} onChange={setBid} hint="One counter only. Too low and they may walk away." />
            <div className="actions"><Button kind="primary" onClick={() => { act((g) => haggleProperty(g, o.id, bid)); setBid(null); }}>Send {usd(bid)}</Button><Button onClick={() => setBid(null)}>Cancel</Button></div>
          </div>
        ))}
        {o.status === 'open' && <p className="small dim">An option holds the rights for a year at today's price. The payment counts toward the purchase.</p>}
      </div>
      {no && <Confirm title={`Pass on ${p.title}?`} yes="Pass" onClose={() => setNo(false)} onYes={() => { act((g) => refuseProperty(g, o.id)); onClose(); }}><p>It goes back to the market. A rival may pick it up.</p></Confirm>}
    </Sheet>
  );
}
