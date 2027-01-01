import { useEffect, useRef, useState } from 'react';
import { BAL } from '../../engine/config/balance';
import { STUDIO_COLORS } from '../../engine/config/studios';
import { ACCENT, initialsOf } from '../../engine/gen/world';
import type { Difficulty } from '../../engine/types';
import type { SlotMeta } from '../../persistence/store';
import { Icon } from '../components/Icon';
import { StudioMark } from '../components/Logo';
import { type Look, LogoPicker, SECOND } from '../components/LogoPicker';
import { Button, Confirm, Note, Sheet, Text } from '../components/ui';
import { Scene, Wordmark } from '../components/Wordmark';
import { plural, usd, yearText } from '../format';
import { cancelBuild, getStart, getTheme, keepStart, importFile, setTheme, load, removeSave, startGame, toast, useApp, listSaves, type StartMode } from '../store';
import { TITLE } from '../title';

/** Your money, and how hard the competition plays. The world, the people, the audience and every price are the same at each level. */
export const DIFFICULTY: Record<Difficulty, { label: string; note: string }> = {
  easy: { label: 'Easy', note: 'Room for a few mistakes. Lenders are generous and rivals leave you alone more often.' },
  normal: { label: 'Normal', note: 'Two or three small films before one has to work. Rivals go after what they want.' },
  hard: { label: 'Hard', note: 'One film, perhaps two. Credit is short, and successful rivals press harder.' },
};
const START: { id: StartMode; label: string; note: string }[] = [
  { id: 'guided', label: 'Guided sandbox', note: 'Points out the next control on the real screens until your first film has its results. You choose everything, and can pause it at any time.' },
  { id: 'standard', label: 'Standard sandbox', note: 'Nothing is pointed out. Each part of a film has a short explanation you can open.' },
  { id: 'none', label: 'Skip all guidance', note: 'Straight into the game, with no guide and no explanations.' },
];
export function Start() {
  const { building } = useApp();
  const [setup, setSetup] = useState(false);
  if (building) return <Building />;
  return setup ? <Setup onBack={() => setSetup(false)} /> : <Welcome onNew={() => setSetup(true)} />;
}
function Building() {
  return (
    <main className="title-page">
      <div className="title-sky"><div className="title-in"><h1 className="title-small">Opening the doors</h1></div></div>
      <div className="title-floor"><div className="title-in"><p>Setting up the industry, its people and the films already in production.</p><div><Button kind="quiet" onClick={cancelBuild}>Cancel</Button></div></div></div>
    </main>
  );
}
function Welcome({ onNew }: { onNew: () => void }) {
  const [saves, setSaves] = useState<SlotMeta[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const refresh = () => listSaves().then(setSaves, (e: Error) => { setSaves([]); setError(e.message); });
  useEffect(() => void refresh(), []);
  const last = saves?.[0];
  return (
    <main className="title-page">
      <div className="title-sky"><div className="title-in"><h1><Scene /><span className="sr">{TITLE}</span></h1></div></div>
      <div className="title-floor"><div className="title-in">
        <Wordmark />
        {/* The place for the buttons is held while saves are read, so nothing jumps. */}
        <div className="title-go" style={saves ? undefined : { visibility: 'hidden' }}>
          {last && <button type="button" className="title-btn first" onClick={() => void open(last)}><StudioMark mark={last.mark} color={last.color} {...(last.accent ? { accent: last.accent } : {})} {...(last.initials ? { initials: last.initials } : {})} name={last.studio} size={44} /><span><b>Continue</b><span>{last.studio}. {yearText(last.year)}, week {(last.week % 52) + 1}, {usd(last.cash)}</span></span></button>}
          <button type="button" className={`title-btn ${last ? '' : 'first'}`} onClick={onNew}><span><b>New studio</b></span></button>
        </div>
        <div className="title-more">
          {!!saves && saves.length > 1 && <Button kind="quiet" onClick={() => setAll(true)}>All saves</Button>}
          <ImportButton quiet />
          <Colors />
        </div>
        {error && <Note tone="bad">Saves cannot be reached in this browser: {error}</Note>}
      </div></div>
      {all && saves && <Sheet title="Saved games" wide onClose={() => setAll(false)}>{saves.length ? <SaveList saves={saves} onChange={refresh} /> : <p className="dim">No saved games.</p>}</Sheet>}
    </main>
  );
}
/** The one setting that matters before a game is open. */
function Colors() {
  const [t, setT] = useState(getTheme());
  const next = { system: 'light', light: 'dark', dark: 'system' } as const;
  const label = { system: 'Colors: match device', light: 'Colors: light', dark: 'Colors: dark' } as const;
  return <Button kind="quiet" onClick={() => { setTheme(next[t]); setT(next[t]); }}>{label[t]}</Button>;
}
async function open(m: SlotMeta) {
  try {
    await load(m);
  } catch (e) {
    toast(e instanceof Error ? e.message : 'This save could not be opened.', 'bad');
  }
}
export function ImportButton({ quiet }: { quiet?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button {...(quiet ? { kind: 'quiet' as const } : { icon: 'upload' })} onClick={() => ref.current?.click()}>Import a save</Button>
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
  const [mode, setMode] = useState(getStart());
  const [bad, setBad] = useState(false);
  const [draw, setDraw] = useState(false);
  const field = useRef<HTMLDivElement>(null);
  const begin = () => {
    if (!name.trim()) {
      setBad(true);
      field.current?.querySelector('input')?.focus();
      return;
    }
    keepStart(mode);
    startGame({ seed: luck(), studioName: name.trim(), color: look.color, mark: look.mark, accent: look.accent, initials: look.initials, difficulty, guided: mode === 'guided', hints: mode !== 'none' }).catch((e: Error) => toast(e.message, 'bad'));
  };
  return (
    <form className="welcome stack s28" style={{ maxWidth: 760 }} onSubmit={(e) => { e.preventDefault(); begin(); }}>
      <div className="row"><button type="button" className="iconbtn" aria-label="Back" onClick={onBack}><Icon name="left" /></button><h1>Found a studio</h1></div>
      <div className="row top wrap">
        <div className="grow" style={{ minWidth: 220 }} ref={field}><Text label="Studio name" value={name} maxLength={32} placeholder="Low Tide Pictures" onChange={(v) => { setName(v); setBad(false); }} />{bad && <p className="small bad" role="alert">Give the studio a name.</p>}</div>
        <div style={{ paddingTop: 26 }}><Button icon="dice" onClick={() => { setName(`${pick(NAMES)} ${pick(ENDINGS)}`); setBad(false); }}>Suggest</Button></div>
      </div>
      <fieldset className="stack s8">
        <legend><h2>Difficulty</h2></legend>
        <div className="picks3" role="radiogroup" aria-label="Difficulty">
          {(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => (
            <button key={d} type="button" role="radio" aria-checked={d === difficulty} className="pick" onClick={() => setDifficulty(d)}>
              <span className="row between base"><span className="strong">{DIFFICULTY[d].label}</span><b className="figure">{usd(BAL.difficulty[d].cash)}</b></span>
              <span className="small dim">{DIFFICULTY[d].note}</span>
            </button>
          ))}
        </div>
        <p className="small dim">Audiences, prices and luck are the same at every level, and so are the companies and people you start among.</p>
      </fieldset>
      <fieldset className="stack s8">
        <legend><h2>Guidance</h2></legend>
        <div className="picks3" role="radiogroup" aria-label="Guidance">
          {START.map((x) => (
            <button key={x.id} type="button" role="radio" aria-checked={x.id === mode} className="pick" onClick={() => setMode(x.id)}>
              <span className="strong">{x.label}</span>
              <span className="small dim">{x.note}</span>
            </button>
          ))}
        </div>
        <p className="small dim">The game is the same with each of them. You can change this later in Settings.</p>
      </fieldset>
      <section className="stack">
        <div className="setup-logo">
          <StudioMark mark={look.mark} color={look.color} accent={look.accent} initials={look.initials || initialsOf(name)} name={name || 'Your Studio'} size={56} />
          <div className="grow"><h2>Logo</h2><p className="small dim">Made from the studio's name. You can change it now or at any time from the studio's Identity page.</p></div>
          <Button ariaExpanded={draw} onClick={() => setDraw(!draw)}>{draw ? 'Close' : 'Customize'}</Button>
        </div>
        {draw && <LogoPicker look={look} name={name} onChange={setLook} />}
      </section>
      <Button type="submit" kind="primary">Open the studio</Button>
    </form>
  );
}
