import { useMemo, useState } from 'react';
import { placeOf, pinName, strengths } from '../../../engine/insight/standing';
import type { Studio } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { href } from '../../router';
import { rebrand, togglePin } from '../../../engine/commands';
import { GENRE_DEFS, GENRE_LIST, GENRES } from '../../../engine/config/genres';
import { REGIONS } from '../../../engine/config/regions';
import { THEME_DEFS } from '../../../engine/config/themes';
import { player, regionalScore } from '../../../engine/core';
import { followings } from '../../../engine/systems/trust';
import { Bars } from '../../components/charts';
import { StudioMark } from '../../components/Logo';
import { type Look, LogoPicker } from '../../components/LogoPicker';
import { Button, Empty, Meter, Section, Sheet, Table } from '../../components/ui';
import { dateShort, inText, plural, yearText } from '../../format';
import { act, useGame } from '../../store';

/** What a studio is known for: earned from releases, not chosen. */
export function KnownFor({ id }: { id?: number }) {
  const { s } = useGame();
  const st = s.studios[id ?? s.playerId]!;
  const top = GENRES.map((g, i) => ({ g, v: st.identity.genre[i]! })).filter((x) => x.v >= 0.05).sort((a, b) => b.v - a.v).slice(0, 4);
  const pairs = Object.entries(st.identity.pair).filter(([, v]) => v >= 0.05).sort((a, b) => b[1] - a[1]).slice(0, 3).flatMap(([k]) => { const [g, t] = k.split('|'); return g && t && g in GENRE_DEFS && THEME_DEFS[t] ? [`${inText(THEME_DEFS[t]!.label)} ${GENRE_DEFS[g as keyof typeof GENRE_DEFS].label.toLowerCase()}`] : []; });
  return (
    <Section title="Known for">
      <div className="panel pad stack">
        {top.length ? top.map((x) => <Meter key={x.g} label={GENRE_LIST[GENRES.indexOf(x.g)]!.label} value={x.v * 100} />) : <p className="dim">Nothing yet. Audiences form a view from what the studio releases.</p>}
        {pairs.length > 0 && <p className="small dim">Best known for {pairs.join(', ')}.</p>}
      </div>
    </Section>
  );
}
/** What a company is among the best at, from the last three years. Nothing is said about the rest. */
export function StandsOut({ st }: { st: Studio }) {
  const { s, v } = useGame();
  const list = useMemo(() => strengths(s, st), [s, v, st]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!list.length) return null;
  return (
    <Section title="Among the best at" action={<a className="link small" href={href('industry', 'rankings', 'studios')}>Rankings</a>}>
      <ul className="lines">{list.map((x) => <li key={x.text}><span className="grow">{x.text}</span><b className="num end">{x.show}</b></li>)}</ul>
      <p className="small dim" style={{ marginTop: 6 }}>Films from the past three years.</p>
    </Section>
  );
}
const TH = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
/** Tables the player chose to watch. They are a view and not a task: nothing is asked and nothing is given. */
function Tracked() {
  const { s } = useGame();
  const pins = s.pins ?? [];
  return (
    <Section title="Tables you track" action={<a className="link small" href={href('industry', 'rankings', 'studios')}>{pins.length ? 'Add another' : 'Studio rankings'}</a>}>
      {pins.length ? (
        <ul className="panel rows">
          {pins.map((p) => {
            const { at, of, first } = placeOf(s, p, s.playerId);
            return (
              <li key={pinName(p)} className="item">
                <span className="grow stack s4">
                  <span className="strong">{pinName(p)}</span>
                  <span className="small dim">{at ? (at.place === 1 ? 'Nobody is ahead of you' : `${first!.st.name} leads with ${first!.show}`) : first ? `You have too few films to be placed. ${first.st.name} leads with ${first.show}` : 'Nobody is placed yet'}. {p.from ? `You were ${TH(p.from)} on ${dateShort(s, p.week)}.` : `Tracked since ${dateShort(s, p.week)}.`}</span>
                </span>
                {at && <span className="stack s4" style={{ textAlign: 'right' }}><b className="num nowrap">{TH(at.place)} of {of}</b><span className="small dim num">{at.show}</span></span>}
                <button type="button" className="iconbtn" aria-label={`Stop tracking ${pinName(p)}`} onClick={() => act((g) => togglePin(g, p))}><Icon name="close" size={16} /></button>
              </li>
            );
          })}
        </ul>
      ) : <div className="panel pad"><p className="dim">Any ranking of studios can be kept here, by genre, by period or among companies of your size.</p></div>}
    </Section>
  );
}
export function Identity() {
  const { s } = useGame();
  const st = player(s);
  const [edit, setEdit] = useState(false);
  const themes = Object.entries(st.identity.theme).filter(([k, v]) => v >= 0.05 && THEME_DEFS[k]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const loyal = followings(st);
  const past = st.yearly.filter((y) => y.standing);
  return (
    <div className="two">
      <div className="stack s28">
        <StandsOut st={st} />
        <KnownFor />
        <Section title="Themes">
          <div className="panel pad stack">{themes.length ? themes.map(([k, v]) => <Meter key={k} label={THEME_DEFS[k]!.label} value={v * 100} />) : <p className="dim">None yet.</p>}</div>
        </Section>
        <Section title="Following">
          {loyal.length ? <div className="stack s8"><ul className="panel rows">{loyal.map((x) => <li key={x.genre + x.theme} className="item"><span className="grow strong">{THEME_DEFS[x.theme]?.label ?? x.theme} {GENRE_DEFS[x.genre].label.toLowerCase()}</span><span className="small dim">{x.strong ? 'A loyal audience' : 'A growing audience'}</span></li>)}</ul><p className="small dim">These people turn out for a film like the ones they enjoyed, and fewer do when it comes again too soon. A film of another kind is judged on its own, and costs you nothing here.</p></div> : <div className="panel pad"><p className="dim">No audience follows the studio yet. Films people like build one.</p></div>}
        </Section>
        <Section title="How it has changed">
          <div className="panel">{past.length ? <Table label="Reputation by year" rows={[...past].reverse()} id={(y) => y.year} columns={[
            { id: 'y', label: 'End of', left: true, show: (y) => yearText(y.year) }, { id: 'k', label: 'Known for', left: true, show: (y) => (y.standing!.known ? GENRE_DEFS[y.standing!.known as keyof typeof GENRE_DEFS].label : <span className="dimmer">Nothing yet</span>) },
            { id: 'r', label: 'Recognition', show: (y) => y.standing!.recognition }, { id: 'p', label: 'Prestige', show: (y) => y.standing!.prestige }, { id: 'c', label: 'Commercial', show: (y) => y.standing!.commercial },
          ]} /> : <Empty title="Nothing to compare yet">Each year is recorded as it ends.</Empty>}</div>
        </Section>
      </div>
      <div className="stack s28">
        <Section title="Logo"><div className="panel pad row" style={{ gap: 16 }}><StudioMark mark={st.mark} color={st.color} accent={st.accent} initials={st.initials} name={st.name} size={84} title={`${st.name} logo`} /><div className="stack s8"><p className="dim">For looks only.</p><div><Button small onClick={() => setEdit(true)}>Change the logo</Button></div></div></div></Section>
        <Section title="Recognition by region"><div className="panel pad"><Bars max={100} show={(x) => String(Math.round(x))} items={REGIONS.map((r, i) => ({ key: r.id, label: r.name, value: regionalScore(st.recognition, st.regional, i) }))} /></div></Section>
        <Tracked />
        <p className="small dim">A reputation helps films of the same kind. It never limits what else the studio can make.{st.recent.length > 0 && ` Audiences have seen ${plural(st.recent.length, 'film')} from you in the past two years.`}</p>
      </div>
      {edit && <Rebrand onClose={() => setEdit(false)} />}
    </div>
  );
}
function Rebrand({ onClose }: { onClose: () => void }) {
  const { s } = useGame();
  const st = player(s);
  const [look, setLook] = useState<Look>({ mark: st.mark, color: st.color, accent: st.accent, initials: st.initials });
  return (
    <Sheet title="Change the logo" wide onClose={onClose} footer={<div className="actions"><Button kind="primary" onClick={() => { if (act((g) => rebrand(g, look), 'The new logo is up.')) onClose(); }}>Use this logo</Button><Button onClick={onClose}>Cancel</Button></div>}>
      <LogoPicker look={look} name={st.name} onChange={setLook} />
    </Sheet>
  );
}
