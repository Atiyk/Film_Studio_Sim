import { useMemo, useState } from 'react';
import { GENRES, GENRE_DEFS, genreIndex, type Genre } from '../../engine/config/genres';
import { type FitBand, FIT_BANDS, fitLabel } from '../../engine/insight/fit';
import { introLine } from '../../engine/systems/introductions';
import type { TalentKind } from '../../engine/types';
import { dateShort, plural, short, usd } from '../format';
import { relationWord } from '../lib';
import { useGame } from '../store';
import { applyFilters, type Filters, type Job, NO_FILTERS, planFor, type Row, rowsFor, SKILLS, sortRows, type SortId } from '../talentTools';
import { FollowStar } from './Follow';
import { Icon } from './Icon';
import { Portrait } from './Portrait';
import { CompareSheet } from './Compare';
import { Button, Check, cx, Empty, More, Select, Sheet, Slider } from './ui';

const memory = new Map<string, { f: Filters; sort: SortId }>();
/** The one talent list in the game. With a job it also judges fit, price, dates and willingness. */
export function TalentBrowser({ kind, job, onPick }: { kind: TalentKind; job: Job | null; onPick: (r: Row) => void }) {
  const { s, v } = useGame();
  // Filters for a job belong to that job, so looking somebody up and coming back finds the list as it was.
  const slot = `${s.seed}-${job ? `${job.film.id}-${job.role?.id ?? kind}` : kind}`;
  const start = memory.get(slot);
  const [f, setF0] = useState<Filters>(() => start?.f ?? (job ? { ...NO_FILTERS, free: true, genre: job.film.genre } : NO_FILTERS));
  const [sort, setSort0] = useState<SortId>(start?.sort ?? (job ? 'fit' : 'fame'));
  const [open, setOpen] = useState(false);
  const [n, setN] = useState(40);
  const [picks, setPicks] = useState<number[] | null>(null);
  const [side, setSide] = useState(false);
  const toggle = (id: number) => setPicks((p) => (p!.includes(id) ? p!.filter((x) => x !== id) : p!.length < 4 ? [...p!, id] : p));
  const setF = (p: Partial<Filters>) => { const x = { ...f, ...p }; setF0(x); setN(40); memory.set(slot, { f: x, sort }); };
  const setSort = (x: SortId) => { setSort0(x); memory.set(slot, { f, sort: x }); };
  const all = useMemo(() => rowsFor(s, kind, job), [s, v, kind, job?.film.id, job?.role?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const following = useMemo(() => s.follows.flatMap((x) => (x.kind === 'talent' ? [x.id] : [])), [s, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => sortRows(applyFilters(all, f, following), sort, f.genre), [all, f, sort, following]);
  const [a, b] = SKILLS[kind];
  const active = (Object.keys(NO_FILTERS) as (keyof Filters)[]).filter((k) => k !== 'q' && f[k] !== NO_FILTERS[k] && !(job && (k === 'genre' && f.prof === 0))).length;
  const sorts: { id: SortId; label: string }[] = [
    ...(job ? [{ id: 'fit' as const, label: 'Fit' }, { id: 'willing' as const, label: 'Willingness' }] : []),
    { id: 'fame', label: 'Fame' }, { id: 'skill', label: a }, { id: 'second', label: b }, { id: 'prof', label: f.genre ? `${GENRE_DEFS[f.genre].label} ability` : 'Best genre ability' }, { id: 'rep', label: 'Reputation' }, { id: 'followers', label: 'Followers' }, { id: 'ask', label: 'Lowest fee' }, { id: 'free', label: 'Available soonest' }, { id: 'rel', label: 'Relationship' }, { id: 'age', label: 'Youngest' }, { id: 'name', label: 'Name' },
  ];
  return (
    <div className="stack">
      <div className="row">
        <input className="input grow" type="search" placeholder="Search by name" aria-label="Search by name" value={f.q} onChange={(e) => setF({ q: e.target.value })} />
        <Button icon="filter" onClick={() => setOpen(true)}>Filter{active > 0 && ` (${active})`}</Button>
      </div>
      <div className="row between">
        <span className="row s6"><span className="small dim num">{plural(rows.length, 'person', 'people')}</span><button type="button" className="link small" onClick={() => setPicks(picks ? null : [])}>{picks ? 'Stop comparing' : 'Compare'}</button></span>
        <label className="row s6 small"><span className="dim">Sort by</span><span style={{ width: 168 }}><Select label="Sort by" hideLabel value={sort} onChange={setSort} options={sorts} /></span></label>
      </div>
      {rows.length ? (
        <div className="panel rows">
          {rows.slice(0, n).map((r) => <Line key={r.t.id} r={r} job={job} sort={sort} genre={f.genre} picked={picks ? picks.includes(r.t.id) : null} onPick={picks ? () => toggle(r.t.id) : onPick} />)}
        </div>
      ) : <div className="panel"><Empty title="Nobody matches" action={<Button onClick={() => setF({ ...NO_FILTERS })}>Clear filters</Button>}>{job ? 'Loosen the filters, or move the shoot dates to free more people.' : 'Loosen the filters.'}</Empty></div>}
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
function Line({ r, job, sort, genre, picked, onPick }: { r: Row; job: Job | null; sort: SortId; genre: Genre | ''; picked: boolean | null; onPick: (r: Row) => void }) {
  const { s } = useGame();
  const t = r.t;
  const [a, b] = SKILLS[t.kind];
  const best = GENRES[t.prof.indexOf(Math.max(...t.prof))]!;
  const lead: Record<string, [string, string]> = {
    fit: [fitLabel(r.fit), ''], fame: ['Fame', String(Math.round(t.fame))], skill: [a, String(Math.round(t.skills[0]))], second: [b, String(Math.round(t.skills[1]))], prof: genre ? [GENRE_DEFS[genre].label, String(Math.round(t.prof[genreIndex[genre]]!))] : [GENRE_DEFS[best].label, String(Math.round(Math.max(...t.prof)))], rep: ['Reputation', String(Math.round(t.reputation))], followers: ['Followers', short(t.followers)], age: ['Age', String(r.age)], rel: [relationWord(r.rel), ''],
  };
  const [k, val] = lead[job && !['fame', 'skill', 'second', 'prof', 'rep', 'followers', 'age', 'rel'].includes(sort) ? 'fit' : sort] ?? lead.skill!;
  const word = job && introLine(s, job.film, t.id, job.role?.id ?? null);
  const status = r.dead ? 'Talks are over' : r.fit === 0 ? 'The part calls for somebody else' : !r.free ? `Busy until ${dateShort(s, r.freeFrom)}` : r.willing === false ? 'Not interested' : job && r.ask > planFor(job) ? 'Over what is left for this' : null;
  return (
    <div className="withstar">
    <button type="button" className={cx('item', picked && 'on')} aria-pressed={picked ?? undefined} onClick={() => onPick(r)}>
      <Portrait s={s} t={t} size={44} />
      <span className="grow">
        <span className="strong clip" style={{ display: 'block' }}>{t.name}</span>
        <span className="small dim clip" style={{ display: 'block' }}>{r.age}, {GENRE_DEFS[best].label.toLowerCase()}, {a.toLowerCase()} {Math.round(t.skills[0])}{k !== 'Fame' && <>, fame {Math.round(t.fame)}</>}</span>
        {(status || r.returning || word) && <span className={`small ${status ? 'warn' : 'good'}`}>{status ?? (r.returning ? 'Played this part before' : word)}</span>}
      </span>
      <span style={{ textAlign: 'right' }} className="nowrap">
        <span className="strong num" style={{ display: 'block' }}>{val && `${k} ${val}`}{!val && k}</span>
        <span className="small dim num">{usd(r.ask)}</span>
      </span>
      {picked === null ? <Icon name="right" size={16} /> : <span className={picked ? 'good' : 'dimmer'}><Icon name={picked ? 'check' : 'plus'} size={18} /></span>}
    </button>
    {picked === null && <FollowStar id={t.id} name={t.name} />}
    </div>
  );
}
