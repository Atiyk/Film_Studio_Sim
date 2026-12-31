import { useState } from 'react';
import { screeningCost } from '../../../engine/systems/screening';
import { bookTest, greenlight, greenlightCost, greenlightProblems, investorCash, investorTerms, MAX_BUDGET, overBudget, raiseBudget, setBudget, setBudgetTotal, setInvestors, setShootDate } from '../../../engine/commands';
import { activeFilms, filmCost, player, spendable, sum } from '../../../engine/core';
import { budgetNote } from '../../../engine/insight/script';
import { allocate, BUDGET_KEYS, BUDGET_LABEL, type BudgetKey, type BudgetPreset, budgetTotal, exposure, fullBudget, MIN_BUDGET, PRESETS, usualBudget } from '../../../engine/systems/budget';
import { isFree, shootPeople, shootWindow, talentCommitments } from '../../../engine/systems/casting';
import { productionNeeds } from '../../../engine/systems/filmmath';
import { budgetPreview } from '../../../engine/systems/production';
import type { Film } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { Button, Confirm, cx, Fold, KV, Meter, MoneyInput, Note, Section, Slider } from '../../components/ui';
import { dateShort, exact, pct, usd, weeks } from '../../format';
import { act, useGame } from '../../store';
import { Moments } from './Campaign';
import { Notes } from './Notes';

const grade = (x: number) => (x >= 84 ? 'Lavish' : x >= 74 ? 'Comfortable' : x >= 62 ? 'Enough' : x >= 45 ? 'Tight' : 'Threadbare');
export function BudgetTab({ f }: { f: Film }) {
  const planning = ['concept', 'writing', 'packaging'].includes(f.stage);
  return planning ? <Plan f={f} /> : <Making f={f} />;
}
function Plan({ f }: { f: Film }) {
  const { s } = useGame();
  const [sure, setSure] = useState(false);
  const need = productionNeeds(f);
  const p = budgetPreview(f);
  const b = fullBudget(f);
  const total = budgetTotal(f);
  const problems = greenlightProblems(s, f);
  const style = (Object.keys(PRESETS) as BudgetPreset[]).find((k) => { const x = allocate(total, f, k); return BUDGET_KEYS.every((y) => Math.abs(x[y] - b[y]) <= Math.max(2, total * 0.002)); });
  const terms = investorTerms(s, f);
  const frac = f.equityFraction ?? 0;
  const cost = greenlightCost(f);
  const theirs = investorCash(f);
  const over = overBudget(f);
  const room = spendable(s, player(s));
  const [a, z] = shootWindow(f);
  const held = shootPeople(s, f).length;
  const min = s.week + f.plan.preWeeks;
  // Offers the first date everyone can still make, instead of leaving the player to hunt for it.
  const works = (start: number) => shootPeople(s, f).every((x) => isFree(x.t, start, start + f.plan.shootWeeks, f.id));
  const early = f.stage === 'packaging' && a < min ? Array.from({ length: 80 }, (_, i) => min + i).find(works) : undefined;
  const hints: Record<BudgetKey, string> = {
    development: f.costs.development ? `${usd(f.costs.development)} spent` : 'Writer and revisions',
    director: f.directorFee ? `${usd(f.directorFee)} signed` : 'Nobody signed yet',
    cast: talentCommitments(f) - f.directorFee > 0 ? `${usd(talentCommitments(f) - f.directorFee)} signed` : 'Nobody signed yet',
    physical: `${grade(p.physical)}. Usually ${usd(need.physical)}`,
    post: `${grade(p.post)}. Usually ${usd(need.post)}`,
    contingency: `${pct(b.contingency / Math.max(1, total))} of the total`,
  };
  return (
    <div className="two">
      <div className="stack s28">
        <Section title="Budget">
          <div className="panel pad stack">
            <MoneyInput label="Approved budget" value={total} min={MIN_BUDGET} max={MAX_BUDGET} onChange={(x) => act((g) => setBudgetTotal(g, f.id, x))} hint={`Type an exact figure. Films like this usually cost about ${usd(usualBudget(s, f))}. Marketing is separate.`} />
            <div className="stack s8" role="group" aria-label="How to spend it">
              <span className="flabel">How to spend it</span>
              <div className="styles">{(Object.keys(PRESETS) as BudgetPreset[]).map((k) => {
                const x = allocate(total, f, k);
                return <button key={k} type="button" className="pick" aria-pressed={k === style} onClick={() => act((g) => setBudgetTotal(g, f.id, total, k))}><span className="strong">{PRESETS[k].label}</span><span className="small dim">{PRESETS[k].note}</span><span className="small num">{usd(x.director + x.cast)} for people, {usd(x.physical + x.post)} on the screen, {usd(x.contingency)} in reserve</span></button>;
              })}</div>
              {!style && <p className="small dim">You have divided this one yourself.</p>}
            </div>
            <Fold title="Adjust the amounts" note={`${usd(b.director + b.cast)} for people, ${usd(b.physical + b.post)} on the screen, ${usd(b.contingency)} in reserve`}>
              <div className="partgrid">
                {BUDGET_KEYS.map((k) => <MoneyInput key={k} label={BUDGET_LABEL[k]} value={b[k]} onChange={(x) => act((g) => setBudget(g, f.id, { ...fullBudget(f), [k]: x }))} hint={hints[k]} />)}
              </div>
            </Fold>
            <Notes list={[budgetNote(f, total)]} after={<p className="small dim">Changing a part changes the approved total. Whatever is left in the contingency stays with you. Once cameras are ready, only you can approve more.</p>} />
          </div>
        </Section>
        <Section title="Shoot dates">
          <div className="panel pad stack" data-tour="dates">
            <Slider label="Cameras roll" value={Math.max(min, a)} min={min} max={min + 78} onChange={(x) => { if (x !== f.plan.start) act((g) => setShootDate(g, f.id, x)); }} show={(x) => dateShort(s, x)} note={held ? `${held} ${held === 1 ? 'person has' : 'people have'} promised these dates. A new date has to suit them all.` : undefined} />
            {a < min && f.stage === 'packaging' && <Note tone="warn">The planned start, {dateShort(s, a)}, is too soon. {early !== undefined ? <button type="button" className="link" onClick={() => act((g) => setShootDate(g, f.id, early))}>Move it to {dateShort(s, early)}</button> : 'Somebody will have to be replaced to make any later date work.'}</Note>}
            <KV items={[['Preparation', weeks(f.plan.preWeeks)], ['Photography', `${weeks(f.plan.shootWeeks)}, to ${dateShort(s, z)}`], ['Edit', weeks(f.plan.postWeeks)], ['Finished about', dateShort(s, Math.max(a, min) + f.plan.shootWeeks + f.plan.postWeeks)]]} />
          </div>
        </Section>
      </div>
      <div className="stack s28">
        <Section title="Investors">
          <div className="panel pad stack" data-tour="investors">
            {f.stage === 'packaging' ? (
              <>
                <Slider label="Share of the cost they cover, before contingency" value={frac} min={0} max={Math.floor(terms.maxShare * 100) / 100} step={0.01} onChange={(x) => act((g) => setInvestors(g, f.id, x))} show={pct} />
                <p className="small dim">{frac > 0 ? `They put in ${usd(theirs)} and take ${pct(f.equity.share, 1)} of everything the film earns you, for good.` : `They would cover up to ${pct(terms.maxShare)} and want about ${terms.premium.toFixed(2)} times that share of the income.`}</p>
              </>
            ) : <p className="dim">Investors read finished scripts. Come back when there is one.</p>}
          </div>
        </Section>
        <Section title="The package">
          <div className="panel pad stack">
            <KV items={[
              ['Script so far', usd(f.costs.development)], ['Director and cast', usd(talentCommitments(f))], ['Production', usd(f.budget.physical)], ['Post-production', usd(f.budget.post)], ['Contingency', usd(f.budget.contingency)],
              ['The film as planned', usd(f.costs.development + cost), 'total'], ['Approved', usd(total)], [over > 0 ? 'Over the approved budget' : 'Not yet allotted', <span key="o" className={over > 0 ? 'bad' : ''}>{usd(over > 0 ? over : total - f.costs.development - cost)}</span>],
            ]} />
            <KV items={[['To commit at greenlight', usd(cost), 'total'], frac > 0 && ['Investors', `-${usd(theirs)}`], frac > 0 && ['From you', usd(cost - theirs), 'total'], ['You can reach', <span key="r" className={cx(cost - theirs > room && 'bad')}>{usd(room)}</span>]]} />
            {over > 0 && <Button small tour="raise" onClick={() => act((g) => setBudget(g, f.id, { ...fullBudget(f), director: Math.max(f.people.director, f.directorFee), cast: Math.max(f.people.cast, talentCommitments(f) - f.directorFee), development: Math.max(f.people.development, f.costs.development) }), 'The approved budget now covers everyone who has signed.')}>Raise the budget to cover it</Button>}
            {f.stage === 'packaging' && problems.length > 0 && <ul className="stack s4">{problems.map((x) => <li key={x} className="row s6 top"><span className="warn" style={{ paddingTop: 2 }}><Icon name="alert" size={16} /></span>{x}</li>)}</ul>}
            {f.stage === 'packaging' ? <Button full disabled={problems.length > 0} why={problems[0]} tour="greenlight" onClick={() => setSure(true)}>Greenlight</Button> : <p className="small dim">You can greenlight once there is a script, a director and a cast.</p>}
          </div>
        </Section>
      </div>
      {sure && <Confirm title={`Greenlight ${f.title}?`} yes="Greenlight" tour="sure" onClose={() => setSure(false)} onYes={() => act((g) => greenlight(g, f.id), `${f.title} is a go.`)}><p>You are committing {exact(cost - theirs)}{frac > 0 && ` of your own money and ${exact(theirs)} from investors`}. It is paid out week by week. Marketing comes on top if you release the film yourself.</p>{(cost - theirs > room * 0.25 || total >= 100e6) && <Stakes f={f} own={cost - theirs} room={room} />}<p className="dim">Stopping later loses whatever has been spent and hurts your name with everyone involved.</p></Confirm>}
    </div>
  );
}
/** What a big commitment means today, from what is already signed and public. It says nothing about what the film will take. */
function Stakes({ f, own, room }: { f: Film; own: number; room: number }) {
  const { s } = useGame();
  const others = activeFilms(s).filter((x) => x.studioId === s.playerId && x.id !== f.id && ['preproduction', 'shooting', 'post'].includes(x.stage));
  const left = sum(others.map((x) => Math.max(0, exposure(x).committed)));
  const fr = f.franchiseId !== null ? s.franchises[f.franchiseId] : null;
  return (
    <Note tone="warn">This is {pct(own / Math.max(1, room))} of what you can reach{left > 0 && `, with ${usd(left)} still to pay on ${others.length === 1 ? 'another film' : `${others.length} other films`}`}. If nobody comes, it is gone. It will be ready about {dateShort(s, shootWindow(f)[1] + f.plan.postWeeks)}, and {fr ? `people may care more or less about ${fr.name} by then` : 'what people want may have changed by then'}.</Note>
  );
}
const FIX = { keep: 'You left the film as it was.', recut: 'It went back to the edit.', reshoot: 'New scenes were shot.' } as const;
/** A private screening. It says what one audience made of one cut, and nothing about money. */
function Test({ f }: { f: Film }) {
  const { s } = useGame();
  const t = f.test;
  return (
    <Section title="Test screening">
      <div className="panel pad stack" data-tour="test">
        {!t ? (
          <>
            <p>Show a cut to an invited audience while it can still change. They say what works and what does not. Nobody outside hears about it.</p>
            <div><Button onClick={() => act((g) => bookTest(g, f.id), f.stage === 'shooting' ? 'Booked for the first cut.' : 'The screening is booked.')}>Book one, {usd(screeningCost(f))}</Button></div>
            <p className="small dim">Optional, and a room of strangers can be wrong.</p>
          </>
        ) : t.state !== 'done' && !t.notes.length ? <p>{f.stage === 'shooting' ? 'Booked. It happens once there is a cut to show.' : `Booked. The results come in ${dateShort(s, t.ready)}.`}</p> : (
          <>
            <ul className="stack s4">{t.notes.map((n) => <li key={n.text} className="row s6 top"><span className={n.good ? 'good' : 'warn'} style={{ paddingTop: 2 }}><Icon name={n.good ? 'check' : 'alert'} size={16} /></span><span>{n.text}</span></li>)}</ul>
            {t.fix ? <p className="small dim">{FIX[t.fix]}</p> : s.decisions.some((d) => d.kind === 'test' && d.filmId === f.id) && <p className="small dim">Your answer is waiting under decisions.</p>}
          </>
        )}
      </div>
    </Section>
  );
}
function Making({ f }: { f: Film }) {
  const { s } = useGame();
  const [a] = shootWindow(f);
  const [when, setWhen] = useState<number | null>(null);
  const [more, setMore] = useState(0);
  const making = ['preproduction', 'shooting', 'post'].includes(f.stage);
  const c = f.costs;
  const x = exposure(f);
  const line = (label: string, spent: number, of: number): [string, string] => [label, of ? `${usd(spent)} of ${usd(of)}` : usd(spent)];
  return (
    <div className="two">
      <div className="stack s28">
        <Section title="On the production">
          <div className="panel rows">
            {[...f.incidents].reverse().map((y, i) => <div key={i} className="item"><span className={y.good ? 'good' : 'warn'}><Icon name={y.good ? 'check' : 'alert'} size={18} /></span><span className="grow">{y.text}<span className="small dimmer"> {dateShort(s, y.week)}</span></span></div>)}
            {!f.incidents.length && <p className="pad dim">{making ? 'Nothing to report. Quiet is good.' : 'An uneventful production.'}</p>}
          </div>
        </Section>
        {f.stage === 'preproduction' && (
          <Section title="Move the shoot">
            <div className="panel pad stack">
              <Slider label="Cameras roll" value={when ?? a} min={s.week + 1} max={s.week + 60} onChange={setWhen} show={(y) => dateShort(s, y)} />
              <div className="actions"><Button disabled={when === null || when === a} why="Pick a different week" onClick={() => { if (when !== null && act((g) => setShootDate(g, f.id, when), `Shooting starts ${dateShort(s, when)}.`)) setWhen(null); }}>Change the date</Button></div>
              <p className="small dim">Everyone who has signed must be free on the new dates.</p>
            </div>
          </Section>
        )}
        {(f.test || f.stage === 'shooting' || f.stage === 'post') && <Test f={f} />}
        {making && <Moments f={f} />}
      </div>
      <div className="stack s28">
        {making && x.authorized !== null && (
          <Section title="Against the approved budget">
            <div className="panel pad stack">
              <Meter label="Spent and committed" value={x.projected} max={Math.max(x.authorized, x.projected)} show={`${usd(x.projected)} of ${usd(x.authorized)}`} tone={x.projected > x.authorized ? 'bad' : 'accent'} />
              <KV items={[['Spent', usd(x.spent)], ['Committed, not yet paid', usd(x.committed)], ['Still free', usd(x.room), 'total']]} />
              <p className="small dim">Trouble on set is paid from what is still free. Past that, something is cut from the film unless you approve more.</p>
              <MoneyInput label="Approve more" value={more} onChange={setMore} />
              <div><Button small disabled={more <= 0} why="Enter an amount" onClick={() => { if (act((g) => raiseBudget(g, f.id, more), `${usd(more)} added to the contingency.`)) setMore(0); }}>Add to the contingency</Button></div>
            </div>
          </Section>
        )}
        <Section title="Costs">
          <div className="panel pad stack">
            <KV items={[c.rights > 0 && ['Rights', usd(c.rights)], ['Script', usd(c.development)], line('Director and cast', c.talent, making ? Math.max(f.castPromise, talentCommitments(f)) : 0), line('Production', c.physical, making ? f.budget.physical : 0), line('Post-production', c.post, making ? f.budget.post : 0), ['Overruns', usd(c.overrun)], c.marketing > 0 && ['Marketing and release', usd(c.marketing)], ['Spent so far', usd(filmCost(f)), 'total'], f.equity.amount > 0 && ['Put in by investors', usd(f.equity.amount)]]} />
            {f.delays > 0 && <p className="small warn">{weeks(f.delays)} behind the original schedule.</p>}
          </div>
        </Section>
      </div>
    </div>
  );
}
