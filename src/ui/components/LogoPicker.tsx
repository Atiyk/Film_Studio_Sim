import { useState } from 'react';
import { STUDIO_COLORS } from '../../engine/config/studios';
import { initialsOf } from '../../engine/gen/world';
import { contrast, isLettered, LOGO_GROUPS, type LogoLook, StudioMark } from './Logo';
import { Segmented, Text } from './ui';

export type Look = Required<Omit<LogoLook, 'name'>>;
export const SECOND = ['#ffffff', '#f2c14e', '#f47230', '#7fd1b9', '#9db4ff', '#f3a6c0', '#1c1b1f'];

/** Choosing a logo, with a live preview on light and dark. Used when founding a studio and when rebranding one. */
export function LogoPicker({ look, name, onChange }: { look: Look; name: string; onChange: (x: Look) => void }) {
  const [group, setGroup] = useState(LOGO_GROUPS.find((g) => g.marks.some((m) => m.id === look.mark))?.id ?? 'letters');
  const set = (p: Partial<Look>) => onChange({ ...look, ...p });
  const auto = initialsOf(name);
  const show = { ...look, initials: look.initials || auto, name: name || 'Your Studio' };
  return (
    <div className="stack s20">
      <div className="logo-preview" aria-hidden="true">
        {(['light', 'dark'] as const).map((t) => <div key={t} className={`logo-stage ${t}`}><StudioMark {...show} size={72} /><StudioMark {...show} size={36} /><StudioMark {...show} size={22} /></div>)}
      </div>
      <div className="stack s8">
        <Segmented label="Kind of logo" value={group} onChange={setGroup} options={LOGO_GROUPS.map((g) => ({ id: g.id, label: g.label }))} />
        <div className="logo-grid" role="radiogroup" aria-label="Logo">
          {LOGO_GROUPS.find((g) => g.id === group)!.marks.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={m.id === look.mark} aria-label={m.label} title={m.label} onClick={() => set({ mark: m.id })}>
              <StudioMark {...show} mark={m.id} size={52} />
            </button>
          ))}
        </div>
      </div>
      {isLettered(look.mark) && look.mark !== 24 && <div style={{ maxWidth: 220 }}><Text label="Letters" value={look.initials} maxLength={4} placeholder={auto} onChange={(x) => set({ initials: x.toUpperCase().replace(/[^\p{L}\p{N}&]/gu, '') })} hint="Up to four. Leave empty to use the studio's own." /></div>}
      <div className="fields wide">
        <Colors label="Main color" value={look.color} list={STUDIO_COLORS.slice(0, 14)} onPick={(color) => set({ color })} />
        <Colors label="Second color" value={look.accent} list={SECOND} onPick={(accent) => set({ accent })} />
      </div>
      {contrast(look.accent, look.color) < 1.6 && <p className="small dim">The second color is too close to the main one to be seen, so the logo leaves it out.</p>}
    </div>
  );
}
function Colors({ label, value, list, onPick }: { label: string; value: string; list: string[]; onPick: (x: string) => void }) {
  return (
    <div className="stack s4" role="radiogroup" aria-label={label}>
      <span className="flabel">{label}</span>
      <div className="swatches">
        {list.map((c) => <button key={c} type="button" role="radio" aria-checked={c.toLowerCase() === value.toLowerCase()} aria-label={`${label} ${c}`} onClick={() => onPick(c)}><i style={{ background: c }} /></button>)}
        <label className="swatch-own" title="Any color"><input type="color" value={value} aria-label={`${label}, any color`} onChange={(e) => onPick(e.target.value)} /></label>
      </div>
    </div>
  );
}
