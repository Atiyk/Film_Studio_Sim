import { received } from '../../../engine/insight/received';
import { spread } from '../../../engine/insight/ratings';
import { receptionNote } from '../../../engine/systems/audience';
import { unsettled } from '../../../engine/systems/reception';
import type { Film, GameState, Reception } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { LineChart } from '../../components/charts';
import { Section } from '../../components/ui';
import { dateShort, num, pct, yearOf, yearText } from '../../format';
import { href } from '../../router';
import { criticQuotes, publicQuotes, reasonLabel } from '../../reviews';
import { useGame } from '../../store';

/** Three outside services with their own readers, scales and habits. Each is drawn as its own product. */
export function RatingsTab({ f }: { f: Film }) {
  const { s } = useGame();
  const r = f.reception!;
  const open = r.votes > 0;
  const note = receptionNote(f);
  const said = received(s, f);
  const moving = open && f.stage === 'released' && unsettled(f, s.week) > 0;
  return (
    <div className="stack s28">
      <div className="platforms">
        <CriticWire f={f} r={r} />
        <FilmIndex f={f} r={r} />
        <Framebook f={f} r={r} />
      </div>
      {(said.length > 0 || note) && (
        <Section title="How it was received">
          <dl className="panel said">
            {said.map((x) => <div key={x.text}><dt>{x.who}</dt><dd>{x.text}</dd></div>)}
            {note && <div><dt>Audiences</dt><dd>{note.text}</dd></div>}
          </dl>
        </Section>
      )}
      {r.reasons.length > 0 && (
        <Section title="What people point to">
          <div className="chips">{[...r.reasons].sort((a, b) => b.weight - a.weight).map((x, i) => <span key={i} className={`tag ${x.good ? 'good' : 'bad'}`}><Icon name={x.good ? 'up' : 'down'} size={13} />{reasonLabel(s, x)}</span>)}</div>
        </Section>
      )}
      {r.history.length > 1 && (
        <Section title="Since it opened" action={<span className="small dim">{moving ? 'Still moving' : 'Settled'}</span>}>
          <div className="platforms">
            {([['CriticWire', 'critics', (x: number) => `${Math.round(x)}%`, 6], ['FilmIndex', 'audience', (x: number) => x.toFixed(1), 0.5], ['Framebook', 'fans', (x: number) => x.toFixed(1), 0.3]] as const).map(([name, key, show, room]) => {
              const points = r.history.map((x) => x[key]);
              return <div key={key} className="panel pad stack s8"><h3>{name}</h3><LineChart label={`${name} by week`} height={130} labels={r.history.map((x) => dateShort(s, x.week))} show={show} floor={Math.min(...points) - room} series={[{ name, color: 'var(--c0)', points }]} /></div>;
            })}
          </div>
        </Section>
      )}
    </div>
  );
}
const word = (x: number) => (x >= 85 ? 'Acclaimed' : x >= 65 ? 'Well reviewed' : x >= 45 ? 'Divided' : x >= 25 ? 'Poorly reviewed' : 'Panned');
function CriticWire({ f, r }: { f: Film; r: Reception }) {
  const { s } = useGame();
  const good = Math.round((r.critics / 100) * r.reviews);
  return (
    <section className="platform wire" aria-label="CriticWire">
      <header><span className="brand">CriticWire</span><span className="small">{num(r.reviews)} reviews</span></header>
      <div className="row" style={{ gap: 16 }}><b className="big">{r.critics}%</b><div><div className="strong">{word(r.critics)}</div><div className="small dim">of critics recommend it</div></div></div>
      <div>
        <div className="split" role="img" aria-label={`${num(good)} for, ${num(r.reviews - good)} against`}><span style={{ width: `${r.critics}%` }} /></div>
        <div className="row between small" style={{ marginTop: 5 }}><span>{num(good)} for</span><span>{num(r.reviews - good)} against</span></div>
      </div>
      <ul className="stack">
        {criticQuotes(s, f, 4).map((q, i) => <li key={i} className="row top s8"><span className={q.good ? 'good' : 'bad'}><Icon name={q.good ? 'check' : 'close'} size={17} /><span className="sr">{q.good ? 'For' : 'Against'}</span></span><div><p>{q.text}</p><div className="small dim">{q.by}, {q.outlet}</div></div></li>)}
      </ul>
    </section>
  );
}
/** Where the public's mark puts a film among everything that opened in its year. Null until there are enough to compare. */
function placeOf(s: GameState, f: Film): { place: number; of: number } | null {
  if (!f.release || !f.reception?.votes) return null;
  const y = yearOf(s, f.release.week);
  const all = Object.values(s.films).filter((x) => x.release?.weeks.length && x.reception?.votes && !x.archival && yearOf(s, x.release.week) === y);
  return all.length < 10 ? null : { place: all.filter((x) => x.reception!.audience > f.reception!.audience).length + 1, of: all.length };
}
function FilmIndex({ f, r }: { f: Film; r: Reception }) {
  const { s } = useGame();
  const at = placeOf(s, f);
  const director = f.directorId !== null ? s.talent[f.directorId] : undefined;
  const leads = f.characters.filter((c) => c.importance === 'lead' && c.actorId !== null).map((c) => s.talent[c.actorId!]!);
  const rows = r.votes ? spread(r.audience, 1, 10, 1).reverse() : [];
  const top = Math.max(...rows.map((x) => x.share), 0.01);
  return (
    <section className="platform index" aria-label="FilmIndex">
      <header><span className="brand">Film<i>Index</i></span><span className="small">{r.votes ? `${num(r.votes)} votes` : 'No votes yet'}</span></header>
      {r.votes ? (
        <>
          <div className="row base" style={{ gap: 6 }}><b className="big">{r.audience.toFixed(1)}</b><span className="dim">out of 10</span></div>
          <table className="votes"><caption className="sr">Votes by mark</caption><tbody>
            {rows.map((x) => <tr key={x.mark}><th scope="row">{x.mark}</th><td className="fillcell"><span className="fill" style={{ width: `${(x.share / top) * 100}%` }} /></td><td className="num">{pct(x.share)}</td></tr>)}
          </tbody></table>
          <dl className="record">
            {at && <div><dt>Films of {yearText(yearOf(s, f.release!.week))}</dt><dd>{num(at.place)} of {num(at.of)}</dd></div>}
            {director && <div><dt>Director</dt><dd><a className="link" href={href('person', director.id)}>{director.name}</a></dd></div>}
            {leads.length > 0 && <div><dt>{leads.length > 1 ? 'Leads' : 'Lead'}</dt><dd>{leads.map((t, i) => <span key={t.id}>{i > 0 && ', '}<a className="link" href={href('person', t.id)}>{t.name}</a></span>)}</dd></div>}
          </dl>
        </>
      ) : <p className="dim">The public votes once the film opens.</p>}
    </section>
  );
}
function Framebook({ f, r }: { f: Film; r: Reception }) {
  const { s } = useGame();
  const bars = r.votes ? spread(r.fans, 0.5, 5, 0.5) : [];
  const top = Math.max(...bars.map((x) => x.share), 0.01);
  return (
    <section className="platform frame" aria-label="Framebook">
      <header><span className="brand">Framebook</span><span className="small">{r.votes ? `${num(r.fanVotes)} members` : 'No entries yet'}</span></header>
      {r.votes ? (
        <>
          <div className="row" style={{ gap: 12 }}><b className="big">{r.fans.toFixed(1)}</b><Stars n={r.fans} size={20} /></div>
          <div>
            <div className="stand" role="img" aria-label={bars.map((x) => `${x.mark} stars ${pct(x.share)}`).join(', ')}>{bars.map((x) => <span key={x.mark} title={`${x.mark} stars, ${pct(x.share)}`} style={{ height: `${Math.max(3, (x.share / top) * 100)}%` }} />)}</div>
            <div className="row between small dim" style={{ marginTop: 5 }}><span>Half a star</span><span>Five stars</span></div>
          </div>
          <ul className="stack">
            {publicQuotes(s, f, 3).map((q, i) => <li key={i} className="entry"><div className="row between"><span className="strong">{q.by}</span><Stars n={q.good ? Math.min(5, Math.max(3.5, Math.round(r.fans * 2) / 2 + 0.5)) : Math.max(0.5, Math.min(2.5, Math.round(r.fans * 2) / 2 - 1))} size={14} /></div><p>{q.text}</p></li>)}
          </ul>
        </>
      ) : <p className="dim">Members log it once they have seen it.</p>}
    </section>
  );
}
const STAR = 'M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z';
function Stars({ n, size }: { n: number; size: number }) {
  return (
    <span className="stars" role="img" aria-label={`${n.toFixed(1)} of 5 stars`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const part = Math.max(0, Math.min(1, n - i));
        return <svg key={i} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={STAR} fill="var(--line-strong)" /><path d={STAR} fill="currentColor" style={{ clipPath: `inset(0 ${100 - part * 100}% 0 0)` }} /></svg>;
      })}
    </span>
  );
}
