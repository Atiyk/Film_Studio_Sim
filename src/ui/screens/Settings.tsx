import { useEffect, useState } from 'react';
import { setSettings } from '../../engine/commands';
import type { SlotMeta } from '../../persistence/store';
import { Back } from '../components/Back';
import { TourSetting } from '../components/Tour';
import { Button, Check, Confirm, Empty, KV, Section, Segmented, Text } from '../components/ui';
import { setSound, soundOn } from '../sound';
import { act, closeGame, exportGame, getTheme, listSaves, manualSave, moments, setMoments, setTheme, toast, useApp, useGame } from '../store';
import { DIFFICULTY, ImportButton, SaveList } from './Start';
import { yearAt } from '../format';
import { Delegation } from './studio/Delegation';
import { TITLE } from '../title';

export function SettingsScreen() {
  const { s } = useGame();
  const a = useApp();
  const [saves, setSaves] = useState<SlotMeta[]>([]);
  const [label, setLabel] = useState('');
  const [, setHeard] = useState(soundOn());
  const [leave, setLeave] = useState(false);
  const refresh = () => void listSaves().then(setSaves, () => setSaves([]));
  useEffect(refresh, [a.savedAt]);
  return (
    <>
      <Back to="studio" title="Settings and saves" />
      <div className="two">
        <div className="stack s28">
          <Section title="Save">
            <div className="panel pad stack">
              <Text label="Name this save" value={label} maxLength={40} placeholder={`${yearAt(s, s.week)}, week ${(s.week % 52) + 1}`} onChange={setLabel} />
              <div className="actions">
                <Button kind="primary" icon="save" disabled={a.saving === 'saving'} onClick={() => void manualSave(label.trim() || `${yearAt(s, s.week)}, week ${(s.week % 52) + 1}`).then((saved) => { if (!saved) return; setLabel(''); refresh(); toast('Game saved.', 'good'); })}>{a.saving === 'saving' ? 'Saving' : 'Save game'}</Button>
                <Button icon="download" onClick={() => void exportGame().catch((e: Error) => toast(e.message, 'bad'))}>Export to a file</Button>
                <ImportButton />
              </div>
              <p className="small dim">{a.saveError ? `Last save failed: ${a.saveError}` : a.savedAt ? `Last saved at ${new Date(a.savedAt).toLocaleTimeString(undefined, { timeStyle: 'short' })}.` : 'Not saved since opening.'} Saves stay on this device. Export a file to move a game or keep a backup.</p>
            </div>
          </Section>
          <Section title="Saved games">{saves.length ? <SaveList saves={saves} onChange={refresh} current={a.career} /> : <div className="panel"><Empty title="No saved games yet" /></div>}</Section>
        </div>
        <div className="stack s28">
          <Section title="Appearance"><Segmented label="Theme" value={getTheme()} onChange={setTheme} options={[{ id: 'system', label: 'Match device' }, { id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }]} /></Section>
          <Section title="Play">
            <div className="panel pad">
              <Check label="Autosave" note="Every four weeks, after anything important, and when you pause or leave." checked={s.settings.autosave} onChange={(v) => act((g) => setSettings(g, { autosave: v }))} />
              <div className="stack s8" style={{ paddingBlock: 8 }}><h3>Big moments</h3><Segmented label="Big moments" value={moments()} onChange={setMoments} options={[{ id: 'full', label: 'One line at a time' }, { id: 'short', label: 'All at once' }, { id: 'off', label: 'In a window' }]} /><p className="small dim">A finished script, a greenlight, trouble on set, the first reviews and an opening. What they say is the same.</p></div>
              <Check label="Sound" note="Three short sounds: a greenlight, the first reviews and an opening." checked={soundOn()} onChange={(v) => { setSound(v); setHeard(v); }} />
              <TourSetting />
            </div>
          </Section>
          <Section title="Delegation"><Delegation /></Section>
          <Section title="This world"><div className="panel pad"><KV items={[['Difficulty', DIFFICULTY[s.difficulty].label], ['Your studio opened', yearAt(s, s.playerStart)], ['Game', TITLE]]} /></div></Section>
          <div><Button onClick={() => setLeave(true)}>Leave this game</Button></div>
        </div>
      </div>
      {leave && <Confirm title="Leave this game?" yes="Leave" onClose={() => setLeave(false)} onYes={() => void closeGame()}><p>{s.settings.autosave ? 'The game is saved first. You can continue it from the title page.' : 'Autosave is off, so anything since your last save is lost.'}</p></Confirm>}
    </>
  );
}
