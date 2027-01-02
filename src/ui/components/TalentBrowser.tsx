import { useMemo, useState } from 'react';
import { GENRES, GENRE_DEFS, genreIndex, type Genre } from '../../engine/config/genres';
import { type FitBand, FIT_BANDS, fitLabel } from '../../engine/insight/fit';
import { introLine } from '../../engine/systems/introductions';
import type { GameState, TalentKind } from '../../engine/types';
import { dateShort, plural, short, usd } from '../format';
import { relationWord } from '../lib';
import { useGame } from '../store';
import { applyFilters, type Filters, type Job, type Look, lookFor, looksFor, NO_FILTERS, planFor, type Row, rowsFor, SKILLS, sortRows, type SortId } from '../talentTools';
import { FollowStar } from './Follow';
import { Icon } from './Icon';
import { Portrait } from './Portrait';
import { CompareSheet } from './Compare';
import { Button, Check, cx, Empty, More, Select, Sheet, Slider } from './ui';

const memory = new Map<string, { f: Filters; sort: SortId; look: Look }>();
const ORDER: Partial<Record<Look, SortId>> = { stars: 'fame', critics: 'rep' };
/** The one talent list in the game. With a job it also judges fit, price, dates and willingness. */
export function TalentBrowser({ kind, job, onPick }: { kind: TalentKind; job: Job | null; onPick: (r: Row) => void }) {
  const { s, v } = useGame();
  // Filters for a job belong to that job, so looking somebody up and coming back finds the list as it was.
  const slot = `${s.seed}-${job ? `${job.film.id}-${job.role?.id ?? kind}` : kind}`;
  const start = memory.get(slot);
  const [f, setF0] = useState<Filters>(() => start?.f ?? (job ? { ...NO_FILTERS, genre: job.film.genre } : NO_FILTERS));
  // With a job it opens on the people who could actually be signed. Everybody else is one press away.
  const [look, setLook0] = useState<Look>(start?.look ?? (job ? 'reach' : 'all'));
  const [sort, setSort0] = useState<SortId>(start?.sort ?? (job ? 'fit' : 'fame'));
  const [open, setOpen] = useState(false);
  const [n, setN] = useState(40);
  const [picks, setPicks] = useState<number[] | null>(null);
  const [side, setSide] = useState(false);
  const toggle = (id: number) => setPicks((p) => (p!.includes(id) ? p!.filter((x) => x !== id) : p!.length < 4 ? [...p!, id] : p));
  const setF = (p: Partial<Filters>) => { const x = { ...f, ...p }; setF0(x); setN(40); memory.set(slot, { f: x, sort, look }); };
  const setSort = (x: SortId) => { setSort0(x); memory.set(slot, { f, sort: x, look }); };
  const setLook = (x: Look) => { const by = ORDER[x] ?? (job ? 'fit' : sort); setLook0(x); setSort0(by); setN(40); memory.set(slot, { f, sort: by, look: x }); };
  const all = useMemo(() => rowsFor(s, kind, job), [s, v, kind, job?.film.id, job?.role?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const following = useMemo(() => s.follows.flatMap((x) => (x.kind === 'talent' ? [x.id] : [])), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const seen = useMemo(() => (job ? lookFor(s, job, look, all) : all.map((row) => ({ row, why: null }))), [all, look]); // eslint-disable-line react-hooks/exhaustive-deps
  const why = useMemo(() => new Map(seen.map((x) => [x.row.t.id, x.why])), [seen]);
  const rows = useMemo(() => sortRows(applyFilters(seen.map((x) => x.row), f, following), sort, f.genre), [seen, f, sort, following]);
  const [a, b] = SKILLS[kind];
  const active = (Object.keys(NO_FILTERS) as (keyof Filters)[]).filter((k) => k !== 'q' && f[k] !== NO_FILTERS[k] && !(job && (k === 'genre' && f.prof === 0))).length;
  const sorts: { id: SortId; label: string }[] = [
    ...(job ? [{ id: 'fit' as const, label: 'Fit' }, { id: 'willing' as const, label: 'Willingness' }] : []),
    { id: 'fame', label: 'Fame' }, { id: 'skill', label: a }, { id: 'second', label: b }, { id: 'prof', label: f.genre ? `${GENRE_DEFS[f.genre].label} ability` : 'Best genre ability' }, { id: 'rep', label: 'Reputation' }, { id: 'followers', label: 'Followers' }, { id: 'ask', label: 'Lowest fee' }, { id: 'free', label: 'Available soonest' }, { id: 'rel', label: 'Relationship' }, { id: 'age', label: 'Youngest' }, { id: 'name', label: 'Name' },
  ];
  return (
    <div className="stack">
      {job && <div className="chips" role="group" aria-label="Look through">{looksFor(job).map((l) => <button key={l.id} type="button" className="chip" aria-pressed={look === l.id} onClick={() => setLook(l.id)}>{l.label}</button>)}</div>}
      <div className="row">
        <input className="input grow" type="search" placeholder="Search by name" aria-label="Search by name" value={f.q} onChange={(e) => setF({ q: e.target.value })} />
        <Button icon="filter" onClick={() => setOpen(true)}>Filter{active > 0 && ` (${active})`}</Button>
      </div>
      <div className="row between">
        <span className="row s6"><span className="small dim num">{plural(rows.length, 'person', 'people')}</span><button type="button" className="link small" onClick={() => setPicks(picks ? null : [])}>{picks ? 'Stop comparing' : 'Compare'}</button></span>
        <label className="row s6 small"><span className="dim">Sort by</span><span style={{ width: 168 }}><Select label="Sort by" hideLabel value={sort} onChange={setSort} options={sorts} /></span></label>
      </div>
      {rows.length ? (
        <div className="panel rows hirelist">
          {rows.slice(0, n).map((r) => <Candidate key={r.t.id} r={r} job={job} sort={sort} genre={f.genre} why={why.get(r.t.id)} calm={look === 'reach'} picked={picks ? picks.includes(r.t.id) : null} onPick={picks ? () => toggle(r.t.id) : onPick} />)}
        </div>
      ) : job && look === 'reach' && seen.length === 0
        ? <div className="panel"><Empty title="Nobody is within reach right now" action={<Button onClick={() => setLook('all')}>Show all {all.length}</Button>}>Nobody who suits this is free, willing and inside the plan. Other dates or a larger plan change that.</Empty></div>
        : <div className="panel"><Empty title="Nobody matches" action={<Button onClick={() => { setF({ ...NO_FILTERS }); if (job) setLook('all'); }}>Clear filters</Button>}>{job ? 'Loosen the filters, or look through all of them.' : 'Loosen the filters.'}</Empty></div>}
      {rows.length > n && <More left={rows.length - n} onClick={() => setN(n + 60)} />}
      {picks && <div className="pickbar"><span>{picks.length ? `${picks.length} of 4 picked` : 'Pick two to four people'}</span><Button small disabled={picks.length < 2} why="Pick at least two" onClick={() => setSide(true)}>Compare</Button></div>}
      {side && picks && <CompareSheet rows={picks.flatMap((id) => all.filter((r) => r.t.id === id))} job={job} onPick={onPick} onClose={() => setSide(false)} />}
      {open && (
        <Sheet title="Filter" onClose={() => setOpen(false)} footer={<div className="actions"><Button kind="primary" onClick={() => setOpen(false)}>Show {plural(rows.length, 'person', 'people')}</Button><Button onClick={() => setF({ ...NO_FILTERS, q: f.q })}>Clear all</Button></div>}>
          <div className="stack">
            <div>
              <Check label="Available" note={job && kind !== 'writer' ? 'Free for the planned shoot' : 'Free now'} checked={f.free} onChange={(free) => setF({ free })} />
              <Check label="People you follow" checked={f.listed} onChange={(listed) => setF({ listed })} />
              {job && <Check label="Willing to talk" checked={f.willing} onChange={(willing) => setF({ willing })} />}
            </div>
            <div className="fields">
              <Select label="Gender" value={f.gender} onChange={(gender) => setF({ gender })} options={[{ id: '', label: 'Any' }, { id: 'f', label: 'Women' }, { id: 'm', label: 'Men' }]} />
              <Select label="Genre" value={f.genre} onChange={(genre) => setF({ genre: genre as Genre | '' })} options={[{ id: '', label: 'Any' }, ...GENRES.map((g) => ({ id: g as Genre | '', label: GENRE_DEFS[g].label }))]} />
            </div>
            {f.genre && <Slider label={`${GENRE_DEFS[f.genre].label} ability at least`} value={f.prof} min={0} max={95} step={5} onChange={(prof) => setF({ prof })} show={String} />}
            <div className="fields wide">
              <Slider label="Youngest" value={f.ageMin} min={16} max={90} onChange={(x) => setF({ ageMin: x, ageMax: Math.max(x, f.ageMax) })} show={String} />
              <Slider label="Oldest" value={f.ageMax} min={16} max={90} onChange={(x) => setF({ ageMax: x, ageMin: Math.min(x, f.ageMin) })} show={String} />
              {job && <Select label="Fit" value={f.fit} onChange={(fit) => setF({ fit })} options={[{ id: '' as FitBand | '', label: 'Any' }, ...FIT_BANDS.slice(0, -1).map((b, i) => ({ id: b.id as FitBand | '', label: i ? `${b.label} or better` : b.label }))]} hint="Sorted by fit, people in the same group stand in order of what they ask." />}
              <Slider label={`${a} at least`} value={f.skill} min={0} max={95} step={5} onChange={(skill) => setF({ skill })} show={String} />
              <Slider label={`${b} at least`} value={f.second} min={0} max={95} step={5} onChange={(second) => setF({ second })} show={String} />
              <Slider label="Reputation at least" value={f.rep} min={0} max={95} step={5} onChange={(rep) => setF({ rep })} show={String} />
              <Slider label="Fame at least" value={f.fameMin} min={0} max={95} step={5} onChange={(x) => setF({ fameMin: x, fameMax: Math.max(x, f.fameMax) })} show={String} />
              <Slider label="Fame at most" value={f.fameMax} min={5} max={100} step={5} onChange={(x) => setF({ fameMax: x, fameMin: Math.min(x, f.fameMin) })} show={String} />
              <Slider label="Followers at least" value={f.followers} min={0} max={50e6} log onChange={(followers) => setF({ followers })} show={short} />
              <Slider label="Fee at most" value={f.ask || 40e6} min={20_000} max={40e6} log onChange={(x) => setF({ ask: x >= 40e6 ? 0 : x })} show={(x) => (x >= 40e6 ? 'Any' : usd(x))} />
              <Slider label="Relationship at least" value={f.rel} min={-100} max={80} step={10} onChange={(rel) => setF({ rel })} show={(x) => (x <= -100 ? 'Any' : relationWord(x))} />
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}
/** What stands between the studio and somebody, in order of how final it is. A word in place of a promise: nobody has agreed to anything until they sign. */
function standing(s: GameState, r: Row, job: Job): { text: string; good: boolean }[] {
  if (r.dead) return [{ text: 'Talks are over', good: false }];
  if (r.fit === 0) return [{ text: 'The part calls for somebody else', good: false }];
  const over = r.ask - planFor(job);
  const out = [
    ...(!r.free ? [{ text: `Busy until ${dateShort(s, r.freeFrom)}`, good: false }] : []),
    ...(r.willing ? [] : [{ text: 'Not interested', good: false }]),
    ...(over > 0 ? [{ text: `${usd(over)} over what is left`, good: false }] : []),
  ];
  return out.length ? out : [{ text: 'Would talk', good: true }];
}
/** One person in any hiring list: who they are, what they can do in this job, what they ask and what stands in the way. The same row wherever they turn up. */
export function Candidate({ r, job, sort = 'fit', genre = '', picked = null, why, calm, onPick }: { r: Row; job: Job | null; sort?: SortId; genre?: Genre | ''; picked?: boolean | null; why?: string | null; calm?: boolean; onPick: (r: Row) => void }) {
  const { s } = useGame();
  const t = r.t;
  const [a, b] = SKILLS[t.kind];
  const best = GENRES[t.prof.indexOf(Math.max(...t.prof))]!;
  const lead: Record<string, [string, string]> = {
    fit: [fitLabel(r.fit), ''], fame: ['Fame', String(Math.round(t.fame))], skill: [a, String(Math.round(t.skills[0]))], second: [b, String(Math.round(t.skills[1]))], prof: genre ? [GENRE_DEFS[genre].label, String(Math.round(t.prof[genreIndex[genre]]!))] : [GENRE_DEFS[best].label, String(Math.round(Math.max(...t.prof)))], rep: ['Reputation', String(Math.round(t.reputation))], followers: ['Followers', short(t.followers)], ask: ['', ''], free: ['', ''], rel: ['', relationWord(r.rel)], age: ['Age', String(r.age)], name: ['', ''], willing: ['', ''],
  };
  const [k, val] = lead[job && !['fame', 'skill', 'second', 'prof', 'rep', 'followers', 'age', 'rel'].includes(sort) ? 'fit' : sort] ?? lead.skill!;
  const word = job && introLine(s, job.film, t.id, job.role?.id ?? null);
  const line = job ? standing(s, r, job) : !r.free ? [{ text: `Busy until ${dateShort(s, r.freeFrom)}`, good: false }] : [];
  const own = GENRE_DEFS[job?.film.genre ?? best];
  const known = Math.round(t.prof[genreIndex[job?.film.genre ?? best]]!);
  // What this job calls for comes first: the screen presence of an actor, the invention of everybody else.
  const facts: [string, number][] = [[a, Math.round(t.skills[0])], ...(job ? [[b, Math.round(t.skills[1])] as [string, number]] : []), [own.label, known], ...(k !== 'Fame' && t.kind !== 'writer' ? [['Fame', Math.round(t.fame)] as [string, number]] : [])];
  const note = why ?? (r.returning ? 'Played this part before' : word);
  const warm = job && Math.abs(r.rel) >= 15 && note !== 'Knows your studio' ? `${relationWord(r.rel)} with your studio` : null;
  // Within a list of people who would all talk, saying so on every row says nothing.
  const said = calm ? line.filter((x) => !x.good) : line;
  return (
    <div className="withstar">
    <button type="button" className={cx('item cand', picked && 'on')} aria-pressed={picked ?? undefined} onClick={() => onPick(r)}>
      <Portrait s={s} t={t} size={44} />
      <span className="cand-who">
        <span className="strong">{t.name}<span className="dim age">, {r.age}</span></span>
        {job && (note || warm) && <span className="small">{[note, warm].filter(Boolean).join('. ')}</span>}
        {said.length > 0 && <span className="small">{said.map((x, i) => <span key={x.text} className={x.good ? 'good' : 'warn'}>{i > 0 && ', '}{i ? x.text.replace(/^(Busy|Not)/, (w) => w.toLowerCase()) : x.text}</span>)}</span>}
      </span>
      <span className="cand-facts small">{facts.map(([name, n]) => <span key={name}><span className="dim">{name}</span> <b className="num">{n}</b></span>)}</span>
      <span className="cand-ask nowrap">
        <span className="strong num">{val && `${k} ${val}`}{!val && k}</span>
        <span className="small dim num">{job ? 'Asks ' : ''}{usd(r.ask)}</span>
      </span>
      {picked === null ? <Icon name="right" size={16} /> : <span className={picked ? 'good' : 'dimmer'}><Icon name={picked ? 'check' : 'plus'} size={18} /></span>}
    </button>
    {picked === null && <FollowStar id={t.id} name={t.name} />}
    </div>
  );
}
