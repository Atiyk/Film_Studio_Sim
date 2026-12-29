import { useState } from 'react';
import { buyProperty, exerciseOption, haggleProperty, optionProperty, optionsHeld, refuseProperty } from '../../engine/commands';
import { KIND_LABEL, optionPrice } from '../../engine/systems/properties';
import { synopsisText } from '../../engine/gen/synopsis';
import { SCOPE_DEFS, TONE_DEFS } from '../../engine/config/story';
import { fridayLabel } from '../../engine/config/calendar';
import { REGIONS } from '../../engine/config/regions';
import { capacity, inProduction } from '../../engine/systems/departments';
import type { Film, GameState, Property, PropertyOffer, RoadmapItem } from '../../engine/types';
import { Icon } from '../components/Icon';
import { Poster } from '../components/Poster';
import { Button, Confirm, Empty, LinkButton, Meter, MoneyInput, Note, Section, Sheet, SubTabs, Table } from '../components/ui';
import { dateShort, pct, STAGE_LABEL, usd } from '../format';
import { filmCost, genreName, myCatalogue, myFilms, nextStep, STAGES, type Step, themeName } from '../lib';
import { go, href, swap } from '../router';
import { act, useGame } from '../store';
import { Acquisitions } from './projects/Acquisitions';

const GREENLIT: Film['stage'][] = ['preproduction', 'shooting', 'post', 'finished', 'scheduled', 'released'];
export function Projects({ tab }: { tab: string }) {
  const { s } = useGame();
  const films = myFilms(s);
  const active = films.filter((f) => GREENLIT.includes(f.stage));
  const early = films.filter((f) => !GREENLIT.includes(f.stage));
  const offers = s.propertyOffers.filter((o) => o.status === 'open' || o.status === 'final');
  const bids = s.distributionOffers.filter((o) => (o.status === 'open' || o.status === 'final') && s.films[o.filmId]?.studioId === s.playerId).length;
  const count = (label: string, n: number) => (n ? `${label} (${n})` : label);
  const tabs = [{ id: 'active', label: count('Active', active.length) }, { id: 'development', label: count('Development', early.length) }, { id: 'incoming', label: count('Incoming', offers.length) }, { id: 'schedule', label: 'Schedule' }, { id: 'releases', label: count('Releases', bids) }];
  const t = tabs.some((x) => x.id === tab) ? tab : active.length || !early.length ? 'active' : 'development';
  return (
    <>
      <header className="pagehead"><h1 className="grow">Projects</h1><LinkButton kind="primary" tour="new-film" to={href('new')}><Icon name="plus" size={18} />New film</LinkButton></header>
      <SubTabs label="Projects" value={t} onChange={(x) => swap('projects', x)} tabs={tabs} />
      {t === 'active' && <Active films={active} early={early.length} />}
      {t === 'development' && <Development films={early} />}
      {t === 'incoming' && <Incoming offers={offers} />}
      {t === 'schedule' && <Schedule films={films} />}
      {t === 'releases' && <Releases />}
    </>
  );
}
const mineFirst = (s: GameState, films: Film[]) => films.map((f) => ({ f, step: nextStep(s, f) })).sort((a, b) => Number(b.step.mine) - Number(a.step.mine));
/** One film, where it stands, and what happens next. */
function ProjectRow({ f, step }: { f: Film; step: Step }) {
  const at = STAGES.findIndex((x) => x.id === f.stage);
  return (
    <a className="item" href={href('film', f.id, step.tab ?? '')}>
      <Poster f={f} width={48} />
      <div className="grow stack s4">
        <div className="row s6"><span className="strong clip">{f.title}</span><span className="tag">{STAGE_LABEL[f.stage]}</span></div>
        {at >= 0 && <div className="stagebar thin" aria-hidden="true">{STAGES.map((x, i) => <span key={x.id}>{i <= at && <i />}</span>)}</div>}
        <div>{step.title !== STAGE_LABEL[f.stage] && <span style={step.mine ? { color: 'var(--accent)', fontWeight: 600 } : undefined}>{step.title}. </span>}<span className="small dim">{step.detail}</span></div>
      </div>
      {f.costs.physical + f.costs.talent > 0 && <div className="num small dim hide-s" style={{ textAlign: 'right' }}>{usd(filmCost(f))}<div className="dimmer">spent</div></div>}
      <Icon name="right" size={18} />
    </a>
  );
}
function Active({ films, early }: { films: Film[]; early: number }) {
  const { s } = useGame();
  if (!films.length) return <div className="panel"><Empty title="Nothing in production" action={early ? <LinkButton kind="primary" to={href('projects', 'development')}>Films in development</LinkButton> : <LinkButton kind="primary" to={href('new')}>Create a film</LinkButton>}>{early ? 'Films show up here once you greenlight them.' : 'Write something of your own, or look through what agents have sent you.'}</Empty></div>;
  return <div className="panel rows">{mineFirst(s, films).map((x) => <ProjectRow key={x.f.id} {...x} />)}</div>;
}
function Development({ films }: { films: Film[] }) {
  const { s } = useGame();
  const shelved = myCatalogue(s).filter((f) => f.stage === 'shelved');
  const plans = seriesPlans(s);
  const held = optionsHeld(s);
  return (
    <div className="stack s28">
      <div className="panel rows">
        {mineFirst(s, films).map((x) => <ProjectRow key={x.f.id} {...x} />)}
        {!films.length && <Empty title="No films in development" action={<LinkButton kind="primary" to={href('new')}>Create a film</LinkButton>}>Developing a script is cheap. Greenlighting is where the money goes.</Empty>}
      </div>
      {held.length > 0 && <Options held={held} />}
      {plans.length > 0 && <Section title="Planned franchise films"><div className="panel rows">{plans.map((p) => <a key={p.id} className="item" href={href('series', p.franchiseId)}><span className="grow"><span className="strong" style={{ display: 'block' }}>{p.title}</span><span className="small dim">{s.franchises[p.franchiseId]!.name}</span></span><span className="small dim nowrap">Aiming for {dateShort(s, p.target)}</span><Icon name="right" size={16} /></a>)}</div></Section>}
      {shelved.length > 0 && <Section title="On the shelf"><div className="panel rows">{shelved.map((f) => <ProjectRow key={f.id} f={f} step={nextStep(s, f)} />)}</div></Section>}
    </div>
  );
}
const seriesPlans = (s: GameState) => s.roadmap.filter((i) => i.status === 'planned' && s.franchises[i.franchiseId]?.ownerId === s.playerId).sort((a, b) => a.target - b.target);
function Schedule({ films }: { films: Film[] }) {
  const { s } = useGame();
  const plans = seriesPlans(s);
  const [now, cap] = [inProduction(s), capacity(s)];
  if (!films.length && !plans.length) return <div className="panel"><Empty title="Nothing to schedule">Once a film is under way its script, shoot, edit and run are laid out here.</Empty></div>;
  return (
    <div className="stack">
      <Stripboard films={films} plans={plans} />
      <p className="small dim">Solid strips are committed. Hatched ones are planned. {now > cap ? <span className="warn">{now} films in production, {now - cap} more than the studio can look after.</span> : `Room for ${cap - now} more in production at once.`}</p>
    </div>
  );
}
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
          <div className="stack">
            {ready.map((f) => {
              const live = s.distributionOffers.filter((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final'));
              const step = nextStep(s, f);
              return (
                <div key={f.id} className="panel">
                  <div className="rows"><ProjectRow f={f} step={step} /></div>
                  {live.length > 0 && <Table label={`Offers for ${f.title}`} rows={live} id={(o) => o.id} go={() => href('film', f.id, 'release')} columns={[
                    { id: 'd', label: 'Distributor', left: true, main: true, show: (o) => <><span className="strong">{s.distributors[o.distributorId]!.name}</span><div className="small dim">{o.terms.regions.length === REGIONS.length ? 'Worldwide' : o.terms.regions.map((r) => REGIONS[r]!.name).join(', ')}</div></> },
                    { id: 'g', label: 'Guarantee', show: (o) => (o.terms.minimumGuarantee ? usd(o.terms.minimumGuarantee) : 'None') },
                    { id: 'm', label: 'Marketing', hide: true, show: (o) => usd(o.terms.marketing) },
                    { id: 'f', label: 'Fee', show: (o) => pct(o.terms.feePct, 1) },
                    { id: 'e', label: 'Until', hide: true, show: (o) => dateShort(s, o.expires) },
                  ]} />}
                </div>
              );
            })}
          </div>
        </Section>
      )}
      {dated.length > 0 && <Section title="Dated"><div className="panel rows">{dated.map((f) => <ProjectRow key={f.id} f={f} step={nextStep(s, f)} />)}</div></Section>}
      {running.length > 0 && <Section title="In theatres"><div className="panel rows">{running.map((f) => <ProjectRow key={f.id} f={f} step={nextStep(s, f)} />)}</div></Section>}
      {!ready.length && !dated.length && !running.length && <div className="panel"><Empty title="No releases coming up">Distributors make offers once a film is finished and critics have seen it.</Empty></div>}
      <p className="small dim">Everyone's dates are on the <a className="link" href={href('industry', 'calendar')}>release calendar</a>.</p>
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

function Incoming({ offers }: { offers: PropertyOffer[] }) {
  const { s } = useGame();
  const [open, setOpen] = useState<number | null>(null);
  const held = optionsHeld(s);
  const o = s.propertyOffers.find((x) => x.id === open);
  return (
    <div className="stack s28">
      <Section title="Scripts, books and remake rights">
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
            <Poster f={{ id: p.id, title: p.title, genre: p.genre, theme: p.theme }} width={44} />
            <div className="grow"><div className="strong clip">{p.title}</div><div className="small dim">{KIND_LABEL[p.kind]}. Yours to buy until {dateShort(s, p.optionUntil!)}</div></div>
            <Button small onClick={() => { const r = act((g) => exerciseOption(g, p.id), `${p.title} is yours.`); if (r && 'stage' in r.value) go('film', r.value.id); }}>Buy for {usd(Math.max(0, p.ask - p.optionPaid))}</Button>
          </div>
        ))}
      </div>
    </Section>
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
