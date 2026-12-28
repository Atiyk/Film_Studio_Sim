import { GENRE_DEFS, GENRES } from '../../engine/config/genres';
import { REGIONS } from '../../engine/config/regions';
import { IMPORTANCE, TRAITS } from '../../engine/config/story';
import { ageOf, regionalScore, relOf, relValue } from '../../engine/core';
import { earliestFree, marketRate } from '../../engine/systems/casting';
import type { Film, Talent } from '../../engine/types';
import { Back } from '../components/Back';
import { Bars } from '../components/charts';
import { Icon } from '../components/Icon';
import { Portrait } from '../components/Portrait';
import { Empty, Facts, Meter, Note, Section, Table } from '../components/ui';
import { date, dateShort, short, usd, yearOf } from '../format';
import { FilmLink, isOut, isPublic, relationWord, TalentItem, waitingFilms, worldwide } from '../lib';
import { href } from '../router';
import { useGame } from '../store';
import { KIND_NAME, SKILLS } from '../talentTools';

export function Person({ t }: { t: Talent }) {
  const { s } = useGame();
  const films = t.films.map((id) => s.films[id]).filter((f): f is Film => !!f).sort((a, b) => (b.release?.week ?? b.created) - (a.release?.week ?? a.created));
  const roleIn = (f: Film) => { const c = f.characters.find((x) => x.actorId === t.id); return c ? `${c.name}, ${IMPORTANCE[c.importance].label.toLowerCase()}` : f.directorId === t.id ? 'Director' : f.script.writerId === t.id ? 'Writer' : ''; };
  const perfOf = (f: Film) => f.characters.find((x) => x.actorId === t.id)?.perf;
  const rel = relOf(s, t.id, s.playerId);
  const free = earliestFree(t, s.week, 6);
  const wins = films.flatMap((f) => f.awards.filter((a) => a.talentId === t.id).map((a) => ({ ...a, f })));
  const ahead = t.bookings.filter((b) => b.end > s.week).sort((a, b) => a.start - b.start);
  const mates = new Map<number, number>();
  for (const f of films) for (const id of new Set([f.directorId, f.script.writerId, ...f.characters.map((c) => c.actorId)])) if (id !== null && id !== t.id && s.talent[id]) mates.set(id, (mates.get(id) ?? 0) + 1);
  const known = [...mates].map(([id, n]) => ({ o: s.talent[id]!, n, v: relValue(s, t.id, id) })).filter((x) => x.n > 1 || Math.abs(x.v) >= 12).sort((a, b) => b.v - a.v);
  const casting = waitingFilms(s).filter((f) => f.stage === (t.kind === 'writer' ? 'concept' : 'packaging'));
  const drift = t.skills.map((x, i) => x - t.prev[i]!);
  return (
    <>
      <Back to="talent" />
      <div className="row top" style={{ gap: 18, marginBottom: 20 }}>
        <Portrait s={s} t={t} size={104} />
        <div className="stack s8 grow">
          <h1>{t.name}</h1>
          <p className="dim">{KIND_NAME[t.kind][0]}, {ageOf(s, t)}. Working since {yearOf(s, t.debut)}.{t.retired !== null && ` Retired ${yearOf(s, t.retired)}.`}</p>
          <p>{t.traits.map((x) => TRAITS[x].label).join(', ')}</p>
        </div>
      </div>
      <Facts items={[['Fame', Math.round(t.fame)], ['Reputation', Math.round(t.reputation)], ['Followers', short(t.followers)], ['Usual fee', usd(marketRate(t))], ['With your studio', relationWord(rel?.v ?? 0)]]} />
      <div className="two" style={{ marginTop: 24 }}>
        <div className="stack s28">
          {t.retired === null && (
            <Section title="Availability">
              <div className="panel pad stack s8">
                <p>{free <= s.week ? 'Free now.' : `Next free for six weeks from ${date(s, free)}.`}{t.awayUntil > s.week && ` Away from work until ${dateShort(s, t.awayUntil)}.`}</p>
                {ahead.map((b) => { const f = s.films[b.filmId]; return <div key={b.filmId} className="row between small"><span className="clip">{f && (isPublic(f) || f.studioId === s.playerId) ? <FilmLink f={f} /> : 'Unannounced film'}</span><span className="dim nowrap">{dateShort(s, b.start)} to {dateShort(s, b.end)}</span></div>; })}
                {casting.map((f) => <a key={f.id} className="link small" href={href('film', f.id, t.kind === 'writer' ? 'script' : 'cast')}>{t.kind === 'writer' ? 'Find a writer for' : 'Casting'} {f.title}</a>)}
              </div>
            </Section>
          )}
          <Section title="Films">
            <div className="panel">
              {films.length ? (
                <Table label="Filmography" rows={films} step={20} go={(f) => href('film', f.id)} id={(f) => f.id} columns={[
                  { id: 'y', label: 'Year', left: true, key: (f) => f.release?.week ?? 1e9, show: (f) => (f.release && isOut(f) ? yearOf(s, f.release.week) : 'Coming') },
                  { id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{roleIn(f)}</div></> },
                  { id: 'c', label: 'Critics', key: (f) => f.reception?.critics ?? -1, show: (f) => (f.reception ? `${f.reception.critics}%` : '') },
                  ...(t.kind === 'actor' ? [{ id: 'p', label: 'Performance', hide: true, key: (f: Film) => perfOf(f) ?? -1, show: (f: Film) => (isOut(f) && perfOf(f) ? Math.round(perfOf(f)!) : '') }] : []),
                  { id: 'g', label: 'Worldwide', key: worldwide, show: (f) => (worldwide(f) ? usd(worldwide(f)) : '') },
                ]} />
              ) : <Empty title="No credits yet">Everyone starts somewhere.</Empty>}
            </div>
          </Section>
          {t.log.length > 0 && <Section title="Career"><ul className="panel rows">{[...t.log].reverse().slice(0, 12).map((x, i) => <li key={i} className="pad" style={{ paddingBlock: 9 }}><span className="dim small num">{date(s, x.week)}</span><div>{x.text}</div></li>)}</ul></Section>}
        </div>
        <div className="stack s28">
          <Section title="Ability">
            <div className="panel pad stack">
              {SKILLS[t.kind].map((n, i) => <Meter key={n} label={<>{n}{Math.abs(drift[i]!) >= 1 && <span className={`small ${drift[i]! > 0 ? 'good' : 'bad'}`}> {drift[i]! > 0 ? 'up' : 'down'} {Math.abs(drift[i]!).toFixed(0)} this year</span>}</>} value={t.skills[i]!} />)}
              {t.traits.map((x) => <p key={x} className="small dim"><span className="strong">{TRAITS[x].label}.</span> {TRAITS[x].note}</p>)}
            </div>
          </Section>
          <Section title="Genres">
            <div className="panel">
              <Table label="Genre ability, public image and preference" rows={GENRES.map((g, i) => ({ g, i }))} id={(x) => x.g} columns={[
                { id: 'g', label: 'Genre', left: true, show: (x) => GENRE_DEFS[x.g].label },
                { id: 'a', label: 'Ability', key: (x) => t.prof[x.i]!, show: (x) => Math.round(t.prof[x.i]!) },
                { id: 'k', label: 'Known for', key: (x) => t.assoc[x.i]!, show: (x) => Math.round(t.assoc[x.i]!) },
                { id: 'w', label: 'Interest', key: (x) => t.pref[x.i]!, show: (x) => (t.pref[x.i]! > 0.35 ? <span className="good">Keen</span> : t.pref[x.i]! < -0.35 ? <span className="bad">Reluctant</span> : <span className="dim">Open</span>) },
              ]} />
              <p className="small dim pad" style={{ paddingTop: 6 }}>Ability is what they can do. Known for is what audiences expect from them.</p>
            </div>
          </Section>
          <Section title="Popularity by region"><div className="panel pad"><Bars max={100} show={(x) => String(Math.round(x))} items={REGIONS.map((r, i) => ({ key: r.id, label: r.name, value: regionalScore(t.fame, t.regional, i) }))} /></div></Section>
          {known.length > 0 && <Section title="Relationships"><div className="panel rows">{known.slice(0, 5).map(({ o, n, v }) => <TalentItem key={o.id} s={s} t={o} sub={`${n} film${n > 1 ? 's' : ''} together`} right={<span className={v >= 10 ? 'good' : v <= -10 ? 'bad' : 'dim'}>{relationWord(v)}</span>} />)}</div></Section>}
          {wins.length > 0 && <Section title="Awards"><ul className="panel rows">{wins.map((a, i) => <li key={i} className="item" style={{ minHeight: 44 }}><span className={a.won ? 'warn' : 'dimmer'}><Icon name="award" size={18} /></span><span className="grow">{a.category}<span className="small dim">, {a.f.title}</span></span><span className="small dim">{a.won ? 'Won' : 'Nominated'}, {a.year}</span></li>)}</ul></Section>}
          {(rel?.v ?? 0) < -30 && <Note tone="warn">There is bad blood here. Time helps a little. A good offer on a good film helps more.</Note>}
        </div>
      </div>
    </>
  );
}
