import { type CSSProperties, useMemo, useState } from 'react';
import { rescheduleCost, setReleaseDate } from '../../../engine/commands';
import { fridayLabel } from '../../../engine/config/calendar';
import { adviseDates, type DateAdvice, VERDICT } from '../../../engine/insight/dates';
import { earliestOpening } from '../../../engine/insight/ready';
import { type RivalDate, type Season, wall, type Wall as WallData, YEAR } from '../../../engine/insight/wall';
import { capacity, inProduction } from '../../../engine/systems/departments';
import type { Film, GameState, RoadmapItem } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { cx, LinkButton, Section } from '../../components/ui';
import { dateShort, monthYear, plural, usd } from '../../format';
import { FilmLink, nextStep, STAGES } from '../../lib';
import { href } from '../../router';
import { act, useGame } from '../../store';
import { MARK_OF, TONE_OF, WeekDetail } from '../film/Release';

const day = (week: number) => fridayLabel(week);
/** "late August", for something nobody can promise to the day. */
const roughly = (s: GameState, week: number) => { const d = Number(fridayLabel(week).split(' ')[1]); return `${d <= 10 ? 'early' : d <= 20 ? 'mid' : 'late'} ${monthYear(s, week).split(',')[0]}`.replace('mid ', 'mid-'); };
const list = (films: Film[]) => films.map((f) => f.title).join(' and ');

export function Schedule({ plans }: { plans: RoadmapItem[] }) {
  const { s, v } = useGame();
  const w = useMemo(() => wall(s), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const dated = w.films.map((x) => x.f).filter((f) => f.stage !== 'released');
  const first = dated.find((f) => f.stage === 'finished' && f.release) ?? dated.find((f) => f.stage === 'finished') ?? dated.find((f) => f.stage === 'scheduled') ?? dated[0];
  const [id, setId] = useState<number | null>(null);
  const f = dated.find((x) => x.id === id) ?? first;
  const [now, cap] = [inProduction(s), capacity(s)];
  const pick = usePick(f, w);
  return (
    <div className="stack s28">
      <div className="stack s8">
        <Board w={w} plans={plans} f={f} pick={pick} />
        <Months w={w} plans={plans} />
        <p className="small dim">Solid strips are committed. Outlined ones are plans. {now > cap ? <span className="warn">{now} films in production, {now - cap} more than the studio can look after.</span> : `Room for ${cap - now} more in production at once.`} The cash line is an estimate: it pays everything already promised, starts nothing new, and counts films with a date at what the trade expects.</p>
      </div>
      {f && <Opening key={f.id} f={f} films={dated} onFilm={setId} pick={pick} />}
    </div>
  );
}

interface Pick { from: number; week: number; list: DateAdvice[]; advice: DateAdvice | undefined; set: (week: number) => void }
/** The week being looked at. It stays a thought until the player confirms it. */
function usePick(f: Film | undefined, w: WallData): Pick | null {
  const { s, v } = useGame();
  const [at, setAt] = useState<{ id: number; week: number } | null>(null);
  const from = f ? Math.min(Math.max(s.week + 3, earliestOpening(s, f)), w.to - 1) : s.week + 3;
  const weeks = useMemo(() => (f ? adviseDates(s, f, from, Math.max(1, w.to - from)) : []), [s, v, f, from, w.to]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!f) return null;
  const set = (week: number) => setAt({ id: f.id, week: Math.min(w.to - 1, Math.max(from, week)) });
  const best = weeks.find((x) => x.verdict === 'recommended') ?? weeks.find((x) => x.verdict === 'favorable') ?? weeks[0];
  const held = f.release && f.release.week >= from && f.release.week < w.to ? f.release.week : undefined;
  const week = at?.id === f.id ? Math.min(w.to - 1, Math.max(from, at.week)) : (held ?? best?.week ?? from);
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
  const x = (week: number) => (Math.max(0, Math.min(YEAR, week - w.from)) / YEAR) * 100;
  const place = (from: number, to: number): CSSProperties => ({ left: `${x(from)}%`, width: `calc(${x(to) - x(from)}% - 2px)` });
  // A label near the end of the year is hung from its right edge, so that it stays on the wall.
  const hang = (week: number, wide: number): CSSProperties => (week - w.from + wide > YEAR ? { right: `${100 - x(week) - 1.5}%`, textAlign: 'right' } : { left: `${x(week)}%` });
  const months: { at: number; label: string }[] = [];
  for (let k = w.from; k < w.to; k++) { const m = day(k).slice(0, 3); if (months.at(-1)?.label !== m) months.push({ at: k, label: m }); }
  const room = (text: string) => Math.max(5, text.length * 0.43);
  const seasons = lanes(w.seasons.filter((a) => a.to - a.from > 2 || a.to < w.to), (a: Season) => a.from, (a) => Math.max(a.to - a.from, room(a.name)));
  const rivals = lanes(w.rivals, (r: RivalDate) => (r.week - w.from + 9 > YEAR ? r.week - 9 : r.week), (r) => Math.max(room(r.film.title), room(r.why)));
  const goals = plans.filter((p) => p.target < w.to);
  const top = Math.max(1, ...w.cash.map((c) => c.cash));
  const floor = Math.min(0, ...w.cash.map((c) => c.cash));
  const y = (cash: number) => 60 - ((cash - floor) / (top - floor)) * 52;
  const line = w.cash.map((c, i) => `${i ? 'L' : 'M'}${((c.week - w.from) / YEAR) * 1000} ${y(c.cash).toFixed(1)}`).join(' ');
  const end = w.cash.at(-1)!;
  const slots = Math.min(2, w.empty);
  return (
    <div className="wall" role="region" aria-label="The year ahead">
      <div className="wall-row wall-months" aria-hidden="true"><span /><div className="track">{months.map((m, i) => <span key={m.at} style={{ left: `${x(m.at)}%` }}>{(months[i + 1]?.at ?? w.to) - m.at > 2 && m.label}</span>)}</div></div>
      {pick && f && <div className="wall-row wall-mark" aria-hidden="true"><span /><div className="track"><i style={{ left: `${x(pick.week)}%`, width: `${100 / YEAR}%` }} /></div></div>}
      {w.films.map(({ f: film, bars }) => {
        const shown = bars.filter((b) => b.to > w.from && b.from < w.to);
        const stage = STAGES.find((k) => k.id === film.stage)?.label ?? '';
        return (
          <div key={film.id} className="wall-row wall-film">
            <a className="wall-name" href={href('film', film.id)}><b>{film.title}</b><span className="small dim">{stage}</span></a>
            <div className="track">
              {shown.map((b) => <span key={b.kind} className={cx('strip', b.kind, b.est && 'est')} title={`${b.label}: ${dateShort(s, b.from)} to ${dateShort(s, b.to)}${b.est ? ' (planned)' : ''}`} style={place(b.from, b.to)}>{x(b.to) - x(b.from) > 5 ? b.label : ''}</span>)}
              {film.release && film.release.week < w.to && film.stage !== 'released' && <span className="opens num" style={hang(film.release.week, 8)}>Opens {day(film.release.week)}</span>}
              {!shown.length && <span className="small dim wall-note">{nextStep(s, film).title}</span>}
              <span className="sr">{bars.map((b) => `${b.label} ${dateShort(s, Math.max(b.from, w.from))} to ${dateShort(s, b.to)}${b.est ? ', planned' : ''}`).join('. ')}</span>
            </div>
          </div>
        );
      })}
      {Array.from({ length: slots }, (_, i) => (
        <div key={i} className="wall-row wall-empty">
          <span className="wall-name"><b>{slots > 1 ? `Open slot ${i + 1}` : 'Open slot'}</b></span>
          <div className="track"><a href={href('new')}>{i ? 'Empty.' : `Empty. Start a small film this week and it could shoot in ${roughly(s, w.shootBy)}.`}</a></div>
        </div>
      ))}
      {goals.map((p) => <div key={p.id} className="wall-row wall-film"><a className="wall-name" href={href('series', p.franchiseId)}><b>{p.title}</b><span className="small dim">Planned</span></a><div className="track"><span className="strip run est" style={place(p.target, p.target + 6)}>Target</span></div></div>)}
      {pick && f && (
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
          <div className="track stack s4">{rivals.map((row, i) => <div key={i} className="lane tall">{row.map((r) => <a key={r.film.id} className="rival" style={hang(r.week, 9)} href={href('film', r.film.id)}><b>{r.film.title}</b><span className="small dim">{r.why}</span><span className="sr">, opens {dateShort(s, r.week)}</span></a>)}</div>)}</div>
        </div>
      )}
      <div className="wall-row">
        <a className="wall-name" href={href('studio', 'cash')}><b>Cash</b><span className="small dim">Estimate</span></a>
        <div className="track wall-cash">
          <svg viewBox="0 0 1000 62" preserveAspectRatio="none" aria-hidden="true"><path className="area" d={`${line} L1000 60 L0 60z`} /><path className="line" d={line} vectorEffect="non-scaling-stroke" /></svg>
          <p className="small"><b className="num">{usd(w.cash[0]!.cash)}</b> now. {w.low.cash < w.cash[0]!.cash - 1000 && <>Lowest <b className={cx('num', w.low.cash < 0 && 'bad')}>{usd(w.low.cash)}</b> around {dateShort(s, w.low.week)}. </>}<b className={cx('num', end.cash < 0 && 'bad')}>{usd(end.cash)}</b> a year from now.</p>
        </div>
      </div>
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
    if (f.release && f.stage !== 'released') rows.push({ week: f.release.week, text: `${f.title} opens`, to: href('film', f.id, 'release'), tone: f.stage === 'scheduled' ? 'mine' : 'plan' });
  }
  for (const p of plans) rows.push({ week: p.target, text: `${p.title} is due`, to: href('series', p.franchiseId), tone: 'plan' });
  for (const r of w.rivals) rows.push({ week: r.week, text: `${r.film.title} opens, ${r.why}`, to: href('film', r.film.id) });
  const months: { label: string; from: number; to: number }[] = [];
  for (let k = w.from; k < w.to; k++) { const label = monthYear(s, k); const last = months.at(-1); if (last?.label === label) last.to = k; else months.push({ label, from: k, to: k }); }
  return (
    <ol className="wall-list">
      {w.empty > 0 && <li><a className="wall-open" href={href('new')}><b>{plural(w.empty, 'open slot')}</b><span>Start a small film this week and it could shoot in {roughly(s, w.shootBy)}.</span></a></li>}
      {months.map((m) => {
        const mine = rows.filter((r) => r.week >= m.from && r.week <= m.to).sort((a, b) => a.week - b.week);
        const seasons = w.seasons.filter((a) => a.from <= m.to && a.to > m.from);
        const cash = w.cash.filter((c) => c.week <= m.to).at(-1);
        return (
          <li key={m.label}>
            <div className="row between base"><h3>{m.label}</h3>{cash && <span className="small dim num">{cash.week === s.week ? 'Cash' : 'About'} {usd(cash.cash)}</span>}</div>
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
  const set = f.release?.week;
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
                {x.week === set && <span className="small dim">{f.stage === 'scheduled' ? 'Your date' : 'Planned'}</span>}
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
          {can && f.stage === 'finished' && set !== undefined && week === set && <div className="pad" style={{ paddingTop: 0 }}><LinkButton to={href('film', f.id, 'release')}>Go on with the release plan</LinkButton></div>}
        </div>
      </div>
    </Section>
  );
}
