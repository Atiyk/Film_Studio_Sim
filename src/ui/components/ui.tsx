import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function Button({ children, onClick, kind = '', disabled, why, full, small, icon, tour, once, ariaExpanded, label, type = 'button' }: { children: ReactNode; /** Said instead of the words on it, where several alike stand together. */ label?: string; ariaExpanded?: boolean; /** The second press of a double click does nothing, for buttons whose job cannot be taken back. */ once?: boolean; tour?: string | undefined; onClick?: () => void; kind?: '' | 'primary' | 'quiet' | 'danger'; disabled?: boolean | undefined; why?: string | undefined; full?: boolean; small?: boolean; icon?: string; type?: 'button' | 'submit' }) {
  return (
    <button type={type} className={cx('btn', kind, full && 'full', small && 'sm')} onClick={once && onClick ? (e) => { if (e.detail < 2) onClick(); } : onClick} disabled={disabled} aria-expanded={ariaExpanded} aria-label={label} title={disabled ? why : undefined} data-tour={tour}>
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  );
}
export function LinkButton({ children, to, kind = '', small, full, tour }: { children: ReactNode; tour?: string; to: string; kind?: '' | 'primary' | 'quiet'; small?: boolean; full?: boolean }) {
  return <a className={cx('btn', kind, small && 'sm', full && 'full')} href={to} data-tour={tour}>{children}</a>;
}
export function IconButton({ name, label, onClick }: { name: string; label: string; onClick: () => void }) {
  return (
    <button type="button" className="iconbtn" aria-label={label} title={label} onClick={onClick}>
      <Icon name={name} />
    </button>
  );
}
export function Segmented<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
export function SubTabs<T extends string>({ value, tabs, onChange, label }: { value: T; tabs: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    const on = box?.querySelector<HTMLElement>('[aria-selected=true]');
    if (box && on && box.scrollWidth > box.clientWidth) box.scrollLeft = on.offsetLeft - 40;
  }, [value]);
  const key = (e: React.KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    const i = (tabs.findIndex((t) => t.id === value) + d + tabs.length) % tabs.length;
    onChange(tabs[i]!.id);
    ref.current?.querySelectorAll<HTMLElement>('button')[i]?.focus();
  };
  return (
    <div className="subtabs" role="tablist" aria-label={label} ref={ref} onKeyDown={key}>
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={t.id === value} data-tour={`tab-${t.id}`} tabIndex={t.id === value ? 0 : -1} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
/** The control names itself with aria-label and points at the hint, so neither runs into its value. */
export function Field({ label, hint, hintId, children }: { label: string; hint?: ReactNode; hintId?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <span className="small dim" id={hintId}>{hint}</span>}
    </label>
  );
}
export function Text({ label, value, onChange, placeholder, maxLength = 60, disabled, area, hint }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number; disabled?: boolean; area?: boolean; hint?: string }) {
  const hintId = useId();
  const props = { className: 'input', 'aria-label': label, 'aria-describedby': hint ? hintId : undefined, value, placeholder, maxLength, disabled, onChange: (e: { target: { value: string } }) => onChange(e.target.value) };
  return <Field label={label} hint={hint} hintId={hintId}>{area ? <textarea {...props} /> : <input type="text" autoComplete="off" {...props} />}</Field>;
}
export function Select<T extends string | number>({ label, value, options, onChange, disabled, hideLabel, hint }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; disabled?: boolean; hideLabel?: boolean; hint?: string }) {
  const hintId = useId();
  const num = typeof value === 'number';
  const el = (
    <select className="input" value={value} disabled={disabled} aria-label={label} aria-describedby={hint ? hintId : undefined} onChange={(e) => onChange((num ? Number(e.target.value) : e.target.value) as T)}>
      {options.map((o) => (
        <option key={o.id} value={o.id}>{o.label}</option>
      ))}
    </select>
  );
  return hideLabel ? el : <Field label={label} hint={hint} hintId={hintId}>{el}</Field>;
}
export function Check({ label, note, checked, onChange, disabled }: { label: ReactNode; note?: ReactNode; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <label className="check">
      <input type="checkbox" aria-labelledby={`${id}l`} aria-describedby={note ? `${id}n` : undefined} checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span id={`${id}l`}>{label}</span>
        {note && <span id={`${id}n`} className="small dim" style={{ display: 'block' }}>{note}</span>}
      </span>
    </label>
  );
}
/** A slider over an arbitrary scale. `log` suits money, where the first million matters more than the fiftieth. */
export function Slider({ label, value, min, max, step = 1, onChange, show, log, disabled, note }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; show: (v: number) => string; log?: boolean; disabled?: boolean; note?: ReactNode }) {
  const noteId = useId();
  const off = Math.max(1, (max - min) / 400);
  const to = (v: number) => (log ? (Math.log((v - min) / off + 1) / Math.log((max - min) / off + 1)) * 1000 : v);
  const from = (x: number) => (log ? min + (Math.exp((x / 1000) * Math.log((max - min) / off + 1)) - 1) * off : x);
  const [lo, hi, st] = log ? [0, 1000, 1] : [min, max, step];
  const pos = Math.min(hi, Math.max(lo, to(value)));
  return (
    <label className="slide">
      <span className="row between">
        <span className="flabel">{label}</span>
        <b>{show(value)}</b>
      </span>
      <input type="range" min={lo} max={hi} step={st} value={pos} disabled={disabled} aria-label={label} aria-valuetext={show(value)} aria-describedby={note ? noteId : undefined} style={{ '--fill': `${hi > lo ? ((pos - lo) / (hi - lo)) * 100 : 0}%` } as React.CSSProperties} onChange={(e) => { const x = from(Number(e.target.value)); onChange(log ? Math.min(max, Math.max(min, neat(x))) : x); }} />
      {note && <span className="small dim" id={noteId}>{note}</span>}
    </label>
  );
}
export function neat(x: number): number {
  const step = x >= 50e6 ? 1e6 : x >= 10e6 ? 500_000 : x >= 1e6 ? 100_000 : x >= 200_000 ? 10_000 : x >= 20_000 ? 5_000 : 1_000;
  return Math.round(x / step) * step;
}
/** Reads $4,500,000, 4.5m and 850k alike. NaN when it is not an amount. */
export function parseMoney(text: string): number {
  const m = /^\s*\$?\s*([\d,]*\.?\d*)\s*([kmb]?)\s*$/i.exec(text);
  if (!m?.[1] || m[1] === '.') return NaN;
  return Math.round(Number(m[1].replace(/,/g, '')) * ({ k: 1e3, m: 1e6, b: 1e9 }[m[2]!.toLowerCase()] ?? 1));
}
/** Exact money entry. The amount is taken when the field is left or Enter is pressed, never half-typed. */
export function MoneyInput({ label, value, onChange, hint, min = 0, max = 1e12, hideLabel, disabled, blank }: { label: string; value: number | null; onChange: (v: number) => void; blank?: string; hint?: ReactNode; min?: number; max?: number; hideLabel?: boolean; disabled?: boolean | undefined }) {
  const hintId = useId();
  const [text, setText] = useState<string | null>(null);
  const n = text === null ? (value ?? 0) : parseMoney(text);
  const bad = text === null || text.trim() === '' ? null : !Number.isFinite(n) ? 'Type an amount, such as 4,500,000 or 4.5m.' : n < min ? `The least is ${dollars(min)}.` : n > max ? `The most is ${dollars(max)}.` : null;
  const take = () => {
    if (text !== null && text.trim() !== '' && !bad && Number.isFinite(n) && n !== value) onChange(n);
    setText(null);
  };
  const field = (
    <span className="money">
      <span aria-hidden="true">$</span>
      <input aria-label={label} aria-describedby={hint || bad ? hintId : undefined} aria-invalid={!!bad} disabled={disabled} className="input num" inputMode="text" autoComplete="off" placeholder={value === null ? blank : undefined} value={text ?? (value === null ? '' : Math.round(value).toLocaleString('en-US'))} onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value.replace(/^\s*\$/, ''))} onBlur={take} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); take(); } if (e.key === 'Escape' && text !== null) { e.stopPropagation(); setText(null); } }} />
    </span>
  );
  const note = bad ? <span className="bad">{bad}</span> : text !== null && /[kmb]\s*$/i.test(text) ? dollars(n) : hint;
  return hideLabel ? <span className="stack s4">{field}{bad && <span className="small bad" id={hintId}>{bad}</span>}</span> : <Field label={label} hint={note} hintId={hintId}>{field}</Field>;
}
const dollars = (x: number) => `$${Math.round(x).toLocaleString('en-US')}`;
export function Meter({ label, value, max = 100, show, tone = '' }: { label: ReactNode; value: number; max?: number; show?: string; tone?: '' | 'accent' | 'good' | 'bad' }) {
  const p = Math.max(0, Math.min(1, value / max));
  return (
    <div className="meter">
      <span className="dim clip">{label}</span>
      <span className="num strong">{show ?? Math.round(value)}</span>
      <div className="bar"><i className={tone} style={{ width: `${p * 100}%` }} /></div>
    </div>
  );
}
export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="section">
      <div className="sechead"><h2>{title}</h2>{action}</div>
      {children}
    </section>
  );
}
/** Choices most people can leave alone, one press away. What is inside is described while it is shut. */
export function Fold({ title, note, children, start = false, tour }: { title: string; note?: ReactNode; children: ReactNode; start?: boolean; tour?: string }) {
  const [open, setOpen] = useState(start);
  return (
    <section className="fold" data-tour={tour}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="grow"><span className="fold-title">{title}</span>{note && !open && <span className="small dim">{note}</span>}</span>
        <Icon name={open ? 'up' : 'down'} size={20} />
      </button>
      {open && <div className="fold-in stack s20">{children}</div>}
    </section>
  );
}
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children && <p className="prose">{children}</p>}
      {action}
    </div>
  );
}
export function Note({ tone = '', children }: { tone?: '' | 'warn' | 'bad' | 'good'; children: ReactNode }) {
  return (
    <div className={cx('note', tone)}>
      {tone && <Icon name={tone === 'good' ? 'check' : 'alert'} size={18} />}
      <div className="grow">{children}</div>
    </div>
  );
}
export const Facts = ({ items, tour }: { items: [string, ReactNode][]; tour?: string }) => (
  <dl className="facts" data-tour={tour}>{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
);
export const KV = ({ items }: { items: ([ReactNode, ReactNode] | [ReactNode, ReactNode, 'total'] | null | false)[] }) => (
  <dl className="kv">
    {items.map((x, i) => x && (
      <div key={i} style={{ display: 'contents' }}>
        <dt className={x[2]}>{x[0]}</dt>
        <dd className={x[2]}>{x[1]}</dd>
      </div>
    ))}
  </dl>
);

/** Bottom sheet on a phone, centred dialog on a desk. Traps focus and closes on Escape. */
/** `hidden` keeps a window's place while another stands in for it. */
export function Sheet({ title, children, footer, onClose, wide, hidden }: { title: ReactNode; children: ReactNode; footer?: ReactNode; onClose: () => void; wide?: boolean; hidden?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const box = ref.current!;
    box.focus({ preventScroll: true });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => {
      const all = document.querySelectorAll('.sheet');
      if (all[all.length - 1] !== box) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        close.current();
      }
      if (e.key !== 'Tab') return;
      const f = [...box.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const at = document.activeElement;
      if (e.shiftKey && (at === f[0] || at === box)) {
        e.preventDefault();
        f[f.length - 1]!.focus();
      } else if (!e.shiftKey && at === f[f.length - 1]) {
        e.preventDefault();
        f[0]!.focus();
      }
    };
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('keydown', key);
      document.body.style.overflow = overflow;
      before?.focus?.({ preventScroll: true });
    };
  }, []);
  return createPortal(
    <div className="scrim" hidden={hidden} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={cx('sheet', wide && 'wide')} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={ref}>
        <header>
          <h2 id={id}>{title}</h2>
          <IconButton name="close" label="Close" onClick={onClose} />
        </header>
        <div className="body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
/** Asks before something that cannot be taken back. */
export function Confirm({ title, children, yes, danger, onYes, onClose, tour }: { tour?: string; title: string; children: ReactNode; yes: string; danger?: boolean; onYes: () => void; onClose: () => void }) {
  return (
    <Sheet title={title} onClose={onClose} footer={<div className="actions"><Button kind={danger ? 'danger' : 'primary'} tour={tour} onClick={() => { onClose(); onYes(); }}>{yes}</Button><Button onClick={onClose}>Cancel</Button></div>}>
      <div className="stack prose">{children}</div>
    </Sheet>
  );
}

export interface Column<T> {
  id: string;
  label: string;
  left?: boolean;
  main?: boolean;
  /** Present when the column can be sorted. */
  key?: (x: T) => number | string;
  show: (x: T, rank: number) => ReactNode;
  hide?: boolean;
  /** Sort ascending first, for names and prices. */
  up?: boolean;
}
export function Table<T>({ rows, columns, sort, id, go, me, step = 40, label, rank = false }: { rows: T[]; columns: Column<T>[]; sort?: string; id: (x: T) => string | number; go?: (x: T) => string; me?: (x: T) => boolean; step?: number; label: string; rank?: boolean }) {
  const first = columns.find((c) => c.id === sort);
  const [by, setBy] = useState<{ id: string; up: boolean } | null>(first ? { id: first.id, up: !!first.up } : null);
  const [limit, setLimit] = useState(step);
  const col = by && columns.find((c) => c.id === by.id);
  let list = rows;
  const up = by?.up ?? false;
  if (col?.key) {
    const k = col.key;
    list = rows.map((x) => [k(x), x] as const).sort(([a], [b]) => (typeof a === 'string' ? a.localeCompare(b as string) : a - (b as number)) * (up ? 1 : -1)).map((x) => x[1]);
  }
  return (
    <>
      <div className="tablewrap" tabIndex={0} role="region" aria-label={label}>
        <table>
          <thead>
            <tr>
              {rank && <th className="l"><span className="vh">Rank</span></th>}
              {columns.map((c) => (
                <th key={c.id} scope="col" className={cx(c.left && 'l', c.hide && 'hide-s')} aria-sort={by?.id === c.id ? (by.up ? 'ascending' : 'descending') : undefined}>
                  {c.key ? <button type="button" onClick={() => setBy((b) => (b?.id === c.id ? { id: c.id, up: !b.up } : { id: c.id, up: !!c.up }))}>{c.label}{by?.id === c.id && <Icon name={by.up ? 'up' : 'down'} size={14} />}</button> : c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.slice(0, limit).map((x, i) => (
              <tr key={id(x)} className={me?.(x) ? 'me' : undefined} data-go={go ? '' : undefined} onClick={go ? (e) => { if (!(e.target as HTMLElement).closest('a,button')) window.location.hash = go(x); } : undefined}>
                {rank && <td className="l dimmer">{i + 1}</td>}
                {columns.map((c) => <td key={c.id} className={cx(c.left && 'l', c.main && 'main-col', c.hide && 'hide-s')}>{c.show(x, i + 1)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.length > limit && <More left={list.length - limit} onClick={() => setLimit(limit + step * 2)} />}
    </>
  );
}
export const More = ({ left, onClick }: { left: number; onClick: () => void }) => (
  <div className="center" style={{ padding: 10 }}><Button kind="quiet" onClick={onClick}>Show more ({left.toLocaleString('en-US')} left)</Button></div>
);
