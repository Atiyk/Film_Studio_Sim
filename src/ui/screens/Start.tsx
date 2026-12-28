import { useEffect, useRef, useState } from 'react';
import { BAL } from '../../engine/config/balance';
import { STUDIO_COLORS } from '../../engine/config/studios';
import { ACCENT } from '../../engine/gen/world';
import type { Difficulty } from '../../engine/types';
import type { SlotMeta } from '../../persistence/store';
import { Icon } from '../components/Icon';
import { StudioMark } from '../components/Logo';
import { type Look, LogoPicker, SECOND } from '../components/LogoPicker';
import { Poster } from '../components/Poster';
import { Button, Confirm, Note, Text } from '../components/ui';
import { plural, usd, yearText } from '../format';
import { cancelBuild, importFile, load, removeSave, startGame, toast, useApp, listSaves } from '../store';
import { TITLE, TAGLINE } from '../title';

/** Money and nothing else. The world, the people and every price are the same at each level. */
export const DIFFICULTY: Record<Difficulty, { label: string; note: string }> = {
  easy: { label: 'Easy', note: 'Room for a few mistakes. Lenders and investors are generous.' },
  normal: { label: 'Normal', note: 'Two or three small films before one has to work.' },
  hard: { label: 'Hard', note: 'One film, perhaps two. Credit is short and costs more.' },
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
  if (building) return <Building />;
  return setup ? <Setup onBack={() => setSetup(false)} /> : <Welcome onNew={() => setSetup(true)} />;
}
function Building() {
  return (
    <div className="welcome stack s20" style={{ maxWidth: 520 }}>
      <h1 style={{ fontSize: 44 }}>Opening the doors</h1>
      <p className="dim prose">Setting up the industry, its people and the films already in production.</p>
      <div><Button kind="quiet" onClick={cancelBuild}>Cancel</Button></div>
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
            <div className="row"><StudioMark mark={top.mark} color={top.color} {...(top.accent ? { accent: top.accent } : {})} {...(top.initials ? { initials: top.initials } : {})} name={top.studio} size={26} /><h2>{top.studio}</h2>{c === current && <span className="tag accent">Open now</span>}</div>
            <div className="panel rows">
              {list.map((m) => (
                <div key={m.id} className="item">
                  <div className="grow">
                    <div className="strong">{m.label}</div>
                    <div className="small dim num">{yearText(m.year)}, week {(m.week % 52) + 1}. {usd(m.cash)}, {plural(m.films, 'film')}. Saved {new Date(m.savedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</div>
                  </div>
                  <Button small onClick={() => void open(m)}>Open</Button>
                  <button type="button" className="iconbtn" aria-label={`Delete ${m.label}, ${yearText(m.year)} week ${(m.week % 52) + 1}`} onClick={() => setDrop(m)}><TrashIcon /></button>
                </div>
              ))}
            </div>
          </div>
        );
      })}
      {drop && <Confirm title="Delete this save?" yes="Delete" danger onClose={() => setDrop(null)} onYes={() => void removeSave(drop.id).then(onChange)}><p>{drop.studio}, {drop.label.toLowerCase()}, {yearText(drop.year)}. This cannot be undone.</p></Confirm>}
    </section>
  );
}
const TrashIcon = () => <Icon name="trash" size={18} />;

const pick = <T,>(list: readonly T[]) => list[crypto.getRandomValues(new Uint32Array(1))[0]! % list.length]!;
/** Decides how luck falls in this career. The industry itself is the same for everyone. */
const luck = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const NAMES = ['Paper Lantern', 'Tin Roof', 'Far Corner', 'Low Tide', 'Second Floor', 'Blue Hour', 'Loose Thread', 'Long Shadow', 'Open Window', 'Night Bus', 'Glass Harbor', 'Tall Grass', 'Spare Key', 'Ninth Street', 'Copper Kettle', 'Quiet Engine'];
const ENDINGS = ['Pictures', 'Films', 'Film Company'];
function Setup({ onBack }: { onBack: () => void }) {
  const [name, setName] = useState('');
  const [look, setLook] = useState<Look>(() => ({ mark: 20, color: STUDIO_COLORS[0]!, accent: SECOND[1] ?? ACCENT, initials: '' }));
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [bad, setBad] = useState(false);
  const field = useRef<HTMLDivElement>(null);
  const begin = () => {
    if (!name.trim()) {
      setBad(true);
      field.current?.querySelector('input')?.focus();
      return;
    }
    startGame({ seed: luck(), studioName: name.trim(), color: look.color, mark: look.mark, accent: look.accent, initials: look.initials, difficulty }).catch((e: Error) => toast(e.message, 'bad'));
  };
  return (
    <form className="welcome stack s28" style={{ maxWidth: 760 }} onSubmit={(e) => { e.preventDefault(); begin(); }}>
      <div className="row"><button type="button" className="iconbtn" aria-label="Back" onClick={onBack}><Icon name="left" /></button><h1 style={{ fontSize: 44, letterSpacing: 0 }}>Found a studio</h1></div>
      <div className="row top wrap">
        <div className="grow" style={{ minWidth: 220 }} ref={field}><Text label="Studio name" value={name} maxLength={32} placeholder="Low Tide Pictures" onChange={(v) => { setName(v); setBad(false); }} />{bad && <p className="small bad" role="alert">Give the studio a name.</p>}</div>
        <div style={{ paddingTop: 26 }}><Button icon="dice" onClick={() => { setName(`${pick(NAMES)} ${pick(ENDINGS)}`); setBad(false); }}>Suggest</Button></div>
      </div>
      <fieldset className="stack s8">
        <legend><h2>Starting money</h2></legend>
        <div className="picks3" role="radiogroup" aria-label="Difficulty">
          {(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => (
            <button key={d} type="button" role="radio" aria-checked={d === difficulty} className="pick" onClick={() => setDifficulty(d)}>
              <span className="row between base"><span className="strong">{DIFFICULTY[d].label}</span><b className="figure">{usd(BAL.difficulty[d].cash)}</b></span>
              <span className="small dim">{DIFFICULTY[d].note}</span>
            </button>
          ))}
        </div>
        <p className="small dim">Only the money changes. The industry, its people and its prices are the same.</p>
      </fieldset>
      <section className="stack">
        <h2>Logo</h2>
        <LogoPicker look={look} name={name} onChange={setLook} />
        <p className="small dim">For looks only. You can change it later from the studio's identity page.</p>
      </section>
      <Button type="submit" kind="primary">Open the studio</Button>
    </form>
  );
}
