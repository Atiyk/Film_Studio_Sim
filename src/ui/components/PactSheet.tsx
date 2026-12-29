import { useState } from 'react';
import { pactTalks, signAgreement } from '../../engine/commands';
import { PACT_DEFS, type PactKind } from '../../engine/systems/agreements';
import type { Talent } from '../../engine/types';
import { exact, pct, plural, usd } from '../format';
import { act, useGame } from '../store';
import { Icon } from './Icon';
import { Button, KV, Note, Segmented, Select, Sheet, Slider } from './ui';

/** A long-term deal, with everything it could cost in view before anyone signs. */
export function PactSheet({ t, onClose }: { t: Talent; onClose: () => void }) {
  const { s } = useGame();
  const [kind, setKind] = useState<PactKind>('firstlook');
  const [films, setFilms] = useState(2);
  const [extra, setExtra] = useState(1);
  const [raise, setRaise] = useState(0.15);
  const [backend, setBackend] = useState(0);
  const [series, setSeries] = useState<number>(-1);
  const [part, setPart] = useState<number | null>(null);
  const [years, setYears] = useState(5);
  const owned = Object.values(s.franchises).filter((x) => x.ownerId === s.playerId);
  const parts = series < 0 || t.kind !== 'actor' ? [] : (s.franchises[series]?.characters.filter((c) => c.status !== 'dead') ?? []);
  const extras = { raise, backend, years, franchiseId: series < 0 ? null : series, role: part };
  const pick = (id: number) => {
    setSeries(id);
    // The part they already play, when there is one.
    setPart(id < 0 ? null : (s.franchises[id]!.characters.find((c) => c.actorId === t.id)?.id ?? null));
    if (id < 0) setFilms((n) => Math.max(2, n));
  };
  const r = pactTalks(s, t.id, kind, films, extra, extras);
  const x = r.ok ? r.value : null;
  return (
    <Sheet title={`An agreement with ${t.name}`} onClose={onClose} footer={<div className="actions"><Button kind="primary" disabled={!x?.willing} why="They will not sign on these terms" onClick={() => { if (act((g) => signAgreement(g, t.id, kind, films, extra, extras), `${t.name} has signed.`)) onClose(); }}>{x ? `Sign, ${exact(x.terms.signing)} today` : 'Sign'}</Button><Button onClick={onClose}>Not now</Button></div>}>
      <div className="stack">
        <Segmented label="Kind of agreement" value={kind} onChange={setKind} options={(Object.keys(PACT_DEFS) as PactKind[]).map((k) => ({ id: k, label: PACT_DEFS[k].label }))} />
        <p className="dim">{PACT_DEFS[kind].note}</p>
        {!r.ok && <Note tone="warn">{r.error}</Note>}
        {x && (
          <>
            {kind === 'multi' && <Slider label="Films promised" value={films} min={series < 0 ? 2 : 1} max={4} onChange={setFilms} show={(n) => plural(n, 'film')} />}
            {kind === 'multi' && owned.length > 0 && t.kind !== 'writer' && <Select label="What the films are" value={series} onChange={pick} options={[{ id: -1, label: 'Any of your films' }, ...owned.map((x) => ({ id: x.id, label: `${x.name} films only` }))]} hint={series < 0 ? 'You decide which films count.' : 'They commit to the sequels. Other films with you are priced separately.'} />}
            {kind === 'multi' && parts.length > 0 && <Select label="The part" value={part ?? -1} onChange={(n) => setPart(n < 0 ? null : n)} options={[{ id: -1, label: 'Any part' }, ...parts.map((c) => ({ id: c.id, label: c.actorId === t.id ? `${c.name}, their part now` : c.name }))]} hint="In any other part they are priced separately." />}
            {kind === 'multi' && <Slider label="Time to use them" value={years} min={3} max={6} onChange={setYears} show={(n) => plural(n, 'year')} note="A longer wait costs more today. Films not started by then are paid for as unmade." />}
            {kind === 'multi' && <Slider label="Raise for each further film" value={raise} min={0} max={0.5} step={0.05} onChange={setRaise} show={pct} note="Agreed now, however big the last one was." />}
            {kind === 'multi' && t.kind !== 'writer' && <Slider label="Share of each film's profit" value={backend} min={0} max={0.1} step={0.005} onChange={setBackend} show={(n) => (n ? pct(n, 1) : 'None')} note="Paid only when a film makes a profit." />}
            <Slider label="Offer more than usual" value={Math.round((extra - 1) * 100)} min={0} max={50} step={5} onChange={(n) => setExtra(1 + n / 100)} show={(n) => (n ? `${n}% more` : 'Usual terms')} />
            <KV items={[['Length', plural(x.terms.years, 'year')], ['On signing', exact(x.terms.signing)], x.terms.retainer > 0 && ['Retainer, every four weeks', exact(x.terms.retainer)], x.terms.films > 0 ? ['Their fees', Array.from({ length: x.terms.films }, (_, i) => usd(x.terms.base * (1 + x.terms.raise) ** i)).join(', then ')] : ['Their price on your films', `${pct(1 - x.terms.rate)} below usual`], x.terms.penalty > 0 && ['For each promised film not made', exact(x.terms.penalty)], ['Cost if you never use them', usd(x.terms.floor), 'total'], x.terms.films > 0 && ['Cost if you make every film', usd(x.terms.full), 'total']]} />
            <ul className="stack s4">{x.reasons.map((y) => <li key={y.text} className="row s6"><span className={y.good ? 'good' : 'bad'}><Icon name={y.good ? 'check' : 'close'} size={16} /></span>{y.text}</li>)}</ul>
            <Note tone={x.willing ? 'good' : 'warn'}>{x.willing ? 'They would sign this.' : 'They would not sign this. Better terms, a warmer relationship or a stronger studio could change that.'}</Note>
            <p className="small dim">It does not clear their calendar. Films they have already promised to others come first, and nobody shoots two films at once.</p>
          </>
        )}
      </div>
    </Sheet>
  );
}
