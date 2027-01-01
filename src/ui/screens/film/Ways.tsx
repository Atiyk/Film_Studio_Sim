import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { sellDigital } from '../../../engine/commands';
import { DIGITAL_BUYERS } from '../../../engine/config/digital';
import { sum } from '../../../engine/core';
import { leftAfter, liveOffers, recouped, regionNames } from '../../../engine/insight/offers';
import { type Route, routes } from '../../../engine/insight/routes';
import { premiereOffers, serviceMood } from '../../../engine/systems/digital';
import type { Film } from '../../../engine/types';
import { Button, Confirm, cx, Section, Sheet } from '../../components/ui';
import { num, plural, usd } from '../../format';
import { act, useGame } from '../../store';
import { Contract, Offers, Record } from './Offers';

type Shown = 'offers' | 'digital' | 'own';
/**
 * The choice at the end of every film, on one scale. Money that is certain is solid, money that is only possible is hatched, and the line is where the film
 * has paid for itself. The contracts behind each row are one press away.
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
  const list = [x.digital, x.signed, x.own].filter((r): r is NonNullable<typeof r> => !!r);
  const lo = Math.min(0, ...list.map((r) => r.today)) * 1.08;
  const hi = Math.max(-lo * 0.6, ...list.map((r) => r.today * 1.12), 1);
  const at = (n: number) => ((n - lo) / (hi - lo)) * 100;
  const chosen = offers.find((o) => o.id === deal);
  const open = show.includes('own') || !!f.release;
  const terms = x.signed?.offer.terms;
  return (
    <>
      <section aria-labelledby="ways" className="stack">
        <div>
          <h2 id="ways" className="ways-title">How should {f.title} reach people?</h2>
          <p className="big-fact">It has cost you {usd(x.spent)}. {f.reception!.critics}% of {num(f.reception!.reviews)} critics recommend it. Anything past the line is profit.</p>
        </div>
        <div className="panel ways" data-tour="ways">
          {x.digital ? (
            <Way title={`Sell to ${DIGITAL_BUYERS[x.digital.offer.buyer]!.name}`} line={`${usd(x.digital.offer.price)} today. Streaming only, ${x.digital.offer.years} years.`} note="No theatres, so no opening weekend." route={x.digital} at={at} word={null}>
              <Button onClick={() => setBuyer(x.digital!.offer.buyer)}>See the deal</Button>
            </Way>
          ) : <None title="Sell to a streaming service">No service wants it today.</None>}
          {x.signed && terms ? (
            <Way title={`Sign with ${s.distributors[x.signed.offer.distributorId]!.name}`} line={`${terms.minimumGuarantee ? `${usd(terms.minimumGuarantee)} today` : 'Nothing today'}. ${num(sum(terms.reach))} screens aimed for, ${terms.rightsYears} years.`} note={`${regionNames(terms.regions)}. ${recouped(x.signed.offer) > 0 ? `They recover ${usd(recouped(x.signed.offer))} of marketing first.` : 'They recover none of their marketing.'}${leftAfter(f, x.signed.offer).length ? ` ${regionNames(leftAfter(f, x.signed.offer))} stays yours.` : ''}`} route={x.signed} at={at} word={terms.regions.length === 6 ? 'worldwide' : `in ${regionNames(terms.regions) === 'International' ? 'other countries' : regionNames(terms.regions)}`}>
              <Button onClick={() => setDeal(x.signed!.offer.id)}>See the deal</Button>
            </Way>
          ) : <None title="Sign with a distributor">None of them is bidding.</None>}
          {x.own ? (
            <Way title="Release it yourself" line={`You pay about ${usd(x.own.campaign)} for the campaign, and for booking theatres.`} note="You keep the distributor's share." route={x.own} at={at} word={f.release?.selfReleased.length ? `in ${regionNames(f.release.selfReleased)}` : 'worldwide'}>
              <Button onClick={() => flip('own')} ariaExpanded={open}>{open && !f.release ? 'Close the plan' : 'Plan it'}</Button>
            </Way>
          ) : <None title="Release it yourself">There is no money for a campaign.</None>}
        </div>
        <div className="row wrap ways-more">
          {offers.length > 0 && <Button kind="quiet" ariaExpanded={show.includes('offers')} onClick={() => flip('offers')}>{offers.length > 1 ? `Compare all ${offers.length} distributor offers` : 'The distributor’s full terms'}</Button>}
          {x.digital && x.digital.others > 0 && <Button kind="quiet" ariaExpanded={show.includes('digital')} onClick={() => flip('digital')}>See {plural(x.digital.others, 'more streaming offer')}</Button>}
        </div>
        <p className="small dim">Solid is certain. Striped is possible and not promised. Home and television income after theatres is extra and not counted here.</p>
      </section>
      <div ref={below} className="stack s28 ways-below">
        {show.includes('digital') && <div data-part="digital"><DigitalList f={f} onPick={setBuyer} /></div>}
        {show.includes('offers') && offers.length > 0 && <div data-part="offers"><Section title="Distribution offers"><Record f={f} /><div data-tour="offers"><Offers f={f} offers={offers} /></div></Section></div>}
        {open && <div data-part="own" className="stack s28">{own(open)}</div>}
      </div>
      {chosen && <Sheet title={s.distributors[chosen.distributorId]!.name} onClose={() => setDeal(null)}><div data-tour="deal"><Record f={f} /><Contract f={f} o={chosen} all={offers} /></div></Sheet>}
      {buyer !== null && <DigitalSale f={f} buyer={buyer} onClose={() => setBuyer(null)} />}
    </>
  );
}
const None = ({ title, children }: { title: string; children: ReactNode }) => <div className="way"><div className="way-what"><h3>{title}</h3><p className="dim">{children}</p></div></div>;
function Way({ title, line, note, route, at, word, children }: { title: string; line: string; note: string; route: Route; at: (n: number) => number; word: string | null; children: ReactNode }) {
  const up = route.today >= 0;
  const zero = at(0);
  const end = at(route.today);
  return (
    <div className="way">
      <div className="way-what"><h3>{title}</h3><p>{line}</p><p className="small dim">{note}</p></div>
      <div className="way-sum">
        <div className="way-bar" aria-hidden="true">
          <i className={cx('sure', up ? 'up' : 'down')} style={{ left: `${Math.min(zero, end)}%`, width: `${Math.max(0.6, Math.abs(end - zero))}%` }} />
          {route.even !== null && <i className="maybe" style={{ left: `${Math.max(zero, end)}%` }} />}
          <b style={{ left: `${zero}%` }} />
        </div>
        <p><strong className={up ? 'good' : 'warn'}>{up ? `${usd(route.today)} profit, certain today.` : `${usd(-route.today)} short today.`}</strong>{route.even !== null && (up ? ' Theatres can only add to it.' : ` It pays for itself at about ${usd(route.even)} ${word}.`)}</p>
      </div>
      {children}
    </div>
  );
}
/** The services that would take this film instead of theatres. Each wants a different kind of film, so the prices differ for a reason. */
export function DigitalList({ f, onPick }: { f: Film; onPick: (buyer: number) => void }) {
  const { s } = useGame();
  const list = premiereOffers(s, f);
  return (
    <Section title="Sell it straight to a streaming service">
      <div className="panel rows">
        {list.map((o) => <div key={o.buyer} className="item"><span className="grow"><span className="strong" style={{ display: 'block' }}>{DIGITAL_BUYERS[o.buyer]!.name}</span><span className="small dim">{DIGITAL_BUYERS[o.buyer]!.note} {o.years} years. {serviceMood(s, o.buyer)}.</span></span><span className="strong num">{usd(o.price)}</span><Button small onClick={() => onPick(o.buyer)}>Sell</Button></div>)}
        {!list.length && <p className="pad dim">No service wants it today.</p>}
      </div>
    </Section>
  );
}
export function DigitalSale({ f, buyer, onClose }: { f: Film; buyer: number; onClose: () => void }) {
  const { s } = useGame();
  const x = premiereOffers(s, f).find((o) => o.buyer === buyer);
  if (!x) return null;
  return <Confirm tour="sign-digital" title="Skip theatres?" yes={`Take ${usd(x.price)}`} onClose={onClose} onYes={() => act((g) => sellDigital(g, f.id, x.buyer), (n) => `Sold for ${usd(n)}.`)}><p>{DIGITAL_BUYERS[x.buyer]!.name} pays once and has the film to itself for {x.years} years. There is no box office, and very little home income afterwards. It does little for your name with theatres.</p></Confirm>;
}
