import { useMemo, useState } from 'react';
import { callPromised, dismiss, promisedTo } from '../../../engine/commands';
import { shootWindow, talentCommitments } from '../../../engine/systems/casting';
import { HEARTS, heartOf } from '../../../engine/systems/weights';
import { fitLabel } from '../../../engine/insight/fit';
import { partContext, returning } from '../../../engine/insight/lineage';
import type { Character, Film, Talent } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { Negotiate } from '../../components/Negotiate';
import { Portrait } from '../../components/Portrait';
import { TalentBrowser } from '../../components/TalentBrowser';
import { Button, Confirm, KV, Note, Section, Sheet } from '../../components/ui';
import { dateShort, usd } from '../../format';
import { TalentLink } from '../../lib';
import { href } from '../../router';
import { doneHiring, holdHiring, resumeHiring } from '../../hiring';
import { act, toast, useGame } from '../../store';
import { type Job, ensemble, fitParts, planFor, KIND_NAME, type Lens, lensesFor, type Row, through } from '../../talentTools';
import { roleLine } from './Script';

/** Shortlist first, everyone second. Picking a person opens the talks. */
export function Hire({ job, onClose: close }: { job: Job; onClose: () => void }) {
  const { s, v } = useGame();
  const [was] = useState(() => { const h = resumeHiring(job.film, job.kind === 'writer'); doneHiring(); return h && h.kind === job.kind && h.roleId === (job.role?.id ?? null) ? h : null; });
  const [who, setWho] = useState<Talent | null>(was?.who != null ? (s.talent[was.who] ?? null) : null);
  const [lens, setLens] = useState<Lens>(was?.lens ?? 'all');
  const onClose = () => { doneHiring(); close(); };
  const keep = (id: number | null) => holdHiring({ filmId: job.film.id, kind: job.kind, roleId: job.role?.id ?? null, lens, who: id });
  const best = useMemo(() => through(s, job, lens), [s, v, lens, job.film.id, job.role?.id, job.kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const title = job.role ? `Cast ${job.role.name}` : `Hire a ${KIND_NAME[job.kind][0].toLowerCase()}`;
  return (
    <>
      <Sheet title={title} wide hidden={who !== null} onClose={onClose}>
        <div className="stack s20">
          {job.role && <p className="dim">{roleLine(job.role)}.</p>}
          {job.role && <Heritage f={job.film} c={job.role} />}
          <div className="stack s8">
            <h3>{lens === 'all' ? 'First ideas' : 'From everyone'}</h3>
            {lens === 'all' && <p className="small dim">A few people your studio already knows of. Nobody has gone through the whole list, so look there too.</p>}
            <div className="chips" role="group" aria-label="Look for">{lensesFor(job).map((l) => <button key={l.id} type="button" className="chip" aria-pressed={lens === l.id} onClick={() => setLens(l.id)}>{l.label}</button>)}</div>
            {best.length > 0 && (
              <div className="panel rows" data-tour="pick">
                {best.map(({ row, why }) => (
                  <button key={row.t.id} type="button" className="item" onClick={() => setWho(row.t)}>
                    <Portrait s={s} t={row.t} size={48} />
                    <span className="grow"><span className="strong clip" style={{ display: 'block' }}>{row.t.name}</span><span className="small dim">{(job.role && returning(s, job.film, job.role, row.t)) ?? why}</span><Why row={row} job={job} /><Fits row={row} job={job} /></span>
                    <span style={{ textAlign: 'right' }} className="num"><span className="strong" style={{ display: 'block' }}>{fitLabel(row.fit)}</span><span className="small dim">{usd(row.ask)}</span></span>
                  </button>
                ))}
              </div>
            )}
            {best.length === 0 && <Note tone="warn">{lens === 'all' ? 'Nobody suitable is free, willing and affordable right now. Move the shoot, change the role, or look through everyone below.' : 'Nobody fits that and is free and willing right now.'}</Note>}
          </div>
          <div className="stack s8" data-tour={best.length ? undefined : 'everyone'}>
            <h3>Everyone</h3>
            <TalentBrowser kind={job.kind} job={job} onPick={(r) => setWho(r.t)} />
          </div>
        </div>
      </Sheet>
      {who && <Negotiate back t={who} job={job} onProfile={() => keep(who.id)} onClose={() => setWho(null)} onSigned={() => { toast(job.kind === 'writer' ? `${who.name} starts writing.` : `${who.name} is on board.`, 'good'); setWho(null); onClose(); }} />}
    </>
  );
}
/** Who has played this character before. Only for parts with a past. */
function Heritage({ f, c }: { f: Film; c: Character }) {
  const { s } = useGame();
  const x = partContext(s, f, c);
  if (!x) return null;
  return (
    <div className="panel pad stack s8">
      <div className="row s6 wrap"><span className="strong">{x.o.name}</span><span className="tag">{x.word}</span>{f.crossId !== null && <span className="small dim">From {x.from}</span>}</div>
      {x.faces.length > 0 ? <ul className="stack s4 small">{x.faces.map((p) => <li key={p.who.id}><TalentLink t={p.who} /> <span className="dim">{p.films === 0 ? 'in the part before records began' : p.films === 1 ? 'one film' : `${p.films} films`}{p.who.retired !== null && ', retired'}{x.known?.id === p.who.id && x.faces.length > 1 && ', the one audiences think of'}</span></li>)}</ul> : <p className="small dim">Nobody has played this part on screen.</p>}
    </div>
  );
}
/** What lifts them for this job and what holds them back. */
export function Why({ row, job }: { row: Row; job: Job }) {
  const { s } = useGame();
  const list = fitParts(s, row.t, job);
  return list.length ? <span className="why small">{list.map((x) => <span key={x.text} className={x.good ? 'good' : 'warn'}><Icon name={x.good ? 'up' : 'down'} size={13} />{x.text}</span>)}</span> : null;
}
/** Says plainly whether a suggestion fits the plan, the dates and their wishes. A good name is not the same as an affordable one. */
function Fits({ row, job }: { row: Row; job: Job }) {
  const { s } = useGame();
  const over = row.ask - planFor(job);
  const flags: [string, string][] = [
    ...(!row.free ? [[`Busy until ${dateShort(s, row.freeFrom)}`, 'warn'] as [string, string]] : []),
    ...(row.willing === false ? [['Not interested', 'warn'] as [string, string]] : []),
    over > 0 ? [`${usd(over)} over what is left for this`, 'warn'] : ['Inside the budget', 'good'],
  ];
  return <span className="row s6 wrap" style={{ marginTop: 3 }}>{flags.map(([t, tone]) => <span key={t} className={`tag ${tone}`}>{t}</span>)}</span>;
}
export function CastTab({ f }: { f: Film }) {
  const { s } = useGame();
  const [job, setJob] = useState<Job | null>(() => { const h = resumeHiring(f, false); const role = h?.roleId != null ? (f.characters.find((c) => c.id === h.roleId) ?? null) : null; return h && (h.kind === 'director' || role) && (f.stage === 'packaging' || f.stage === 'preproduction') ? { film: f, kind: h.kind, role } : null; });
  const [drop, setDrop] = useState<{ id: number | null; t: Talent; fee: number } | null>(null);
  const open = f.stage === 'packaging' || f.stage === 'preproduction';
  const early = f.stage === 'concept' || f.stage === 'writing';
  const director = f.directorId !== null ? s.talent[f.directorId]! : null;
  const [a, b] = shootWindow(f);
  const left = f.people.director + f.people.cast - talentCommitments(f);
  const promised = promisedTo(s, f);
  const heart = heartOf(f);
  // Returning parts say so, with who is known for them.
  const past = (c: Character) => { const x = partContext(s, f, c); if (!x) return ''; const own = c.actorId !== null ? returning(s, f, c, s.talent[c.actorId]!) : null; return `. ${x.word}${own ? `. ${own}` : x.faces[0] ? `, last played by ${x.faces[0].who.name}` : ''}`; };
  const seat = (key: string | number, t: Talent | null, title: string, line: string, fee: number, onCast: () => void, id: number | null, minor = false) => (
    <div key={key} className="item">
      {t ? <Portrait s={s} t={t} size={44} /> : <span className="portrait" style={{ width: 44, height: 44, display: 'grid', placeItems: 'center', background: 'var(--sunken)', color: 'var(--ink-3)' }}><Icon name="talent" /></span>}
      <div className="grow">
        <div className="strong clip">{t ? <a href={href('person', t.id)}>{t.name}</a> : title}</div>
        <div className="small dim">{t && line ? `${title}. ${line}` : t ? title : line}</div>
      </div>
      {t ? (
        <div className="row s4"><span className="num">{usd(fee)}</span>{open && <button type="button" className="iconbtn" aria-label={`Let ${t.name} go`} onClick={() => setDrop({ id, t, fee })}><Icon name="close" size={18} /></button>}</div>
      ) : open ? <Button small tour={id === null ? 'director' : minor ? undefined : 'role'} onClick={onCast}>{id === null ? 'Hire' : 'Cast'}</Button> : null}
    </div>
  );
  return (
    <div className="two">
      <Section title="Director and cast" action={open ? <span className="small dim">Shooting {dateShort(s, a)} to {dateShort(s, b)}</span> : undefined}>
        {early && <div style={{ marginBottom: 12 }}><Note>Nobody signs on to a blank page. Casting opens when the script is finished.</Note></div>}
        {promised.length > 0 && (
          <div className="panel rows" style={{ marginBottom: 12 }}>
            {promised.map((p) => (
              <div key={p.t.id} className="item">
                <Portrait s={s} t={p.t} size={44} />
                <div className="grow"><div className="strong clip">{p.t.name}</div><div className="small dim">Signed for this series. {p.characterId === null ? 'Directs' : `Plays ${p.part}`} for {usd(p.fee)}, as agreed.</div>{p.problem && <div className="small warn">{p.problem}</div>}</div>
                {!p.problem && <Button small kind="primary" onClick={() => act((g) => callPromised(g, f.id, p.t.id), `${p.t.name} is on board.`)}>Bring back</Button>}
              </div>
            ))}
          </div>
        )}
        {f.characters.length > 1 && <p className="small" style={{ marginBottom: 10 }}><span className="strong">{HEARTS[heart].label}.</span> <span className="dim">{HEARTS[heart].note}</span></p>}
        <div className="panel rows">
          {seat('d', director, 'Director', director ? '' : 'Not hired', f.directorFee, () => setJob({ film: f, kind: 'director', role: null }), null)}
          {f.characters.map((c) => seat(c.id, c.actorId !== null ? s.talent[c.actorId]! : null, c.name, c.actorId === null && c.importance === 'minor' ? `${roleLine(c)}. Filled by a day player if left open` : `${roleLine(c)}${past(c)}`, c.salary, () => setJob({ film: f, kind: 'actor', role: c }), c.id, c.importance === 'minor'))}
        </div>
      </Section>
      <div className="stack s28">
        <Ensemble f={f} />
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

/** The cast as a group. What a pairing did before is a record, and what it will do in this film is not known until it is made. */
function Ensemble({ f }: { f: Film }) {
  const { s } = useGame();
  if (!f.characters.some((c) => c.actorId !== null)) return null;
  const { pairs, notes } = ensemble(s, f);
  const who = (id: number | null, name: string) => (id === null ? name : s.talent[id]!.name);
  return (
    <Section title="The ensemble">
      <div className="panel pad stack">
        {notes.map((x) => <p key={x}>{x}</p>)}
        {pairs.length > 0 && <ul className="stack s8">{pairs.map((p) => <li key={`${p.a.id}-${p.b.id}`} className="row between top"><span><span style={{ display: 'block' }}>{who(p.a.actorId, p.a.name)} and {who(p.b.actorId, p.b.name)}</span><span className="small dim">{p.label}</span></span><span className={`small ${p.tone}`} style={{ textAlign: 'right', maxWidth: '55%' }}>{p.word}</span></li>)}</ul>}
      </div>
    </Section>
  );
}
