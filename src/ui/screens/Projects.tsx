import { useState } from 'react';
import { buyProperty, exerciseOption, haggleProperty, optionProperty, optionsHeld, refuseProperty } from '../../engine/commands';
import { KIND_LABEL, optionPrice } from '../../engine/systems/properties';
import { synopsisText } from '../../engine/gen/synopsis';
import { SCOPE_DEFS, TONE_DEFS } from '../../engine/config/story';
import { fridayLabel } from '../../engine/config/calendar';
import type { Film, GameState, Property, PropertyOffer, RoadmapItem } from '../../engine/types';
import { Icon } from '../components/Icon';
import { Poster } from '../components/Poster';
import { Button, Confirm, Empty, LinkButton, Meter, MoneyInput, Note, Section, Sheet, SubTabs } from '../components/ui';
import { dateShort, STAGE_LABEL, usd } from '../format';
import { genreName, myCatalogue, myFilms, nextStep, themeName } from '../lib';
import { go, href, swap } from '../router';
import { act, useGame } from '../store';

export function Projects({ tab }: { tab: string }) {
  const { s } = useGame();
  const films = myFilms(s);
  const offers = s.propertyOffers.filter((o) => o.status === 'open' || o.status === 'final');
  const t = tab === 'desk' ? 'desk' : 'slate';
  return (
    <>
      <header className="pagehead"><h1 className="grow">Projects</h1><LinkButton kind="primary" to={href('new')}><Icon name="plus" size={18} />New film</LinkButton></header>
      <SubTabs label="Projects" value={t} onChange={(x) => swap('projects', x)} tabs={[{ id: 'slate', label: `Slate${films.length ? ` (${films.length})` : ''}` }, { id: 'desk', label: `Incoming${offers.length ? ` (${offers.length})` : ''}` }]} />
      {t === 'desk' ? <Desk offers={offers} /> : <Slate films={films} />}
    </>
  );
}
function Slate({ films }: { films: Film[] }) {
  const { s } = useGame();
  const shelved = myCatalogue(s).filter((f) => f.stage === 'shelved');
  const plans = s.roadmap.filter((i) => i.status === 'planned' && s.franchises[i.franchiseId]?.ownerId === s.playerId).sort((a, b) => a.target - b.target);
  if (!films.length && !shelved.length && !plans.length) return <div className="panel"><Empty title="Nothing in the works" action={<LinkButton kind="primary" to={href('new')}>Create a film</LinkButton>}>Write something of your own, or look through what agents have sent you.</Empty></div>;
  const order = films.map((f) => ({ f, step: nextStep(s, f) })).sort((a, b) => Number(b.step.mine) - Number(a.step.mine));
  return (
    <div className="stack s28">
      {films.length + plans.length > 0 && <Stripboard films={films} plans={plans} />}
      {order.length + shelved.length > 0 && <Section title="Every project">
        <div className="panel rows">
          {[...order, ...shelved.map((f) => ({ f, step: nextStep(s, f) }))].map(({ f, step }) => (
            <a key={f.id} className="item" href={href('film', f.id, step.tab ?? '')}>
              <Poster f={f} width={44} />
              <div className="grow">
                <div className="row s6"><span className="strong clip">{f.title}</span><span className="tag">{STAGE_LABEL[f.stage]}</span></div>
                <div style={step.mine ? { color: 'var(--accent)', fontWeight: 600 } : undefined}>{step.title}</div>
                <div className="small dim">{step.detail}</div>
              </div>
              <Icon name="right" size={18} />
            </a>
          ))}
        </div>
      </Section>}
    </div>
  );
}

type Strip = { kind: 'write' | 'prep' | 'shoot' | 'edit' | 'sell' | 'run'; from: number; to: number; label: string; est?: boolean };
function strips(s: GameState, f: Film): Strip[] {
  const { start, preWeeks, shootWeeks, postWeeks } = f.plan;
  const out: Strip[] = [];
  const end = start + shootWeeks;
  if (f.stage === 'writing') return [{ kind: 'write', from: s.week, to: s.week + Math.max(1, f.weeksLeft), label: f.revision ? 'Revision' : 'Script' }];
  if (f.stage === 'concept') return [];
  const est = f.stage === 'packaging';
  if (est || f.stage === 'preproduction') out.push({ kind: 'prep', from: est ? start - preWeeks : Math.min(s.week, start - 1), to: start, label: 'Prep', est });
  if (est || f.stage === 'preproduction' || f.stage === 'shooting') out.push({ kind: 'shoot', from: start, to: f.stage === 'shooting' ? s.week + Math.max(1, f.weeksLeft) : end, label: 'Shoot', est });
  const cut = f.stage === 'shooting' ? s.week + f.weeksLeft : f.stage === 'post' ? s.week - Math.max(0, postWeeks - f.weeksLeft) : end;
  if (est || ['preproduction', 'shooting', 'post'].includes(f.stage)) out.push({ kind: 'edit', from: cut, to: f.stage === 'post' ? s.week + Math.max(1, f.weeksLeft) : cut + postWeeks, label: 'Edit', est: est || f.stage !== 'post' });
  if (f.release) {
    const w = f.release.week;
    if (f.stage !== 'released') out.push({ kind: 'sell', from: Math.min(s.week, w - 1), to: w, label: 'Campaign' });
    const until = Math.max(w + 1, ...f.release.bookings.map((b) => (b.closed ? 0 : b.until)));
    out.push({ kind: 'run', from: w, to: until, label: 'In theatres', est: f.stage !== 'released' });
  }
  return out;
}
/** The slate as a production board: one strip per stage, one row per film. */
function Stripboard({ films, plans }: { films: Film[]; plans: RoadmapItem[] }) {
  const { s } = useGame();
  const rows = films.map((f) => ({ f, strips: strips(s, f) }));
  const from = s.week - 4;
  const to = Math.min(from + 104, Math.max(from + 36, ...rows.flatMap((r) => r.strips.map((x) => x.to + 2)), ...plans.filter((p) => p.target < s.week + 90).map((p) => p.target + 6)));
  const span = to - from;
  const x = (w: number) => `${(Math.max(0, Math.min(span, w - from)) / span) * 100}%`;
  const months: { at: number; label: string }[] = [];
  for (let w = from; w < to; w++) {
    const m = fridayLabel(w).slice(0, 3);
    if (!months.length || months[months.length - 1]!.label !== m) months.push({ at: w, label: m });
  }
  return (
    <div className="panel board" tabIndex={0} role="region" aria-label="Production board">
      <div className="board-in" style={{ minWidth: Math.max(340, span * 13) }}>
        <div className="board-months" aria-hidden="true">{months.map((m, i) => <span key={m.at} style={{ width: `${(((months[i + 1]?.at ?? to) - m.at) / span) * 100}%` }}>{m.label}</span>)}</div>
        {rows.map(({ f, strips: list }) => (
          <a key={f.id} className="board-row" href={href('film', f.id)}>
            <span className="name clip">{f.title}</span>
            {list.length === 0 && <span className="small dim" style={{ position: 'absolute', left: 12, bottom: 5 }}>{nextStep(s, f).title}</span>}
            {list.map((b) => b.to > from && b.from < to && <span key={b.kind} className={`strip ${b.kind}${b.est ? ' est' : ''}`} title={`${b.label}: ${dateShort(s, b.from)} to ${dateShort(s, b.to)}${b.est ? ' (planned)' : ''}`} style={{ left: x(b.from), width: `calc(${x(b.to)} - ${x(b.from)} - 2px)` }}>{b.label}</span>)}
          </a>
        ))}
        {plans.map((p) => (
          <a key={p.id} className="board-row" href={href('series', p.franchiseId)}>
            <span className="name clip">{p.title}</span>
            {p.target >= to ? <span className="small dim" style={{ position: 'absolute', left: 12, bottom: 5 }}>Aiming for {dateShort(s, p.target)}</span> : <span className="strip run est" title={`Aiming for ${dateShort(s, p.target)}`} style={{ left: x(p.target), width: `calc(${x(p.target + 5)} - ${x(p.target)} - 2px)` }}>Target</span>}
          </a>
        ))}
        <div className="board-now" style={{ left: x(s.week) }} aria-hidden="true" />
      </div>
    </div>
  );
}

function Desk({ offers }: { offers: PropertyOffer[] }) {
  const { s } = useGame();
  const [open, setOpen] = useState<number | null>(null);
  const held = optionsHeld(s);
  const o = s.propertyOffers.find((x) => x.id === open);
  return (
    <div className="stack s28">
      {offers.length ? (
        <div className="panel rows">
          {offers.map((x) => {
            const p = s.properties[x.propertyId]!;
            return (
              <button key={x.id} type="button" className="item" onClick={() => setOpen(x.id)}>
                <Poster f={{ id: p.id, title: p.title, genre: p.genre, theme: p.theme }} width={44} />
                <div className="grow">
                  <div className="strong clip">{p.title}</div>
                  <div className="small dim">{KIND_LABEL[p.kind]}, {genreName(p).toLowerCase()}</div>
                  <div className="small dim">From {x.from}. Until {dateShort(s, x.expires)}</div>
                </div>
                <div className="num strong">{usd(x.ask)}</div>
              </button>
            );
          })}
        </div>
      ) : <div className="panel"><Empty title="The desk is clear">Writers, agents and publishers get in touch more often as your reputation grows.</Empty></div>}
      {held.length > 0 && (
        <Section title="Options you hold">
          <div className="panel rows">
            {held.map((p) => (
              <div key={p.id} className="item">
                <Poster f={{ id: p.id, title: p.title, genre: p.genre, theme: p.theme }} width={44} />
                <div className="grow"><div className="strong clip">{p.title}</div><div className="small dim">{KIND_LABEL[p.kind]}. Yours to buy until {dateShort(s, p.optionUntil!)}</div></div>
                <Button small onClick={() => { const r = act((g) => exerciseOption(g, p.id), `${p.title} is yours.`); if (r && 'stage' in r.value) go('film', r.value.id); }}>Buy for {usd(Math.max(0, p.ask - p.optionPaid))}</Button>
              </div>
            ))}
          </div>
        </Section>
      )}
      {o && <OfferSheet key={o.id} o={o} onClose={() => setOpen(null)} />}
    </div>
  );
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
        <Button kind="primary" onClick={buy}>Buy for {usd(o.ask)}</Button>
        {p.kind !== 'franchise' && <Button onClick={() => { if (act((g) => optionProperty(g, o.id), `Optioned for a year at ${usd(optionPrice(o.ask))}.`)) onClose(); }}>Option for {usd(optionPrice(o.ask))}</Button>}
        <Button kind="quiet" onClick={() => setNo(true)}>Pass</Button>
      </div>
    ) : <Button onClick={onClose}>Close</Button>}>
      <div className="stack s20">
        <div className="hero" style={{ marginBottom: 0 }}>
          <Poster f={{ id: p.id, title: p.title, genre: p.genre, theme: p.theme }} />
          <div className="stack s8">
            <div className="strong">{KIND_LABEL[p.kind]}</div>
            <div className="dim">{genreName(p)}. {themeName(p)}. {TONE_DEFS[p.tone].label}, {SCOPE_DEFS[p.scope].label.toLowerCase()} scale.</div>
            <div className="small dim">Offered by {o.from} until {dateShort(s, o.expires)}.</div>
          </div>
        </div>
        <p className="prose">{synopsisText(p.synopsis, p.characters ?? [])}</p>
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
