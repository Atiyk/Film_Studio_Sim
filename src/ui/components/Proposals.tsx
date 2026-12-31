import { useState } from 'react';
import { acceptProposal, counterProposal, passProposal } from '../../engine/commands';
import { spendable } from '../../engine/core';
import { liveProposals, priced, trade } from '../../engine/systems/proposals';
import type { GameState, PactTerms, Proposal } from '../../engine/types';
import { dateShort, exact, pct, plural, usd } from '../format';
import { genreName, TalentLink } from '../lib';
import { go } from '../router';
import { act, useGame } from '../store';
import { Portrait } from './Portrait';
import { Button, Confirm, KV, MoneyInput, Note, Section, Sheet } from './ui';

const fees = (x: PactTerms) => Array.from({ length: x.films }, (_, i) => x.base * (1 + x.raise) ** i);
const forWhat = (s: GameState, x: PactTerms) => {
  const fr = x.franchiseId !== null ? s.franchises[x.franchiseId] : undefined;
  const part = x.role !== null ? fr?.characters.find((c) => c.id === x.role)?.name : undefined;
  return fr ? `${fr.name} films only${part ? `, as ${part}` : ''}` : 'Any of your films';
};
/** People who want to make several films with the studio, on terms they brought with them. */
export function Proposals() {
  const { s } = useGame();
  const [open, setOpen] = useState<number | null>(null);
  const list = liveProposals(s);
  const p = s.proposals.find((x) => x.id === open);
  if (!list.length && !p) return null;
  return (
    <>
      {list.length > 0 && <Section title="Wants to work with you">
        <div className="panel rows">
          {list.map((x) => { const t = s.talent[x.talentId]!; return (
            <button key={x.id} type="button" className="item" onClick={() => setOpen(x.id)}>
              <Portrait s={s} t={t} size={44} />
              <span className="grow"><span className="strong clip" style={{ display: 'block' }}>{t.name}</span><span className="small dim" style={{ display: 'block' }}>{trade(t)}, {plural(x.terms.films, 'film')} over {plural(x.terms.years, 'year')}</span><span className={x.rival ? 'small warn' : 'small dim'}>{x.rival ? `${s.studios[x.rival.studioId]!.name} has heard about it. They choose by ${dateShort(s, x.rival.by)}` : `Until ${dateShort(s, x.expires)}`}</span></span>
              <span className="num strong" style={{ textAlign: 'right' }}>{usd(x.terms.signing)}<span className="small dim" style={{ display: 'block', fontWeight: 400 }}>to sign</span></span>
            </button>
          ); })}
        </div>
      </Section>}
      {p && <ProposalSheet key={p.id} p={p} onClose={() => setOpen(null)} />}
    </>
  );
}
function ProposalSheet({ p, onClose }: { p: Proposal; onClose: () => void }) {
  const { s } = useGame();
  const [fee, setFee] = useState<number | null>(null);
  const [no, setNo] = useState(false);
  const t = s.talent[p.talentId]!;
  const live = p.status === 'open' || p.status === 'final';
  const x = p.terms;
  const story = p.propertyId !== null ? s.properties[p.propertyId] : undefined;
  const have = spendable(s, s.studios[s.playerId]!);
  const sign = () => {
    const r = act((g) => acceptProposal(g, p.id), `${t.name} has signed.`);
    if (!r) return;
    onClose();
    if (r.value) go('film', r.value.id);
  };
  const draft = fee !== null && fee > 0 && fee < x.base ? priced(x, fee) : null;
  return (
    <Sheet title={`${t.name} has a plan`} onClose={onClose} footer={live ? (
      <div className="actions">
        <Button kind="primary" disabled={have < x.signing} why={`You need ${usd(x.signing)} today`} onClick={sign}>Sign, {exact(x.signing)} today</Button>
        <Button kind="quiet" onClick={() => setNo(true)}>Pass</Button>
      </div>
    ) : <Button onClick={onClose}>Close</Button>}>
      <div className="stack s20">
        <div className="row" style={{ gap: 14 }}><Portrait s={s} t={t} size={64} /><div><div className="strong"><TalentLink t={t} /></div><div className="dim">{p.why}</div></div></div>
        {p.note && <Note tone={live ? 'good' : 'bad'}>{p.note}</Note>}
        {live && p.rival && <Note tone="warn">{s.studios[p.rival.studioId]!.name} would make the same films. {t.name} answers them by {dateShort(s, p.rival.by)}, unless you sign first.</Note>}
        {story && <div className="panel pad"><div className="small dim">They bring the first one with them</div><div className="strong">{story.title}</div><div className="small dim">{genreName(story)}. It joins your films in development when you sign. You still choose its budget and whether to make it.</div></div>}
        {p.partnerId !== null && s.talent[p.partnerId] && <p>They hope to make the first one with <TalentLink t={s.talent[p.partnerId]!} />. That is a wish and not a condition.</p>}
        <KV items={[
          ['What it covers', forWhat(s, x)],
          ['Films', `${x.films}, started by ${dateShort(s, s.week + x.years * 52)}`],
          ['On signing', exact(x.signing)],
          ['Fee for each film', fees(x).map(usd).join(', then ')],
          x.backend > 0 && ['Share of each film\'s profit', pct(x.backend, 1)],
          ['For each film never made', exact(x.penalty)],
          ['Cost if you make none of them', usd(x.floor), 'total'],
          ['Cost if you make them all', `${usd(x.full)}${x.backend > 0 ? ' and their share' : ''}`, 'total'],
        ]} />
        <ul className="stack s4 small dim">
          <li>Binding: the payment today, and the charge for each film you do not make in time.</li>
          <li>Fees are paid film by film, as each one is made.</li>
          <li>They can still work for others in between, and nobody shoots two films at once.</li>
          <li>You can end it early. The charge for the films not made is due that day.</li>
        </ul>
        {live && p.status === 'open' && !p.countered && (fee === null ? <div><Button icon="swap" onClick={() => setFee(Math.round((x.base * 0.88) / 1000) * 1000)}>Make a counteroffer</Button></div> : (
          <div className="stack">
            <MoneyInput label="Fee for the first film" value={fee} onChange={setFee} hint={draft ? `Makes it ${usd(draft.signing)} on signing and ${usd(draft.full)} in all. One counter only. Too low and they leave.` : 'Enter less than they ask.'} />
            <div className="actions"><Button kind="primary" disabled={!draft} why="Enter less than they ask" onClick={() => { act((g) => counterProposal(g, p.id, fee)); setFee(null); }}>Offer {usd(fee)}</Button><Button onClick={() => setFee(null)}>Cancel</Button></div>
          </div>
        ))}
      </div>
      {no && <Confirm title={`Pass on ${t.name}?`} yes="Pass" onClose={() => setNo(false)} onYes={() => { act((g) => passProposal(g, p.id)); onClose(); }}><p>There are no hard feelings, and you can still hire them film by film. They may not offer this again for years.{story ? ` ${story.title} leaves with them.` : ''}</p></Confirm>}
    </Sheet>
  );
}
