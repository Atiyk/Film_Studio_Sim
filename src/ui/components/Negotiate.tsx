import { useState } from 'react';
import { approach, holdAudition, offer, setBackend, setShootDate } from '../../engine/commands';
import { backendShare, player, relValue, spendable } from '../../engine/core';
import { pactFee } from '../../engine/systems/agreements';
import { returning } from '../../engine/insight/lineage';
import { refusal } from '../../engine/insight/desk';
import { careerPhase } from '../../engine/insight/careers';
import { AUDITION_FAME, auditionCost, backendPct, MAX_BACKEND, knownChemistry, compatibility, shootWindow } from '../../engine/systems/casting';
import { genreIndex, GENRE_DEFS } from '../../engine/config/genres';
import { TRAITS } from '../../engine/config/story';
import { partnersOf } from '../../engine/systems/partners';
import { writingWeeks } from '../../engine/systems/production';
import { dateShort, exact, pct, plural, usd, weeks } from '../format';
import { relationWord } from '../lib';
import { href } from '../router';
import { act, useGame } from '../store';
import { describeRow, fitParts, type Job, planFor, reading, SKILLS } from '../talentTools';
import type { Talent } from '../../engine/types';
import { StarButton } from './Compare';
import { Icon } from './Icon';
import { Portrait } from './Portrait';
import { Button, Facts, Meter, MoneyInput, neat, Note, Sheet, Slider } from './ui';

const costarless = (f: Job['film']) => !f.characters.some((c) => c.actorId !== null);
/** Three offers, each refusal dearer than the last. The same table for writers, directors and actors. */
export function Negotiate({ t, job, onClose, onSigned, back }: { t: Talent; job: Job; onClose: () => void; onSigned: () => void; back?: boolean }) {
  const { s } = useGame();
  const { film: f, role } = job;
  const r = approach(s, f.id, t.id, role?.id ?? null);
  const row = describeRow(s, t, job);
  const n = r.ok ? r.value.negotiation : null;
  const [bid, setBid] = useState<number | null>(null);
  // The first talks of a guided film start from an offer that will be taken, so that the lesson is how it works and not a refusal.
  const lesson = s.settings.tour.state === 'on' && s.settings.tour.filmId === f.id && f.directorId === null && costarless(f) && !Object.values(s.negotiations).some((x) => x.filmId === f.id && x.attempts > 0);
  const amount = bid ?? (n ? (lesson ? Math.min(n.ask, Math.max(neat(n.ask * 0.9), Math.ceil(n.floor * 1.02 / 1000) * 1000)) : neat(n.ask * 0.88)) : 0);
  const open = r.ok && r.value.willing && n?.status === 'open';
  const [a, b] = shootWindow(f);
  const director = f.directorId !== null ? s.talent[f.directorId]! : null;
  const costars = f.characters.filter((c) => c.actorId !== null && c.actorId !== t.id && c.importance !== 'minor').map((c) => s.talent[c.actorId!]!);
  const known = costars.map((x) => ({ x, c: knownChemistry(s, t, x, f) })).filter((x) => x.c !== null);
  const here = [f.directorId, f.script.writerId, ...f.characters.map((c) => c.actorId)];
  const team = partnersOf(s, t.id).filter((p) => here.includes(p.id)).map((p) => s.talent[p.id]).filter(Boolean);
  const send = () => {
    const x = act((g) => offer(g, f.id, t.id, role?.id ?? null, amount));
    if (!x) return;
    setBid(null);
    if (x.value.accepted) onSigned();
  };
  const cash = spendable(s, player(s));
  const phase = careerPhase(s, t);
  const why = fitParts(s, t, job);
  const rival = n?.rival ?? null;
  const test = role && t.kind === 'actor' ? f.auditions.find((x) => x.talentId === t.id && x.characterId === role.id) : undefined;
  const result = role && test ? reading(s, f, t, role) : [];
  return (
    <Sheet title={role ? `${role.name}: ${t.name}` : t.name} onClose={onClose} footer={open ? (
      <div className="stack s8">
        <div className="actions"><Button kind="primary" tour="offer" onClick={send}>Offer {exact(amount)}</Button><Button onClick={() => setBid(n.ask)} disabled={amount === n.ask}>Match the ask</Button>{back && <Button kind="quiet" onClick={onClose}>Back to the list</Button>}</div>
        <span className="small dim">{plural(3 - n.attempts, 'offer')} left. A refusal raises the price.</span>
      </div>
    ) : <Button tour="no-talks" onClick={onClose}>{back ? 'Back to the list' : 'Close'}</Button>}>
      <div className="stack s20">
        <div className="row" style={{ gap: 14 }}>
          <Portrait s={s} t={t} size={72} />
          <div className="grow">
            <Facts items={[['Fit', row.fit ? Math.round(row.fit) : 'None'], ['Fame', Math.round(t.fame)], ['Age', row.age]]} />
            <p className="small dim">{phase.label}. {phase.why}</p>
            {role && returning(s, f, role, t) && <p className="small strong">{returning(s, f, role, t)}.</p>}
            <a className="link small" href={href('person', t.id)}>Full profile</a>
          </div>
          <StarButton id={t.id} name={t.name} />
        </div>
        {!r.ok && <Note tone="warn">{r.error}{!row.free && t.kind !== 'writer' && ` Your shoot is ${dateShort(s, a)} to ${dateShort(s, b)}. They are next free for that long from ${dateShort(s, row.freeFrom)}.`}</Note>}
        {!r.ok && !row.free && t.kind !== 'writer' && row.freeFrom - s.week <= 156 && <div className="stack s4"><div><Button icon="calendar" onClick={() => act((g) => setShootDate(g, f.id, row.freeFrom), `Shooting now starts ${dateShort(s, row.freeFrom)}.`)}>Move the shoot to {dateShort(s, row.freeFrom)}</Button></div><span className="small dim">Works only if everyone already signed is free then too.</span></div>}
        {r.ok && n?.status === 'dead' && <Note tone="bad">Talks broke down. {t.name} will not discuss this film again.</Note>}
        {r.ok && !r.value.willing && n?.status !== 'dead' && <Note tone="warn">{t.name} is not interested in this one.</Note>}
        {open && rival && s.films[rival.filmId] && <Note tone="warn">{s.studios[rival.studioId]!.name} wants {t.name} for <i>{s.films[rival.filmId]!.title}</i> over the same dates, at about {usd(rival.offer)}. They will choose {rival.until <= s.week ? 'this week' : `by ${dateShort(s, rival.until)}`}.</Note>}
        {why.length > 0 && <div className="stack s4"><h3>For this {role ? 'part' : 'film'}</h3><ul className="stack s4">{why.map((x) => <li key={x.text} className="row s6"><span className={x.good ? 'good' : 'warn'}><Icon name={x.good ? 'up' : 'down'} size={16} /></span>{x.text}</li>)}</ul></div>}
        <div className="stack s4">
          <div>{t.traits.map((x) => TRAITS[x].label).join(', ')}. <span className="dim">{t.traits.map((x) => TRAITS[x].note).join(' ')}</span></div>
          <div className="dim">With your studio: {relationWord(relValue(s, t.id, s.playerId)).toLowerCase()}.</div>
          {director && t.kind === 'actor' && <div className="dim">With {director.name}: {compatibility(s, director, t) > 0.25 ? 'a good match' : compatibility(s, director, t) < -0.25 ? 'likely to clash' : 'no strong signs either way'}.</div>}
          {team.map((x) => <div key={x!.id} className="good">A regular team with {x!.name}. Easier to sign, and a calmer set.</div>)}
          {known.map(({ x, c }) => <div key={x.id} className="dim">Has worked with {x.name}: {c! > 0.25 ? 'real chemistry' : c! < -0.2 ? 'it did not go well' : 'professional, no more'}.</div>)}
        </div>
        {role && open && role.importance !== 'minor' && t.fame < AUDITION_FAME && !test && (
          <div className="row between top" style={{ gap: 14 }}>
            <p className="small dim grow">A reading shows how they play {role.name}{costars.length ? ` opposite ${costars.length === 1 ? costars[0]!.name : 'the cast you have'}` : ''}. The result comes next week.</p>
            <Button small onClick={() => act((g) => holdAudition(g, f.id, t.id, role.id), `${t.name} will read for ${role.name}.`)}>Audition, {usd(auditionCost(t))}</Button>
          </div>
        )}
        {test && result.length === 0 && <Note>The reading for {role!.name} is booked. You will know next week.</Note>}
        {result.length > 0 && <div className="stack s4"><h3>The reading</h3><ul className="stack s4">{result.map((x) => <li key={x.text} className="row s6"><span className={x.good === null ? 'dimmer' : x.good ? 'good' : 'bad'}><Icon name={x.good === null ? 'minus' : x.good ? 'check' : 'close'} size={16} /></span>{x.text}</li>)}</ul></div>}
        {r.ok && r.value.reasons.length > 0 && (
          <ul className="stack s4">{r.value.reasons.map((x) => <li key={x.text} className="row s6"><span className={x.good ? 'good' : 'bad'}><Icon name={x.good ? 'check' : 'close'} size={16} /></span>{x.text}</li>)}</ul>
        )}
        {open && (
          <div className="stack">
            <div className="row between base"><span className="dim">{n.attempts ? 'Now asking' : 'Asking'}</span><b style={{ font: '700 30px/1 var(--head)' }} className="num">{usd(n.ask)}</b></div>
            {n.log.length > 0 && <ul className="small stack s4">{n.log.map((x, i) => <li key={i} className="row between"><span className="dim">You offered {usd(x.offer)}</span><span className="bad">Refused, asking {usd(n.log[i + 1]?.ask ?? n.ask)}</span></li>)}</ul>}
            {n.attempts > 0 && <p>{refusal(s, t, n.attempts, n.ask)}</p>}
            <Slider label="Your offer" value={amount} min={Math.max(1000, neat(n.ask * 0.5))} max={Math.max(n.ask, amount)} step={Math.max(1000, neat(n.ask / 120))} onChange={(x) => setBid(Math.min(n.ask, x))} show={usd} />
            <MoneyInput label="Or type an amount" value={amount} onChange={setBid} />
            {t.kind !== 'writer' && pactFee(s, t, f, 1, role) === null && (() => {
              const now = backendPct(f, t.id);
              const max = Math.min(0.1, MAX_BACKEND - backendShare(f));
              return max > 0.004 ? <Slider label="Share of the film's profit" value={now} min={0} max={Math.floor(max * 200) / 200} step={0.005} onChange={(x) => { if (act((g) => setBackend(g, f.id, t.id, x))) setBid(null); }} show={(x) => (x ? pct(x, 1) : 'None')} note="Paid only if the film makes a profit. It lowers the fee they ask for today." /> : null;
            })()}
            {(() => { const room = planFor(job); return amount > room && f.authorized !== null ? <p className="small warn">The plan has {usd(Math.max(0, room))} left for this. Above that, something else has to give.</p> : null; })()}
            {amount > cash && <Note tone="warn">That is more than you can reach, credit included.</Note>}
            <p className="small dim">{t.kind === 'writer' ? `Paid now. A draft takes about ${weeks(writingWeeks(f, t))}.` : `Holds them ${dateShort(s, a)} to ${dateShort(s, b)}. Paid during the shoot.`}</p>
          </div>
        )}
        <div className="stack s8">
          {SKILLS[t.kind].map((name, i) => <Meter key={name} label={name} value={t.skills[i]!} />)}
          <Meter label={`${GENRE_DEFS[f.genre].label} ability`} value={t.prof[genreIndex[f.genre]]!} />
          <Meter label={`Known for ${GENRE_DEFS[f.genre].label.toLowerCase()}`} value={t.assoc[genreIndex[f.genre]]!} />
        </div>
      </div>
    </Sheet>
  );
}
