import { useMemo, useState } from 'react';
import { adviseAngle, askCircuits, bookingFee, boostCampaign, confirmRelease, recut, recutCost, refuseExhibition, refuseWindow, releaseProblems, rescheduleCost, sellDigital, setCampaign, setReleaseDate, setSelfRelease, setTerritoryWait, shelve, suggestedMix, takeExhibition, takeWindow, uncovered, unshelve } from '../../../engine/commands';
import { pending } from '../../../engine/systems/festivals';
import { HOLIDAYS, weekOfYear } from '../../../engine/config/calendar';
import { ANGLE_IDS, ANGLES, CHANNEL_IDS, CHANNELS } from '../../../engine/config/marketing';
import { REGIONS } from '../../../engine/config/regions';
import { player, spendable, sum } from '../../../engine/core';
import { adviseDates, crowdWord, type DateAdvice, lookAt, VERDICT } from '../../../engine/insight/dates';
import { liveOffers, raiseText, regionNames } from '../../../engine/insight/offers';
import { campaignWord, channelValues } from '../../../engine/insight/marketing';
import { opensAt } from '../../../engine/systems/boxoffice';
import { isTentpole, passedOver, planRelease, rebooking, scoreWeek } from '../../../engine/systems/distribution';
import { angleFit, dealFor, leadWeeks, plannedAwareness } from '../../../engine/systems/marketing';
import { DIGITAL_BUYERS } from '../../../engine/config/digital';
import { standingOf, standingWord } from '../../../engine/systems/standing';
import { premiereOffers, serviceMood, used } from '../../../engine/systems/digital';
import type { Angle, Channel, Film } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { Button, Confirm, cx, Empty, KV, MoneyInput, neat, Note, Section, Select, Sheet, Slider, Table } from '../../components/ui';
import { dateShort, exact, num, pct, plural, usd, weeks } from '../../format';
import { FilmLink, genreName } from '../../lib';
import { act, useGame } from '../../store';
import { Counter } from '../Report';
import { Brief, Format, FORMATS, Moments } from './Campaign';
import { Festivals } from './Festivals';
import { Offers } from './Offers';
import { CampaignLog, Forecasts, TrackingCharts } from './Forecasts';

const live = (o: { status: string }) => o.status === 'open' || o.status === 'final';

export function ReleaseTab({ f }: { f: Film }) {
  if (f.stage === 'shelved') return <Shelf f={f} />;
  if (f.stage === 'finished') return f.screened === null ? <div className="panel"><Empty title="Critics see it next week">Distributors decide once the first reviews are in.</Empty></div> : <Planning f={f} />;
  if (f.stage === 'scheduled') return <Dated f={f} />;
  return <div className="panel"><Empty title="Not yet">The film has to be finished before anyone can sell it.</Empty></div>;
}
function Shelf({ f }: { f: Film }) {
  return (
    <div className="panel pad stack">
      <p className="prose">{f.title} is finished and unreleased. You can bring it back and plan a release, or sell it to a digital service.</p>
      <div className="actions"><Button kind="primary" onClick={() => act((g) => unshelve(g, f.id), 'Back on the slate.')}>Bring it back</Button><Digital f={f} /></div>
    </div>
  );
}
/** What the companies bidding already know about the studio. Its films and nothing else: not its prizes, and never a guess about this one. */
function Record({ f }: { f: Film }) {
  const { s } = useGame();
  const x = standingOf(s, s.playerId, f.genre);
  return <p className="small dim" style={{ marginBottom: 12 }}>How the trade sees your films: <b>{standingWord(x).toLowerCase()}</b>. {x.films ? `${x.paid} of the last ${plural(x.films, 'film')} paid for itself. A studio whose films pay is offered better terms.` : 'Films that pay for themselves bring better terms next time.'}</p>;
}
function Planning({ f }: { f: Film }) {
  const { s } = useGame();
  const [gone, setGone] = useState<'recut' | 'shelve' | null>(null);
  const offers = liveOffers(s, f);
  const own = uncovered(f);
  const fresh = !f.deals.length;
  return (
    <div className="stack s28">
      {f.deals.length > 0 && <Deals f={f} />}
      {own.length > 0 && (
        <Section title="Distribution offers">
          <Record f={f} />
          {offers.length ? <div data-tour="offers"><Offers f={f} offers={offers} /></div> : (
            <div className="panel"><Empty title={fresh ? 'No distributor is bidding' : 'No other bids'}>{fresh ? 'None of them saw a fit for this film. You can release it yourself in a few theatres, sell it to a digital service, or try a recut.' : 'You can release the unsold territories yourself.'}</Empty></div>
          )}
        </Section>
      )}
      <Festivals f={f} />
      <SelfRelease f={f} />
      {fresh && (
        <Section title="Other ways out">
          <div className="panel pad stack">
            <p className="dim">These close the door on theatres, or send the film back to the edit.</p>
            <div className="actions"><Digital f={f} /><Button disabled={f.recut || !!pending(f)} why={f.recut ? 'It has already been recut' : 'A festival has this cut'} onClick={() => setGone('recut')}>Recut for {usd(recutCost(f))}</Button><Button onClick={() => setGone('shelve')}>Shelve it</Button></div>
          </div>
        </Section>
      )}
      {gone === 'recut' && <Confirm title="Send it back to the edit?" yes={`Pay ${usd(recutCost(f))}`} onClose={() => setGone(null)} onYes={() => act((g) => recut(g, f.id), 'Back in the edit. Critics see the new cut next week.')}><p>You get one. A recut helps more often than it hurts, most of all when the script is better than the film. Critics see it again and the present offers lapse.</p></Confirm>}
      {gone === 'shelve' && <Confirm title="Shelve the film?" yes="Shelve" onClose={() => setGone(null)} onYes={() => act((g) => shelve(g, f.id), 'On the shelf.')}><p>Offers lapse. You can bring it back later.</p></Confirm>}
    </div>
  );
}
/** The services that would take this film instead of theatres. Each wants a different kind of film, so the prices differ for a reason. */
function Digital({ f }: { f: Film }) {
  const { s } = useGame();
  const [ask, setAsk] = useState<number | null>(null);
  const list = premiereOffers(s, f);
  if (!list.length) return <p className="small dim">No digital service wants it. {DIGITAL_BUYERS.every((_, i) => used(s, i) >= 0.999) ? 'They have all bought what they can this year.' : ''}</p>;
  const x = list.find((o) => o.buyer === ask);
  return (
    <div className="stack s8" style={{ width: '100%' }}>
      <h3>Sell it straight to a digital service</h3>
      <div className="panel rows">
        {list.map((o) => <div key={o.buyer} className="item"><span className="grow"><span className="strong" style={{ display: 'block' }}>{DIGITAL_BUYERS[o.buyer]!.name}</span><span className="small dim">{DIGITAL_BUYERS[o.buyer]!.note} {o.years} years. {serviceMood(s, o.buyer)}.</span></span><span className="strong num">{usd(o.price)}</span><Button small onClick={() => setAsk(o.buyer)}>Sell</Button></div>)}
      </div>
      {x && <Confirm tour="sign-digital" title="Skip theatres?" yes={`Take ${usd(x.price)}`} onClose={() => setAsk(null)} onYes={() => act((g) => sellDigital(g, f.id, x.buyer), (v) => `Sold for ${usd(v)}.`)}><p>{DIGITAL_BUYERS[x.buyer]!.name} pays once and has the film to itself for {x.years} years. There is no box office, and very little home income afterwards. It does little for your name with theatres.</p></Confirm>}
    </div>
  );
}
/** After theatres: one exclusive window, sold once, in place of part of what the library would have paid slowly. */
export function Windows({ f }: { f: Film }) {
  const { s } = useGame();
  const list = s.digitalOffers.filter((o) => o.filmId === f.id && o.status === 'open').sort((a, b) => b.price - a.price);
  if (!list.length) return null;
  return (
    <Section title="Digital services want it next">
      <div className="panel rows">
        {list.map((o) => (
          <div key={o.id} className="pad stack s8">
            <div className="row between base"><h3>{DIGITAL_BUYERS[o.buyer]!.name}</h3><b className="num">{usd(o.price)}</b></div>
            <p className="small dim">{DIGITAL_BUYERS[o.buyer]!.note} Exclusive at home for {plural(o.years, 'year')}. It replaces {pct(o.share)} of the home income still to come. Until {dateShort(s, o.expires)}.</p>
            <div className="actions"><Button small kind="primary" onClick={() => act((g) => takeWindow(g, o.id), `${DIGITAL_BUYERS[o.buyer]!.name} has it.`)}>Accept</Button><Button small kind="quiet" onClick={() => act((g) => refuseWindow(g, o.id))}>Decline</Button></div>
          </div>
        ))}
      </div>
    </Section>
  );
}
/** A film that is working draws buyers for territories nobody has. */
export function LateOffers({ f }: { f: Film }) {
  const { s } = useGame();
  const list = s.distributionOffers.filter((o) => o.filmId === f.id && live(o));
  if (f.stage !== 'released' || !list.length) return null;
  return <Section title="Distributors want it elsewhere"><div className="stack"><p className="dim">They have seen it work. These cover only territories you have not sold.</p><Offers f={f} offers={list} /></div></Section>;
}
function Deals({ f }: { f: Film }) {
  const { s } = useGame();
  return (
    <Section title="Signed deals">
      <div className="panel rows">
        {f.deals.map((d) => (
          <div key={d.distributorId} className="pad stack s8">
            <div className="row between base"><h3>{s.distributors[d.distributorId]!.name}</h3><span className="tag good">Signed</span></div>
            <KV items={[['Territories', regionNames(d.regions)], ['Fee', pct(d.feePct, 1)], ['Marketing they pay for', usd(d.marketing)], d.minimumGuarantee > 0 && ['Guarantee, already paid', usd(d.minimumGuarantee)], d.raise && ['If it takes enough there', raiseText(d.raise, d.minimumGuarantee)], ['Opens', FORMATS[d.format].label], ['Release date', d.timing === 'distributor' ? 'They choose' : 'You choose']]} />
          </div>
        ))}
      </div>
    </Section>
  );
}
// ---------------------------------------------------------------- your own release

function SelfRelease({ f }: { f: Film }) {
  const { s } = useGame();
  const [pick, setPick] = useState(false);
  const rel = f.release;
  const free = uncovered(f);
  const own = rel?.selfReleased ?? [];
  const boss = f.deals.some((d) => d.timing === 'distributor');
  const problems = releaseProblems(s, f);
  const sold = free.length === 0;
  const max = Math.max(60_000, Math.min(spendable(s, player(s)), 150e6));
  const advice = !sold && !f.campaign ? planRelease(s, f, own.length ? own : free, max, 0.9) : null;
  return (
    <>
      <Section title={sold ? 'Release date' : 'Release it yourself'}>
        <div className="panel pad stack" data-tour="own-release">
          {!sold && <p className="dim">You pay for the campaign and the bookings, and keep the full distributor's share. You can do this in any territory you have not sold.{advice && advice.receipts > 0 && ` For ${own.length ? 'the territories below' : 'everything unsold'}, a campaign of about ${usd(advice.marketing)} would be usual.`}</p>}
          {!sold && <Format f={f} />}
          <div className="row between wrap"><div><div className="small dim">Opening</div><div className="strong" style={{ fontSize: 18 }}>{rel ? dateShort(s, rel.week) : 'No date yet'}</div></div>{!boss ? <Button kind={rel ? '' : 'primary'} icon="calendar" tour="date" onClick={() => setPick(true)}>{rel ? 'Change date' : 'Pick a date'}</Button> : <span className="small dim">Set by your distributor</span>}</div>
          {rel && !sold && (
            <fieldset className="stack s4" data-tour="places">
              <legend className="flabel">Your territories</legend>
              <div className="chips">{free.map((r) => <button key={r} type="button" className="chip" aria-pressed={own.includes(r)} onClick={() => act((g) => setSelfRelease(g, f.id, own.includes(r) ? own.filter((x) => x !== r) : [...own, r]))}>{own.includes(r) && <Icon name="check" size={16} />}{REGIONS[r]!.name}</button>)}</div>
              <p className="small dim">Start where the film has a crowd. Every territory needs its own money to be noticed.</p>
              {own.length > 1 && <Later f={f} own={own} />}
            </fieldset>
          )}
        </div>
      </Section>
      <Moments f={f} />
      {rel && own.length > 0 && <CampaignEditor f={f} own={own} advised={advice?.marketing ?? 0} />}
      {rel && own.length > 0 && f.campaign && <Circuits f={f} own={own} />}
      {rel && <Forecasts f={f} />}
      {rel && (own.length > 0 || f.deals.length > 0) && (
        <div className="nextup">
          <h2>{problems.length ? 'Before you commit' : 'Ready to announce'}</h2>
          {problems.length ? <ul className="stack s4">{problems.map((p) => <li key={p} className="row s6"><Icon name="alert" size={16} />{p}</li>)}</ul> : <p>{f.title} opens {dateShort(s, rel.week)}. Rivals will plan around it. Moving it later costs money and goodwill.</p>}
          <div><Button kind="primary" disabled={problems.length > 0} why={problems[0]} tour="confirm" onClick={() => act((g) => confirmRelease(g, f.id), `${f.title} is dated.`)}>Confirm the release</Button></div>
        </div>
      )}
      {pick && <DatePicker f={f} onClose={() => setPick(false)} />}
    </>
  );
}
/** Some places can wait, so that word travels ahead of the film or a crowded week goes by. Money and theatres there wait with it. */
function Later({ f, own }: { f: Film; own: number[] }) {
  const { s } = useGame();
  const wait = f.release!.wait;
  const [open, setOpen] = useState(own.some((r) => wait[r]));
  if (!open) return <div><Button small onClick={() => setOpen(true)}>Open some places later</Button></div>;
  return (
    <div className="stack s8">
      <h3>When each one opens</h3>
      <div className="fields">
        {own.map((r) => <Select key={r} label={REGIONS[r]!.name} value={wait[r] ?? 0} onChange={(w) => act((g) => setTerritoryWait(g, f.id, r, w))} options={[...new Set([0, 2, 4, 6, 8, 12, wait[r] ?? 0])].sort((a, b) => a - b).map((w) => ({ id: w, label: w ? `${dateShort(s, f.release!.week + w)}, ${w} weeks later` : 'With the first' }))} />)}
      </div>
      <p className="small dim">Places that wait hear how it did elsewhere first, good or bad. Theatres have to be booked again for the new week.</p>
    </div>
  );
}
const TONE_OF = { recommended: 'good', favorable: 'good', mixed: 'warn', difficult: 'bad' } as const;
/** The word, the mark and the color say the same thing, so none of them has to be seen to read the calendar. */
const MARK_OF = { recommended: 'star', favorable: 'check', mixed: 'minus', difficult: 'alert' } as const;
/** Weeks ahead for this film: who else is there, how busy theatres are, and what the marketing team makes of it. */
function DatePicker({ f, onClose }: { f: Film; onClose: () => void }) {
  const { s, v } = useGame();
  const [n, setN] = useState(26);
  const [open, setOpen] = useState<number | null>(f.release && f.release.week >= s.week + 3 ? f.release.week : null);
  const span = Math.max(n, (open ?? 0) - s.week - 2);
  const list = useMemo(() => adviseDates(s, f, s.week + 3, span), [s, f, span, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const level = s.departments.marketing.level;
  return (
    <Sheet title="Pick a release date" wide onClose={onClose}>
      <p className="small dim">For {f.title}. {level === 0 ? 'Without a Marketing department this is a rough reading of the calendar.' : level < 5 ? 'The calendar is exact. How well a week suits the film is your marketing team\'s judgement.' : 'Your marketing team knows exactly how today\'s calendar suits the film.'} An easier week is not a promise.</p>
      <div className="panel rows" data-tour="week">
        {list.map((w) => {
          const woy = weekOfYear(w.week);
          const now = f.release?.week === w.week;
          return (
            <div key={w.week} className={cx('week', `week-${w.verdict}`, open === w.week && 'on item-open')}>
              <button type="button" className="item" aria-expanded={open === w.week} onClick={() => setOpen(open === w.week ? null : w.week)}>
                <span style={{ width: 58 }} className="strong num">{dateShort(s, w.week).replace(/, .+$/, '')}</span>
                <span className="grow">
                  <span className="row s6 wrap">{HOLIDAYS[woy] && <span className="strong">{HOLIDAYS[woy]}</span>}{now && <span className="tag accent">Current</span>}{w.event && <span className="tag warn">Tentpole</span>}</span>
                  <span className="small dim">{w.reasons[0]?.text}</span>
                </span>
                <span className={cx('tag', TONE_OF[w.verdict])}><Icon name={MARK_OF[w.verdict]} size={13} />{VERDICT[w.verdict]}</span>
                <Icon name={open === w.week ? 'up' : 'down'} size={16} />
              </button>
              {open === w.week && <WeekDetail f={f} advice={w} onPick={() => { if (now || act((g) => setReleaseDate(g, f.id, w.week), `Opening ${dateShort(s, w.week)}.`)) onClose(); }} />}
            </div>
          );
        })}
      </div>
      <div className="center" style={{ padding: 10 }}>{n < 100 && <Button kind="quiet" onClick={() => setN(n + 26)}>Later dates</Button>}</div>
      <p className="small dim">Rivals announce dates as they finish films, so distant weeks look emptier than they will be.</p>
    </Sheet>
  );
}
function WeekDetail({ f, advice, onPick }: { f: Film; advice: DateAdvice; onPick: () => void }) {
  const { s } = useGame();
  const week = advice.week;
  const x = lookAt(s, f, week);
  const now = f.release?.week === week;
  const cost = now ? 0 : rescheduleCost(s, f);
  const moved = now ? [] : rebooking(s, f, week);
  const lost = moved.filter((b) => b.open < b.had);
  return (
    <div className="pad stack s12" style={{ paddingTop: 2 }}>
      <ul className="stack s4">{advice.reasons.map((r) => <li key={r.text} className="row s6"><span className={r.good ? 'good' : 'warn'}><Icon name={r.good ? 'check' : 'alert'} size={16} /></span>{r.text}</li>)}</ul>
      <KV items={[
        ['Theatre attendance', x.season > 1.12 ? 'Busy' : x.season < 0.92 ? 'Quiet' : 'Average'],
        ['Season', x.suits ? `${x.suits} suits this film` : 'No special season for this film'],
        ['North American screens still free', num(x.screens)],
      ]} />
      {x.rivals.length > 0 && <div className="stack s4"><h3>Opening around then</h3>{[...x.rivals].filter((r) => r.film.stage !== 'released').sort((a, b) => b.overlap - a.overlap).slice(0, 5).map((r) => <div key={r.film.id} className="row between base"><span className="grow">{r.film.title} {r.film.studioId === s.playerId && <span className="small warn">your own film, </span>}<span className="small dim">{genreName(r.film).toLowerCase()}{isTentpole(s, r.film) && ', tentpole'}, {hype(s.films[r.film.id]!)}</span></span><span className="small dim">{dateShort(s, r.film.release!.week)}, {crowdWord(r.overlap)}</span></div>)}</div>}
      {x.holdovers.length > 0 && <div className="stack s4"><h3>Still playing strongly</h3>{x.holdovers.slice(0, 3).map((h) => <div key={h.film.id} className="row between base"><span>{h.film.title}</span><span className="small dim">{crowdWord(h.overlap)}</span></div>)}</div>}
      {cost > 0 && <Note tone="warn">Moving costs {usd(cost)} and annoys your partners.</Note>}
      {moved.length > 0 && <Note tone={lost.length ? 'warn' : 'good'}>{lost.length ? `Theatres cannot move every booking. ${lost.map((b) => `${REGIONS[b.region]!.name} drops from ${num(b.had)} to ${num(b.open)} screens`).join(', ')}.` : 'Every theatre booking moves with you in full.'}</Note>}
      <div><Button kind="primary" tour="pick-week" onClick={onPick}>{now ? 'Keep this date' : `Open ${dateShort(s, week)}`}</Button></div>
    </div>
  );
}
const hype = (f: Film) => { const x = f.awareness[0] * (0.4 + f.interest[0] * 2); return x > 0.38 ? 'heavy buzz' : x > 0.16 ? 'some buzz' : 'little buzz so far'; };
function CampaignEditor({ f, own, advised }: { f: Film; own: number[]; advised: number }) {
  const { s } = useGame();
  const [deep, setDeep] = useState(false);
  const [team, setTeam] = useState(false);
  const c = f.campaign;
  const cash = spendable(s, player(s));
  const theirs = sum(f.deals.map((d) => d.marketing));
  if (!c) {
    const start = neat(Math.max(60_000, Math.min(advised || 200_000, Math.max(60_000, cash * 0.8))));
    return (
      <Section title="Campaign">
        <div className="panel pad stack" data-tour="campaign"><p className="dim">Few people will hear about the film unless you tell them. Circuits also want to see a plan. Give your team a brief, or set every part yourself.</p><Brief f={f} most={cash} /><div><Button kind="primary" onClick={() => act((g) => setCampaign(g, f.id, { budget: start, angle: adviseAngle(g, f), mix: suggestedMix(g, f, start), holdback: 0.12 }))}>Plan it myself from {usd(start)}</Button></div></div>
      </Section>
    );
  }
  const mine = c.budget - theirs;
  const weights = c.regions.map((x, r) => (own.includes(r) ? x : 0));
  const set = (p: Partial<{ budget: number; angle: Angle; mix: Partial<Record<Channel, number>>; holdback: number; regions: number[] }>) =>
    act((g) => setCampaign(g, f.id, { budget: mine, angle: c.angle, mix: c.mix, holdback: c.holdback, regions: weights as typeof c.regions, ...p } as Parameters<typeof setCampaign>[2]));
  const fits = ANGLE_IDS.filter((a) => a !== 'franchise' || f.franchiseId !== null).map((a) => ({ a, fit: angleFit(s, f, a) })).sort((x, y) => y.fit - x.fit);
  const lead = leadWeeks(c.budget);
  const values = channelValues(s, f, c.mix, mine);
  return (
    <Section title="Campaign">
      <div className="stack">
        {(f.delegate.marketing || team) && <div className="panel pad"><Brief f={f} most={cash} /></div>}
        {f.delegate.marketing ? <div className="panel pad"><KV items={[['Planned spend', usd(mine)], ['Spent so far', usd(c.spent)], ['Selling it on', ANGLES[c.angle].label], ['Held back for after opening', pct(c.holdback)]]} /></div> : <div className="panel pad stack">
          <MoneyInput label="Your campaign budget" value={Math.round(mine)} min={20_000} max={Math.max(mine, 20_000, Math.floor(cash))} onChange={(budget) => set({ budget })} hint={`${c.spent > 0 ? `${usd(c.spent)} already spent. ` : ''}Runs about ${weeks(lead)} before opening.${f.release!.week - s.week < lead - 2 ? ' There is less time than that, so money will go out fast.' : ''}`} />
          <Select label="Sell it on" value={c.angle} onChange={(angle: Angle) => set({ angle })} options={fits.map(({ a, fit }) => ({ id: a, label: `${ANGLES[a].label}${fit >= 0.7 ? ' (true to the film)' : fit < 0.4 ? ' (a stretch)' : ''}` }))} hint={ANGLES[c.angle].note} />
          {c.mismatch > 0.35 && <Note tone="warn">The film is not really this. More people may come, and more of them will feel misled.</Note>}
          <Slider label="Held back for after opening" value={c.holdback} min={0} max={0.5} step={0.01} onChange={(holdback) => set({ holdback })} show={pct} />
          <div className="actions"><Button small kind="quiet" onClick={() => setDeep(!deep)}><Icon name={deep ? 'up' : 'down'} size={16} />Channels and regions</Button><Button small kind="quiet" onClick={() => setTeam(!team)}><Icon name={team ? 'up' : 'down'} size={16} />Give it to my team</Button></div>
          {deep && (
            <div className="stack">
              <div className="row between"><h3>Channels</h3><Button small onClick={() => set({ mix: suggestedMix(s, f, mine) })}>Use the suggested mix</Button></div>
              <p className="small dim">Every channel fades as you put more into it, and some suit this film better than others.{c.spent > 0 && ' Changes apply to the money not yet spent.'}</p>
              {CHANNEL_IDS.map((ch) => <Slider key={ch} label={CHANNELS[ch].label} value={Math.round(c.mix[ch] ?? 0)} min={0} max={100} onChange={(x) => { const rest = sum(CHANNEL_IDS.filter((k) => k !== ch).map((k) => c.mix[k] ?? 0)); if (rest <= 0 && x <= 0) return; const k = rest > 0 ? (100 - x) / rest : 0; set({ mix: Object.fromEntries(CHANNEL_IDS.map((y) => [y, y === ch ? Math.max(x, rest > 0 ? 0 : 1) : (c.mix[y] ?? 0) * k])) }); }} show={(x) => `${x}%, ${usd((x / 100) * mine)}`} note={<ChannelNote v={values.find((y) => y.ch === ch)!} />} />)}
              {own.length > 1 && <><h3>Regions</h3>{own.map((r) => <Slider key={r} label={REGIONS[r]!.name} value={Math.round((weights[r]! / (sum(weights) || 1)) * 100)} min={0} max={100} onChange={(x) => { const rest = sum(own.filter((k) => k !== r).map((k) => weights[k]!)); const k = rest > 0 ? (100 - x) / rest : 0; set({ regions: REGIONS.map((_, q) => (q === r ? x : own.includes(q) ? weights[q]! * k : 0)) }); }} show={(x) => `${x}%, ${usd((x / 100) * mine)}`} />)}</>}
            </div>
          )}
        </div>}
        <div className="panel">
          <Table label="Campaign outlook by region" rows={own} id={(r) => r} columns={[
            { id: 'r', label: 'Territory', left: true, show: (r) => REGIONS[r]!.name },
            { id: 'a', label: 'Will know it', show: (r) => pct(Math.max(f.awareness[r]!, plannedAwareness(s, f, c, r))) },
            { id: 'i', label: 'Will want it', show: (r) => pct(f.interest[r]!) },
          ]} />
        </div>
      </div>
    </Section>
  );
}
const ChannelNote = ({ v }: { v: ReturnType<typeof channelValues>[number] }) => (
  <>{CHANNELS[v.ch].note} {v.spend > 0 && <span className={v.word === 'Working hard' ? 'good' : v.word === 'Poor value' ? 'warn' : ''}>{v.word}, about {pct(v.part)} of your reach.</span>}</>
);
function Circuits({ f, own }: { f: Film; own: number[] }) {
  const { s } = useGame();
  const offers = s.exhibitionOffers.filter((o) => o.filmId === f.id && o.kind === 'opening');
  const asked = own.filter((r) => offers.some((o) => o.region === r) || f.release!.bookings.some((b) => b.region === r));
  const refused = own.filter((r) => offers.some((o) => o.region === r && passedOver(o)));
  const left = own.filter((r) => !asked.includes(r) || refused.includes(r));
  return (
    <Section title="Theatres">
      <div className="stack">
        {left.length > 0 && <div className="panel pad stack"><p className="dim">Circuits make one offer per territory for this film, based on the date and campaign as they stand. {refused.length ? 'You can ask again wherever they turned you down flat.' : 'Settle those first.'}</p><div><Button kind="primary" tour="circuits" onClick={() => act((g) => askCircuits(g, f.id))}>{refused.length ? 'Ask again in' : 'Ask circuits in'} {left.length === own.length ? 'your territories' : left.map((r) => REGIONS[r]!.name).join(', ')}</Button></div></div>}
        {own.map((r) => {
          const b = f.release!.bookings.find((x) => x.region === r);
          const o = offers.find((x) => x.region === r);
          if (!b && !o) return null;
          return (
            <article key={r} className="panel pad stack s8">
              <div className="row between base"><h3>{REGIONS[r]!.name}</h3>{b ? <span className="tag good">Booked</span> : o && !live(o) ? <span className="tag bad">{o.status === 'declined' ? 'Declined' : 'No deal'}</span> : <span className="tag accent">Offer</span>}</div>
              {b ? <p>{num(b.openingScreens)} screens for {weeks(b.guaranteeWeeks)}, with {pct(b.share, 1)} of the gross to you. At least {num(b.floor)} stay yours for the whole guarantee.</p> : o && live(o) ? (
                <>
                  <KV items={[['Screens', num(o.screens)], ['Your share of the gross', pct(o.share, 1)], ['Guaranteed run', weeks(o.weeks)], ['Screens they cannot take back', num(o.floor)], ['Booking costs', bookingFee(s, o.screens) ? usd(bookingFee(s, o.screens)) : 'None, your arm books it']]} />
                  {o.note && <Note tone="good">{o.note}</Note>}
                  <div className="actions" data-tour="booking"><Button kind="primary" small onClick={() => act((g) => takeExhibition(g, o.id), (n) => `Booked on ${num(n)} screens.`)}>Accept</Button><Button kind="quiet" small onClick={() => act((g) => refuseExhibition(g, o.id))}>Decline</Button></div>
                  {o.status === 'open' && <Counter o={o} />}
                </>
              ) : <p className="dim">{o?.note || 'You turned them down. A different opening date would restart the talks.'}</p>}
            </article>
          );
        })}
      </div>
    </Section>
  );
}
function Dated({ f }: { f: Film }) {
  const { s } = useGame();
  const [move, setMove] = useState(false);
  const rel = f.release!;
  const boss = f.deals.some((d) => d.timing === 'distributor');
  const w = scoreWeek(s, f, rel.week);
  const own = rel.selfReleased;
  return (
    <div className="stack s28">
      <Section title={`Opens ${dateShort(s, rel.week)}`} action={boss ? undefined : <Button small onClick={() => setMove(true)}>Move the date</Button>}>
        <div className="panel pad stack">
          <p>{plural(rel.week - s.week, 'week')} to go. {w.season > 1.12 ? 'Big crowds are expected that week.' : w.season < 0.92 ? 'It is a quiet week for theatres.' : 'An average week for theatres.'}</p>
          {w.rivals.length > 0 ? <div className="stack s4"><h3>Opening near it for the same audience</h3>{w.rivals.sort((a, b) => b.overlap - a.overlap).slice(0, 5).map((r) => <div key={r.film.id} className="row between"><span><FilmLink f={r.film} />{r.film.studioId === s.playerId && <span className="small warn"> your own film</span>}</span><span className="small dim">{dateShort(s, r.film.release!.week)}, {crowdWord(r.overlap)}</span></div>)}</div> : <p className="dim">No direct rivals so far.</p>}
          {boss && <p className="small dim">Your distributor controls the date.</p>}
        </div>
      </Section>
      <Section title="Awareness and interest">
        <div className="panel">
          <Table label="Awareness and interest by region" rows={REGIONS.map((_, r) => r).filter((r) => own.includes(r) || dealFor(f, r))} id={(r) => r} columns={[
            { id: 'r', label: 'Territory', left: true, show: (r) => REGIONS[r]!.name },
            { id: 'o', label: 'Opens', hide: true, show: (r) => dateShort(s, opensAt(rel, r)) },
            { id: 'w', label: 'Handled by', left: true, hide: true, show: (r) => (own.includes(r) ? 'You' : s.distributors[dealFor(f, r)!.distributorId]!.name) },
            { id: 'a', label: 'Know it', show: (r) => pct(f.awareness[r]!) },
            { id: 'i', label: 'Want it', show: (r) => pct(f.interest[r]!) },
            { id: 's', label: 'Screens', show: (r) => { const b = rel.bookings.find((x) => x.region === r); return b ? num(b.openingScreens) : <span className="dimmer">{own.includes(r) ? 'None' : 'Pending'}</span>; } },
          ]} />
        </div>
        {f.campaign && campaignWord(s, f) && <p style={{ marginTop: 8 }}><span className="strong">{campaignWord(s, f)!.word}.</span> <span className="dim">{campaignWord(s, f)!.note}</span></p>}
        {f.campaign && <p className="small dim" style={{ marginTop: 8 }}>Campaign: {usd(f.campaign.spent)} of {usd(f.campaign.budget)} spent, selling {ANGLES[f.campaign.angle].label.toLowerCase()}.</p>}
      </Section>
      <Festivals f={f} />
      <Moments f={f} />
      <TrackingCharts f={f} />
      <Forecasts f={f} />
      <CampaignLog f={f} />
      {own.length > 0 && <CampaignEditor f={f} own={own} advised={0} />}
      {own.length > 0 && <Circuits f={f} own={own} />}
      {f.deals.length > 0 && <Deals f={f} />}
      {move && <DatePicker f={f} onClose={() => setMove(false)} />}
    </div>
  );
}
/** Extra spend during the run, for films the player is releasing. */
export function Boost({ f }: { f: Film }) {
  const { s } = useGame();
  const [x, setX] = useState(200_000);
  if (f.stage !== 'released' || !f.release!.selfReleased.length || s.week - f.release!.week > 3) return null;
  return (
    <Section title="Keep the campaign going">
      <div className="panel pad stack">
        <MoneyInput label="Extra spend" value={x} min={1_000} max={Math.max(1_000, Math.floor(spendable(s, player(s))))} onChange={setX} hint="Spread over the next few weeks. Worth it when audiences like the film and few have heard of it." />
        <div><Button onClick={() => act((g) => boostCampaign(g, f.id, x), `${usd(x)} added to the campaign.`)}>Add {exact(x)}</Button></div>
      </div>
    </Section>
  );
}
