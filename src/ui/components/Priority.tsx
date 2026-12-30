import type { CastStrategy } from '../../engine/types';

export const PRIORITIES: { id: CastStrategy; label: string; note: string }[] = [
  { id: 'balanced', label: 'Balanced', note: 'A good fit, a known name where it helps, at a fair price.' },
  { id: 'craft', label: 'Best performances', note: 'Whoever suits the part best. Fame hardly counts.' },
  { id: 'stars', label: 'Commercial appeal', note: 'Names people recognize. They cost more and may fit less well.' },
  { id: 'discovery', label: 'Emerging talent', note: 'Good people few have heard of, at lower fees.' },
  { id: 'thrift', label: 'Keep costs low', note: 'The least money that fills every part decently.' },
];
/** What the team is told to look for, chosen before it signs anybody. */
export function Priority({ value, onChange }: { value: CastStrategy; onChange: (x: CastStrategy) => void }) {
  return (
    <div role="radiogroup" aria-label="What the team should look for" className="stack s4">
      {PRIORITIES.map((p) => (
        <label key={p.id} className="check prio">
          <input type="radio" name="priority" checked={value === p.id} onChange={() => onChange(p.id)} />
          <span><span className="strong">{p.label}</span><span className="small dim" style={{ display: 'block' }}>{p.note}</span></span>
        </label>
      ))}
    </div>
  );
}
