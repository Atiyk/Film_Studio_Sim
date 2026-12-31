import { useState } from 'react';
import type { AwardRecord } from '../../engine/types';
import { awardRecords } from '../../engine/insight/records';
import { href } from '../router';
import { FilmLink, TalentLink } from '../lib';
import { Icon } from '../components/Icon';
import { Poster } from '../components/Poster';
import { useGame } from '../store';
import { nextDates, SHOWS, showName } from '../../engine/systems/awards';
import { Empty, Section, Select } from '../components/ui';
import { dateShort, yearText } from '../format';

export function AwardsTable({ rec }: { rec: AwardRecord }) {
  const { s } = useGame();
  const night = nextDates(s.week).find((x) => x.show === rec.show && x.what === 'ceremony');
  const done = rec.categories.some((c) => c.winner >= 0);
  const all = rec.categories.flatMap((c) => c.nominees.map((n, i) => ({ c, n, won: i === c.winner })));
  const yours = all.filter((x) => s.films[x.n.filmId]?.studioId === s.playerId);
  const top = rec.categories[0];
  const best = done && top ? s.films[top.nominees[top.winner]?.filmId ?? -1] : undefined;
  const wins = yours.filter((x) => x.won);
  return (
    <div className="stack">
      {best && (
        <a className="cover" href={href('film', best.id)}>
          <Poster f={best} width={104} />
          <span className="stack s4"><span className="small dim">{top!.name}</span><span className="cover-title">{best.title}</span><span className="dim">{s.studios[best.studioId]!.name}{(() => { const n = all.filter((x) => x.won && x.n.filmId === best.id).length; return n > 1 ? `, ${n} awards in all` : ''; })()}</span></span>
        </a>
      )}
      {yours.length > 0 && <p className="strong">{done ? (wins.length ? `You won ${wins.length} of the ${yours.length} you were up for: ${wins.map((x) => x.c.name).join(', ')}.` : `You were up for ${yours.length} and won none this time.`) : `You are up for ${yours.length}: ${yours.map((x) => x.c.name).join(', ')}.`}</p>}
      {!done && night && <p className="dim">The nominees are out. Winners are named {dateShort(s, night.week)}.</p>}
      <div className="honours">
        {rec.categories.map((c) => {
          const order = c.nominees.map((n, i) => ({ n, won: i === c.winner })).sort((a, b) => Number(b.won) - Number(a.won));
          return (
            <section key={c.name}>
              <h3>{c.name}</h3>
              <ul className="small" style={{ marginTop: 4 }}>
                {order.map(({ n, won }, i) => {
                  const f = s.films[n.filmId]!;
                  const t = n.talentId !== null ? s.talent[n.talentId] : null;
                  return (
                    <li key={i} className="row s6" style={{ padding: '3px 0', fontSize: won ? 16 : 14 }}>
                      <span style={{ width: 18 }} className="warn">{won && <Icon name="award" size={18} />}</span>
                      <span className={won ? undefined : 'dim'}>{t ? <><TalentLink t={t} />, {f.title}</> : <FilmLink f={f} />}{won && <span className="vh"> (winner)</span>}</span>
                      {f.studioId === s.playerId && <span className="tag accent">Yours</span>}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export function Awards() {
  const { s } = useGame();
  const [i, setI] = useState(-1);
  const rec = s.awards[i] ?? s.awards[s.awards.length - 1];
  const dates = nextDates(s.week);
  const records = awardRecords(s);
  return (
    <div className="two">
      {rec ? (
        <Section title={`${showName(rec.show)}, films of ${yearText(rec.year)}`} action={<div style={{ width: 210 }}><Select label="Ceremony" hideLabel value={s.awards.indexOf(rec)} onChange={setI} options={s.awards.map((a, k) => ({ id: k, label: `${a.show === 'lanterns' ? 'Lanterns' : SHOWS[a.show].short}, ${yearText(a.year)}` })).reverse()} /></div>}>
          <AwardsTable rec={rec} />
        </Section>
      ) : <div className="panel"><Empty title="No ceremony has been held yet">Awards honor the year before, so the first come after a full year of releases.</Empty></div>}
      <div className="stack s28">
      {records.length > 0 && <Section title="In the record book"><ul className="panel rows">{records.map((x) => <li key={x.text}><a className="item" style={{ minHeight: 44 }} href={x.filmId !== undefined ? href('film', x.filmId) : x.talentId !== undefined ? href('person', x.talentId) : x.studioId === s.playerId ? href('studio') : href('rival', x.studioId!)}>{x.text}</a></li>)}</ul></Section>}
      <Section title="Awards season">
        <div className="panel rows">{dates.map((d) => <div key={d.show + d.what} className="item"><span className="grow"><span className="strong" style={{ display: 'block' }}>{SHOWS[d.show].name}</span><span className="small dim">{d.what === 'nominations' ? 'Nominations' : 'Ceremony'}</span></span><span className="num">{dateShort(s, d.week)}</span></div>)}</div>
        <p className="small dim" style={{ marginTop: 8 }}>The Meridians like films people saw. The Laurels like daring ones. When a film of yours is in the running you will be asked whether to campaign.</p>
      </Section>
      </div>
    </div>
  );
}
