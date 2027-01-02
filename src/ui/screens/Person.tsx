import { useState } from 'react';
import { careerPhase, highlights } from '../../engine/insight/careers';
import { identity, suits, withUs } from '../../engine/insight/identity';
import { honoursOf } from '../../engine/insight/records';
import { careerHistory, type History } from '../../engine/insight/histories';
import { collaborations } from '../../engine/insight/partnerships';
import { career } from '../../engine/insight/people';
import { type Pattern, patternsOf, perfWord } from '../../engine/insight/performances';
import { PACT_DEFS, pactOf } from '../../engine/systems/agreements';
import { liveProposals } from '../../engine/systems/proposals';
import { showName } from '../../engine/systems/awards';
import { partnersOf } from '../../engine/systems/partners';
import { tieOf } from '../../engine/systems/events';
import { PactSheet } from '../components/PactSheet';
import { GENRE_DEFS, GENRES, type Genre } from '../../engine/config/genres';
import { REGIONS } from '../../engine/config/regions';
import { ARCHETYPES, IMPORTANCE, TRAITS } from '../../engine/config/story';
import { outWeek, ageOf, regionalScore, relOf, relValue } from '../../engine/core';
import { earliestFree, marketRate } from '../../engine/systems/casting';
import type { Film, Talent } from '../../engine/types';
import { Back } from '../components/Back';
import { Bars } from '../components/charts';
import { FollowButton } from '../components/Follow';
import { Icon } from '../components/Icon';
import { Portrait } from '../components/Portrait';
import { Button, Empty, Facts, LinkButton, KV, Meter, Note, Section, Select, Table } from '../components/ui';
import { date, dateShort, short, usd, yearAt, yearText } from '../format';
import { FilmLink, isPublic, Mark, relationWord, reviewsOf, StudioLink, TalentItem, waitingFilms, worldwide } from '../lib';
import { href } from '../router';
import { hiringNow } from '../hiring';
import { useGame } from '../store';
import { KIND_NAME, SKILLS } from '../talentTools';

export function Person({ t }: { t: Talent }) {
  const { s } = useGame();
  const films = t.films.map((id) => s.films[id]).filter((f): f is Film => !!f).sort((a, b) => (outWeek(b)) - (outWeek(a)));
  const rel = relOf(s, t.id, s.playerId);
  const free = earliestFree(t, s.week, 6);
  const wins = honoursOf(s, { talentId: t.id });
  const ahead = t.bookings.filter((b) => b.end > s.week).sort((a, b) => a.start - b.start);
  const mates = new Map<number, number>();
  for (const f of films) for (const id of new Set([f.directorId, f.script.writerId, ...f.characters.map((c) => c.actorId)])) if (id !== null && id !== t.id && s.talent[id]) mates.set(id, (mates.get(id) ?? 0) + 1);
  const known = [...mates].map(([id, n]) => ({ o: s.talent[id]!, n, v: relValue(s, t.id, id) })).filter((x) => x.n > 1 || Math.abs(x.v) >= 12).sort((a, b) => b.v - a.v);
  const casting = waitingFilms(s).filter((f) => f.stage === (t.kind === 'writer' ? 'concept' : 'packaging'));
  const c = career(s, t);
  const history = careerHistory(s, t);
  const made = (g: Genre) => history.genres.find((x) => x.genre === g)?.films ?? 0;
  const scored = (g: Genre) => { const list = history.done.flatMap((f) => (f.genre === g && reviewsOf(s, f) ? [reviewsOf(s, f)!.critics] : [])); return list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : null; };
  const pact = pactOf(s, t);
  const tie = tieOf(s, t);
  const [deal, setDeal] = useState(false);
  const h = hiringNow();
  const hiring = h ? s.films[h.filmId] : undefined;
  const canStart = t.retired === null && t.kind !== 'actor';
  const team = new Set(partnersOf(s, t.id).map((p) => p.id));
  const phase = careerPhase(s, t);
  const best = highlights(s, t);
  const who = identity(s, t);
  const good = suits(t);
  const ours = withUs(s, t);
  const drift = t.skills.map((x, i) => x - t.prev[i]!);
  return (
    <>
      <Back to="talent" />
      {h && hiring && <a className="panel item" style={{ marginBottom: 16 }} href={href('film', hiring.id, h.kind === 'writer' ? 'script' : 'cast')}><span className="grow">{h.kind === 'writer' ? 'Hiring a writer' : h.kind === 'director' ? 'Hiring a director' : `Casting ${hiring.characters.find((x) => x.id === h.roleId)?.name ?? 'a part'}`} for <b>{hiring.title}</b><span className="small dim" style={{ display: 'block' }}>Go back to where you were</span></span><Icon name="right" size={16} /></a>}
      <div className="who">
        <Portrait s={s} t={t} size={104} />
        <div className="stack s8 grow">
          <h1>{t.name}</h1>
          <p className="dim">{KIND_NAME[t.kind][0]}, {ageOf(s, t)}. {t.debut < 0 ? 'Working since before Year 1.' : `Working since ${yearAt(s, t.debut)}.`}{t.retired !== null && ` Retired in ${yearAt(s, t.retired)}.`}</p>
          {t.retired === null && <p><span className="tag">{phase.label}</span> <span className="dim">{phase.why}</span></p>}
          {who && <p><b>{who.label}.</b> <span className="dim">{who.why}</span></p>}
          <p className="dim">{t.traits.map((x) => TRAITS[x].label).join(', ')}</p>
        </div>
        <div className="row s6 who-do">{t.retired === null && <FollowButton kind="talent" id={t.id} name={t.name} />}</div>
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
          {t.kind === 'actor' && <Parts t={t} />}
          <Films t={t} h={history} />
          {history.chapters.length > 1 && <Section title="The career so far"><ol className="chapters">{history.chapters.map((x) => <li key={x.from}><span className="num dim small">{yearAt(s, x.from) === yearAt(s, x.to) ? yearAt(s, x.from) : `${yearAt(s, x.from)} to ${yearAt(s, x.to).replace('Year ', '')}`}</span><div><h3>{x.title}</h3><p className="small dim">{x.films.length} film{x.films.length === 1 ? '' : 's'}{x.gross >= 1e6 && `, ${usd(x.gross)} worldwide`}: {x.films.slice(0, 3).map((f, i) => <span key={f.id}>{i > 0 && ', '}<FilmLink f={f} /></span>)}{x.films.length > 3 && ` and ${x.films.length - 3} more`}.</p></div></li>)}</ol></Section>}
          <Partnerships t={t} />
          {t.log.length > 0 && <Section title="What was reported"><ul className="panel rows">{[...t.log].reverse().slice(0, 12).map((x, i) => <li key={i} className="pad" style={{ paddingBlock: 9 }}><span className="dim small num">{date(s, x.week)}</span><div>{x.text}</div></li>)}</ul></Section>}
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
                {ours.length > 0 && <p>{ours.length === 1 ? 'One film' : `${ours.length} films`} with you. The latest was <FilmLink f={ours[0]!} />, {ours[0]!.reception!.critics}% with critics{ours[0]!.awards.some((a) => a.won) && ' and an award winner'}.</p>}
                {tie && tie.film.studioId === s.playerId && <p>On <FilmLink f={tie.film} /> now.</p>}
                {team.has(s.playerId) && <p className="good">A regular partner of your studio. Two good films together made them easier to sign and calmer on set.</p>}
                {pact ? <p>{PACT_DEFS[pact.kind].label} agreement with {pact.studioId === s.playerId ? 'you' : s.studios[pact.studioId]!.name}, until {dateShort(s, pact.end)}.{pact.kind === 'multi' && pact.studioId === s.playerId && ` ${pact.used.length} of ${pact.films} films used${pact.franchiseId !== null && s.franchises[pact.franchiseId] ? `, all for ${s.franchises[pact.franchiseId]!.name}${pact.role !== null ? ` as ${s.franchises[pact.franchiseId]!.characters.find((x) => x.id === pact.role)?.name ?? 'one part'}` : ''}` : ''}. The next costs ${usd(pact.base * (1 + pact.raise) ** pact.used.length)} for a lead.`}{pact.studioId !== s.playerId && pact.kind === 'exclusive' && ' They cannot work for anyone else.'}</p> : <p className="dim">No long-term agreement with anyone.</p>}
                {liveProposals(s).some((p) => p.talentId === t.id) && <Note tone="good">They have a plan for several films with you. <a className="link" href={href('projects', 'incoming')}>Read it</a></Note>}
                <div className="actions">{canStart && <LinkButton kind="primary" to={href('new', `with-${t.id}`)}>Develop a film with {t.name.split(' ')[0]}</LinkButton>}{!pact && <Button onClick={() => setDeal(true)}>Offer an agreement</Button>}</div>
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
          {history.studios.length > 1 && <Section title="Studios"><ul className="panel rows">{history.studios.slice(0, 5).map((x) => <li key={x.studioId} className="item" style={{ minHeight: 44 }}><Mark st={s.studios[x.studioId]!} size={24} /><span className="grow strong"><StudioLink st={s.studios[x.studioId]!} /></span><span className="small dim">{x.films} film{x.films === 1 ? '' : 's'}, last in {yearAt(s, x.last)}</span></li>)}</ul></Section>}
          <Section title="Genres">
            {good.length > 0 && <div className="panel pad" style={{ marginBottom: 10 }}><KV items={good.map((x) => [x.word, x.genres.map((g) => GENRE_DEFS[g].label).join(', ')])} /></div>}
            <div className="panel">
              <Table label="Genre ability, public image and preference" rows={GENRES.map((g, i) => ({ g, i }))} id={(x) => x.g} columns={[
                { id: 'g', label: 'Genre', left: true, show: (x) => GENRE_DEFS[x.g].label },
                { id: 'n', label: 'Films', key: (x) => made(x.g), show: (x) => made(x.g) || <span className="dimmer">0</span> },
                { id: 'r', label: 'Critics', hide: true, key: (x) => scored(x.g) ?? -1, show: (x) => (scored(x.g) === null ? <span className="dimmer">None</span> : `${scored(x.g)}%`) },
                { id: 'a', label: 'Ability', key: (x) => t.prof[x.i]!, show: (x) => Math.round(t.prof[x.i]!) },
                { id: 'k', label: 'Known for', key: (x) => t.assoc[x.i]!, show: (x) => Math.round(t.assoc[x.i]!) },
                { id: 'w', label: 'Interest', key: (x) => t.pref[x.i]!, show: (x) => (t.pref[x.i]! > 0.35 ? <span className="good">Keen</span> : t.pref[x.i]! < -0.35 ? <span className="bad">Reluctant</span> : <span className="dim">Open</span>) },
              ]} />
              <p className="small dim pad" style={{ paddingTop: 6 }}>Critics is the average for their films in it. Ability is what they can do. Known for is what audiences expect from them.</p>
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

/** How they have done in the kinds of part and film they have played more than once. Only what was seen and written down. */
function Parts({ t }: { t: Talent }) {
  const { s } = useGame();
  const x = patternsOf(s, t);
  const list = [...x.parts.slice(0, 4).map((p) => ({ p, of: 'part' })), ...x.genres.slice(0, 3).map((p) => ({ p, of: 'genre' }))];
  if (!list.length) return null;
  const line = (p: Pattern) => (p.strong === p.films ? `Strong in ${p.films === 2 ? 'both' : `all ${p.films}`}` : p.strong ? `Strong in ${p.strong} of ${p.films}` : `${p.films} films, none of them strong`);
  return (
    <Section title="On screen so far">
      <ul className="panel rows">{list.map(({ p, of }) => (
        <li key={of + p.key} className="item" style={{ minHeight: 44 }}><span className="grow"><span className="strong">{p.label}</span>{of === 'part' && <span className="dim"> parts</span>}<span className="small dim" style={{ display: 'block' }}>{line(p)}</span></span><span className="small" style={{ textAlign: 'right' }}><FilmLink f={p.best.film} /><span className="dim" style={{ display: 'block' }}>{p.best.as}. {p.best.word}</span></span></li>
      ))}</ul>
    </Section>
  );
}
/** Everything they are signed for, then everything released, with the part they played in it. */
function Films({ t, h }: { t: Talent; h: History }) {
  const { s } = useGame();
  const [show, setShow] = useState('all');
  const [genre, setGenre] = useState<Genre | 'any'>('any');
  const part = (f: Film) => f.characters.find((x) => x.actorId === t.id);
  const roleIn = (f: Film) => { const c = part(f); return c ? `${c.name}, ${IMPORTANCE[c.importance].label.toLowerCase()} ${ARCHETYPES[c.archetype].label.toLowerCase()}` : f.directorId === t.id ? 'Director' : f.script.writerId === t.id ? 'Writer' : ''; };
  const sets: [string, string, (f: Film) => boolean][] = [['all', 'All', () => true], ['lead', 'Leads', (f) => part(f)?.importance === 'lead'], ['won', 'Award winners', (f) => f.awards.some((a) => a.won)], ['mine', 'With you', (f) => f.studioId === s.playerId]];
  const some = sets.filter(([id, , test]) => { const n = h.done.filter(test).length; return id === 'all' || (n > 0 && n < h.done.length); });
  const test = some.find(([id]) => id === show)?.[2] ?? (() => true);
  const rows = h.done.filter((f) => test(f) && (genre === 'any' || f.genre === genre)).reverse();
  return (
    <>
      {h.ahead.length > 0 && (
        <Section title="Coming up"><ul className="panel rows">{h.ahead.map(({ film: f, from, to }) => (
          <li key={f.id} className="item"><span className="grow"><FilmLink f={f} /><span className="small dim" style={{ display: 'block' }}>{roleIn(f)}{roleIn(f) && ', '}{s.studios[f.studioId]!.name}</span></span><span className="small dim" style={{ textAlign: 'right' }}>{f.release && f.release.week >= s.week ? `Opens ${dateShort(s, f.release.week)}` : from !== null && to !== null ? `${dateShort(s, from)} to ${dateShort(s, to)}` : 'No date yet'}</span></li>
        ))}</ul></Section>
      )}
      <Section title="Filmography" action={h.genres.length > 1 && h.done.length > 5 ? <div style={{ width: 170 }}><Select label="Genre" hideLabel value={genre} onChange={setGenre} options={[{ id: 'any' as const, label: 'Any genre' }, ...h.genres.map((x) => ({ id: x.genre, label: `${GENRE_DEFS[x.genre].label} (${x.films})` }))]} /></div> : undefined}>
        <div className="stack">
          {some.length > 1 && h.done.length > 3 && <div className="chips" role="group" aria-label="Which films">{some.map(([id, label, fits]) => <button key={id} type="button" className="chip" aria-pressed={id === show} onClick={() => setShow(id)}>{label} ({h.done.filter(fits).length})</button>)}</div>}
          <div className="panel">
            {rows.length ? (
              <Table key={show + genre} label="Filmography" rows={rows} step={20} go={(f) => href('film', f.id)} id={(f) => f.id} columns={[
                { id: 'y', label: 'Year', left: true, key: (f) => outWeek(f), show: (f) => yearAt(s, outWeek(f)) },
                { id: 't', label: 'Film', left: true, main: true, show: (f) => <><FilmLink f={f} /><div className="small dim">{roleIn(f)}{t.kind === 'actor' && part(f)?.perf !== undefined && `. ${perfWord(part(f)!.perf!)[0]}`}</div></> },
                { id: 'c', label: 'Critics', key: (f) => reviewsOf(s, f)?.critics ?? -1, show: (f) => (reviewsOf(s, f) ? `${reviewsOf(s, f)!.critics}%` : '') },
                ...(t.kind === 'actor' ? [{ id: 'p', label: 'Performance', hide: true, key: (f: Film) => part(f)?.perf ?? -1, show: (f: Film) => { const p = part(f)?.perf; if (p === undefined) return <span className="dimmer">Not recorded</span>; const [w, tone] = perfWord(p); return <span className={tone}>{w}</span>; } }] : []),
                { id: 'g', label: 'Worldwide', key: worldwide, show: (f) => (worldwide(f) ? usd(worldwide(f)) : 'Digital') },
              ]} />
            ) : h.done.length ? <Empty title="None of those" /> : <Empty title="No released credits yet">{t.debut < 0 ? 'Earlier work is not in this record, which begins in Year 1.' : 'Everyone starts somewhere.'}</Empty>}
          </div>
        </div>
      </Section>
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
