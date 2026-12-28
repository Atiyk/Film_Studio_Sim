import type { AwardRecord } from '../../engine/types';
import { FilmLink, TalentLink } from '../lib';
import { Icon } from '../components/Icon';
import { useGame } from '../store';
import { nextDates } from '../../engine/systems/awards';
import { dateShort } from '../format';

export function AwardsTable({ rec }: { rec: AwardRecord }) {
  const { s } = useGame();
  const night = nextDates(s.week).find((x) => x.show === rec.show && x.what === 'ceremony');
  const done = rec.categories.some((c) => c.winner >= 0);
  return (
    <div className="stack">
      {!done && night && <p className="dim">The nominees are out. Winners are named {dateShort(s, night.week)}.</p>}
      <div className="panel rows">
        {rec.categories.map((c) => {
          const order = c.nominees.map((n, i) => ({ n, won: i === c.winner })).sort((a, b) => Number(b.won) - Number(a.won));
          return (
            <section key={c.name} className="pad">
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
