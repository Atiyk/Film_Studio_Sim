import { type CSSProperties, useMemo, useState } from 'react';
import { rescheduleCost, setAim, setReleaseDate } from '../../../engine/commands';
import { fridayLabel } from '../../../engine/config/calendar';
import { adviseDates, type DateAdvice, VERDICT } from '../../../engine/insight/dates';
import { earliestOpening } from '../../../engine/insight/ready';
import { EARLIEST, HORIZONS, LATEST, type RivalDate, type RivalShow, type Season, wall, type Wall as WallData, YEAR } from '../../../engine/insight/wall';
import { capacity, inProduction } from '../../../engine/systems/departments';
import type { Film, RoadmapItem } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { Button, cx, Empty, LinkButton, Section, Segmented, Select } from '../../components/ui';
import { dateShort, monthYear, plural } from '../../format';
import { FilmLink, nextStep, STAGES } from '../../lib';
import { href } from '../../router';
import { act, useGame } from '../../store';
import { MARK_OF, TONE_OF, WeekDetail } from '../film/Release';

const day = (week: number) => fridayLabel(week);
const list = (films: Film[]) => films.map((f) => f.title).join(' and ');

const RIVALS: { id: RivalShow; label: string }[] = [{ id: 'near', label: 'Rivals near your films' }, { id: 'big', label: 'Big releases' }, { id: 'all', label: 'Every announced film' }, { id: 'none', label: 'Only your films' }];
const KEEP = { all: 'All films', made: 'In production', dated: 'Opening', plans: 'Still plans' } as const;
type Keep = keyof typeof KEEP;
const kept = (f: Film, k: Keep) => k === 'all' || (k === 'made' ? ['preproduction', 'shooting', 'post'].includes(f.stage) : k === 'dated' ? ['finished', 'scheduled', 'released', 'library'].includes(f.stage) : ['concept', 'writing', 'packaging'].includes(f.stage));
const QUARTER = 13;
/** The span the player chose last, kept while the game is open. Until they have, it is a quarter, or a year when the film in question opens later than that. */
let lastSpan: number | null = null;
/** One schedule for everything the studio is making, beside what everybody else has announced. Dates change through the same plan and rules as on the film's page. */
export function Schedule({ plans }: { plans: RoadmapItem[] }) {
  const { s, v } = useGame();
  const dated = useMemo(() => wall(s).films.map((x) => x.f).filter((f) => f.stage !== 'released'), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const first = dated.find((f) => f.stage === 'finished' && f.release) ?? dated.find((f) => f.stage === 'finished') ?? dated.find((f) => f.stage === 'scheduled') ?? dated[0];
  const [id, setId] = useState<number | null>(null);
  const f = dated.find((x) => x.id === id) ?? first;
  const pick = usePick(f);
  const [at, setAt] = useState(0);
  const [span, setSpan0] = useState(lastSpan ?? (pick && pick.week >= s.week + QUARTER ? YEAR : QUARTER));
  const setSpan = (n: number) => { lastSpan = n; setSpan0(n); setAt(0); };
  const step = Math.ceil(span / 2);
  const [rivals, setRivals] = useState<RivalShow>('near');
  const [keep, setKeep] = useState<Keep>('all');
  const whole = useMemo(() => wall(s, at, rivals, span), [s, v, at, rivals, span]); // eslint-disable-line react-hooks/exhaustive-deps
  const w = { ...whole, films: whole.films.filter((x) => kept(x.f, keep)) };
  const over = inProduction(s) - capacity(s);
  const aims = keep === 'all' || keep === 'plans' ? plans : [];
  return (
    <div className="stack s28">
      <div className="stack s12">
        <div className="row between wrap">
          <div className="row s4">
            <button type="button" className="iconbtn" aria-label="Earlier" disabled={at <= EARLIEST} onClick={() => setAt(Math.max(EARLIEST, at - step))}><Icon name="left" /></button>
            <b style={{ minWidth: 0 }} aria-live="polite">{span === YEAR ? `${monthYear(s, w.from)} to ${monthYear(s, w.to - 1)}` : `${dateShort(s, w.from)} to ${dateShort(s, w.to - 1)}`}</b>
            <button type="button" className="iconbtn" aria-label="Later" disabled={at >= LATEST} onClick={() => setAt(Math.min(LATEST, at + step))}><Icon name="right" /></button>
            {at !== 0 && <Button small onClick={() => setAt(0)}>Today</Button>}
          </div>
          <div style={{ width: 250 }}><Segmented label="How far ahead" value={span} onChange={setSpan} options={HORIZONS.map((h) => ({ id: h.weeks, label: h.label }))} /></div>
          <div style={{ width: 210 }}><Select label="Other studios" hideLabel value={rivals} onChange={setRivals} options={RIVALS} /></div>
        </div>
        {whole.films.length > 3 && <div className="chips" role="group" aria-label="Your films">{(Object.keys(KEEP) as Keep[]).filter((k) => k === 'all' || k === keep || whole.films.some((x) => kept(x.f, k))).map((k) => <button key={k} type="button" className="chip" aria-pressed={k === keep} onClick={() => setKeep(k)}>{KEEP[k]}</button>)}</div>}
        {!w.films.length && !aims.length && <div className="panel"><Empty title={whole.films.length ? 'None of those in these weeks' : 'None of your films are in these weeks'}>{at === 0 && !whole.films.length ? <>Films appear here from the first idea to the last week in theatres. <a className="link" href={href('new')}>Create a film</a></> : 'Move the dates above to see another part of the calendar.'}</Empty></div>}
        <Board w={w} plans={aims} f={f} pick={pick} />
        <Months w={w} plans={aims} />
        <p className="small dim"><span className="wall-key">Solid strips are committed and outlined ones are plans. </span>A plan can still change. It holds no theatres, money or people. {over > 0 && <span className="warn">{plural(over, 'film')} more in production than the studio can look after.</span>}</p>
      </div>
      {f && <Opening key={f.id} f={f} films={dated} onFilm={setId} pick={pick} />}
    </div>
  );
}

interface Pick { from: number; week: number; list: DateAdvice[]; advice: DateAdvice | undefined; set: (week: number) => void }
/** The week being looked at. It stays a thought until the player confirms it. */
function usePick(f: Film | undefined): Pick | null {
  const { s, v } = useGame();
  const [at, setAt] = useState<{ id: number; week: number } | null>(null);
  const from = f ? Math.max(s.week + 3, earliestOpening(s, f)) : s.week + 3;
  const weeks = useMemo(() => (f ? adviseDates(s, f, from, 52) : []), [s, v, f, from]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!f) return null;
  const set = (week: number) => setAt({ id: f.id, week: Math.min(from + 51, Math.max(from, week)) });
  const best = weeks.find((x) => x.verdict === 'recommended') ?? weeks.find((x) => x.verdict === 'favorable') ?? weeks[0];
  const own = f.release?.week ?? f.pencil;
  const held = own !== undefined && own >= from && own < from + 52 ? own : undefined;
  const week = at?.id === f.id ? Math.min(from + 51, Math.max(from, at.week)) : (held ?? best?.week ?? from);
  return { from, week, list: weeks, advice: weeks.find((x) => x.week === week), set };
}

/** Puts each item on the first line that has room for it. */
function lanes<T>(items: T[], from: (x: T) => number, width: (x: T) => number): T[][] {
  const out: { end: number; row: T[] }[] = [];
  for (const x of items) {
    const lane = out.find((l) => l.end <= from(x)) ?? (out.push({ end: 0, row: [] }), out[out.length - 1]!);
    lane.row.push(x);
    lane.end = from(x) + width(x);
  }
  return out.map((l) => l.row);
}
function Board({ w, plans, f, pick }: { w: WallData; plans: RoadmapItem[]; f: Film | undefined; pick: Pick | null }) {
  const { s } = useGame();
  const span = w.to - w.from;
  // Words take up the same room on the page however many weeks are on it.
  const k = span / YEAR;
  const x = (week: number) => (Math.max(0, Math.min(span, week - w.from)) / span) * 100;
  const place = (from: number, to: number): CSSProperties => ({ left: `${x(from)}%`, width: `calc(${x(to) - x(from)}% - 2px)` });
  // A label near the end of the year is hung from its right edge, so that it stays on the wall.
  const hang = (week: number, wide: number): CSSProperties => (week - w.from + wide * k > span ? { right: `${Math.max(0, 100 - x(week) - 1.5)}%`, textAlign: 'right' } : { left: `${x(week)}%` });
  const months: { at: number; label: string }[] = [];
  // A year is read by the month. A few weeks are read one by one.
  for (let n = w.from; n < w.to; n++) { const m = span < YEAR ? (n === s.week ? 'This week' : day(n)) : day(n).slice(0, 3); if (months.at(-1)?.label !== m) months.push({ at: n, label: m }); }
  const room = (text: string) => Math.max(5, text.length * 0.43) * k;
  const seasons = lanes(w.seasons.filter((a) => a.to - a.from > 2 * k || a.to < w.to), (a: Season) => a.from, (a) => Math.max(a.to - a.from, room(a.name)));
  const rivals = lanes(w.rivals, (r: RivalDate) => (r.week - w.from + 9 * k > span ? r.week - 9 * k : r.week), (r) => Math.max(room(r.film.title), room(r.why)));
  const goals = plans.filter((p) => p.target >= w.from && p.target < w.to);
  const now = s.week >= w.from && s.week < w.to && s.week > w.from;
  const inside = pick !== null && pick.week >= w.from && pick.week < w.to;
  return (
    <div className="wall" role="region" aria-label="Your films and the weeks ahead" style={{ '--span': span } as CSSProperties}>
      <div className="wall-row wall-months" aria-hidden="true"><span /><div className="track">{months.map((m, i) => <span key={m.at} style={{ left: `${x(m.at)}%` }}>{(months[i + 1]?.at ?? w.to) - m.at > 2 * k && m.label}</span>)}</div></div>
      {now && <div className="wall-row wall-mark today" aria-hidden="true"><span /><div className="track"><i style={{ left: `${x(s.week)}%`, width: 2 }} /></div></div>}
      {inside && f && <div className="wall-row wall-mark" aria-hidden="true"><span /><div className="track"><i style={{ left: `${x(pick.week)}%`, width: `${100 / span}%` }} /></div></div>}
      {w.films.map(({ f: film, bars }) => {
        const shown = bars.filter((b) => b.to > w.from && b.from < w.to);
        const stage = STAGES.find((k) => k.id === film.stage)?.label ?? '';
        return (
          <div key={film.id} className="wall-row wall-film">
            <a className="wall-name" href={href('film', film.id)}><b>{film.title}</b><span className="small dim">{stage}{bars.every((b) => b.est) && ', a plan'}</span></a>
            <div className="track">
              {shown.map((b) => <span key={b.kind} className={cx('strip', b.kind, b.est && 'est')} title={`${b.label}: ${dateShort(s, b.from)} to ${dateShort(s, b.to)}${b.est ? ' (planned)' : ''}`} style={place(b.from, b.to)}>{x(b.to) - x(b.from) > 5 ? b.label : ''}</span>)}
              {film.release && film.release.week >= w.from && film.release.week < w.to && film.stage !== 'released' && film.stage !== 'library' && <span className="opens num" style={hang(film.release.week, 8)}>{film.stage === 'scheduled' ? 'Opens' : 'Planned for'} {day(film.release.week)}</span>}
              {!film.release && film.pencil !== undefined && film.pencil >= w.from && film.pencil < w.to && <span className="opens num dim" style={hang(film.pencil, 8)}>Hoped for {day(film.pencil)}</span>}
              {!shown.length && <span className="small dim wall-note">{nextStep(s, film).title}</span>}
              <span className="sr">{bars.map((b) => `${b.label} ${dateShort(s, Math.max(b.from, w.from))} to ${dateShort(s, b.to)}${b.est ? ', planned' : ''}`).join('. ')}</span>
            </div>
          </div>
        );
      })}
      {goals.map((p) => <div key={p.id} className="wall-row wall-film"><a className="wall-name" href={href('series', p.franchiseId)}><b>{p.title}</b><span className="small dim">Planned</span></a><div className="track"><span className="strip run est" style={place(p.target, p.target + 6)}>Target</span></div></div>)}
      {inside && f && (
        <div className="wall-row wall-slide">
          <span className="wall-name"><b>Opening</b><span className="small dim">{f.title}</span></span>
          <div className="track">
            <input
              type="range" min={w.from} max={w.to - 1} step={1} value={pick.week} onChange={(e) => pick.set(Number(e.target.value))}
              aria-label={`Opening week for ${f.title}`} aria-valuetext={`${dateShort(s, pick.week)}${pick.advice ? `, ${VERDICT[pick.advice.verdict].toLowerCase()}` : ''}`}
            />
            <span className="flagged" aria-hidden="true" style={hang(pick.week + 1.4, 12)}><b className="num">{day(pick.week)}</b> {pick.advice && <span className={TONE_OF[pick.advice.verdict]}>{VERDICT[pick.advice.verdict]}</span>}</span>
          </div>
        </div>
      )}
      <div className="wall-row">
        <span className="wall-name"><b>Seasons</b></span>
        <div className="track stack s4">{seasons.map((row, i) => <div key={i} className="lane">{row.map((a) => <span key={a.id} className={cx('season', a.suits.length > 0 && 'suits')} style={place(a.from, a.to)} title={a.suits.length ? `${a.name} suits ${list(a.suits)}` : a.name}><b>{a.name}</b>{a.suits.length > 0 && <span className="sr"> suits {list(a.suits)}</span>}</span>)}</div>)}</div>
      </div>
      {rivals.length > 0 && (
        <div className="wall-row">
          <span className="wall-name"><b>Rivals</b><span className="small dim">With a date</span></span>
          <div className="track stack s4">{rivals.map((row, i) => <div key={i} className="lane tall">{row.map((r) => <a key={r.film.id} className="rival" style={hang(r.week, 9)} href={href('film', r.film.id)}><b>{r.film.title}</b><span className={cx('small', r.kinds.some((x) => x !== 'limited') ? 'warn' : 'dim')}>{r.why}</span><span className="sr">, opens {dateShort(s, r.week)}</span></a>)}</div>)}</div>
        </div>
      )}
    </div>
  );
}

/** The same year for a narrow screen: a list, month by month, with only the months that have something in them. */
function Months({ w, plans }: { w: WallData; plans: RoadmapItem[] }) {
  const { s } = useGame();
  type Line = { week: number; text: string; to?: string; tone?: 'mine' | 'plan' };
  const rows: Line[] = [];
  const DONE: Record<string, string> = { write: 'script due', prep: 'starts shooting', shoot: 'shoot wraps', edit: 'finished' };
  for (const { f, bars } of w.films) {
    for (const b of bars) if (DONE[b.kind] && b.to >= w.from) rows.push({ week: b.to, text: `${f.title}: ${DONE[b.kind]}`, to: href('film', f.id), tone: b.est ? 'plan' : 'mine' });
    if (!f.release && f.pencil !== undefined) rows.push({ week: f.pencil, text: `${f.title} hopes to open`, to: href('film', f.id, 'release'), tone: 'plan' });
    if (f.release && f.stage !== 'released') rows.push({ week: f.release.week, text: `${f.title} ${f.stage === 'library' ? 'opened' : 'opens'}`, to: href('film', f.id, 'release'), tone: f.stage === 'scheduled' || f.stage === 'library' ? 'mine' : 'plan' });
  }
  for (const p of plans) rows.push({ week: p.target, text: `${p.title} is due`, to: href('series', p.franchiseId), tone: 'plan' });
  for (const r of w.rivals) rows.push({ week: r.week, text: `${r.film.title} opens, ${r.why}`, to: href('film', r.film.id) });
  const months: { label: string; from: number; to: number }[] = [];
  for (let k = w.from; k < w.to; k++) { const label = monthYear(s, k); const last = months.at(-1); if (last?.label === label) last.to = k; else months.push({ label, from: k, to: k }); }
  return (
    <ol className="wall-list">
      {months.map((m) => {
        const mine = rows.filter((r) => r.week >= m.from && r.week <= m.to).sort((a, b) => a.week - b.week);
        const seasons = w.seasons.filter((a) => a.from <= m.to && a.to > m.from);
        return (
          <li key={m.label}>
            <h3>{m.label}</h3>
            {seasons.length > 0 && <p className="small dim">{seasons.map((a) => `${a.name}${a.suits.length ? `, suits ${list(a.suits)}` : ''}`).join('. ')}</p>}
            {mine.length > 0 && <ul>{mine.map((r, i) => <li key={i} className={r.tone}><span className="num dim">{day(r.week)}</span>{r.to ? <a href={r.to}>{r.text}{r.tone === 'plan' && <span className="small dim"> (planned)</span>}</a> : r.text}</li>)}</ul>}
          </li>
        );
      })}
    </ol>
  );
}

const SHOWN = 8;
/** Compare weeks for one film. The rating and the reasons come first, and the date moves only when it is confirmed. */
function Opening({ f, films, onFilm, pick }: { f: Film; films: Film[]; onFilm: (id: number) => void; pick: Pick | null }) {
  const { s } = useGame();
  const [skip, setSkip] = useState<number | null>(null);
  if (!pick?.advice) return null;
  const { list: weeks, week, advice } = pick;
  const at = weeks.findIndex((x) => x.week === week);
  const most = Math.max(0, weeks.length - SHOWN);
  const near = Math.min(most, Math.max(0, at - 4));
  // The row follows the slider, and stays put while the week looked at is on it.
  const start = skip !== null && at >= skip && at < skip + SHOWN ? skip : near;
  const page = (n: number) => { const to = Math.min(most, Math.max(0, start + n)); setSkip(to); pick.set(weeks[n > 0 ? to : Math.min(weeks.length - 1, to + SHOWN - 1)]!.week); };
  const boss = f.deals.some((d) => d.timing === 'distributor');
  const can = !boss && f.screened !== null && (f.stage === 'finished' || f.stage === 'scheduled');
  // Before there is a film to book, a week can only be written down.
  const note = !boss && !can && !f.release;
  const set = f.release?.week ?? f.pencil;
  return (
    <Section title={films.length > 1 ? 'Opening weeks' : `When to open ${f.title}`}>
      <div className="stack">
        {films.length > 1 && <div className="chips" role="group" aria-label="Film">{films.map((x) => <button key={x.id} type="button" className="chip" aria-pressed={x.id === f.id} onClick={() => onFilm(x.id)}>{x.title}</button>)}</div>}
        <div className="weeks">
          <button type="button" className="iconbtn" aria-label="Earlier weeks" disabled={start <= 0} onClick={() => page(-SHOWN)}><Icon name="left" /></button>
          <div className="weeks-row" role="group" aria-label={`Opening week for ${f.title}`}>
            {weeks.slice(start, start + SHOWN).map((x) => (
              <button key={x.week} type="button" className="weekchip" aria-pressed={x.week === week} onClick={() => { setSkip(start); pick.set(x.week); }}>
                <b className="num">{day(x.week)}</b>
                <span className={cx('row s4 small', TONE_OF[x.verdict])}><Icon name={MARK_OF[x.verdict]} size={12} />{VERDICT[x.verdict]}</span>
                {x.week === set && <span className="small dim">{f.stage === 'scheduled' ? 'Your date' : f.release ? 'Planned' : 'Hoped for'}</span>}
              </button>
            ))}
          </div>
          <button type="button" className="iconbtn" aria-label="Later weeks" disabled={start >= most} onClick={() => page(SHOWN)}><Icon name="right" /></button>
        </div>
        <div className="panel">
          <div className="pad" style={{ paddingBottom: 4 }} aria-live="polite">
            <h3 className="weekhead">{dateShort(s, week)}: {VERDICT[advice.verdict].toLowerCase()}</h3>
            <p className="dim">{advice.reasons.slice(0, 3).map((r) => r.text).join(' ')}</p>
          </div>
          {can ? <WeekDetail f={f} advice={advice} brief onPick={() => { if (week !== set) act((g) => setReleaseDate(g, f.id, week), `${f.title} opens ${dateShort(s, week)}${rescheduleCost(s, f) && f.stage === 'scheduled' ? '. The move is paid for' : ''}.`); }} /> : (
            <p className="pad small dim" style={{ paddingTop: 0 }}>{boss ? <>Your distributor sets the date for <FilmLink f={f} />.</> : `You can book a week once ${f.title} is finished and critics have seen it.`}</p>
          )}
          {note && <div className="pad actions" style={{ paddingTop: 0 }}>{week === set ? <Button onClick={() => act((g) => setAim(g, f.id, null), 'Taken off the calendar.')}>Take {day(week)} off the calendar</Button> : <Button onClick={() => act((g) => setAim(g, f.id, week), `${f.title} is hoped for ${dateShort(s, week)}.`)}>Plan for {day(week)}</Button>}</div>}
          {can && f.stage === 'finished' && set !== undefined && week === set && <div className="pad" style={{ paddingTop: 0 }}><LinkButton to={href('film', f.id, 'release')}>Go on with the release plan</LinkButton></div>}
        </div>
      </div>
    </Section>
  );
}
