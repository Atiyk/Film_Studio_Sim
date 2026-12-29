import { useState } from 'react';
import { ARM_COST, dismissStaff, hireStaff, openArm, severance } from '../../../engine/commands';
import { ARM_YEARLY, ROLE_IDS, ROLES } from '../../../engine/config/staff';
import { player } from '../../../engine/core';
import { candidates, capacity, inProduction, staffIn, weeklyPayroll, yearlyPayroll } from '../../../engine/systems/staff';
import type { Staff, StaffRole } from '../../../engine/types';
import { Button, Confirm, Facts, KV, Meter, Note, Section, Sheet } from '../../components/ui';
import { dateShort, plural, usd } from '../../format';
import { act, useGame } from '../../store';

export const skillWord = (x: number) => (x >= 85 ? 'Outstanding' : x >= 72 ? 'Very good' : x >= 58 ? 'Solid' : 'Promising');
export function Team() {
  const { s } = useGame();
  const [open, setOpen] = useState<StaffRole | null>(null);
  const [drop, setDrop] = useState<Staff | null>(null);
  const [now, cap] = [inProduction(s), capacity(s)];
  return (
    <div className="two">
      <div className="stack s28">
        <Section title="Staff">
          <div className="panel rows">
            {ROLE_IDS.map((r) => {
              const x = staffIn(s, r);
              return (
                <div key={r} className="item">
                  <span className="grow">
                    <span className="strong" style={{ display: 'block' }}>{x ? x.name : ROLES[r].label}</span>
                    <span className="small dim">{x ? `${ROLES[r].label}, ${skillWord(x.skill).toLowerCase()}. Since ${dateShort(s, x.hired)}` : ROLES[r].gives}</span>
                  </span>
                  {x ? <span className="row s6"><span className="num small">{usd(x.salary)} a year</span><Button small onClick={() => setDrop(x)}>Let go</Button></span> : <Button small onClick={() => setOpen(r)}>Hire</Button>}
                </div>
              );
            })}
          </div>
          <p className="small dim" style={{ marginTop: 8 }}>All optional. Every film can be made without them, and nobody is paid until you hire them.</p>
        </Section>
        <Arm />
      </div>
      <div className="stack s28">
        <Section title="Running costs"><div className="panel pad"><Facts items={[['A week', usd(weeklyPayroll(s))], ['A year', usd(yearlyPayroll(s))]]} /></div></Section>
        <Section title="Productions at once">
          <div className="panel pad stack">
            <Meter label="Between greenlight and delivery" value={now} max={Math.max(cap, now, 1)} show={`${now} of ${cap}`} tone={now > cap ? 'bad' : 'accent'} />
            {now > cap ? <Note tone="warn">{plural(now - cap, 'film')} more than the studio can look after. Every set runs a little rougher until one finishes.</Note> : <p className="small dim">Beyond this, every set runs a little rougher. A stronger commercial reputation and a production coordinator raise it.</p>}
          </div>
        </Section>
      </div>
      {open && <HireSheet role={open} onClose={() => setOpen(null)} />}
      {drop && <Confirm title={`Let ${drop.name} go?`} yes="Let them go" danger onClose={() => setDrop(null)} onYes={() => act((g) => dismissStaff(g, drop.id), `${drop.name} has left.`)}><p>Two months' pay is due today, {usd(severance(drop))}.</p></Confirm>}
    </div>
  );
}
function HireSheet({ role, onClose }: { role: StaffRole; onClose: () => void }) {
  const { s } = useGame();
  return (
    <Sheet title={`Hire a ${ROLES[role].label.toLowerCase()}`} onClose={onClose}>
      <div className="stack">
        <p>{ROLES[role].gives} The better they are, the more it helps.</p>
        <div className="panel rows">
          {candidates(s, role).map((c) => (
            <div key={c.name} className="item">
              <span className="grow"><span className="strong" style={{ display: 'block' }}>{c.name}</span><span className="small dim">{skillWord(c.skill)}, {c.skill} out of 100</span></span>
              <span className="num small">{usd(c.salary)} a year</span>
              <Button small kind="primary" onClick={() => { if (act((g) => hireStaff(g, role, c.name), `${c.name} starts today.`)) onClose(); }}>Hire</Button>
            </div>
          ))}
        </div>
        <p className="small dim">Paid every week from now on. New people look for work each quarter.</p>
      </div>
    </Sheet>
  );
}
function Arm() {
  const { s } = useGame();
  const st = player(s);
  const [ask, setAsk] = useState(false);
  const why = st.commercial < 30 ? 'Needs a commercial reputation of 30.' : st.cash < ARM_COST ? `Needs ${usd(ARM_COST)} in cash.` : undefined;
  return (
    <Section title="Distribution arm">
      <div className="panel pad stack">
        {st.distributorId !== null ? <p>Your own sales and booking team is open. It books theatres with no fees, and lets you bid on finished films from other producers.</p> : <p className="dim">A permanent sales and booking team. No booking fees, better terms from theatres, and finished films from other producers to bid on.</p>}
        <KV items={[st.distributorId === null && ['To open', usd(ARM_COST)], ['Every year', usd(ARM_YEARLY)]]} />
        {st.distributorId === null && <><div className="actions"><Button disabled={!!why} why={why} onClick={() => setAsk(true)}>Open a distribution arm</Button></div>{why && <p className="small dim">{why}</p>}</>}
      </div>
      {ask && <Confirm title="Open a distribution arm?" yes={`Pay ${usd(ARM_COST)}`} onClose={() => setAsk(false)} onYes={() => act(openArm, 'Your distribution arm is open.')}><p>It pays for itself only if you release several films a year yourself. The yearly cost continues whether or not you have a film out.</p></Confirm>}
    </Section>
  );
}
