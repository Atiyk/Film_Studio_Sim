import { useState } from 'react';
import { outWeek, player, relOf } from '../../../engine/core';
import { discoveries } from '../../../engine/insight/partnerships';
import { businessTies, type Tie } from '../../../engine/insight/studio';
import { partnersOf } from '../../../engine/systems/partners';
import { Rivalries } from '../../components/Rivalries';
import { Icon } from '../../components/Icon';
import { Portrait } from '../../components/Portrait';
import { Button, Empty, Section, Table } from '../../components/ui';
import { plural, yearAt } from '../../format';
import { Mark, relationWord, TalentItem, TalentLink } from '../../lib';
import { href } from '../../router';
import { useGame } from '../../store';
import { KIND_NAME } from '../../talentTools';

const tone = (v: number) => (v >= 10 ? 'good' : v <= -10 ? 'bad' : 'dim');
/** Everybody the studio has dealt with, on one page: the people it has made films with, and the companies that release and show them. */
export function Relationships() {
  const { s } = useGame();
  const ties = businessTies(s);
  const people = Object.values(s.talent).filter((t) => t.retired === null).flatMap((t) => { const r = relOf(s, t.id, s.playerId); return r && (r.n > 0 || Math.abs(r.v) >= 8) ? [{ t, r }] : []; });
  const close = new Set(partnersOf(s, s.playerId).map((p) => p.id));
  const mine = new Set(people.filter((x) => x.r.n > 0).map((x) => x.t.id));
  const pairs = [...mine].flatMap((id) => partnersOf(s, id).filter((p) => s.talent[p.id]?.retired === null && (!mine.has(p.id) || p.id > id)).map((p) => ({ a: s.talent[id]!, b: s.talent[p.id]!, p }))).sort((x, y) => y.p.bond - x.p.bond);
  const found = discoveries(s, s.playerId).slice(0, 6);
  return (
    <div className="two even">
      <div className="stack s28">
        <Section title="People">
          <div className="panel">
            {people.length ? <Table label="Relationships with your studio" rows={people} sort="v" step={12} id={(x) => x.t.id} go={(x) => href('person', x.t.id)} columns={[
              { id: 'n', label: 'Name', left: true, main: true, up: true, key: (x) => x.t.name, show: (x) => <span className="row"><Portrait s={s} t={x.t} size={36} /><span><TalentLink t={x.t} /><span className="small dim" style={{ display: 'block' }}>{KIND_NAME[x.t.kind][0]}{close.has(x.t.id) && <span className="good">, regular partner</span>}</span></span></span> },
              { id: 'v', label: 'Feeling', key: (x) => x.r.v, show: (x) => <span className={tone(x.r.v)}>{relationWord(x.r.v)}</span> },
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
      <div className="stack s28">
        {found.length > 0 && <Section title="They started with you"><div className="panel rows">{found.map((x) => <TalentItem key={x.t.id} s={s} t={x.t} sub={`${x.part} in ${x.film.title}, ${yearAt(s, outWeek(x.film))}`} right={<span className="num">Fame {Math.round(x.t.fame)}</span>} />)}</div></Section>}
        <Partners title="Distributors" list={ties.filter((x) => x.kind === 'distributor')} none="Nobody has done business with you yet. Distributors see your film once critics have." />
        <Partners title="Theatre circuits" list={ties.filter((x) => x.kind === 'circuit')} none="No circuit has booked a film of yours. They keep more screens for people whose films fill seats." />
        <Rivalries id={s.playerId} />
      </div>
    </div>
  );
}
function Partners({ title, list, none }: { title: string; list: Tie[]; none: string }) {
  const { s } = useGame();
  const [all, setAll] = useState(false);
  const known = list.filter((x) => x.tie);
  const rows = all ? list : known.slice(0, 6);
  return (
    <Section title={title} action={<span className="small dim">{known.length ? `${known.length} of ${list.length} established` : 'Unestablished'}</span>}>
      <div className="panel rows">
        {!known.length && !all && <p className="pad dim">{none}</p>}
        {rows.map((x) => {
          const st = x.studioId !== null ? s.studios[x.studioId] : undefined;
          const body = <>{st && <Mark st={st} size={26} />}<span className="grow"><span className="strong" style={{ display: 'block' }}>{x.name}</span><span className="small dim">{x.note}</span></span><span className={x.tie ? tone(x.tie.v) : 'dimmer'}>{x.tie ? relationWord(x.tie.v) : 'Unestablished'}</span></>;
          return st && st.id !== player(s).id ? <a key={x.key} className="item" href={href('rival', st.id)}>{body}</a> : <div key={x.key} className="item">{body}</div>;
        })}
        {(all || list.length > rows.length) && <div className="center" style={{ padding: 8 }}><Button kind="quiet" small onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${list.length}`}</Button></div>}
      </div>
    </Section>
  );
}
