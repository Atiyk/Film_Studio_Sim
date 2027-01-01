import { pairsOf, perfWord, seen } from '../../engine/insight/performances';
import { About } from '../components/About';
import { useState } from 'react';
import { abandon, holdCost, holdProject, projectValue, sellProject, startFranchise } from '../../engine/commands';
import { DIRECTIONS } from '../../engine/config/direction';
import { TONE_DEFS } from '../../engine/config/story';
import { filmCost, player } from '../../engine/core';
import { synopsisText } from '../../engine/gen/synopsis';
import { reportedBudget } from '../../engine/insight/market';
import { making } from '../../engine/insight/money';
import { cameHome } from '../../engine/systems/digital';
import { DIGITAL_BUYERS } from '../../engine/config/digital';
import { earliestOpening } from '../../engine/insight/ready';
import { showName } from '../../engine/systems/awards';
import { canFound, MODE_LABEL, modesFor } from '../../engine/systems/franchise';
import { itemOf, STATUS_LABEL, statusOf } from '../../engine/systems/roadmap';
import type { Film } from '../../engine/types';
import { Back } from '../components/Back';
import { BottomLine } from '../components/BottomLine';
import { handOf, Handoff } from '../components/Handoff';
import { Icon } from '../components/Icon';
import { StepButton } from '../components/Slate';
import { SeasonNote } from '../components/MarketBrief';
import { Portrait } from '../components/Portrait';
import { FollowButton } from '../components/Follow';
import { Button, Confirm, cx, KV, LinkButton, Note, Section, SubTabs } from '../components/ui';
import { date, dateShort, monthYear, num, STAGE_LABEL, usd, yearText } from '../format';
import { genreName, isDoc, isMine, isOut, isPublic, primaryStep, reviewsOf, StageBar, StudioLink, TalentLink, themeName, worldwide } from '../lib';
import { criticQuotes, reasonLabel } from '../reviews';
import { go, href, swap } from '../router';
import { act, useGame } from '../store';
import { type Distinction, distinctions } from '../../engine/insight/distinctions';
import { BudgetTab } from './film/Budget';
import { CastTab } from './film/Cast';
import { ReleaseTab } from './film/Release';
import { MoneyTab } from './film/Pnl';
import { RunTab } from './film/Results';
import { RatingsTab } from './film/Ratings';
import { roleLine, ScriptTab } from './film/Script';
import { Quotes } from './Report';

const SOURCE: Record<Film['source'], string> = { original: 'Original idea', generated: 'Original idea', screenplay: 'Purchased screenplay', pitch: 'Original pitch', book: 'Based on a book', graphic: 'Based on a graphic novel', remake: 'Remake', turnaround: 'Rescued project', franchise: 'Part of a franchise' };

export function FilmScreen({ f, tab }: { f: Film; tab: string }) {
  const { s } = useGame();
  const mine = isMine(s, f);
  const out = isOut(f);
  const step = mine && f.stage !== 'abandoned' ? primaryStep(s, f) : null;
  if (!mine && !isPublic(f)) return <><Back to="industry" title="In development" /><p className="dim">{s.studios[f.studioId]!.name} has not announced this film.</p></>;
  const tabs = !mine
    ? [{ id: 'overview', label: 'Overview' }, ...(reviewsOf(s, f) ? [{ id: 'ratings', label: 'Ratings' }] : []), ...(f.release?.weeks.length ? [{ id: 'results', label: 'Box office' }] : [])]
    : [
        { id: 'overview', label: 'Overview' },
        ...(out || f.stage === 'abandoned' ? [] : [{ id: 'script', label: 'Script' }, { id: 'cast', label: 'Cast' }, { id: 'budget', label: ['concept', 'writing', 'packaging'].includes(f.stage) ? 'Budget and dates' : 'Production' }]),
        ...(['finished', 'scheduled', 'shelved'].includes(f.stage) ? [{ id: 'release', label: 'Release' }] : []),
        ...(f.reception ? [{ id: 'ratings', label: 'Ratings' }] : []),
        ...(f.release?.weeks.length ? [{ id: 'results', label: 'Box office' }] : []),
        ...(filmCost(f) > 0 ? [{ id: 'money', label: 'Profit and loss' }] : []),
      ];
  // With no part of the page asked for, it opens on the work waiting there, or on the box office while the film is playing.
  const first = step?.does === 'tab' && (step.mine || f.stage === 'released') ? step.tab : null;
  const at = tabs.some((t) => t.id === tab) ? tab : (tabs.find((t) => t.id === first)?.id ?? 'overview');
  return (
    <>
      <Back to={mine ? 'projects' : 'library'}>
        <span className="grow" />
        {mine && f.stage !== 'abandoned' && <FilmMenu f={f} />}
        {!mine && isPublic(f) && <FollowButton kind="film" id={f.id} name={f.title} />}
      </Back>
      <div className="hero">
        <div className="stack s8">
          <h1>{f.title}</h1>
          <p className="dim">{genreName(f)}. {themeName(f)}. {f.runtime} min, {f.rating}</p>
          {mine && !out ? (f.release && !['concept', 'writing', 'packaging'].includes(f.stage) && <p className="dim">Opens {date(s, f.release.week)}</p>) : <p><StudioLink st={s.studios[f.studioId]!} />{f.digitalOnly ? <span className="dim">, {f.homeWeek !== undefined ? `went straight to digital ${date(s, f.homeWeek)}` : 'went straight to digital'}</span> : f.release && !['concept', 'writing', 'packaging'].includes(f.stage) && <span className="dim">, {f.release.weeks.length ? 'opened' : 'opens'} {date(s, f.release.week)}</span>}</p>}
          {mine && !out && f.stage !== 'shelved' && f.stage !== 'held' && f.stage !== 'abandoned' && <StageBar f={f} />}
          {(f.stage === 'shelved' || f.stage === 'held' || f.stage === 'abandoned' || (!mine && !out)) && <div><span className="tag">{STAGE_LABEL[f.stage]}</span></div>}
          {f.awards.some((a) => a.won) && <div className="row s6 warn small strong"><Icon name="award" size={18} />{f.awards.filter((a) => a.won).length} won, {f.awards.length} nominated</div>}
        </div>
      </div>
      {step && (
        <section className={cx('work', step.mine && 'mine')} aria-label="Next">
          <div className="row wrap">
            <div className="grow" style={{ minWidth: 200 }}>{step.title !== step.cta && <h2>{step.title}</h2>}{step.detail && <p className="dim">{step.detail}</p>}</div>
            <StepButton f={f} step={step} at={at} tour="skip" />
          </div>
          {handOf(f) && <Handoff f={f} />}
        </section>
      )}
      <SubTabs label="Film" value={at} tabs={tabs} onChange={(t) => swap('film', f.id, t)} />
      {at === 'overview' && <Overview f={f} />}
      {at === 'script' && <ScriptTab f={f} />}
      {at === 'cast' && <CastTab f={f} />}
      {at === 'budget' && <BudgetTab f={f} />}
      {at === 'release' && <ReleaseTab f={f} />}
      {at === 'ratings' && <RatingsTab f={f} />}
      {at === 'results' && <RunTab f={f} />}
      {at === 'money' && <MoneyTab f={f} />}
      <About tab={at} />
    </>
  );
}
function FilmMenu({ f }: { f: Film }) {
  const { s } = useGame();
  const [ask, setAsk] = useState<'abandon' | 'sell' | 'hold' | null>(null);
  const early = f.stage === 'concept' || f.stage === 'packaging';
  const cost = early ? holdCost(s, f) : 0;
  const developing = (f.stage === 'packaging' || f.stage === 'held') && f.script.drafts > 0 && !f.franchiseId;
  const can = ['concept', 'writing', 'packaging', 'held', 'preproduction', 'shooting', 'post'].includes(f.stage) && !f.deals.length;
  // Before the greenlight it is a project that is scrapped. After it, a production that is stopped, with everything that costs.
  const unmade = ['concept', 'writing', 'packaging', 'held'].includes(f.stage);
  const signed = [f.directorId, ...f.characters.map((c) => c.actorId)].filter((x) => x !== null).length;
  return (
    <>
      {f.franchiseId !== null && <LinkButton small to={href('series', f.franchiseId)}>Franchise</LinkButton>}
      {early && <Button small onClick={() => setAsk('hold')}>Put on hold</Button>}
      {developing && <Button small onClick={() => setAsk('sell')}>Sell project</Button>}
      {can && <Button small kind="quiet" onClick={() => setAsk('abandon')}>{unmade ? 'Scrap project' : 'Stop production'}</Button>}
      {ask === 'abandon' && (
        <Confirm title={unmade ? `Scrap ${f.title}?` : `Stop making ${f.title}?`} yes={unmade ? 'Scrap it for good' : 'Stop production'} danger onClose={() => setAsk(null)} onYes={() => { if (act((g) => abandon(g, f.id), `${f.title} is over.`)) go('projects', unmade ? 'development' : ''); }}>
          <p>{filmCost(f) > 0 ? `The ${usd(filmCost(f))} you have spent is gone.` : 'Nothing has been spent yet.'} {f.script.drafts > 0 || f.costs.rights > 0 ? 'The script and its rights go with it.' : ''}</p>
          {signed > 0 && <p>{signed === 1 ? 'One person has signed. They are' : `${signed} people have signed. They are`} released from their dates, and will remember it.{!unmade && ' Your name as a reliable studio suffers too.'}</p>}
          {f.stage === 'writing' && <p>The writer is let go and keeps the fee.</p>}
          {f.equity.amount > 0 && <p>Investors get back whatever of their money is still unspent.</p>}
          <p className="small dim">This cannot be undone. What it cost stays in your records.{developing && ` You could sell it for ${usd(projectValue(s, f))} instead.`}{f.stage !== 'held' && early && ' Putting it on hold keeps the script.'}</p>
        </Confirm>
      )}
      {ask === 'hold' && <Confirm title={`Put ${f.title} on hold?`} yes={cost > 0 ? `Pay ${usd(cost)} and hold` : 'Put it on hold'} onClose={() => setAsk(null)} onYes={() => { if (act((g) => holdProject(g, f.id), `${f.title} is on hold.`)) go('projects', 'development'); }}><p>The script stays as it is and costs nothing while it waits. Pick it up again whenever you like.</p>{cost > 0 && <p>Everyone who has signed is let go with a tenth of their fee, and they will remember it.</p>}</Confirm>}
      {ask === 'sell' && <Confirm title={`Sell ${f.title}?`} yes={`Sell for ${usd(projectValue(s, f))}`} onClose={() => setAsk(null)} onYes={() => { if (act((g) => sellProject(g, f.id), (v) => `Sold for ${usd(v)}.`)) go('projects'); }}><p>The script goes to whoever wants it. You have put {usd(filmCost(f))} into it so far. A rival may make it.</p></Confirm>}
    </>
  );
}
/** The money approved for making a film and the money that went into it are different figures, and are never shown as one. */
function madeFor(f: Film): [string, string][] {
  const m = making(f);
  return [
    ...(m.approved !== null ? [['Approved production budget', usd(m.approved)] as [string, string]] : []),
    [m.done ? 'Actual production cost' : 'Spent on production so far', usd(m.spent)],
    ...(m.saved !== null && Math.abs(m.saved) >= 1000 ? [[m.saved > 0 ? 'Under budget by' : 'Over budget by', usd(Math.abs(m.saved))] as [string, string]] : []),
  ];
}
/** The follow-up is always possible and never pressed on anybody. A film people took to says so, and any other just offers it. */
function Further({ f }: { f: Film }) {
  const { s } = useGame();
  const [ask, setAsk] = useState(false);
  if (!canFound(s, f) || !isMine(s, f)) return null;
  const liked = !!f.reception?.votes && f.reception.audience >= 6.8;
  return (
    <div className="stack s8">
      <h3>The story could go on</h3>
      <p className="small dim">{liked ? 'Audiences liked it, and its characters are yours.' : 'Its characters are yours to use again.'}</p>
      <div><Button small onClick={() => setAsk(true)}>Create a sequel</Button></div>
      {ask && <Confirm title={`Make ${f.title} a franchise?`} yes="Start the sequel" onClose={() => setAsk(false)} onYes={() => { const r = act((g) => startFranchise(g, f.id), 'The franchise is yours to build.'); if (r) go('new', `${r.value.id}-${modesFor(s, r.value).includes('sequel') ? 'sequel' : 'standalone'}`); }}><p>Its characters carry over, with their fates and the actors who played them. Audiences bring their feelings about this film to the next one.</p></Confirm>}
    </div>
  );
}
/** How a film came to skip theatres. Going straight home on purpose and ending up there are different stories. */
const HOME_WHY = { meant: 'Made for home from the start, and sold to a digital service.', chosen: 'Its studio chose a digital service over theatres.', paid: 'A digital service paid more for it than theatres were likely to.', unwanted: 'No distributor took it for theatres, so it went straight home.' } as const;
function Overview({ f }: { f: Film }) {
  const { s } = useGame();
  const mine = isMine(s, f);
  const rec = reviewsOf(s, f);
  const writer = f.script.writerId !== null ? s.talent[f.script.writerId] : null;
  const director = f.directorId !== null ? s.talent[f.directorId] : null;
  const cast = f.characters.filter((c) => c.actorId !== null);
  const fr = f.franchiseId !== null ? s.franchises[f.franchiseId] : null;
  const sold = f.deals.map((d) => s.distributors[d.distributorId]?.name).filter(Boolean);
  const early = ['concept', 'writing', 'packaging'].includes(f.stage);
  const item = mine ? itemOf(s, f) : undefined;
  const told = isOut(f) ? distinctions(s, f) : [];
  return (
    <div className="two">
      <div className="stack s28">
        {mine && isOut(f) && filmCost(f) > 0 && <BottomLine f={f} level="h2" />}
        {f.synopsis ? <p className="prose" style={{ fontSize: 16 }}>{synopsisText(f.synopsis, f.characters)}</p> : mine && f.stage === 'concept' ? <p className="dim">No premise yet. Write one under Script.</p> : null}
        {told.length > 0 && <Meant list={told} />}
        {rec && (
          <Section title="Reception" action={<button type="button" className="link small" onClick={() => swap('film', f.id, 'ratings')}>All ratings</button>}>
            <div className="stack">
              <Scores f={f} />
              {rec.reasons.length > 0 && <div className="chips">{[...rec.reasons].sort((a, b) => b.weight - a.weight).slice(0, 4).map((r, i) => <span key={i} className={`tag ${r.good ? 'good' : 'bad'}`}><Icon name={r.good ? 'up' : 'down'} size={13} />{reasonLabel(s, r)}</span>)}</div>}
              <Quotes list={criticQuotes(s, f, 2)} />
            </div>
          </Section>
        )}
        <Section title="People" action={mine && early ? <button type="button" className="link small" onClick={() => swap('film', f.id, 'cast')}>Casting</button> : undefined}>
          <div className="panel rows">
            {writer && <Credit id={writer.id} job="Screenplay" />}
            {director && <Credit id={director.id} job="Director" />}
            {cast.map((c) => <Credit key={c.id} id={c.actorId!} job={`${c.name}. ${roleLine(c).split(',')[0]}`} perf={seen(s, f) ? c.perf : undefined} />)}
            {!writer && !director && !cast.length && <p className="pad dim">Nobody is attached yet.</p>}
          </div>
          <Together f={f} />
        </Section>
      </div>
      <div className="stack s28">
        {mine && !isOut(f) && ['concept', 'writing', 'packaging', 'preproduction', 'shooting', 'post'].includes(f.stage) && (
          <Section title="When it could open"><div className="panel pad stack s8">
            <p>From about {monthYear(s, earliestOpening(s, f))}, if nothing slips.</p>
            <SeasonNote genre={f.genre} theme={f.theme} earliest={earliestOpening(s, f)} film />
          </div></Section>
        )}
        <Section title="Details">
          <div className="panel pad">
            {f.digitalOnly && f.digitalWhy && <p style={{ marginBottom: 10 }}>{HOME_WHY[f.digitalWhy]}</p>}
            <KV items={[
              ['Origin', SOURCE[f.source]], fr && ['Franchise', <a key="s" className="link" href={href('series', fr.id)}>{fr.name}</a>], fr && f.mode && ['Place in the franchise', MODE_LABEL[f.mode]], ['Tone', TONE_DEFS[f.tone].label], (mine || isOut(f)) && f.direction !== 'balanced' && ['Creative direction', DIRECTIONS[f.direction].label], f.format === 'animation' && ['Format', 'Animation'], sold.length > 0 && ['Distributor', sold.join(', ')], f.release && f.release.selfReleased.length > 0 && ['Released by', s.studios[f.studioId]!.name],
              !mine && !early && ['Production budget', `About ${usd(reportedBudget(s, f))}, by trade estimate`], ...(mine && !early ? madeFor(f) : []), mine && (f.campaign?.spent ?? 0) > 0 && ['Marketing', usd(f.campaign!.spent)], item !== undefined && ['On the roadmap', STATUS_LABEL[statusOf(s, item)]], isOut(f) && ['Worldwide theatrical gross', f.digitalOnly ? 'None. It never played in theatres' : usd(worldwide(f))], mine && f.digitalOnly && f.window && ['Paid by the service', usd(f.window.price)], mine && !f.digitalOnly && f.window && ['Paid for its exclusive window', usd(f.window.price)], cameHome(s, f) !== null && ['At home', `Since ${dateShort(s, cameHome(s, f)!)}${f.window && cameHome(s, f)! >= f.window.from && s.week < f.window.until ? `, on ${DIGITAL_BUYERS[f.window.buyer]!.name}` : ''}`], isOut(f) && f.tickets > 0 && ['Tickets', num(f.tickets)],
            ]} />
          </div>
        </Section>
        {mine && isOut(f) && <Further f={f} />}
        {f.awards.length > 0 && (
          <Section title="Awards"><ul className="panel rows">{f.awards.map((a, i) => <li key={i} className="item" style={{ minHeight: 44 }}><span className={a.won ? 'warn' : 'dimmer'}><Icon name="award" size={18} /></span><span className="grow">{a.category}{a.talentId !== null && !isDoc(f) && s.talent[a.talentId] ? <span className="small dim">, {s.talent[a.talentId]!.name}</span> : null}</span><span className="small dim">{a.won ? 'Won' : 'Nominated'}, {showName(a.show)}, {yearText(a.year)}</span></li>)}</ul></Section>
        )}
        {mine && f.incidents.length > 0 && <Section title={isOut(f) ? 'The story so far' : 'During production'}><ul className="panel rows">{f.incidents.slice(-6).reverse().map((x, i) => <li key={i} className="pad" style={{ paddingBlock: 9 }}>{x.text}<span className="small dimmer"> {dateShort(s, x.week)}</span></li>)}</ul></Section>}
        {mine && f.stage === 'abandoned' && <Note>{player(s).name} gave up on this project. {filmCost(f) > 0 && `${usd(filmCost(f))} was spent on it.`}</Note>}
      </div>
    </div>
  );
}
/** What the film is remembered for. The word is on the page, and when and why is one press away. */
function Meant({ list }: { list: Distinction[] }) {
  const { s } = useGame();
  return (
    <Section title="What it is remembered for">
      <ul className="meant">{list.map((x) => <li key={x.label + x.week}><details><summary className={cx(x.past && 'dim')}>{x.label}</summary><p className="small dim">{x.why} {dateShort(s, x.week)}.</p></details></li>)}</ul>
    </Section>
  );
}
export function Scores({ f }: { f: Film }) {
  const r = f.reception!;
  return (
    <div className="scores">
      <div className="score"><b>{r.critics}<small>%</small></b><span className="strong">CriticWire</span><div className="small dim num">{num(r.reviews)} reviews</div></div>
      <div className="score"><b>{r.votes ? r.audience.toFixed(1) : <span className="dimmer">?</span>}<small>/10</small></b><span className="strong">FilmIndex</span><div className="small dim num">{r.votes ? `${num(r.votes)} votes` : 'After it opens'}</div></div>
      <div className="score"><b>{r.votes ? r.fans.toFixed(1) : <span className="dimmer">?</span>}<small>/5</small></b><span className="strong">Framebook</span><div className="small dim num">{r.votes ? `${num(r.fanVotes)} members` : 'After it opens'}</div></div>
    </div>
  );
}
/** How the cast played off each other, once the film has been seen. */
function Together({ f }: { f: Film }) {
  const { s } = useGame();
  if (!seen(s, f) || isDoc(f) || f.characters.filter((c) => c.actorId !== null && c.importance !== 'minor').length < 2) return null;
  const pairs = pairsOf(s, f);
  if (pairs && !pairs.length) return null;
  return (
    <div className="stack s8" style={{ marginTop: 14 }}>
      <h3>On screen together</h3>
      {pairs ? <ul className="stack s8">{pairs.slice(0, 5).map((p) => <li key={`${p.a}-${p.b}`} className="row between top"><span>{s.talent[p.a]?.name} and {s.talent[p.b]?.name}</span><span className={`small ${p.tone || 'dim'}`} style={{ textAlign: 'right' }}>{p.word}</span></li>)}</ul> : <p className="small dim">Not recorded for this film.</p>}
    </div>
  );
}
function Credit({ id, job, perf }: { id: number; job: string; perf?: number | undefined }) {
  const { s } = useGame();
  const t = s.talent[id]!;
  const word = perf === undefined ? null : perfWord(perf);
  return (
    <div className="item">
      <Portrait s={s} t={t} size={40} />
      <div className="grow"><TalentLink t={t} /><div className="small dim">{job}</div></div>
      {word && <span className={`tag ${word[1]}`}>{word[0]}</span>}
    </div>
  );
}
