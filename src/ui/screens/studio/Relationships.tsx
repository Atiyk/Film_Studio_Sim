import { useState } from 'react';
import { outWeek, player, relOf } from '../../../engine/core';
import { discoveries } from '../../../engine/insight/partnerships';
import { businessTies, type Tie } from '../../../engine/insight/studio';
import { partnersOf } from '../../../engine/systems/partners';
import { Rivalries } from '../../components/Rivalries';
import { Button, Empty, Section } from '../../components/ui';
import { plural, yearAt } from '../../format';
import { Mark, relationWord, TalentItem } from '../../lib';
import { href } from '../../router';
import { useGame } from '../../store';

const tone = (v: number) => (v >= 10 ? 'good' : v <= -10 ? 'bad' : 'dim');
export function Relationships() {
  const { s } = useGame();
  const ties = businessTies(s);
  const people = Object.values(s.talent).filter((t) => t.retired === null).map((t) => ({ t, r: relOf(s, t.id, s.playerId) })).filter((x) => x.r && (x.r.n > 0 || Math.abs(x.r.v) >= 8)).sort((a, b) => b.r!.v - a.r!.v);
  const partners = new Set(partnersOf(s, s.playerId).map((p) => p.id));
  const found = discoveries(s, s.playerId).slice(0, 6);
  const shown = people.length > 8 ? [...people.slice(0, 5), ...people.slice(-3)] : people;
  return (
    <div className="two even">
      <div className="stack s28">
        <Partners title="Distributors" list={ties.filter((x) => x.kind === 'distributor')} none="Nobody has done business with you yet. Distributors see your film once critics have." />
        <Partners title="Theatre circuits" list={ties.filter((x) => x.kind === 'circuit')} none="No circuit has booked a film of yours. They keep more screens for people whose films fill seats." />
        <Rivalries id={s.playerId} />
      </div>
      <div className="stack s28">
      {found.length > 0 && <Section title="They started with you"><div className="panel rows">{found.map((x) => <TalentItem key={x.t.id} s={s} t={x.t} sub={`${x.part} in ${x.film.title}, ${yearAt(s, outWeek(x.film))}`} right={<span className="num">Fame {Math.round(x.t.fame)}</span>} />)}</div></Section>}
      <Section title="People" action={<a className="link small" href={href('talent', 'relationships')}>All relationships</a>}>
        <div className="panel rows">
          {shown.map(({ t, r }) => <TalentItem key={t.id} s={s} t={t} sub={partners.has(t.id) ? 'Regular partner of the studio' : r!.n ? `${plural(r!.n, 'film')} together` : 'No films together'} right={<span className={tone(r!.v)}>{relationWord(r!.v)}</span>} />)}
          {!shown.length && <Empty title="No history with anyone">People remember how they were paid, how the shoot went, and how the film did.</Empty>}
        </div>
      </Section>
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
