import { useState } from 'react';
import { PARTS } from '../screens/Help';
import { useGame } from '../store';
import { Button, Sheet } from './ui';

const TOPIC: Record<string, [topic: string, ask: string]> = {
  overview: ['The life of a film', 'How a film gets made'], script: ['The life of a film', 'How a film gets made'], budget: ['The life of a film', 'How a film gets made'],
  cast: ['People', 'How hiring works'], release: ['Release and marketing', 'How a release works'], results: ['Where the money goes', 'Where the money goes'], money: ['Where the money goes', 'Where the money goes'],
};
/** One quiet link to the part of the handbook this page is about. Nothing opens by itself, and it is gone for a player who asked for no guidance. */
export function About({ tab }: { tab: string }) {
  const { s } = useGame();
  const [open, setOpen] = useState(false);
  const t = TOPIC[tab];
  const part = t && PARTS.find(([name]) => name === t[0]);
  if (!part || !s.settings.hints) return null;
  return (
    <div className="about">
      <button type="button" className="link small" onClick={() => setOpen(true)}>{t[1]}</button>
      {open && <Sheet title={part[0]} onClose={() => setOpen(false)} footer={<Button kind="primary" onClick={() => setOpen(false)}>Done</Button>}><div className="stack prose">{part[1].map((x) => <p key={x}>{x}</p>)}</div></Sheet>}
    </div>
  );
}
