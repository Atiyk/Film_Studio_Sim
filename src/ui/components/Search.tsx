import { useEffect, useRef, useState } from 'react';
import { ageOf } from '../../engine/core';
import { search } from '../../engine/insight/search';
import { STAGE_LABEL } from '../format';
import { genreName, isMine, isOut, Mark, MiniPoster } from '../lib';
import { href } from '../router';
import { useGame } from '../store';
import { KIND_NAME } from '../talentTools';
import { Portrait } from './Portrait';
import { Section, Sheet } from './ui';

/** Finds any film, person, studio or series by name. */
export function SearchSheet({ onClose }: { onClose: () => void }) {
  const { s } = useGame();
  const [q, setQ] = useState('');
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => box.current?.focus(), []);
  const r = search(s, q);
  const none = !r.films.length && !r.people.length && !r.studios.length && !r.series.length;
  const enter = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    (e.currentTarget.closest('.sheet')?.querySelector('a.item') as HTMLElement | null)?.click();
  };
  const line = (key: string, to: string, icon: React.ReactNode, title: string, note: string) => (
    <a key={key} className="item" href={to} onClick={onClose}>{icon}<span className="grow"><span className="strong clip" style={{ display: 'block' }}>{title}</span><span className="small dim clip" style={{ display: 'block' }}>{note}</span></span></a>
  );
  return (
    <Sheet title="Search" onClose={onClose}>
      <div className="stack s20">
        <input ref={box} className="input" type="search" autoComplete="off" placeholder="Films, people, studios, franchises" aria-label="Search the industry" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={enter} />
        {q.trim() === '' && <p className="dim">Everything that has been announced or released, and everyone who works in the business. Press Enter to open the first result.</p>}
        {q.trim() !== '' && none && <p className="dim">Nothing by that name.</p>}
        {r.films.length > 0 && <Section title="Films"><div className="panel rows">{r.films.map((f) => line(`f${f.id}`, href('film', f.id), <MiniPoster f={f} />, f.title, `${genreName(f)}, ${s.studios[f.studioId]!.name}. ${isOut(f) || isMine(s, f) ? STAGE_LABEL[f.stage] : 'Upcoming'}`))}</div></Section>}
        {r.people.length > 0 && <Section title="People"><div className="panel rows">{r.people.map((t) => line(`t${t.id}`, href('person', t.id), <Portrait s={s} t={t} size={40} />, t.name, `${KIND_NAME[t.kind][0]}, ${ageOf(s, t)}${t.retired !== null ? ', retired' : ''}`))}</div></Section>}
        {r.studios.length > 0 && <Section title="Studios"><div className="panel rows">{r.studios.map((x) => line(`s${x.id}`, x.isPlayer ? href('studio') : href('rival', x.id), <Mark st={x} size={32} />, x.name, x.closed !== null ? 'Closed' : x.isPlayer ? 'Your studio' : 'Studio'))}</div></Section>}
        {r.series.length > 0 && <Section title="Franchises"><div className="panel rows">{r.series.map((x) => line(`x${x.id}`, href('series', x.id), null, x.name, `${x.films.length} film${x.films.length === 1 ? '' : 's'}, owned by ${s.studios[x.ownerId]!.name}`))}</div></Section>}
      </div>
    </Sheet>
  );
}
