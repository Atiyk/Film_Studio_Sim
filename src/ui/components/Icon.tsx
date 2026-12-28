/** One stroke weight, one 20px grid. */
const P: Record<string, string> = {
  studio: 'M3 17h14M4.5 17V7.5L10 4l5.5 3.5V17M8 17v-4.5h4V17',
  projects: 'M3.5 8h13v8.5h-13zM3.5 8l1-3.8 12.4 1.3-.4 2.5M7.5 4.6 6.4 8M11.6 5 10.5 8',
  talent: 'M10 10.2a3.1 3.1 0 1 0 0-6.2 3.1 3.1 0 0 0 0 6.2zM4 16.6c.5-2.7 2.9-4.2 6-4.2s5.5 1.5 6 4.2',
  industry: 'M3.5 16.500h13M5 13.500v-3M8.4 13.500V7M11.7 13.500V9M15 13.500V4',
  library: 'M4 4h3v12.500H4zM8.5 4h3v12.500h-3zM12.8 5l2.9-.8 1.9 11.7-2.9.7z',
  next: 'M5 4.500v11l7-5.500zM15 4.500v11',
  down: 'M5.5 8l4.5 4.500L14.5 8',
  right: 'M8 5.500l4.5 4.500L8 14.5',
  left: 'M12 5.500L7.5 10l4.5 4.5',
  up: 'M5.5 12l4.5-4.500L14.5 12',
  close: 'M5.5 5.500l9 9M14.5 5.500l-9 9',
  plus: 'M10 4.500v11M4.5 10h11',
  check: 'M4.5 10.500l3.7 3.7 7.3-8',
  alert: 'M10 3.500l7.2 12.800H2.800zM10 8.500v3.600M10 14.100v.2',
  search: 'M9 14.200A5.2 5.2 0 1 0 9 3.800a5.2 5.2 0 0 0 0 10.400zM12.9 12.900l3.6 3.6',
  filter: 'M3.5 5.500h13M6 10h8M8.5 14.500h3',
  settings: 'M3.5 6h8M15 6h1.500M3.5 14H5M8.5 14h8M13.2 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6.8 16a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  trash: 'M4 6h12M8 6V4h4v2M5.5 6l.7 10.500h7.600L14.5 6M8.5 9v4.500M11.5 9v4.5',
  edit: 'M4 16l.8-3.3 8.3-8.3 2.5 2.5-8.3 8.300zM11.5 6l2.5 2.5',
  money: 'M3.5 5.500h13v9h-13zM10 12.300a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.600zM5.8 10h.1M14.1 10h.1',
  star: 'M10 3.800l1.9 4 4.3.6-3.1 3 .8 4.3-3.9-2.1-3.9 2.1.8-4.3-3.1-3 4.3-.6z',
  save: 'M4 4h9.500L16 6.500V16H4zM7 4v4h5.500V4M7 16v-4.500h6V16',
  download: 'M10 3.500v9M6 9l4 4 4-4M4 16.500h12',
  upload: 'M10 13V4M6 7.500l4-4 4 4M4 16.500h12',
  dice: 'M4 4h12v12H4zM7.3 7.300h.1M12.6 7.300h.1M10 10h.1M7.3 12.600h.1M12.6 12.600h.1',
  calendar: 'M3.5 5h13v11.500h-13zM3.5 8.500h13M7 3v3.500M13 3v3.5',
  award: 'M6 3.500h8V8a4 4 0 0 1-8 0zM6 5H3.500c0 2.5 1 3.8 2.7 4M14 5h2.500c0 2.5-1 3.8-2.7 4M10 12v2.500M7 16.500h6',
  news: 'M4 4h10v12.500H5.500A1.5 1.5 0 0 1 4 15zM14 8h2.500v7a1.5 1.5 0 0 1-3 0M6.5 7h5M6.5 10h5M6.5 13h3',
  help: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM8 8.200c.1-1.3 1-2 2.1-2 1.2 0 2 .800 2 1.8 0 1.5-2 1.7-2 3.300M10 13.600v.1',
  swap: 'M4 7h11.500M12.5 4l3 3-3 3M16 13H4.500M7.5 10l-3 3 3 3',
};
export type IconName = keyof typeof P;
export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name] ?? ''} />
    </svg>
  );
}
/** The studio's mark: eight simple devices, coloured by the studio. */
export function StudioMark({ mark, color, size = 28, title }: { mark: number; color: string; size?: number; title?: string }) {
  const m = ((mark % 10) + 10) % 10;
  const ink = '#f6f4ee';
  const shape = [
    <path key="a" d="M6 20 14 7l8 13z" fill={ink} />,
    <circle key="b" cx="14" cy="14" r="6.5" fill="none" stroke={ink} strokeWidth="3" />,
    <path key="c" d="M7 8h14v3H7zM7 12.500h14v3H7zM7 17h14v3H7z" fill={ink} />,
    <path key="d" d="M14 6.5 21.5 14 14 21.5 6.5 14z" fill={ink} />,
    <path key="e" d="M7 7h6v14H7zM15 13h6v8h-6z" fill={ink} />,
    <path key="f" d="M7 21V11a7 7 0 0 1 14 0v10h-4.500V11a2.5 2.5 0 0 0-5 0v10z" fill={ink} />,
    <path key="g" d="M14 6a8 8 0 1 0 0 16V6z" fill={ink} />,
    <path key="h" d="M7 7h14L7 21z" fill={ink} />,
    <path key="i" d="M12 6.500h4V12h5.500v4H16v5.500h-4V16H6.500v-4H12z" fill={ink} />,
    <path key="j" d="M6.5 17c0-4.2 3.4-7.5 7.5-7.500s7.5 3.3 7.5 7.500zM13 5h2v3h-2zM6.5 18.500h15V21h-15z" fill={ink} />,
  ][m];
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 28 28" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <rect width="28" height="28" rx="6" fill={color} />
      {shape}
    </svg>
  );
}
