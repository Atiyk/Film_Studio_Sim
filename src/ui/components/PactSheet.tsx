import { useState } from 'react';
import { pactTalks, signAgreement } from '../../engine/commands';
import { PACT_DEFS, type PactKind } from '../../engine/systems/agreements';
import type { Talent } from '../../engine/types';
import { exact, pct, plural, usd } from '../format';
import { act, useGame } from '../store';
import { Icon } from './Icon';
import { Button, KV, Note, Segmented, Sheet, Slider } from './ui';

/** A long-term deal, with everything it could cost in view before anyone signs. */
export function PactSheet({ t, onClose }: { t: Talent; onClose: () => void }) {
  const { s } = useGame();
  const [kind, setKind] = useState<PactKind>('firstlook');
  const [films, setFilms] = useState(2);
  const [extra, setExtra] = useState(1);
  const r = pactTalks(s, t.id, kind, films, extra);
  const x = r.ok ? r.value : null;
  return (
    <Sheet title={`An agreement with ${t.name}`} onClose={onClose} footer={<div className="actions"><Button kind="primary" disabled={!x?.willing} why="They will not sign on these terms" onClick={() => { if (act((g) => signAgreement(g, t.id, kind, films, extra), `${t.name} has signed.`)) onClose(); }}>{x ? `Sign, ${exact(x.terms.signing)} today` : 'Sign'}</Button><Button onClick={onClose}>Not now</Button></div>}>
      <div className="stack">
        <Segmented label="Kind of agreement" value={kind} onChange={setKind} options={(Object.keys(PACT_DEFS) as PactKind[]).map((k) => ({ id: k, label: PACT_DEFS[k].label }))} />
        <p className="dim">{PACT_DEFS[kind].note}</p>
        {!r.ok && <Note tone="warn">{r.error}</Note>}
        {x && (
          <>
            {kind === 'multi' && <Slider label="Films promised" value={films} min={2} max={4} onChange={setFilms} show={(n) => plural(n, 'film')} />}
            <Slider label="Offer more than usual" value={Math.round((extra - 1) * 100)} min={0} max={50} step={5} onChange={(n) => setExtra(1 + n / 100)} show={(n) => (n ? `${n}% more` : 'Usual terms')} />
            <KV items={[['Length', plural(x.terms.years, 'year')], ['On signing', exact(x.terms.signing)], x.terms.retainer > 0 && ['Retainer, every four weeks', exact(x.terms.retainer)], ['Their price on your films', `${pct(1 - x.terms.rate)} below usual`], x.terms.penalty > 0 && ['For each promised film not made', exact(x.terms.penalty)], ['Cost if you never use them', usd(x.terms.floor), 'total']]} />
            <ul className="stack s4">{x.reasons.map((y) => <li key={y.text} className="row s6"><span className={y.good ? 'good' : 'bad'}><Icon name={y.good ? 'check' : 'close'} size={16} /></span>{y.text}</li>)}</ul>
            <Note tone={x.willing ? 'good' : 'warn'}>{x.willing ? 'They would sign this.' : 'They would not sign this. Better terms, a warmer relationship or a stronger studio could change that.'}</Note>
            <p className="small dim">It does not clear their calendar. Films they have already promised to others come first, and nobody shoots two films at once.</p>
          </>
        )}
      </div>
    </Sheet>
  );
}
