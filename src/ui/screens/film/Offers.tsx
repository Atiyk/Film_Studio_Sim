import { type ReactNode, useState, useSyncExternalStore } from 'react';
import { haggleDistribution, refuseDistribution, takeDistribution } from '../../../engine/commands';
import { GENRE_DEFS } from '../../../engine/config/genres';
import { standingOf, standingWord } from '../../../engine/systems/standing';
import { byGround, comparables, GROUND, leftAfter, METHOD, raiseText, recouped, regionNames, scale, strategy, tagsFor, waterfall } from '../../../engine/insight/offers';
import { dealings, pitchOf } from '../../../engine/systems/distribution';
import type { DistributionOffer, Film, GameState } from '../../../engine/types';
import { Button, Confirm, Fold, KV, MoneyInput, neat, Note, Sheet, Slider } from '../../components/ui';
import { dateShort, exact, num, pct, plural, usd, yearAt } from '../../format';
import { FilmLink, Mark } from '../../lib';
import { act, useGame } from '../../store';

/** What the companies bidding already know about the studio. Its films and nothing else: not its prizes, and never a guess about this one. */
export function Record({ f }: { f: Film }) {
  const { s } = useGame();
  const x = standingOf(s, s.playerId, f.genre);
  const record = x.films === 1 ? (x.paid ? 'Your last film paid for itself.' : 'Your last film did not pay for itself.') : x.paid === 0 ? `None of your last ${x.films} films paid for itself.` : `${x.paid} of your last ${x.films} films paid for ${x.paid === 1 ? 'itself' : 'themselves'}.`;
  return <p className="small dim" style={{ marginBottom: 12 }}>How the trade sees your films: <b>{standingWord(x).toLowerCase()}</b>. {x.films ? `${record} A studio whose films pay is offered better terms.` : 'Films that pay for themselves bring better terms next time.'}</p>;
}
const wide = '(min-width: 900px)';
/** One layout at a time, so nothing is read out twice. */
const useWide = () => useSyncExternalStore((f) => { const m = matchMedia(wide); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, () => matchMedia(wide).matches);
type Line = [label: string, show: (o: DistributionOffer) => ReactNode, note?: string];
/** When it would open, and how sure that is. Nothing is booked before a contract is signed. */
const when = (s: GameState, o: DistributionOffer): ReactNode => (o.terms.week === undefined ? (o.terms.timing === 'distributor' ? 'They choose' : 'You choose') : <>{dateShort(s, o.terms.week)}<span className="small dim" style={{ display: 'block' }}>{o.terms.timing === 'distributor' ? 'Their choice. May move until signed' : 'Suggested. You set it'}</span></>);
/** The plan and the price, side by side. What is left is one press away. */
const linesFor = (): Line[] => [
  ['Covers', (o) => regionNames(o.terms.regions)],
  ['How it opens', (o) => <>{METHOD[o.terms.format].name}, about {num(scale(o))} theatres<span className="small dim" style={{ display: 'block' }}>{METHOD[o.terms.format].grows ?? 'A target. Theatres decide'}</span></>],
  ['Guarantee, paid to you today', (o) => (o.terms.minimumGuarantee ? usd(o.terms.minimumGuarantee) : 'None')],
  ['Their fee', (o) => pct(o.terms.feePct, 1), 'Of what theatres pay in'],
  ['Campaign, paid by them', (o) => <>{usd(o.terms.marketing)}<span className="small dim" style={{ display: 'block' }}>{recouped(o) <= 0 ? 'At their own cost' : o.terms.recoupPct < 0.995 ? `They recover ${pct(o.terms.recoupPct)} before you are paid` : 'They recover it before you are paid'}</span></>],
  ['They hold it for', (o) => `${o.terms.rightsYears} years, exclusive`],
];
const moreFor = (s: GameState, f: Film, list: DistributionOffer[]): Line[] => [
  ...(list.some((o) => o.terms.raise) ? [['If it does well', (o: DistributionOffer) => (o.terms.raise ? raiseText(o.terms.raise, o.terms.minimumGuarantee) : 'Nothing more')] as Line] : []),
  ['Still yours afterwards', (o) => { const r = leftAfter(f, o); return r.length ? regionNames(r) : 'No territories'; }],
  ['Answer by', (o) => dateShort(s, o.expires)],
];
/** The one line that says what sort of plan it is, above its terms. */
const Plan = ({ o, all }: { o: DistributionOffer; all: DistributionOffer[] }) => <p>{strategy(o, all)}</p>;

/** Offers for the same ground are read together. With one kind on the table there is nothing to sort. */
export function Offers({ f, offers }: { f: Film; offers: DistributionOffer[] }) {
  const groups = byGround(f, offers);
  if (groups.length < 2) return <Ground f={f} offers={offers} />;
  return (
    <div className="stack s28">
      <p className="dim">Sell everything to one company, or home to one and the rest to another. Two contracts never cover the same place, and signing ends any offer that would.</p>
      {groups.map((x) => <div key={x.ground} className="stack s8"><div><h3 className="ground">{GROUND[x.ground].label}</h3><p className="small dim">{GROUND[x.ground].note}</p></div><Ground f={f} offers={x.list} /></div>)}
    </div>
  );
}
/** Every live offer for a film, line against line on a wide screen and one card each on a phone. A row holds three, so nothing is ever off to the side. It never says which to take. */
function Ground({ f, offers }: { f: Film; offers: DistributionOffer[] }) {
  const { s } = useGame();
  const big = useWide();
  const [all, setAll] = useState(false);
  const [detail, setDetail] = useState(false);
  const most = big ? 3 : 2;
  const list = offers.slice(0, all ? undefined : most);
  const more = offers.length > most && !all && <div><Button onClick={() => setAll(true)}>Show {plural(offers.length - most, 'more offer')}</Button></div>;
  const s0 = offers.some((o) => o.terms.week !== undefined && f.release === null);
  const lines: Line[] = [linesFor()[0]!, linesFor()[1]!, ['Opens', (o) => (f.stage === 'released' ? 'As soon as theatres have room' : when(s, o)), s0 ? 'As things stand today' : undefined] as Line, ...linesFor().slice(2), ...(detail ? moreFor(s, f, offers) : [])];
  if (big && offers.length > 1) return (
    <div className="stack">
      {Array.from({ length: Math.ceil(list.length / most) }, (_, i) => list.slice(i * most, i * most + most)).map((row, i) => (
        <div key={row[0]!.id} className="panel">
          <table className="bids" aria-label={`Offers side by side${i ? ', continued' : ''}: ${regionNames(row[0]!.terms.regions)}`}>
            <thead><tr><td />{row.map((o) => <th key={o.id} scope="col"><Who o={o} f={f} all={offers} /><Plan o={o} all={offers} /></th>)}{row.length < most && <td colSpan={most - row.length} />}</tr></thead>
            <tbody>
              {lines.map(([label, show, note]) => <tr key={label}><th scope="row">{label}{note && <span className="dimmer">{note}</span>}</th>{row.map((o) => <td key={o.id}>{show(o)}</td>)}</tr>)}
              {detail && <tr><th scope="row">Films like this<span className="dimmer">{GENRE_DEFS[f.genre].label} they have released</span></th>{row.map((o) => <td key={o.id}><Past o={o} f={f} /></td>)}</tr>}
              <tr><th scope="row"><button type="button" className="link small" aria-expanded={detail} onClick={() => setDetail(!detail)}>{detail ? 'Fewer terms' : 'All the terms'}</button><span className="sr">Your answer</span></th>{row.map((o) => <td key={o.id}><Answer f={f} o={o} />{o.note && <p className="small good">{o.note}</p>}</td>)}</tr>
            </tbody>
          </table>
        </div>
      ))}
      {more}
    </div>
  );
  return <div className="stack"><div className="offers">{list.map((o) => <Contract key={o.id} f={f} o={o} all={offers} />)}</div>{more}</div>;
}
/** One offer, whole. */
export function Contract({ f, o, all }: { f: Film; o: DistributionOffer; all: DistributionOffer[] }) {
  const { s } = useGame();
  const d = s.distributors[o.distributorId]!;
  return (
    <article className="contract stack offer">
      <Who o={o} f={f} all={all} />
      <Plan o={o} all={all} />
      <p className="small dim">{pitchOf(d, f, dealings(s, d, f.studioId, f))}</p>
      <KV items={[linesFor()[0]!, linesFor()[1]!, ['Opens', (x: DistributionOffer) => (f.stage === 'released' ? 'As soon as theatres have room' : when(s, x))] as Line, ...linesFor().slice(2), ...moreFor(s, f, [o]).slice(-1)].map(([label, show]) => [label, show(o)])} />
      <Fold title="The rest of the terms"><KV items={moreFor(s, f, [o]).slice(0, -1).map(([label, show]) => [label, show(o)])} /><ol className="stack s4 small">{waterfall(o).map((x, i) => <li key={x}>{i + 1}. {x}</li>)}</ol><div><div className="small dim">{GENRE_DEFS[f.genre].label} they have released</div><Past o={o} f={f} /></div></Fold>
      {o.note && <Note tone="good">{o.note}</Note>}
      <Answer f={f} o={o} />
    </article>
  );
}
function Who({ o, f, all }: { o: DistributionOffer; f: Film; all: DistributionOffer[] }) {
  const { s } = useGame();
  const d = s.distributors[o.distributorId]!;
  const owner = d.studioId !== null ? s.studios[d.studioId]! : null;
  const tags = tagsFor(s, f, o, all);
  return (
    <div className="stack s8">
      <div className="row s6">{owner && <Mark st={owner} size={26} />}<h3 style={{ fontSize: 17 }}>{d.name}</h3></div>
      {tags.length > 0 && <div className="chips">{tags.map((x) => <span key={x} className="tag">{x}</span>)}</div>}
    </div>
  );
}
/** Real releases, never an estimate. */
function Past({ o, f }: { o: DistributionOffer; f: Film }) {
  const { s } = useGame();
  const { of, list } = comparables(s, o.distributorId, f, 2);
  if (!of) return <span className="small dimmer">None yet</span>;
  return <ul className="small past">{list.map((x) => <li key={x.film.id}><FilmLink f={x.film} /> <span className="dim num">{usd(x.gross)}, {yearAt(s, x.film.release!.week)}</span></li>)}{of > list.length && <li className="dim">and {of - list.length} more</li>}</ul>;
}
function Answer({ f, o }: { f: Film; o: DistributionOffer }) {
  const { s } = useGame();
  const [talk, setTalk] = useState(false);
  const [sure, setSure] = useState(false);
  const d = s.distributors[o.distributorId]!;
  const t = o.terms;
  const left = leftAfter(f, o);
  return (
    <>
      <div className="actions">
        <Button small onClick={() => setSure(true)}>Accept</Button>
        {o.status === 'open' && <Button small onClick={() => setTalk(true)}>Negotiate</Button>}
        <Button small kind="quiet" onClick={() => act((g) => refuseDistribution(g, o.id))}>Decline</Button>
      </div>
      {sure && (
        <Confirm title={`Sign with ${d.name}?`} yes="Sign" tour="sign" onClose={() => setSure(false)} onYes={() => act((g) => takeDistribution(g, o.id), `${d.name} has ${f.title}.`)}>
          <div className="stack">
            <p>{regionNames(t.regions)} for {t.rightsYears} years, exclusive.{t.minimumGuarantee > 0 && ` ${exact(t.minimumGuarantee)} is paid today.`} {f.stage === 'released' ? 'It opens there as soon as theatres have room.' : t.timing === 'distributor' ? `They set the date, ${t.week !== undefined ? `likely ${dateShort(s, t.week)}, ` : ''}and run the campaign.` : 'You set the date. They run the campaign.'}</p>
            <ol className="stack s4">{waterfall(o).map((x, i) => <li key={x}>{i + 1}. {x}</li>)}</ol>
            <p className="small dim">{left.length ? `${regionNames(left)} stay${left.length === 1 ? 's' : ''} yours to sell or release.` : 'No territory is left to sell afterwards.'}{f.stage !== 'released' && ' Signing ends any other offer for the same territories.'}</p>
          </div>
        </Confirm>
      )}
      {talk && <Talk o={o} name={d.name} onClose={() => setTalk(false)} />}
    </>
  );
}
function Talk({ o, name, onClose }: { o: DistributionOffer; name: string; onClose: () => void }) {
  const t = o.terms;
  const [fee, setFee] = useState(t.feePct);
  const [mkt, setMkt] = useState(t.marketing);
  const [mg, setMg] = useState(t.minimumGuarantee);
  return (
    <Sheet title={`Counter ${name}`} onClose={onClose} footer={<div className="actions"><Button kind="primary" onClick={() => { act((g) => haggleDistribution(g, o.id, { feePct: fee, marketing: mkt, minimumGuarantee: mg }), (n) => n); onClose(); }}>Send counteroffer</Button><Button onClick={onClose}>Cancel</Button></div>}>
      <div className="stack">
        <Note>One counteroffer. They accept, come back with a last offer, or walk away. The more you ask, the likelier they walk.</Note>
        <Slider label="Their fee" value={fee} min={Math.max(0.05, t.feePct - 0.15)} max={t.feePct} step={0.005} onChange={setFee} show={(x) => pct(x, 1)} note={`Offered ${pct(t.feePct, 1)}`} />
        <Slider label="Marketing they commit" value={mkt} min={t.marketing} max={t.marketing * 2} step={Math.max(5000, neat(t.marketing / 40))} onChange={(x) => setMkt(neat(x))} show={usd} note={`Offered ${usd(t.marketing)}. They recover it before you are paid.`} />
        <MoneyInput label="Guarantee" value={mg} onChange={setMg} hint={`Offered ${t.minimumGuarantee ? usd(t.minimumGuarantee) : 'none'}`} />
      </div>
    </Sheet>
  );
}
