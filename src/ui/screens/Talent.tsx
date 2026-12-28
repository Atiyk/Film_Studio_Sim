import { useState } from 'react';
import type { TalentKind } from '../../engine/types';
import { Segmented } from '../components/ui';
import { TalentBrowser } from '../components/TalentBrowser';
import { go } from '../router';
import { KIND_NAME } from '../talentTools';

let last: TalentKind = 'actor';
export function TalentScreen() {
  const [kind, setKind] = useState<TalentKind>(last);
  return (
    <>
      <header className="pagehead"><h1 className="grow">Talent</h1></header>
      <div className="stack">
        <Segmented label="Profession" value={kind} onChange={(k) => { last = k; setKind(k); }} options={(['actor', 'director', 'writer'] as const).map((k) => ({ id: k, label: KIND_NAME[k][1] }))} />
        <TalentBrowser key={kind} kind={kind} job={null} onPick={(r) => go('person', r.t.id)} />
      </div>
    </>
  );
}
