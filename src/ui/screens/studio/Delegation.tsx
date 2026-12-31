import { setSettings } from '../../../engine/commands';
import type { FilmDelegation } from '../../../engine/types';
import { PRIORITIES } from '../../components/Priority';
import { Check, Select } from '../../components/ui';
import { act, useGame } from '../../store';

export const HANDS: { id: keyof FilmDelegation; label: string; note: string }[] = [
  { id: 'writing', label: 'Script', note: 'Hires a writer inside the script budget, and asks for another draft if the first is weak.' },
  { id: 'casting', label: 'Director and cast', note: 'Fills every job inside the people budget. Uses the same three offers and the same calendars as you.' },
  { id: 'production', label: 'Problems on set', note: 'Settles disputes, injuries, overruns and test screenings from the contingency.' },
  { id: 'marketing', label: 'Campaign', note: 'Plans and runs the campaign inside your brief. You still pick the date and the theatres.' },
  { id: 'release', label: 'Release', note: 'Takes the strongest deal or books it for you, sets the date and runs the campaign.' },
];
/** What new films hand to the team. Every film can be set differently, and nobody but the player can greenlight. */
export function Delegation() {
  const { s } = useGame();
  return (
    <div className="panel pad">
      <p className="dim" style={{ marginBottom: 6 }}>For new films. Change it on any film. Your team works without departments, and better ones make it better. They never greenlight, borrow, or sell a film or its rights.</p>
      {HANDS.map((h) => <Check key={h.id} label={h.label} note={h.note} checked={s.settings.delegate[h.id]} onChange={(v) => act((g) => setSettings(g, { delegate: { ...g.settings.delegate, [h.id]: v } }))} />)}
      <div className="narrow" style={{ padding: '6px 0 10px' }}><Select label="What they look for in people" value={s.settings.strategy} onChange={(strategy) => act((g) => setSettings(g, { strategy }))} options={PRIORITIES} hint={PRIORITIES.find((p) => p.id === s.settings.strategy)!.note} /></div>
      <Check label="Ask me before a release is signed or a campaign is paid for" note="The team works out the plan and waits for your answer. A campaign you gave a figure goes ahead inside it." checked={s.settings.signoff} onChange={(v) => act((g) => setSettings(g, { signoff: v }))} />
      <Check label="Problems on every film, including current ones" note="Overrides the choice on each film." checked={s.settings.autoEvents} onChange={(v) => act((g) => setSettings(g, { autoEvents: v }))} />
    </div>
  );
}
