import { useState } from 'react';
import { cancelExpansion, cancelRefund, expandDepartment, shrinkDepartment } from '../../../engine/commands';
import { DEPARTMENT_IDS, DEPARTMENTS, EFFECT, LEVEL_NAMES, RESEARCH, TOP_LEVEL } from '../../../engine/config/departments';
import { player } from '../../../engine/core';
import { capacity, inProduction, lowerLevel, nextLevel, payOf, yearlyPayroll } from '../../../engine/systems/departments';
import type { DepartmentId } from '../../../engine/types';
import { Button, Confirm, Facts, KV, Meter, Note, Section } from '../../components/ui';
import { dateShort, plural, usd, weeks } from '../../format';
import { act, useGame } from '../../store';

/** What a level does, in words. Never what it might return. */
function benefit(d: DepartmentId, l: number): string {
  const p = (x: number) => `${Math.round(x * 100)}%`;
  if (l === 0) return ({ production: 'You handle problems as they come.', marketing: 'Market research comes from the trade papers: broad and often out of date.', development: 'Scripts arrive on the strength of your name.', distribution: 'You deal with distributors and theatres yourself.', international: 'Partners abroad work without help from you.', casting: 'You find people yourself.' } satisfies Record<DepartmentId, string>)[d];
  switch (d) {
    case 'production': return `Overruns ${p(EFFECT.overrun[l]!)} smaller, ${p(EFFECT.delay[l]!)} fewer delays, ${plural(EFFECT.capacity[l]!, 'more film')} at once.`;
    case 'marketing': return `Your own campaigns reach ${p(EFFECT.reach[l]!)} further. ${l === TOP_LEVEL ? 'Market research is exact and always current.' : `Market research every ${RESEARCH.refresh[l]} weeks, ${['', 'low', 'fair', 'good', 'very good'][l]} accuracy.`}`;
    case 'development': return `About ${['', '2 to 4', '5 to 8', '9 to 14', '15 to 22', '24 to 35'][l]} more scripts a year, and closer reader's reports.`;
    case 'distribution': return `${l >= 3 ? 'Your own releasing team: no booking fees, and finished films from others to bid on. ' : ''}Distributor fees about ${(EFFECT.fee[l]! * 100).toFixed(1)} points lower, more interest from buyers, and better theatre terms.`;
    case 'international': return `Your own campaigns outside North America reach ${p(EFFECT.abroad[l]!)} further.`;
    case 'casting': return `Delegated casting makes better choices${l >= 2 ? ', and shortlists look deeper' : ''}.`;
  }
}
export function Team() {
  const { s } = useGame();
  const [grow, setGrow] = useState<DepartmentId | null>(null);
  const [cut, setCut] = useState<DepartmentId | null>(null);
  const [now, cap] = [inProduction(s), capacity(s)];
  const total = yearlyPayroll(s);
  const up = grow ? nextLevel(s, grow) : null;
  const down = cut ? lowerLevel(s, cut) : null;
  return (
    <div className="stack s28">
      <div className="stack s8">
        <Facts items={[['Yearly cost', total ? usd(total) : 'None'], ['Films in production', `${now} of ${cap}`]]} />
        <p className="dim prose">Every film can be made without departments. Open one when you have the work, and the income, to keep it busy.</p>
      </div>
      <Section title="Departments">
        <div className="depts">
          {DEPARTMENT_IDS.map((d) => {
            const x = s.departments[d];
            const next = nextLevel(s, d);
            const def = DEPARTMENTS[d];
            const need = next ? next.fee + next.yearly / 4 : 0;
            const why = !next ? undefined : d === 'distribution' && next.to === 3 && player(s).commercial < 30 ? 'Needs a commercial reputation of 30.' : player(s).cash < need ? `Needs ${usd(need)} in cash.` : undefined;
            return (
              <article key={d} className="panel pad stack s12" aria-label={def.label}>
                <div className="row between base"><h3>{def.label}</h3><span className="strong">{LEVEL_NAMES[x.level]}</span></div>
                <div className="pips" role="img" aria-label={`Level ${x.level} of ${TOP_LEVEL}`}>{Array.from({ length: TOP_LEVEL }, (_, i) => <i key={i} className={i < x.level ? 'on' : x.plan && i < x.plan.to ? 'next' : undefined} />)}</div>
                <p>{benefit(d, x.level)}</p>
                {x.level > 0 && <p className="small dim num">{usd(payOf(s, d))} a year{x.pay !== null && ', at the pay agreed before departments'}</p>}
                {x.plan ? (
                  <><Note tone="good">{LEVEL_NAMES[x.plan.to]} opens {dateShort(s, x.plan.ready)}. The yearly cost changes then.</Note><div><Button small kind="quiet" onClick={() => act((g) => cancelExpansion(g, d), 'Cancelled.')}>Cancel{cancelRefund(s, d) > 0 && `, ${usd(cancelRefund(s, d))} back`}</Button></div></>
                ) : (
                  <>
                    {next && <p className="small dim"><span className="strong">{LEVEL_NAMES[next.to]}:</span> {benefit(d, next.to)}</p>}
                    <div className="actions">
                      {next && <Button small disabled={!!why} why={why} onClick={() => setGrow(d)}>{x.level ? 'Expand' : 'Open'}</Button>}
                      {x.level > 0 && <Button small kind="quiet" onClick={() => setCut(d)}>{x.level === 1 ? 'Close' : 'Shrink'}</Button>}
                    </div>
                    {why && <p className="small dim">{why}</p>}
                  </>
                )}
              </article>
            );
          })}
        </div>
      </Section>
      {now > cap && <Note tone="warn">{plural(now - cap, 'film')} more in production than the studio can look after. Every set runs a little rougher until one finishes.</Note>}
      {now <= cap && now > 0 && <div className="narrow"><Meter label="Films in production, against what the studio can look after" value={now} max={cap} show={`${now} of ${cap}`} /></div>}
      {grow && up && (
        <Confirm title={`${s.departments[grow].level ? 'Expand' : 'Open'} ${DEPARTMENTS[grow].label}?`} yes={`Pay ${usd(up.fee)}`} onClose={() => setGrow(null)} onYes={() => act((g) => expandDepartment(g, grow), `${DEPARTMENTS[grow].label} will be ${LEVEL_NAMES[up.to]} in ${weeks(up.weeks)}.`)}>
          <div className="stack"><p>{benefit(grow, up.to)}</p><KV items={[['Setup, paid today', usd(up.fee)], ['Ready in', weeks(up.weeks)], ['Yearly cost after that', usd(up.yearly)], ['Change in yearly cost', `${up.more >= 0 ? '+' : ''}${usd(up.more)}`]]} /><p className="small dim">You pay the yearly cost whether or not a film is in work.</p></div>
        </Confirm>
      )}
      {cut && down && (
        <Confirm title={`${down.to ? 'Shrink' : 'Close'} ${DEPARTMENTS[cut].label}?`} yes={down.to ? 'Shrink it' : 'Close it'} danger onClose={() => setCut(null)} onYes={() => act((g) => shrinkDepartment(g, cut), down.to ? `${DEPARTMENTS[cut].label} is now ${LEVEL_NAMES[down.to]}.` : `${DEPARTMENTS[cut].label} is closed.`)}>
          <div className="stack"><p>{benefit(cut, down.to)}</p><KV items={[down.fee > 0 && ['Notice pay, today', usd(down.fee)], ['Yearly cost after that', down.yearly ? usd(down.yearly) : 'None']]} /><p className="small dim">It takes effect today. Building it up again costs the full setup.</p></div>
        </Confirm>
      )}
    </div>
  );
}
