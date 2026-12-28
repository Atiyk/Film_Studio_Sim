import { useMemo, useState } from 'react';
import { dismiss, setDelegation } from '../../../engine/commands';
import { shootWindow, talentCommitments } from '../../../engine/systems/casting';
import { missingRoles } from '../../../engine/systems/production';
import type { CastStrategy, Film, Talent } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { Negotiate } from '../../components/Negotiate';
import { Portrait } from '../../components/Portrait';
import { TalentBrowser } from '../../components/TalentBrowser';
import { Button, Check, Confirm, KV, Note, Section, Select, Sheet } from '../../components/ui';
import { dateShort, plural, usd } from '../../format';
import { href } from '../../router';
import { act, toast, useGame } from '../../store';
import { type Job, KIND_NAME, shortlist } from '../../talentTools';
import { roleLine } from './Script';

/** Shortlist first, everyone second. Picking a person opens the talks. */
export function Hire({ job, onClose }: { job: Job; onClose: () => void }) {
  const { s, v } = useGame();
  const [who, setWho] = useState<Talent | null>(null);
  const best = useMemo(() => shortlist(s, job), [s, v, job.film.id, job.role?.id, job.kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const title = job.role ? `Cast ${job.role.name}` : `Hire a ${KIND_NAME[job.kind][0].toLowerCase()}`;
  return (
    <>
      <Sheet title={title} wide onClose={onClose}>
        <div className="stack s20">
          {job.role && <p className="dim">{roleLine(job.role)}.</p>}
          {best.length > 0 && (
            <div className="stack s8">
              <h3>Recommended</h3>
              <div className="panel rows">
                {best.map(({ row, why }) => (
                  <button key={row.t.id} type="button" className="item" onClick={() => setWho(row.t)}>
                    <Portrait s={s} t={row.t} size={48} />
                    <span className="grow"><span className="strong clip" style={{ display: 'block' }}>{row.t.name}</span><span className="small dim">{why}</span></span>
                    <span style={{ textAlign: 'right' }} className="num"><span className="strong" style={{ display: 'block' }}>Fit {Math.round(row.fit!)}</span><span className="small dim">{usd(row.ask)}</span></span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {best.length === 0 && <Note tone="warn">Nobody suitable is free, willing and affordable right now. Move the shoot, change the role, or look through everyone below.</Note>}
          <div className="stack s8">
            <h3>Everyone</h3>
            <TalentBrowser kind={job.kind} job={job} onPick={(r) => setWho(r.t)} />
          </div>
        </div>
      </Sheet>
      {who && <Negotiate t={who} job={job} onClose={() => setWho(null)} onSigned={() => { toast(job.kind === 'writer' ? `${who.name} starts writing.` : `${who.name} is on board.`, 'good'); setWho(null); onClose(); }} />}
    </>
  );
}
const STRATEGY: { id: CastStrategy; label: string }[] = [{ id: 'balanced', label: 'Balanced' }, { id: 'craft', label: 'Best performances' }, { id: 'stars', label: 'Recognizable names' }, { id: 'discovery', label: 'New faces' }, { id: 'thrift', label: 'Strictly on budget' }];

export function CastTab({ f }: { f: Film }) {
  const { s } = useGame();
  const [job, setJob] = useState<Job | null>(null);
  const [drop, setDrop] = useState<{ id: number | null; t: Talent; fee: number } | null>(null);
  const open = f.stage === 'packaging' || f.stage === 'preproduction';
  const early = f.stage === 'concept' || f.stage === 'writing';
  const director = f.directorId !== null ? s.talent[f.directorId]! : null;
  const [a, b] = shootWindow(f);
  const left = f.people.director + f.people.cast - talentCommitments(f);
  const missing = missingRoles(f).length + (director ? 0 : 1);
  const seat = (key: string | number, t: Talent | null, title: string, line: string, fee: number, onCast: () => void, id: number | null, minor = false) => (
    <div key={key} className="item">
      {t ? <Portrait s={s} t={t} size={44} /> : <span className="portrait" style={{ width: 44, height: 44, display: 'grid', placeItems: 'center', background: 'var(--sunken)', color: 'var(--ink-3)' }}><Icon name="talent" /></span>}
      <div className="grow">
        <div className="strong clip">{t ? <a href={href('person', t.id)}>{t.name}</a> : title}</div>
        <div className="small dim">{t && line ? `${title}. ${line}` : t ? title : line}</div>
      </div>
      {t ? (
        <div className="row s4"><span className="num">{usd(fee)}</span>{open && <button type="button" className="iconbtn" aria-label={`Let ${t.name} go`} onClick={() => setDrop({ id, t, fee })}><Icon name="close" size={18} /></button>}</div>
      ) : open ? <Button small kind={minor ? '' : 'primary'} onClick={onCast}>{id === null ? 'Hire' : 'Cast'}</Button> : null}
    </div>
  );
  return (
    <div className="two">
      <Section title={open ? 'Director and cast' : 'Director and cast'} action={open ? <span className="small dim">Shooting {dateShort(s, a)} to {dateShort(s, b)}</span> : undefined}>
        {early && <div style={{ marginBottom: 12 }}><Note>Nobody signs on to a blank page. Casting opens when the script is finished.</Note></div>}
        <div className="panel rows">
          {seat('d', director, 'Director', director ? '' : 'Not hired', f.directorFee, () => setJob({ film: f, kind: 'director', role: null }), null)}
          {f.characters.map((c) => seat(c.id, c.actorId !== null ? s.talent[c.actorId]! : null, c.name, c.actorId === null && c.importance === 'minor' ? `${roleLine(c)}. Filled by a day player if left open` : roleLine(c), c.salary, () => setJob({ film: f, kind: 'actor', role: c }), c.id, c.importance === 'minor'))}
        </div>
      </Section>
      <div className="stack s28">
        {open && (
          <Section title="Casting team">
            <div className="panel pad stack">
              <Check label="Let my team cast this film" note="They hire a director and fill every open role within the budget below, a few talks a week. They keep the same calendars, three offers and prices as you." checked={f.delegate.casting} onChange={(casting) => act((g) => setDelegation(g, f.id, { casting }))} />
              <Select label="Brief" value={f.castStrategy} disabled={!f.delegate.casting} onChange={(strategy) => act((g) => setDelegation(g, f.id, {}, { strategy }))} options={STRATEGY} />
              {f.delegate.casting && (missing ? <p className="small dim">{plural(missing, 'job')} to fill. Advance a week and check back.</p> : <Note tone="good">Every job is filled.</Note>)}
            </div>
          </Section>
        )}
        <Section title="Fees" action={open && f.stage === 'packaging' ? <a className="link small" href={href('film', f.id, 'budget')}>Change the budget</a> : undefined}>
          <div className="panel pad stack">
            <KV items={[['Director', `${usd(f.directorFee)} of ${usd(f.people.director)}`], ['Cast', `${usd(talentCommitments(f) - f.directorFee)} of ${usd(f.people.cast)}`], ['Left for people', <span key="l" className={left < 0 ? 'bad' : ''}>{usd(left)}</span>, 'total']]} />
            {left < 0 && <p className="small dim">Over the plan. Take it from the contingency or approve a larger budget before you greenlight.</p>}
            {open && <p className="small dim">Dates are promised to everyone who signs. You can move the shoot only if they are all free.</p>}
          </div>
        </Section>
      </div>
      {job && <Hire job={job} onClose={() => setJob(null)} />}
      {drop && <Confirm title={`Let ${drop.t.name} go?`} yes="Let them go" danger onClose={() => setDrop(null)} onYes={() => act((g) => dismiss(g, f.id, drop.id), `${drop.t.name} has left the film.`)}><p>You pay {usd(drop.fee * 0.1)}, a tenth of the fee. They will not come back to this film and will remember it.</p></Confirm>}
    </div>
  );
}
