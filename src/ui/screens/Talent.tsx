import { useState } from 'react';
import { careerPhase } from '../../engine/insight/careers';
import { cancelAgreement } from '../../engine/commands';
import { PACT_DEFS, pactPenalty } from '../../engine/systems/agreements';
import type { Agreement, GameState, TalentKind } from '../../engine/types';
import { Icon } from '../components/Icon';
import { Portrait } from '../components/Portrait';
import { TalentBrowser } from '../components/TalentBrowser';
import { Button, Confirm, Empty, Facts, KV, Section, Segmented, SubTabs, Table } from '../components/ui';
import { dateShort, pct, plural, usd } from '../format';
import { TalentLink } from '../lib';
import { go, href, swap } from '../router';
import { useGame } from '../store';
import { act } from '../store';
import { describeRow, KIND_NAME, SKILLS } from '../talentTools';

let last: TalentKind = 'actor';
export function TalentScreen({ tab }: { tab: string }) {
  const { s } = useGame();
  const mine = Object.values(s.agreements).filter((a) => a.studioId === s.playerId && a.status === 'active');
  const people = s.follows.filter((x) => x.kind === 'talent').length;
  const at = ['following', 'agreements'].includes(tab) ? tab : 'all';
  return (
    <>
      <header className="pagehead"><h1 className="grow">Talent</h1><a className="link small" href={href('studio', 'relationships')}>Who you have worked with</a></header>
      <SubTabs label="Talent" value={at} onChange={(x) => swap('talent', x)} tabs={[{ id: 'all', label: 'Everyone' }, { id: 'following', label: `Following${people ? ` (${people})` : ''}` }, { id: 'agreements', label: `Contracted${mine.length ? ` (${mine.length})` : ''}` }]} />
      {at === 'all' && <Everyone />}
      {at === 'following' && <Followed />}
      {at === 'agreements' && <Agreements mine={mine} />}
    </>
  );
}
function Everyone() {
  const [kind, setKind] = useState<TalentKind>(last);
  return (
    <div className="stack">
      <Segmented label="Profession" value={kind} onChange={(k) => { last = k; setKind(k); }} options={(['actor', 'director', 'writer'] as const).map((k) => ({ id: k, label: KIND_NAME[k][1] }))} />
      <TalentBrowser key={kind} kind={kind} job={null} onPick={(r) => go('person', r.t.id)} />
    </div>
  );
}
/** Everybody the player keeps an eye on, in every profession, with what was last printed about each. */
function Followed() {
  const { s } = useGame();
  const rows = s.follows.flatMap(({ kind, id }) => (kind === 'talent' && s.talent[id] ? [describeRow(s, s.talent[id]!, null)] : []));
  if (!rows.length) return <div className="panel"><Empty title="You are not following anybody" action={<Button onClick={() => swap('talent', 'all')}>Browse everyone</Button>}>Press the star beside anybody to keep an eye on them. What the papers print about them is marked, you hear when they are free again, and any talent list can show only them.</Empty></div>;
  return (
    <div className="panel"><Table label="People you follow" rows={rows} sort="n" id={(r) => r.t.id} go={(r) => href('person', r.t.id)} columns={[
      { id: 'n', label: 'Name', left: true, main: true, up: true, key: (r) => r.t.name, show: (r) => <span className="row"><Portrait s={s} t={r.t} size={36} /><span><TalentLink t={r.t} /><span className="small dim" style={{ display: 'block' }}>{KIND_NAME[r.t.kind][0]}, {r.t.retired !== null ? 'retired' : `${r.age}, ${careerPhase(s, r.t).label.toLowerCase()}`}</span>{wanted(s, r.t.id)}</span></span> },
      { id: 's', label: 'Main skill', key: (r) => r.t.skills[0], show: (r) => <>{Math.round(r.t.skills[0])}<span className="small dim hide-s"> {SKILLS[r.t.kind][0].toLowerCase()}</span></> },
      { id: 'f', label: 'Fame', key: (r) => r.t.fame, show: (r) => Math.round(r.t.fame) },
      { id: 'c', label: 'This year', hide: true, key: (r) => r.t.fame - r.t.prev[4], show: (r) => { const d = Math.round(r.t.fame - r.t.prev[4]); return <span className={d > 0 ? 'good' : d < 0 ? 'bad' : 'dim'}>{d > 0 ? '+' : ''}{d}</span>; } },
      { id: 'a', label: 'Usual fee', up: true, key: (r) => r.ask, show: (r) => usd(r.ask) },
      { id: 'w', label: 'Free', up: true, key: (r) => r.freeFrom, show: (r) => (r.free ? 'Now' : dateShort(s, r.freeFrom)) },
    ]} /></div>
  );
}
/** Another studio circling someone the player is already talking to. */
function wanted(s: GameState, id: number) {
  const n = Object.values(s.negotiations).find((x) => x.talentId === id && x.rival && s.films[x.filmId]?.studioId === s.playerId);
  return n ? <span className="small warn" style={{ display: 'block' }}>{s.studios[n.rival!.studioId]!.name} wants them too. Choosing by {dateShort(s, n.rival!.until)}</span> : null;
}
function Agreements({ mine }: { mine: Agreement[] }) {
  const { s } = useGame();
  const [end, setEnd] = useState<Agreement | null>(null);
  const deals = mine.filter((a) => a.kind === 'multi');
  const left = deals.reduce((n, a) => n + a.films - a.used.length, 0);
  const fees = deals.reduce((n, a) => n + Array.from({ length: a.films - a.used.length }, (_, i) => a.base * (1 + a.raise) ** (a.used.length + i)).reduce((x, y) => x + y, 0), 0);
  const owed = deals.reduce((n, a) => n + pactPenalty(a), 0);
  const rivals = Object.values(s.agreements).filter((a) => a.studioId !== s.playerId && a.status === 'active').sort((a, b) => s.talent[b.talentId]!.fame - s.talent[a.talentId]!.fame);
  return (
    <div className="stack s28">
      {owed > 0 && <Facts items={[['Films still promised', left], ['Fees if you make them', usd(fees)], ['Owed if you stop today', usd(owed)]]} />}
      {mine.length ? (
        <div className="offers">
          {mine.map((a) => {
            const t = s.talent[a.talentId]!;
            return (
              <article key={a.id} className="panel pad stack offer">
                <div className="row"><Portrait s={s} t={t} size={44} /><div className="grow"><TalentLink t={t} /><div className="small dim">{PACT_DEFS[a.kind].label}, until {dateShort(s, a.end)}</div></div></div>
                <KV items={[a.kind === 'multi' && ['Films made', `${a.used.length} of ${a.films}`], a.retainer > 0 && ['Retainer', `${usd(a.retainer)} every four weeks`], a.kind === 'multi' ? a.used.length < a.films && ['Fee for the next film', usd(a.base * (1 + a.raise) ** a.used.length)] : ['Their price for you', `${Math.round((1 - a.rate) * 100)}% below usual`], a.franchiseId !== null && ['Signed for', s.franchises[a.franchiseId]?.name ?? 'A franchise you no longer own'], a.backend > 0 && ['Share of each profit', pct(a.backend, 1)], a.kind === 'multi' && ['Owed if you stop now', usd(pactPenalty(a))]]} />
                <div className="actions"><Button small onClick={() => setEnd(a)}>End it early</Button></div>
              </article>
            );
          })}
        </div>
      ) : <div className="panel"><Empty title="No agreements">Long-term deals keep people you believe in close, at a price agreed today. Offer one from anyone's page.</Empty></div>}
      <Section title="Signed to other studios">
        <div className="panel rows">
          {rivals.slice(0, 30).map((a) => <a key={a.id} className="item" href={href('person', a.talentId)}><Portrait s={s} t={s.talent[a.talentId]!} size={36} /><span className="grow"><span className="strong" style={{ display: 'block' }}>{s.talent[a.talentId]!.name}</span><span className="small dim">{PACT_DEFS[a.kind].label} with {s.studios[a.studioId]!.name}{a.kind === 'multi' && `, ${plural(a.films - a.used.length, 'film')} left`}</span></span><span className="small dim nowrap">to {dateShort(s, a.end)}</span><Icon name="right" size={16} /></a>)}
          {!rivals.length && <Empty title="Nobody is tied up" />}
        </div>
      </Section>
      {end && <Confirm title={`End the deal with ${s.talent[end.talentId]!.name}?`} yes="End it" danger onClose={() => setEnd(null)} onYes={() => act((g) => cancelAgreement(g, end.id), 'The agreement is over.')}><p>{pactPenalty(end) > 0 ? `You pay ${usd(pactPenalty(end))} for the films you never made.` : 'What you have paid is gone.'} They will remember it.</p></Confirm>}
    </div>
  );
}
