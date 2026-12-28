import { useState } from 'react';
import { greenlight, greenlightCost, greenlightProblems, investorTerms, setBudget, setDelegation, setInvestors, setShootDate } from '../../../engine/commands';
import { filmCost, player, spendable } from '../../../engine/core';
import { isFree, shootPeople, shootWindow, talentCommitments } from '../../../engine/systems/casting';
import { productionNeeds, recommendedBudget } from '../../../engine/systems/filmmath';
import { budgetPreview } from '../../../engine/systems/production';
import type { Budget, Film } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { Button, Check, Confirm, cx, KV, Note, Section, Slider } from '../../components/ui';
import { dateShort, pct, usd, weeks } from '../../format';
import { act, useGame } from '../../store';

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
  const total = f.budget.physical + f.budget.post;
  const set = (b: Partial<Budget>) => act((g) => setBudget(g, f.id, { ...f.budget, ...b }));
  const problems = greenlightProblems(s, f);
  const terms = investorTerms(s, f);
  const frac = f.equityFraction ?? 0;
  const cost = greenlightCost(f);
  const room = spendable(s, player(s));
  const [a, b] = shootWindow(f);
  const held = shootPeople(s, f).length;
  const min = s.week + f.plan.preWeeks;
  // Offers the first date everyone can still make, instead of leaving the player to hunt for it.
  const works = (start: number) => shootPeople(s, f).every((x) => isFree(x.t, start, start + f.plan.shootWeeks, f.id));
  const early = f.stage === 'packaging' && a < min ? Array.from({ length: 80 }, (_, i) => min + i).find(works) : undefined;
  return (
    <div className="two">
      <div className="stack s28">
        <Section title="Budget" action={<div className="row s6">{([['Lean', 0.7], ['Standard', 1], ['Generous', 1.4]] as const).map(([l, k]) => <Button key={l} small onClick={() => set(recommendedBudget(f, k))}>{l}</Button>)}</div>}>
          <div className="panel pad stack">
            <Slider label="Shoot: crew, sets, locations, effects" log value={f.budget.physical} min={50_000} max={Math.max(need.physical * 3, f.budget.physical)} onChange={(physical) => set({ physical })} show={usd} note={`${grade(p.physical)} for this script. A production like this usually costs ${usd(need.physical)}.`} />
            <Slider label="Post: edit, sound, effects" log value={f.budget.post} min={20_000} max={Math.max(need.post * 3, f.budget.post)} onChange={(post) => set({ post })} show={usd} note={`${grade(p.post)}. Typical is ${usd(need.post)}.`} />
            <Slider label="Contingency" value={Math.min(0.3, f.budget.contingency / total)} min={0} max={0.3} step={0.01} onChange={(x) => set({ contingency: total * x })} show={(x) => `${usd(total * x)} (${pct(x)})`} note="Set aside for overruns. What you do not use stays with you." />
            <p className="small dim">Extra money buys less and less. Past a comfortable level, the script and the people decide the film.</p>
          </div>
        </Section>
        <Section title="Shoot dates">
          <div className="panel pad stack">
            <Slider label="Cameras roll" value={Math.max(min, a)} min={min} max={min + 78} onChange={(x) => { if (x !== f.plan.start) act((g) => setShootDate(g, f.id, x)); }} show={(x) => dateShort(s, x)} note={held ? `${held} ${held === 1 ? 'person has' : 'people have'} promised these dates. A new date has to suit them all.` : undefined} />
            {a < min && f.stage === 'packaging' && <Note tone="warn">The planned start, {dateShort(s, a)}, is too soon. {early !== undefined ? <button type="button" className="link" onClick={() => act((g) => setShootDate(g, f.id, early))}>Move it to {dateShort(s, early)}</button> : 'Somebody will have to be replaced to make any later date work.'}</Note>}
            <KV items={[['Preparation', weeks(f.plan.preWeeks)], ['Photography', `${weeks(f.plan.shootWeeks)}, to ${dateShort(s, b)}`], ['Edit', weeks(f.plan.postWeeks)], ['Finished about', dateShort(s, Math.max(a, min) + f.plan.shootWeeks + f.plan.postWeeks)]]} />
          </div>
        </Section>
      </div>
      <div className="stack s28">
        <Section title="Investors">
          <div className="panel pad stack">
            {f.stage === 'packaging' ? (
              <>
                <Slider label="Share of the cost they cover" value={frac} min={0} max={Math.floor(terms.maxShare * 100) / 100} step={0.01} onChange={(x) => act((g) => setInvestors(g, f.id, x))} show={pct} />
                <p className="small dim">{frac > 0 ? `They put in ${usd(cost * frac)} and take ${pct(f.equity.share, 1)} of everything the film earns you, for good.` : `They would cover up to ${pct(terms.maxShare)} and want about ${terms.premium.toFixed(2)} times that share of the income.`}</p>
              </>
            ) : <p className="dim">Investors read finished scripts. Come back when there is one.</p>}
          </div>
        </Section>
        <Section title="The package">
          <div className="panel pad stack">
            <KV items={[['Shoot', usd(f.budget.physical)], ['Post', usd(f.budget.post)], ['Contingency', usd(f.budget.contingency)], ['Director and cast', usd(talentCommitments(f))], ['To commit', usd(cost), 'total'], frac > 0 && ['Investors', `-${usd(cost * frac)}`], frac > 0 && ['From you', usd(cost * (1 - frac)), 'total'], ['You can reach', <span key="r" className={cx(cost * (1 - frac) > room && 'bad')}>{usd(room)}</span>]]} />
            {filmCost(f) > 0 && <p className="small dim">{usd(filmCost(f))} already spent on the script and rights.</p>}
            {f.stage === 'packaging' && problems.length > 0 && <ul className="stack s4">{problems.map((x) => <li key={x} className="row s6 top"><span className="warn" style={{ paddingTop: 2 }}><Icon name="alert" size={16} /></span>{x}</li>)}</ul>}
            {f.stage === 'packaging' ? <Button kind="primary" full disabled={problems.length > 0} why={problems[0]} onClick={() => setSure(true)}>Greenlight</Button> : <p className="small dim">You can greenlight once there is a script, a director and a cast.</p>}
          </div>
        </Section>
      </div>
      {sure && <Confirm title={`Greenlight ${f.title}?`} yes="Greenlight" onClose={() => setSure(false)} onYes={() => act((g) => greenlight(g, f.id), `${f.title} is a go.`)}><p>You are committing {usd(cost * (1 - frac))}{frac > 0 && ` of your own money and ${usd(cost * frac)} from investors`}. It is paid out week by week. Marketing comes on top if you release the film yourself.</p><p className="dim">Stopping later loses whatever has been spent and hurts your name with everyone involved.</p></Confirm>}
    </div>
  );
}
function Making({ f }: { f: Film }) {
  const { s } = useGame();
  const [a] = shootWindow(f);
  const [when, setWhen] = useState<number | null>(null);
  const making = ['preproduction', 'shooting', 'post'].includes(f.stage);
  const c = f.costs;
  const plan = f.budget.physical + f.budget.post + talentCommitments(f);
  const spent = c.physical + c.post + c.talent + c.overrun;
  const line = (label: string, x: number, of: number): [string, string] => [label, of ? `${usd(x)} of ${usd(of)}` : usd(x)];
  return (
    <div className="two">
      <div className="stack s28">
        <Section title="On the production">
          <div className="panel rows">
            {[...f.incidents].reverse().map((x, i) => <div key={i} className="item"><span className={x.good ? 'good' : 'warn'}><Icon name={x.good ? 'check' : 'alert'} size={18} /></span><span className="grow">{x.text}<span className="small dimmer"> {dateShort(s, x.week)}</span></span></div>)}
            {!f.incidents.length && <p className="pad dim">{making ? 'Nothing to report. Quiet is good.' : 'An uneventful production.'}</p>}
          </div>
        </Section>
        {f.stage === 'preproduction' && (
          <Section title="Move the shoot">
            <div className="panel pad stack">
              <Slider label="Cameras roll" value={when ?? a} min={s.week + 1} max={s.week + 60} onChange={setWhen} show={(x) => dateShort(s, x)} />
              <div className="actions"><Button disabled={when === null || when === a} why="Pick a different week" onClick={() => { if (when !== null && act((g) => setShootDate(g, f.id, when), `Shooting starts ${dateShort(s, when)}.`)) setWhen(null); }}>Change the date</Button></div>
              <p className="small dim">Everyone who has signed must be free on the new dates.</p>
            </div>
          </Section>
        )}
      </div>
      <div className="stack s28">
        <Section title="Costs">
          <div className="panel pad stack">
            <KV items={[c.rights > 0 && ['Rights', usd(c.rights)], ['Script', usd(c.development)], line('Director and cast', c.talent, making ? Math.max(f.castPromise, talentCommitments(f)) : 0), line('Shoot', c.physical, making ? f.budget.physical : 0), line('Post', c.post, making ? f.budget.post : 0), ['Overruns', usd(c.overrun)], c.marketing > 0 && ['Marketing and release', usd(c.marketing)], ['Spent so far', usd(filmCost(f)), 'total'], making && ['Still to pay', usd(Math.max(0, plan - spent))], f.equity.amount > 0 && ['Put in by investors', usd(f.equity.amount)]]} />
            {f.delays > 0 && <p className="small warn">{weeks(f.delays)} behind the original schedule.</p>}
          </div>
        </Section>
        {making && (
          <Section title="Producer">
            <div className="panel pad"><Check label="Let my producer handle problems" note="Disputes, injuries, overruns and test screenings on this film are settled without asking you." checked={f.delegate.production} onChange={(production) => act((g) => setDelegation(g, f.id, { production }))} /></div>
          </Section>
        )}
      </div>
    </div>
  );
}
