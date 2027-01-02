import { hands } from '../../../engine/systems/authority';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { lookAgain, sellDigital } from '../../../engine/commands';
import { DIGITAL_BUYERS } from '../../../engine/config/digital';
import { liveOffers, regionNames } from '../../../engine/insight/offers';
import { type Range, routes } from '../../../engine/insight/routes';
import { bondWord, premiereOffers, serviceMood } from '../../../engine/systems/digital';
import { askAgainFrom } from '../../../engine/systems/impasse';
import type { Film } from '../../../engine/types';
import { Button, Confirm, Section, Sheet } from '../../components/ui';
import { dateShort, num, pct, usd } from '../../format';
import { act, useGame } from '../../store';
import { Contract, Offers, Record } from './Offers';

/** A film on hold. Everybody can be asked once more, and then not again for a while. */
function AskAgain({ f }: { f: Film }) {
  const { s } = useGame();
  const from = askAgainFrom(s, f);
  const asked = s.decisions.some((d) => d.kind === 'impasse' && d.filmId === f.id);
  return (
    <div className="panel pad row wrap between">
      <p className="grow" style={{ minWidth: 220 }}><span className="strong">On hold.</span> <span className="dim">You hear about it if somebody new turns up, or comes back with a far better offer.</span></p>
      {!asked && (from === null ? <Button tour="ask-again" onClick={() => act((g) => lookAgain(g, f.id), (x) => x)}>Ask everybody again</Button> : <p className="small dim">You can ask again from {dateShort(s, from)}.</p>)}
    </div>
  );
}
type Shown = 'offers' | 'digital' | 'own';
const span = ([a, b]: Range, show: (x: number) => string) => (show(a) === show(b) ? show(a) : `${show(a)} to ${show(b)}`);
const years = (x: Range) => `${span(x, String)} years`;
/**
 * The choice at the end of every film. Each way says what is paid now, what the studio has to find, who runs the campaign and what is given up. All of it comes
 * from offers on the table. None of it is a guess at what the film will take, and no way is called the best one.
 */
export function Ways({ f, own }: { f: Film; own: (open: boolean) => ReactNode }) {
  const { s, v } = useGame();
  const x = useMemo(() => routes(s, f), [s, f, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const [show, setShow] = useState<Shown[]>([]);
  const [deal, setDeal] = useState<number | null>(null);
  const [buyer, setBuyer] = useState<number | null>(null);
  const below = useRef<HTMLDivElement>(null);
  const [last, setLast] = useState<Shown | null>(null);
  useEffect(() => { if (last) below.current?.querySelector(`[data-part="${last}"]`)?.scrollIntoView({ block: 'start', behavior: 'auto' }); }, [last]);
  if (!x) return null;
  const flip = (id: Shown) => { const on = show.includes(id); setShow(on ? show.filter((y) => y !== id) : [...show, id]); setLast(on ? null : id); };
  const offers = liveOffers(s, f);
  const chosen = offers.find((o) => o.id === deal);
  const open = show.includes('own') || !!f.release;
  const { digital: d, signed: c, own: o } = x;
  return (
    <>
      <section aria-labelledby="ways" className="stack">
        <div>
          <h2 id="ways" className="ways-title">How should {f.title} reach people?</h2>
          <p className="big-fact">It has cost you {usd(x.spent)}. {f.reception!.critics}% of {num(f.reception!.reviews)} critics recommend it.</p>
        </div>
        {f.stuck && !f.stuck.fresh && <AskAgain f={f} />}
        <div className="ways" data-tour="ways">
          {d ? (
            <Way title="Sell to a streaming service" line="Certain money today. No theatres, and nothing more if it is loved." facts={[
              ['Paid to you today', span(d.price, usd)],
              ['You pay', 'Nothing'],
              ['Campaign', 'Theirs'],
              ['You give up', `Every screen, everywhere, for ${years(d.years)}`],
            ]} from={d.offers.length === 1 ? `From ${DIGITAL_BUYERS[d.offers[0]!.buyer]!.name}` : `${d.offers.length} services have offered`}>
              <Button ariaExpanded={d.offers.length > 1 ? show.includes('digital') : undefined} onClick={() => (d.offers.length === 1 ? setBuyer(d.offers[0]!.buyer) : flip('digital'))}>{d.offers.length === 1 ? 'See the offer' : `Compare ${d.offers.length} services`}</Button>
            </Way>
          ) : <None title="Sell to a streaming service">No service has made an offer.</None>}
          {c ? (
            <Way title="Sign with a distributor" line="Their money and their reach. They take a fee, and you are paid more only if it sells." facts={[
              ['Paid to you today', c.guarantee[1] ? (c.guarantee[0] ? span(c.guarantee, usd) : `Up to ${usd(c.guarantee[1])}`) : 'Nothing guaranteed'],
              ['You pay', 'Nothing'],
              ['Campaign', `Theirs, ${span(c.marketing, usd)}${c.recoup[1] > 0 ? '. They recover it before you are paid' : ''}`],
              ['You give up', `${span(c.fee, (n) => pct(n))} of what theatres pay in, and ${c.offers.length === 1 ? regionNames(c.offers[0]!.terms.regions) : 'the places each offer covers'} for ${years(c.years)}`],
            ]} from={c.offers.length === 1 ? `From ${s.distributors[c.offers[0]!.distributorId]!.name}` : `${c.offers.length} companies have offered`}>
              <Button ariaExpanded={c.offers.length > 1 ? show.includes('offers') : undefined} onClick={() => (c.offers.length === 1 ? setDeal(c.offers[0]!.id) : flip('offers'))}>{c.offers.length === 1 ? 'See the contract' : `Compare ${c.offers.length} contracts`}</Button>
            </Way>
          ) : <None title="Sign with a distributor">No distributor has made an offer.</None>}
          {o ? (
            <Way title="Release it yourself" line="Nobody takes a fee. You find the money, and all of the risk is yours." facts={[
              ['Paid to you today', 'Nothing'],
              ['You pay', o.planned ? `${usd(o.planned)} campaign, and booking theatres` : `The campaign and booking theatres. You can reach ${usd(o.free)}`],
              ['Campaign', hands(s, f, 'marketing') ? 'Your team runs it' : 'You run it, or your team does'],
              ['You give up', 'Nothing. You pick the date and the places'],
            ]} from={c ? `For scale, the distributors here would spend ${span(c.marketing, usd)}` : null}>
              <Button onClick={() => flip('own')} ariaExpanded={open}>{open && !f.release ? 'Close the plan' : 'Plan it'}</Button>
            </Way>
          ) : <None title="Release it yourself">There is no money for a campaign.</None>}
        </div>
        {c && c.offers.length > 1 && !c.offers.every((a) => a.terms.regions.length === 6) && <p className="small dim">Some offers cover only part of the world. What they leave out stays yours to sell or to open yourself.</p>}
      </section>
      <div ref={below} className="stack s28 ways-below">
        {show.includes('digital') && <div data-part="digital" data-tour="services"><DigitalList f={f} onPick={setBuyer} /></div>}
        {show.includes('offers') && offers.length > 0 && <div data-part="offers"><Section title="Distribution offers"><Record f={f} /><div data-tour="offers"><Offers f={f} offers={offers} /></div></Section></div>}
        {open && <div data-part="own" className="stack s28">{own(open)}</div>}
      </div>
      {chosen && <Sheet title={s.distributors[chosen.distributorId]!.name} onClose={() => setDeal(null)}><div data-tour="deal"><Record f={f} /><Contract f={f} o={chosen} all={offers} /></div></Sheet>}
      {buyer !== null && <DigitalSale f={f} buyer={buyer} onClose={() => setBuyer(null)} />}
    </>
  );
}
const None = ({ title, children }: { title: string; children: ReactNode }) => <div className="way none"><h3>{title}</h3><p className="dim">{children}</p></div>;
const Way = ({ title, line, facts, from, children }: { title: string; line: string; facts: [string, ReactNode][]; from: string | null; children: ReactNode }) => (
  <div className="way">
    <div className="stack s4"><h3>{title}</h3><p className="dim">{line}</p></div>
    <dl>{facts.map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl>
    <div className="way-go">{from && <p className="small dim">{from}.</p>}{children}</div>
  </div>
);
/** The services that would take this film instead of theatres. Each wants a different kind of film, so the prices differ for a reason. */
export function DigitalList({ f, onPick }: { f: Film; onPick: (buyer: number) => void }) {
  const { s } = useGame();
  const list = premiereOffers(s, f);
  return (
    <Section title="Sell it straight to a streaming service">
      <div className="panel rows">
        {list.map((o) => <div key={o.buyer} className="item"><span className="grow"><span className="strong" style={{ display: 'block' }}>{DIGITAL_BUYERS[o.buyer]!.name}</span><span className="small dim">{DIGITAL_BUYERS[o.buyer]!.note} {serviceMood(s, o.buyer)}.{bondWord(s, f.studioId, o.buyer) && ` ${bondWord(s, f.studioId, o.buyer)}`}</span><span className="small" style={{ display: 'block' }}>{DIGITAL_BUYERS[o.buyer]!.rights.takes}, worldwide, for {o.years} years. Yours to sell: {DIGITAL_BUYERS[o.buyer]!.rights.leaves.toLowerCase()}.</span></span><span className="strong num">{usd(o.price)}</span><Button small onClick={() => onPick(o.buyer)}>Sell</Button></div>)}
        {!list.length && <p className="pad dim">No service wants it today.</p>}
      </div>
    </Section>
  );
}
export function DigitalSale({ f, buyer, onClose }: { f: Film; buyer: number; onClose: () => void }) {
  const { s } = useGame();
  const x = premiereOffers(s, f).find((o) => o.buyer === buyer);
  if (!x) return null;
  return <Confirm tour="sign-digital" title="Skip theatres?" yes={`Take ${usd(x.price)}`} onClose={onClose} onYes={() => act((g) => sellDigital(g, f.id, x.buyer), (n) => `Sold for ${usd(n)}.`)}><p>{DIGITAL_BUYERS[x.buyer]!.name} pays once and has the film to itself for {x.years} years, starting this week. It takes {DIGITAL_BUYERS[x.buyer]!.rights.takes.toLowerCase()} everywhere. You may still sell: {DIGITAL_BUYERS[x.buyer]!.rights.leaves.toLowerCase()}. There is no box office, and it does little for your name with theatres.</p></Confirm>;
}
