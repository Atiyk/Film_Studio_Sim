import { type ReactNode, useMemo, useState } from 'react';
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
import { Button, Confirm, cx, KV, Note, Section, Sheet } from '../../components/ui';
import { dateShort, usd } from '../../format';
import { TalentLink } from '../../lib';
import { href } from '../../router';
import { doneHiring, holdHiring, resumeHiring } from '../../hiring';
import { act, toast, useGame } from '../../store';
import { DESK, useWide } from '../../wide';
import { type Job, ensemble, fitParts, planFor, KIND_NAME, type Lens, lensesFor, type Row, through } from '../../talentTools';
import { roleLine } from './Script';

/** One hire under way: how the list is being looked through, and who is being talked to. */
function useHire(job: Job, onDone: () => void) {
  const { s, v } = useGame();
  const [was] = useState(() => { const h = resumeHiring(job.film, job.kind === 'writer'); doneHiring(); return h && h.kind === job.kind && h.roleId === (job.role?.id ?? null) ? h : null; });
  const [who, setWho] = useState<Talent | null>(was?.who != null ? (s.talent[was.who] ?? null) : null);
  const [lens, setLens] = useState<Lens>(was?.lens ?? 'all');
  const keep = (id: number | null) => holdHiring({ filmId: job.film.id, kind: job.kind, roleId: job.role?.id ?? null, lens, who: id });
  const best = useMemo(() => through(s, job, lens), [s, v, lens, job.film.id, job.role?.id, job.kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const talks = who && <Negotiate back t={who} job={job} onProfile={() => keep(who.id)} onClose={() => setWho(null)} onSigned={() => { toast(job.kind === 'writer' ? `${who.name} starts writing.` : `${who.name} is on board.`, 'good'); setWho(null); doneHiring(); onDone(); }} />;
  return { who, setWho, lens, setLens, best, talks };
}
type Hiring = ReturnType<typeof useHire>;
const FIRST = 'A few people your studio already knows of. Nobody has gone through the whole list, so look there too.';
/** The people brought up first. `brief` leaves the reasons to the talks, where there is room for them. */
function Ideas({ job, h, brief }: { job: Job; h: Hiring; brief?: boolean }) {
  const { s } = useGame();
  if (!h.best.length) return <Note tone="warn">{h.lens === 'all' ? 'Nobody suitable is free, willing and affordable right now. Move the shoot, change the role, or look through everyone.' : 'Nobody fits that and is free and willing right now.'}</Note>;
  return (
    <div className="panel rows" data-tour="pick">
      {h.best.map(({ row, why }) => (
        <button key={row.t.id} type="button" className="item" onClick={() => h.setWho(row.t)}>
          <Portrait s={s} t={row.t} size={48} />
          <span className="grow"><span className="strong clip" style={{ display: 'block' }}>{row.t.name}</span><span className="small dim">{(job.role && returning(s, job.film, job.role, row.t)) ?? why}</span>{!brief && <Why row={row} job={job} />}<Fits row={row} job={job} /></span>
          <span style={{ textAlign: 'right' }} className="num"><span className="strong" style={{ display: 'block' }}>{fitLabel(row.fit)}</span><span className="small dim">{usd(row.ask)}</span></span>
        </button>
      ))}
    </div>
  );
}
/** Shortlist first, everyone second. Picking a person opens the talks. */
export function Hire({ job, onClose: close }: { job: Job; onClose: () => void }) {
  const h = useHire(job, close);
  return (
    <>
      <Sheet title={job.role ? `Cast ${job.role.name}` : `Hire a ${KIND_NAME[job.kind][0].toLowerCase()}`} wide hidden={h.who !== null} onClose={() => { doneHiring(); close(); }}>
        <div className="stack s20">
          {job.role && <p className="dim">{roleLine(job.role)}.</p>}
          {job.role && <Heritage f={job.film} c={job.role} />}
          <div className="stack s8">
            <h3>{h.lens === 'all' ? 'First ideas' : 'From everyone'}</h3>
            {h.lens === 'all' && <p className="small dim">{FIRST}</p>}
            <div className="chips" role="group" aria-label="Look for">{lensesFor(job).map((l) => <button key={l.id} type="button" className="chip" aria-pressed={h.lens === l.id} onClick={() => h.setLens(l.id)}>{l.label}</button>)}</div>
            <Ideas job={job} h={h} />
          </div>
          <div className="stack s8" data-tour={h.best.length ? undefined : 'everyone'}>
            <h3>Everyone</h3>
            <TalentBrowser kind={job.kind} job={job} onPick={(r) => h.setWho(r.t)} />
          </div>
        </div>
      </Sheet>
      {h.talks}
    </>
  );
}
/** The same hire as the middle of the casting table: one list at a time, and the talks still open on their own. */
function Candidates({ job, onDone }: { job: Job; onDone: () => void }) {
  const h = useHire(job, onDone);
  const [every, setEvery] = useState(false);
  return (
    <div className="stack">
      {job.role && <Heritage f={job.film} c={job.role} />}
      <div className="chips" role="group" aria-label="Look for">
        {lensesFor(job).map((l) => <button key={l.id} type="button" className="chip" aria-pressed={!every && h.lens === l.id} onClick={() => { setEvery(false); h.setLens(l.id); }}>{l.label}</button>)}
        <button type="button" className="chip" aria-pressed={every} data-tour={h.best.length ? undefined : 'everyone'} onClick={() => setEvery(true)}>Everyone</button>
      </div>
      {every ? <TalentBrowser kind={job.kind} job={job} onPick={(r) => h.setWho(r.t)} /> : <>
        {h.lens === 'all' && h.best.length > 0 && <p className="small dim">{FIRST}</p>}
        <Ideas job={job} h={h} brief />
      </>}
      {h.talks}
    </div>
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
  const wide = useWide(DESK);
  const heartLine = f.characters.length > 1 && <p className="small"><span className="strong">{HEARTS[heart].label}.</span> <span className="dim">{HEARTS[heart].note}</span></p>;
  const fees = (
    <Section title="Fees" action={open && f.stage === 'packaging' ? <a className="link small" href={href('film', f.id, 'budget')}>Change the budget</a> : undefined}>
      <div className="panel pad stack">
        <KV items={[['Director', `${usd(f.directorFee)} of ${usd(f.people.director)}`], ['Cast', `${usd(talentCommitments(f) - f.directorFee)} of ${usd(f.people.cast)}`], ['Left for people', <span key="l" className={left < 0 ? 'bad' : ''}>{usd(left)}</span>, 'total']]} />
        {left < 0 && <p className="small dim">Over the plan. Take it from the contingency or approve a larger budget before you greenlight.</p>}
        {open && <p className="small dim">Dates are promised to everyone who signs. You can move the shoot only if they are all free.</p>}
      </div>
    </Section>
  );
  const back = promised.length > 0 && (
    <div className="panel rows">
      {promised.map((p) => (
        <div key={p.t.id} className="item">
          <Portrait s={s} t={p.t} size={44} />
          <div className="grow"><div className="strong clip">{p.t.name}</div><div className="small dim">Signed for this series. {p.characterId === null ? 'Directs' : `Plays ${p.part}`} for {usd(p.fee)}, as agreed.</div>{p.problem && <div className="small warn">{p.problem}</div>}</div>
          {!p.problem && <Button small kind="primary" onClick={() => act((g) => callPromised(g, f.id, p.t.id), `${p.t.name} is on board.`)}>Bring back</Button>}
        </div>
      ))}
    </div>
  );
  const ending = drop && <Confirm title={`Let ${drop.t.name} go?`} yes="Let them go" danger onClose={() => setDrop(null)} onYes={() => act((g) => dismiss(g, f.id, drop.id), `${drop.t.name} has left the film.`)}><p>You pay {usd(drop.fee * 0.1)}, a tenth of the fee. They will not come back to this film and will remember it.</p></Confirm>;
  if (wide && open) return <><CastingTable f={f} job={job} setJob={setJob} past={past} onDrop={setDrop} top={<>{heartLine}{back}</>} fees={fees} dates={`Shooting ${dateShort(s, a)} to ${dateShort(s, b)}`} />{ending}</>;
  return (
    <div className="two">
      <Section title="Director and cast" action={open ? <span className="small dim">Shooting {dateShort(s, a)} to {dateShort(s, b)}</span> : undefined}>
        {early && <div style={{ marginBottom: 12 }}><Note>Nobody signs on to a blank page. Casting opens when the script is finished.</Note></div>}
        {back && <div style={{ marginBottom: 12 }}>{back}</div>}
        {heartLine && <div style={{ marginBottom: 10 }}>{heartLine}</div>}
        <div className="panel rows">
          {seat('d', director, 'Director', director ? '' : 'Not hired', f.directorFee, () => setJob({ film: f, kind: 'director', role: null }), null)}
          {f.characters.map((c) => seat(c.id, c.actorId !== null ? s.talent[c.actorId]! : null, c.name, c.actorId === null && c.importance === 'minor' ? `${roleLine(c)}. Filled by a day player if left open` : `${roleLine(c)}${past(c)}`, c.salary, () => setJob({ film: f, kind: 'actor', role: c }), c.id, c.importance === 'minor'))}
        </div>
      </Section>
      <div className="stack s28">
        <Ensemble f={f} />
        {fees}
      </div>
      {job && <Hire job={job} onClose={() => setJob(null)} />}
      {ending}
    </div>
  );
}

interface TableProps { f: Film; job: Job | null; setJob: (j: Job | null) => void; past: (c: Character) => string; onDrop: (x: { id: number | null; t: Talent; fee: number }) => void; top: ReactNode; fees: ReactNode; dates: string }
/** Casting on one table: the parts on the left, who could play the one picked in the middle, and the money on the right. Signing moves on to the next open part. */
function CastingTable({ f, job, setJob, past, onDrop, top, fees, dates }: TableProps) {
  const { s } = useGame();
  interface Seat { id: number | null; title: string; line: string; t: Talent | null; fee: number; c: Character | null; minor: boolean }
  const seats: Seat[] = [
    { id: null, title: 'Director', line: '', t: f.directorId !== null ? s.talent[f.directorId]! : null, fee: f.directorFee, c: null, minor: false },
    ...f.characters.map((c) => ({ id: c.id, title: c.name, line: `${roleLine(c)}${past(c)}`, t: c.actorId !== null ? s.talent[c.actorId]! : null, fee: c.salary, c, minor: c.importance === 'minor' })),
  ];
  const jobOf = (x: Seat): Job => ({ film: f, kind: x.c ? 'actor' : 'director', role: x.c });
  const at = (job && seats.find((x) => x.id === (job.role?.id ?? null))) ?? seats.find((x) => !x.t && !x.minor) ?? null;
  const pick = (x: Seat) => {
    setJob(jobOf(x));
    requestAnimationFrame(() => { const el = document.getElementById('cast-pick'); if (el && el.getBoundingClientRect().top > innerHeight * 0.5) el.scrollIntoView({ block: 'start' }); });
  };
  return (
    <div className="stack">
      {top}
      <div className="casting">
        <Section title="Parts">
          <ul className="panel rows">
            {seats.map((x) => (
              <li key={x.id ?? 'd'}>
                <button type="button" className={cx('item', x === at && 'on')} aria-current={x === at ? 'true' : undefined} data-tour={x.t || x.minor ? undefined : x.id === null ? 'director' : 'role'} onClick={() => pick(x)}>
                  {x.t ? <Portrait s={s} t={x.t} size={38} /> : <span className="portrait seat-open"><Icon name="talent" /></span>}
                  <span className="grow"><span className="strong" style={{ display: 'block' }}>{x.title}</span><span className={cx('small', x.t || x.minor ? 'dim' : 'warn')}>{x.t ? x.t.name : x.minor ? 'A day player, if left open' : x.id === null ? 'Not hired' : 'Open'}</span></span>
                  {x.t && <span className="small num dim">{usd(x.fee)}</span>}
                </button>
              </li>
            ))}
          </ul>
        </Section>
        <div id="cast-pick" className="casting-pick">
          {!at ? <Section title="Everybody is on board"><p className="dim">Every part that needs somebody has them. Pick a part to look at it again.</p></Section> : (
            <Section key={at.id ?? 'd'} title={at.t ? at.title : at.id === null ? 'Hire a director' : `Cast ${at.title}`}>
              <div className="stack">
                {at.line && <p className="small dim">{at.line}.</p>}
                {at.t ? (
                  <div className="panel item"><Portrait s={s} t={at.t} size={56} /><span className="grow"><TalentLink t={at.t} /><span className="small dim" style={{ display: 'block' }}>Signed for {usd(at.fee)}</span></span><button type="button" className="btn sm danger" aria-label={`Let ${at.t.name} go`} onClick={() => onDrop({ id: at.id, t: at.t!, fee: at.fee })}>Let them go</button></div>
                ) : <Candidates job={jobOf(at)} onDone={() => setJob(null)} />}
              </div>
            </Section>
          )}
        </div>
        <div className="stack s28">
          {fees}
          <Section title="Dates"><p className="small">{dates}</p></Section>
          <Ensemble f={f} />
        </div>
      </div>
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
