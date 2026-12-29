import { useState } from 'react';
import { bidForFilm, filmValuation, withdrawBid } from '../../../engine/commands';
import { REGIONS } from '../../../engine/config/regions';
import { player, spendable } from '../../../engine/core';
import { canAcquire } from '../../../engine/systems/filmMarket';
import type { Film } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { Poster } from '../../components/Poster';
import { Button, Empty, KV, LinkButton, MoneyInput, neat, Note, Section, Sheet, Slider } from '../../components/ui';
import { dateShort, pct, plural, usd } from '../../format';
import { FilmLink, genreName, StudioLink } from '../../lib';
import { href } from '../../router';
import { act, useGame } from '../../store';

/** Finished films and whole series that other people are selling. */
export function Acquisitions() {
  const { s } = useGame();
  const [bid, setBid] = useState<Film | null>(null);
  const can = canAcquire(s);
  const films = s.filmMarket.flatMap((m) => (s.films[m.filmId]?.stage === 'finished' ? [{ m, f: s.films[m.filmId]! }] : []));
  const lists = s.listings.filter((l) => l.expires >= s.week);
  return (
    <>
      <Section title="Franchises for sale">
        <div className="panel rows">
          {lists.map((l) => { const fr = s.franchises[l.franchiseId]!; return <a key={l.id} className="item" href={href('series', fr.id)}><span className="grow"><span className="strong" style={{ display: 'block' }}>{fr.name}</span><span className="small dim">{plural(fr.films.length, 'film')}, awareness {Math.round(fr.awareness)}. {l.sellerId === s.playerId ? 'Listed by you.' : l.why}</span></span><span className="num strong">{usd(l.ask)}</span><Icon name="right" size={16} /></a>; })}
          {!lists.length && <Empty title="No franchises on the market">You can also approach the owner from any franchise page.</Empty>}
        </div>
      </Section>
      <Section title="Finished films looking for a distributor">
        <div className="panel rows">
          {!can && <Empty title="Producers want a distributor" action={<LinkButton to={href('studio', 'team')}>Distribution arm</LinkButton>}>With its own distribution arm the studio can bid on finished films from other producers.</Empty>}
          {can && films.map(({ m, f }) => <div key={f.id} className="item"><Poster f={f} width={44} /><span className="grow"><FilmLink f={f} /><span className="small dim" style={{ display: 'block' }}>{genreName(f)}, {s.studios[f.studioId]!.name}. CriticWire {f.reception?.critics ?? '-'}%</span><span className="small dim" style={{ display: 'block' }}>{m.bid ? `You bid ${usd(m.bid.minimumGuarantee)} guaranteed. ` : ''}They decide {dateShort(s, m.closes)}</span></span><Button small kind={m.bid ? '' : 'primary'} onClick={() => setBid(f)}>{m.bid ? 'Change bid' : 'Bid'}</Button></div>)}
          {can && !films.length && <Empty title="Nothing on offer this week">Producers show a finished film to buyers for three weeks after the first reviews.</Empty>}
        </div>
      </Section>
      {bid && <Bid f={bid} onClose={() => setBid(null)} />}
    </>
  );
}
function Bid({ f, onClose }: { f: Film; onClose: () => void }) {
  const { s } = useGame();
  const old = s.filmMarket.find((m) => m.filmId === f.id)?.bid ?? null;
  const [regions, setRegions] = useState<number[]>(old?.regions ?? REGIONS.map((_, r) => r));
  const v = filmValuation(s, f, regions);
  const [fee, setFee] = useState(old?.feePct ?? 0.2);
  const [ads, setAds] = useState(old?.marketing ?? neat(Math.max(60_000, v.marketing)));
  const [mg, setMg] = useState(old?.minimumGuarantee ?? neat(Math.max(0, (v.receipts - v.marketing) * 0.35)));
  // What the distributor keeps: its fee, its marketing back, and whatever the producer's side leaves uncovered.
  const producer = Math.max(mg, v.receipts * (1 - fee) - ads);
  const net = v.receipts - ads - producer;
  const cash = spendable(s, player(s));
  return (
    <Sheet title={`Bid for ${f.title}`} onClose={onClose} footer={<div className="actions"><Button kind="primary" disabled={!regions.length} why="Choose a territory" onClick={() => { if (act((g) => bidForFilm(g, f.id, { feePct: fee, marketing: ads, minimumGuarantee: mg, regions }), 'Your bid is in.')) onClose(); }}>Place the bid</Button>{old && <Button onClick={() => { act((g) => withdrawBid(g, f.id), 'Bid withdrawn.'); onClose(); }}>Withdraw</Button>}<Button kind="quiet" onClick={onClose}>Cancel</Button></div>}>
      <div className="stack">
        <p className="dim">{genreName(f)} from <StudioLink st={s.studios[f.studioId]!} />, {f.reception?.critics ?? '-'}% on CriticWire. They compare your bid with everyone else's.</p>
        <fieldset className="stack s4"><legend className="flabel">Territories</legend><div className="chips">{REGIONS.map((r, i) => <button key={r.id} type="button" className="chip" aria-pressed={regions.includes(i)} onClick={() => setRegions(regions.includes(i) ? regions.filter((x) => x !== i) : [...regions, i])}>{r.name}</button>)}</div></fieldset>
        <MoneyInput label="Guarantee, paid when they sign" value={mg} onChange={setMg} hint="Theirs to keep whatever the film does." />
        <MoneyInput label="Marketing you commit" value={ads} min={60_000} onChange={setAds} hint={`Your staff would spend about ${usd(v.marketing)}.`} />
        <Slider label="Your fee" value={fee} min={0.05} max={0.4} step={0.005} onChange={setFee} show={(x) => pct(x, 1)} />
        <KV items={[['Expected gross', usd(v.gross)], ['Expected theatrical receipts', usd(v.receipts)], ['Their side', usd(producer)], ['Expected to you, after marketing', <span key="n" className={net >= 0 ? 'good' : 'bad'}>{usd(net)}</span>, 'total']]} />
        <p className="small dim">Staff estimates. Real results often land at half or double.</p>
        {mg + ads > cash && <Note tone="warn">That is more than you can reach, credit included.</Note>}
      </div>
    </Sheet>
  );
}
