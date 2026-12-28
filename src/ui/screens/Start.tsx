import { useEffect, useRef, useState } from 'react';
import { BAL } from '../../engine/config/balance';
import { GENRE_LIST } from '../../engine/config/genres';
import { STUDIO_COLORS } from '../../engine/config/studios';
import type { Difficulty } from '../../engine/types';
import type { SlotMeta } from '../../persistence/store';
import { Icon, StudioMark } from '../components/Icon';
import { Poster } from '../components/Poster';
import { Button, Confirm, Field, Note, Segmented, Select, Slider, Text } from '../components/ui';
import { plural, usd } from '../format';
import { cancelBuild, importFile, load, removeSave, startGame, toast, useApp, listSaves } from '../store';
import { TITLE, TAGLINE } from '../title';

export const DIFFICULTY: Record<Difficulty, { label: string; note: string }> = {
  relaxed: { label: 'Relaxed', note: 'More money, friendlier talent, gentler rivals.' },
  standard: { label: 'Standard', note: 'The intended balance.' },
  tough: { label: 'Tough', note: 'Less money and credit. Rivals choose well.' },
  brutal: { label: 'Brutal', note: 'One bad film can end it.' },
};
const ART = [
  { id: 11, title: 'The Salt Road', genre: 'drama', theme: 'exploration' },
  { id: 24, title: 'Night Shift at the Observatory', genre: 'scifi', theme: 'space' },
  { id: 37, title: 'Good Neighbors', genre: 'horror', theme: 'supernatural' },
  { id: 41, title: 'Two Left Feet', genre: 'musical', theme: 'dance' },
  { id: 58, title: 'The Understudy', genre: 'thriller', theme: 'detective' },
];

export function Start() {
  const { building } = useApp();
  const [setup, setSetup] = useState(false);
  if (building !== null) return <Building p={building} />;
  return setup ? <Setup onBack={() => setSetup(false)} /> : <Welcome onNew={() => setSetup(true)} />;
}
function Building({ p }: { p: number }) {
  const years = Math.min(BAL.world.historyYears, Math.floor(p * BAL.world.historyYears) + 1);
  return (
    <div className="welcome stack s20" style={{ maxWidth: 520 }}>
      <h1 style={{ fontSize: 44 }}>Making some history</h1>
      <p className="dim prose">Rival studios are releasing eight years of films, so the industry you join has hits, flops, grudges and stars of its own.</p>
      <div className="progress" role="progressbar" aria-valuenow={Math.round(p * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Building the world"><i style={{ width: `${p * 100}%` }} /></div>
      <div className="row between"><span className="num dim">Year {years} of {BAL.world.historyYears}</span><Button kind="quiet" onClick={cancelBuild}>Cancel</Button></div>
    </div>
  );
}
function Welcome({ onNew }: { onNew: () => void }) {
  const [saves, setSaves] = useState<SlotMeta[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const refresh = () => listSaves().then(setSaves, (e: Error) => { setSaves([]); setError(e.message); });
  useEffect(() => void refresh(), []);
  return (
    <div className="welcome stack s28">
      <div className="stack">
        <h1>{TITLE}</h1>
        <p className="prose" style={{ fontSize: 18 }}>{TAGLINE}</p>
      </div>
      <div className="row" style={{ gap: 12, overflow: 'hidden' }} aria-hidden="true">
        {ART.map((a) => <Poster key={a.id} f={a} width={118} />)}
      </div>
      <div className="actions">
        {saves?.[0] && <Button kind="primary" onClick={() => void open(saves[0]!)}>Continue {saves[0].studio}</Button>}
        <Button kind={saves?.length ? '' : 'primary'} onClick={onNew}>New studio</Button>
        <ImportButton />
      </div>
      {error && <Note tone="bad">Saves cannot be reached in this browser: {error}</Note>}
      {!!saves?.length && <SaveList saves={saves} onChange={refresh} />}
    </div>
  );
}
async function open(m: SlotMeta) {
  try {
    await load(m);
  } catch (e) {
    toast(e instanceof Error ? e.message : 'This save could not be opened.', 'bad');
  }
}
export function ImportButton() {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button icon="upload" onClick={() => ref.current?.click()}>Import a save</Button>
      <input ref={ref} type="file" accept=".studio" hidden aria-label="Save file" onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) importFile(file).then(() => toast('Save imported.', 'good'), (x: Error) => toast(x.message, 'bad'));
      }} />
    </>
  );
}
export function SaveList({ saves, onChange, current }: { saves: SlotMeta[]; onChange: () => void; current?: string }) {
  const [drop, setDrop] = useState<SlotMeta | null>(null);
  const careers = [...new Set(saves.map((m) => m.career))];
  return (
    <section className="stack s20">
      {careers.map((c) => {
        const list = saves.filter((m) => m.career === c);
        const top = list[0]!;
        return (
          <div key={c} className="stack s8">
            <div className="row"><StudioMark mark={top.mark} color={top.color} size={26} /><h2>{top.studio}</h2>{c === current && <span className="tag accent">Open now</span>}</div>
            <div className="panel rows">
              {list.map((m) => (
                <div key={m.id} className="item">
                  <div className="grow">
                    <div className="strong">{m.label}</div>
                    <div className="small dim num">{m.year}, week {(m.week % 52) + 1}. {usd(m.cash)}, {plural(m.films, 'film')}. Saved {new Date(m.savedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</div>
                  </div>
                  <Button small onClick={() => void open(m)}>Open</Button>
                  <button type="button" className="iconbtn" aria-label={`Delete ${m.label}, ${m.year} week ${(m.week % 52) + 1}`} onClick={() => setDrop(m)}><TrashIcon /></button>
                </div>
              ))}
            </div>
          </div>
        );
      })}
      {drop && <Confirm title="Delete this save?" yes="Delete" danger onClose={() => setDrop(null)} onYes={() => void removeSave(drop.id).then(onChange)}><p>{drop.studio}, {drop.label.toLowerCase()}, {drop.year}. This cannot be undone.</p></Confirm>}
    </section>
  );
}
const TrashIcon = () => <Icon name="trash" size={18} />;

const randomSeed = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const NAMES = ['Paper Lantern', 'Tin Roof', 'Far Corner', 'Low Tide', 'Second Floor', 'Blue Hour', 'Loose Thread', 'Long Shadow', 'Open Window', 'Night Bus'];
function Setup({ onBack }: { onBack: () => void }) {
  const [name, setName] = useState('');
  const [mark, setMark] = useState(0);
  const [color, setColor] = useState(STUDIO_COLORS[0]!);
  const [difficulty, setDifficulty] = useState<Difficulty>('standard');
  const [year, setYear] = useState<number>(BAL.world.startYear);
  const [cash, setCash] = useState<number | null>(null);
  const [mandate, setMandate] = useState(-1);
  const [seed, setSeed] = useState(randomSeed);
  const [bad, setBad] = useState(false);
  const base = BAL.difficulty[difficulty].cash;
  const begin = () => {
    if (!name.trim()) return setBad(true);
    startGame({ seed: seed.trim() || randomSeed(), studioName: name.trim(), color, mark, difficulty, startYear: year, cash: cash ?? base, mandate: mandate < 0 ? null : mandate }).catch((e: Error) => toast(e.message, 'bad'));
  };
  return (
    <form className="welcome stack s28" style={{ maxWidth: 720 }} onSubmit={(e) => { e.preventDefault(); begin(); }}>
      <div className="row"><button type="button" className="iconbtn" aria-label="Back" onClick={onBack}><Icon name="left" /></button><h1 style={{ fontSize: 44, letterSpacing: 0 }}>Found a studio</h1></div>
      <div className="stack">
        <div className="row top">
          <StudioMark mark={mark} color={color} size={68} />
          <div className="grow"><Text label="Studio name" value={name} maxLength={32} placeholder="Low Tide Pictures" onChange={(v) => { setName(v); setBad(false); }} />{bad && <p className="small bad" role="alert">Give the studio a name.</p>}</div>
        </div>
        <div><Button kind="quiet" icon="dice" small onClick={() => setName(`${NAMES[Math.floor(crypto.getRandomValues(new Uint8Array(1))[0]! / 25.6)]!} ${['Pictures', 'Films', 'Film Company'][crypto.getRandomValues(new Uint8Array(1))[0]! % 3]!}`)}>Suggest a name</Button></div>
        <Swatches label="Mark" n={10} value={mark} onPick={setMark} show={(i) => <StudioMark mark={i} color={color} size={32} />} />
        <Swatches label="Color" n={STUDIO_COLORS.length} value={STUDIO_COLORS.indexOf(color)} onPick={(i) => setColor(STUDIO_COLORS[i]!)} show={(i) => <i style={{ background: STUDIO_COLORS[i] }} />} />
      </div>
      <div className="stack s8">
        <span className="flabel">Difficulty</span>
        <Segmented label="Difficulty" value={difficulty} onChange={(d) => { setDifficulty(d); setCash(null); }} options={(Object.keys(DIFFICULTY) as Difficulty[]).map((id) => ({ id, label: DIFFICULTY[id].label }))} />
        <p className="small dim">{DIFFICULTY[difficulty].note}</p>
        <Slider label="Starting capital" value={cash ?? base} min={1e6} max={100e6} log onChange={setCash} show={usd} note={cash !== null && cash !== base ? `${DIFFICULTY[difficulty].label} normally starts with ${usd(base)}.` : undefined} />
      </div>
      <div className="fields">
        <Select label="Creative mandate" value={mandate} onChange={setMandate} options={[{ id: -1, label: 'No mandate' }, ...GENRE_LIST.map((g, i) => ({ id: i, label: g.label }))]} hint="A small head start in one genre. You can make anything." />
        <Field label="Starting year"><input className="input num" type="number" min={1950} max={2100} value={year} onChange={(e) => setYear(Number(e.target.value))} onBlur={() => setYear(Math.max(1950, Math.min(2100, year || BAL.world.startYear)))} /></Field>
        <Field label="World seed" hint="The same seed always builds the same industry."><input className="input" value={seed} maxLength={40} onChange={(e) => setSeed(e.target.value)} /></Field>
      </div>
      <Button type="submit" kind="primary">Open the studio</Button>
    </form>
  );
}
function Swatches({ label, n, value, onPick, show }: { label: string; n: number; value: number; onPick: (i: number) => void; show: (i: number) => React.ReactNode }) {
  return (
    <div className="stack s4" role="radiogroup" aria-label={label}>
      <span className="flabel">{label}</span>
      <div className="swatches">
        {Array.from({ length: n }, (_, i) => <button key={i} type="button" role="radio" aria-checked={i === value} aria-label={`${label} ${i + 1}`} onClick={() => onPick(i)}>{show(i)}</button>)}
      </div>
    </div>
  );
}
