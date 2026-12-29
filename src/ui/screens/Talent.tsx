import { useState } from 'react';
import { careerPhase } from '../../engine/insight/careers';
import { relOf } from '../../engine/core';
import { partnersOf } from '../../engine/systems/partners';
import { cancelAgreement } from '../../engine/commands';
import { PACT_DEFS, pactPenalty } from '../../engine/systems/agreements';
import type { Agreement, GameState, TalentKind } from '../../engine/types';
import { Icon } from '../components/Icon';
import { Portrait } from '../components/Portrait';
import { TalentBrowser } from '../components/TalentBrowser';
import { Button, Confirm, Empty, Facts, KV, Section, Segmented, SubTabs, Table } from '../components/ui';
import { dateShort, pct, plural, usd } from '../format';
import { relationWord, TalentLink } from '../lib';
import { go, href, swap } from '../router';
import { useGame } from '../store';
import { act } from '../store';
import { describeRow, KIND_NAME, SKILLS } from '../talentTools';

let last: TalentKind = 'actor';
export function TalentScreen({ tab }: { tab: string }) {
  const { s } = useGame();
  const mine = Object.values(s.agreements).filter((a) => a.studioId === s.playerId && a.status === 'active');
  const at = ['shortlist', 'agreements', 'relationships'].includes(tab) ? tab : 'all';
  return (
    <>
      <header className="pagehead"><h1 className="grow">Talent</h1></header>
      <SubTabs label="Talent" value={at} onChange={(x) => swap('talent', x)} tabs={[{ id: 'all', label: 'Everyone' }, { id: 'shortlist', label: `Shortlist${s.shortlist.length ? ` (${s.shortlist.length})` : ''}` }, { id: 'agreements', label: `Contracted${mine.length ? ` (${mine.length})` : ''}` }, { id: 'relationships', label: 'Relationships' }]} />
      {at === 'all' && <Everyone />}
      {at === 'shortlist' && <Shortlist />}
      {at === 'agreements' && <Agreements mine={mine} />}
      {at === 'relationships' && <Relations />}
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
function Shortlist() {
  const { s } = useGame();
  const rows = s.shortlist.flatMap((id) => (s.talent[id] ? [describeRow(s, s.talent[id]!, null)] : []));
  if (!rows.length) return <div className="panel"><Empty title="Nobody on your shortlist" action={<Button onClick={() => swap('talent', 'all')}>Browse everyone</Button>}>Press the star on anyone's page to keep an eye on them. News about them is easier to find, and you can filter casting to your shortlist.</Empty></div>;
  return (
    <div className="panel"><Table label="Shortlist" rows={rows} sort="n" id={(r) => r.t.id} go={(r) => href('person', r.t.id)} columns={[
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
/** Who the studio has history with, and which people have become a team of their own. */
function Relations() {
  const { s } = useGame();
  const people = Object.values(s.talent).filter((t) => t.retired === null).flatMap((t) => { const r = relOf(s, t.id, s.playerId); return r && (r.n > 0 || Math.abs(r.v) >= 8) ? [{ t, r }] : []; });
  const close = new Set(partnersOf(s, s.playerId).map((p) => p.id));
  const mine = new Set(people.filter((x) => x.r.n > 0).map((x) => x.t.id));
  const pairs = [...mine].flatMap((id) => partnersOf(s, id).filter((p) => s.talent[p.id]?.retired === null && (!mine.has(p.id) || p.id > id)).map((p) => ({ a: s.talent[id]!, b: s.talent[p.id]!, p }))).sort((x, y) => y.p.bond - x.p.bond);
  return (
    <div className="stack s28">
      <Section title="With your studio">
        <div className="panel">
          {people.length ? <Table label="Relationships with your studio" rows={people} sort="v" id={(x) => x.t.id} go={(x) => href('person', x.t.id)} columns={[
            { id: 'n', label: 'Name', left: true, main: true, up: true, key: (x) => x.t.name, show: (x) => <span className="row"><Portrait s={s} t={x.t} size={36} /><span><TalentLink t={x.t} /><span className="small dim" style={{ display: 'block' }}>{KIND_NAME[x.t.kind][0]}{close.has(x.t.id) && <span className="good">, regular partner</span>}</span></span></span> },
            { id: 'v', label: 'Feeling', key: (x) => x.r.v, show: (x) => <span className={x.r.v >= 10 ? 'good' : x.r.v <= -10 ? 'bad' : 'dim'}>{relationWord(x.r.v)}</span> },
            { id: 'f', label: 'Films', key: (x) => x.r.n, show: (x) => x.r.n },
            { id: 'p', label: 'Fame', hide: true, key: (x) => x.t.fame, show: (x) => Math.round(x.t.fame) },
          ]} /> : <Empty title="No history with anyone">People remember how they were paid, how the shoot went, and how the film did. Two good films together make a partnership: they say yes more easily and the set runs better.</Empty>}
        </div>
      </Section>
      {pairs.length > 0 && (
        <Section title="Regular teams">
          <div className="panel rows">{pairs.slice(0, 20).map(({ a, b, p }) => <div key={`${a.id}-${b.id}`} className="item"><Icon name="talent" size={18} /><span className="grow"><TalentLink t={a} /> and <TalentLink t={b} /><span className="small dim" style={{ display: 'block' }}>{KIND_NAME[a.kind][0]} and {KIND_NAME[b.kind][0].toLowerCase()}, {plural(p.films, 'film')} together</span></span><span className="good">{relationWord(p.bond)}</span></div>)}</div>
          <p className="small dim" style={{ marginTop: 8 }}>Each finds it easier to say yes when the other is on the film.</p>
        </Section>
      )}
    </div>
  );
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
