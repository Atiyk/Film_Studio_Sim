import { useState } from 'react';
import { careerPhase, highlights } from '../../engine/insight/careers';
import { honoursOf } from '../../engine/insight/records';
import { collaborations } from '../../engine/insight/partnerships';
import { career } from '../../engine/insight/people';
import { PACT_DEFS, pactOf } from '../../engine/systems/agreements';
import { liveProposals } from '../../engine/systems/proposals';
import { showName } from '../../engine/systems/awards';
import { partnersOf } from '../../engine/systems/partners';
import { tieOf } from '../../engine/systems/events';
import { StarButton } from '../components/Compare';
import { PactSheet } from '../components/PactSheet';
import { GENRE_DEFS, GENRES } from '../../engine/config/genres';
import { REGIONS } from '../../engine/config/regions';
import { IMPORTANCE, TRAITS } from '../../engine/config/story';
import { outWeek, ageOf, regionalScore, relOf, relValue } from '../../engine/core';
import { earliestFree, marketRate } from '../../engine/systems/casting';
import type { Film, Talent } from '../../engine/types';
import { Back } from '../components/Back';
import { Bars } from '../components/charts';
import { Icon } from '../components/Icon';
import { Portrait } from '../components/Portrait';
import { Button, Empty, Facts, KV, Meter, Note, Section, Table } from '../components/ui';
import { date, dateShort, short, usd, yearAt, yearText } from '../format';
import { FilmLink, isOut, isPublic, relationWord, reviewsOf, TalentItem, waitingFilms, worldwide } from '../lib';
import { href } from '../router';
import { useGame } from '../store';
import { KIND_NAME, SKILLS } from '../talentTools';

export function Person({ t }: { t: Talent }) {
  const { s } = useGame();
  const films = t.films.map((id) => s.films[id]).filter((f): f is Film => !!f).sort((a, b) => (outWeek(b)) - (outWeek(a)));
  const roleIn = (f: Film) => { const c = f.characters.find((x) => x.actorId === t.id); return c ? `${c.name}, ${IMPORTANCE[c.importance].label.toLowerCase()}` : f.directorId === t.id ? 'Director' : f.script.writerId === t.id ? 'Writer' : ''; };
  const perfOf = (f: Film) => f.characters.find((x) => x.actorId === t.id)?.perf;
  const rel = relOf(s, t.id, s.playerId);
  const free = earliestFree(t, s.week, 6);
  const wins = honoursOf(s, { talentId: t.id });
  const ahead = t.bookings.filter((b) => b.end > s.week).sort((a, b) => a.start - b.start);
  const mates = new Map<number, number>();
  for (const f of films) for (const id of new Set([f.directorId, f.script.writerId, ...f.characters.map((c) => c.actorId)])) if (id !== null && id !== t.id && s.talent[id]) mates.set(id, (mates.get(id) ?? 0) + 1);
  const known = [...mates].map(([id, n]) => ({ o: s.talent[id]!, n, v: relValue(s, t.id, id) })).filter((x) => x.n > 1 || Math.abs(x.v) >= 12).sort((a, b) => b.v - a.v);
  const casting = waitingFilms(s).filter((f) => f.stage === (t.kind === 'writer' ? 'concept' : 'packaging'));
  const c = career(s, t);
  const pact = pactOf(s, t);
  const tie = tieOf(s, t);
  const [deal, setDeal] = useState(false);
  const team = new Set(partnersOf(s, t.id).map((p) => p.id));
  const phase = careerPhase(s, t);
  const best = highlights(s, t);
  const drift = t.skills.map((x, i) => x - t.prev[i]!);
  return (
    <>
      <Back to="talent" />
      <div className="row top" style={{ gap: 18, marginBottom: 20 }}>
        <Portrait s={s} t={t} size={104} />
        <div className="stack s8 grow">
          <h1>{t.name}</h1>
          <p className="dim">{KIND_NAME[t.kind][0]}, {ageOf(s, t)}. {t.debut < 0 ? 'Working since before Year 1.' : `Working since ${yearAt(s, t.debut)}.`}{t.retired !== null && ` Retired in ${yearAt(s, t.retired)}.`}</p>
          {t.retired === null && <p><span className="tag">{phase.label}</span> <span className="dim">{phase.why}</span></p>}
          <p>{t.traits.map((x) => TRAITS[x].label).join(', ')}</p>
        </div>
        <StarButton id={t.id} name={t.name} />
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
          {best.length > 0 && <Section title="Highlights"><ul className="panel rows">{best.map((h) => <li key={h.text}><a className="item" style={{ minHeight: 44 }} href={h.film ? href('film', h.film.id) : href('person', h.other!)}><span className="grow">{h.text}</span><Icon name="right" size={16} /></a></li>)}</ul></Section>}
          <Section title="Films">
            <div className="panel">
              {films.length ? (
                <Table label="Filmography" rows={films} step={20} go={(f) => href('film', f.id)} id={(f) => f.id} columns={[
                  { id: 'y', label: 'Year', left: true, key: (f) => f.release?.week ?? 1e9, show: (f) => (isOut(f) ? yearAt(s, outWeek(f)) : 'Coming') },
                  { id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{roleIn(f)}</div></> },
                  { id: 'c', label: 'Critics', key: (f) => reviewsOf(s, f)?.critics ?? -1, show: (f) => (reviewsOf(s, f) ? `${reviewsOf(s, f)!.critics}%` : '') },
                  ...(t.kind === 'actor' ? [{ id: 'p', label: 'Performance', hide: true, key: (f: Film) => perfOf(f) ?? -1, show: (f: Film) => (isOut(f) && perfOf(f) ? Math.round(perfOf(f)!) : '') }] : []),
                  { id: 'g', label: 'Worldwide', key: worldwide, show: (f) => (worldwide(f) ? usd(worldwide(f)) : isOut(f) ? 'Digital' : '') },
                ]} />
              ) : <Empty title="No credits yet">Everyone starts somewhere.</Empty>}
            </div>
          </Section>
          <Partnerships t={t} />
          {t.log.length > 0 && <Section title="Career"><ul className="panel rows">{[...t.log].reverse().slice(0, 12).map((x, i) => <li key={i} className="pad" style={{ paddingBlock: 9 }}><span className="dim small num">{date(s, x.week)}</span><div>{x.text}</div></li>)}</ul></Section>}
        </div>
        <div className="stack s28">
          {c.films.length > 0 && (
            <Section title="Track record">
              <div className="panel pad"><KV items={[['Released films', c.films.length], t.kind === 'actor' && ['Leads and supporting', `${c.leads} and ${c.supporting}`], ['Career box office', usd(c.gross)], c.best && ['Biggest film', <FilmLink key="b" f={c.best} />], c.critics !== null && ['Critics, on average', `${Math.round(c.critics)}%`], c.audience !== null && ['Audience, on average', c.audience.toFixed(1)], t.kind !== 'actor' && c.budget !== null && ['Usual budget', usd(c.budget)], ['Earned from films', usd(c.earned)], c.nominations > 0 && ['Awards', `${c.wins} from ${c.nominations} nomination${c.nominations === 1 ? '' : 's'}`], c.genres.length > 0 && ['Mostly makes', c.genres.slice(0, 2).map((g) => `${GENRE_DEFS[g.genre].label} (${g.n})`).join(', ')]]} /></div>
            </Section>
          )}
          {t.retired === null && (
            <Section title="Working together">
              <div className="panel pad stack">
                {tie && tie.film.studioId === s.playerId && <p>On <FilmLink f={tie.film} /> now.</p>}
                {team.has(s.playerId) && <p className="good">A regular partner of your studio. Two good films together made them easier to sign and calmer on set.</p>}
                {pact ? <p>{PACT_DEFS[pact.kind].label} agreement with {pact.studioId === s.playerId ? 'you' : s.studios[pact.studioId]!.name}, until {dateShort(s, pact.end)}.{pact.kind === 'multi' && pact.studioId === s.playerId && ` ${pact.used.length} of ${pact.films} films used${pact.franchiseId !== null && s.franchises[pact.franchiseId] ? `, all for ${s.franchises[pact.franchiseId]!.name}${pact.role !== null ? ` as ${s.franchises[pact.franchiseId]!.characters.find((x) => x.id === pact.role)?.name ?? 'one part'}` : ''}` : ''}. The next costs ${usd(pact.base * (1 + pact.raise) ** pact.used.length)} for a lead.`}{pact.studioId !== s.playerId && pact.kind === 'exclusive' && ' They cannot work for anyone else.'}</p> : <p className="dim">No long-term agreement with anyone.</p>}
                {liveProposals(s).some((p) => p.talentId === t.id) && <Note tone="good">They have a plan for several films with you. <a className="link" href={href('projects', 'incoming')}>Read it</a></Note>}
                {!pact && <div><Button onClick={() => setDeal(true)}>Offer an agreement</Button></div>}
              </div>
              {deal && <PactSheet t={t} onClose={() => setDeal(false)} />}
            </Section>
          )}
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
          {known.length > 0 && <Section title="Relationships"><div className="panel rows">{known.slice(0, 5).map(({ o, n, v }) => <TalentItem key={o.id} s={s} t={o} sub={`${n} film${n > 1 ? 's' : ''} together${team.has(o.id) ? ', regular team' : ''}`} right={<span className={v >= 10 ? 'good' : v <= -10 ? 'bad' : 'dim'}>{relationWord(v)}</span>} />)}</div></Section>}
          {wins.length > 0 && <Section title="Awards"><ul className="panel rows">{wins.map((a, i) => <li key={i} className="item" style={{ minHeight: 44 }}><span className={a.won ? 'warn' : 'dimmer'}><Icon name="award" size={18} /></span><span className="grow">{a.category}<span className="small dim">, {a.film.title}</span>{a.mark && <span className="small good" style={{ display: 'block' }}>{a.mark}</span>}</span><span className="small dim">{a.won ? 'Won' : 'Nominated'}, {showName(a.show)}, {yearText(a.year)}</span></li>)}</ul></Section>}
          {(rel?.v ?? 0) < -30 && <Note tone="warn">There is bad blood here. Time helps a little. A good offer on a good film helps more.</Note>}
        </div>
      </div>
    </>
  );
}

/** The people they keep making films with, and what those films did. Every line comes from released credits. */
function Partnerships({ t }: { t: Talent }) {
  const { s } = useGame();
  const [open, setOpen] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const list = collaborations(s, t);
  if (!list.length) return null;
  return (
    <Section title="Creative partnerships">
      <div className="panel rows">
        {list.slice(0, all ? undefined : 4).map((x) => (
          <div key={x.other.id}>
            <button type="button" className="item" aria-expanded={open === x.other.id} onClick={() => setOpen(open === x.other.id ? null : x.other.id)}>
              <Portrait s={s} t={x.other} size={40} />
              <span className="grow"><span className="strong" style={{ display: 'block' }}>{x.other.name}</span><span className="small dim">{KIND_NAME[x.other.kind][0]}. {x.films.length} films, {usd(x.gross)}{x.nominated > 0 && `, ${x.won ? `${x.won} award${x.won === 1 ? '' : 's'}` : `${x.nominated} nomination${x.nominated === 1 ? '' : 's'}`}`}</span></span>
              {x.team && <span className="tag good">Regular team</span>}
              <Icon name={open === x.other.id ? 'up' : 'down'} size={16} />
            </button>
            {open === x.other.id && (
              <div className="pad stack" style={{ paddingTop: 0 }}>
                <ul className="stack s8">
                  {x.films.map(({ film, mine, theirs }) => {
                    const r = reviewsOf(s, film);
                    const won = film.awards.filter((a) => a.won).length;
                    return <li key={film.id} className="row between top"><span className="grow"><FilmLink f={film} /><span className="small dim" style={{ display: 'block' }}>{yearAt(s, outWeek(film))}. {t.name.split(' ')[0]}: {mine}. {x.other.name.split(' ')[0]}: {theirs}</span></span><span className="small dim num" style={{ textAlign: 'right' }}>{worldwide(film) ? usd(worldwide(film)) : 'Digital'}{r && <span style={{ display: 'block' }}>{r.critics}%, {r.audience.toFixed(1)}{won > 0 && `, ${won} won`}</span>}</span></li>;
                  })}
                </ul>
                <div className="row between wrap"><span className="small dim">{x.free === null ? 'No longer both working.' : x.free <= s.week ? 'Both free now.' : `Both free from ${dateShort(s, x.free)}.`}</span><a className="link small" href={href('person', x.other.id)}>{x.other.name}</a></div>
              </div>
            )}
          </div>
        ))}
        {list.length > 4 && <div className="center" style={{ padding: 8 }}><Button kind="quiet" small onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${list.length}`}</Button></div>}
      </div>
    </Section>
  );
}
