import { useState } from 'react';
import { addChapter, dropChapter, editChapter, publishChapter } from '../../engine/commands';
import { MODE_LABEL, modesFor } from '../../engine/systems/franchise';
import { chaptersFor, STATUS_LABEL, statusOf } from '../../engine/systems/roadmap';
import type { Franchise, FranchiseMode, RoadmapItem } from '../../engine/types';
import { date, dateShort } from '../format';
import { go, href } from '../router';
import { act, useGame } from '../store';
import { Icon } from './Icon';
import { Button, Confirm, Empty, Section, Select, Sheet, Text } from './ui';

const TONE: Record<ReturnType<typeof statusOf>, string> = { proposed: '', development: 'accent', greenlit: 'accent', production: 'accent', announced: 'warn', released: 'good', cancelled: 'bad' };
export const MODE_NOTE: Record<FranchiseMode, string> = { sequel: 'What happens next, with whoever survived.', prequel: 'Before it all began. The dead can return.', spinoff: 'One character gets a story of their own.', crossover: 'Meets another franchise you own.', generation: 'The same story, handed to new people. One familiar face returns.', reboot: 'Start again with a clean slate and new faces.', finale: 'The end of the story. One big goodbye.', standalone: 'Same world, new people.' };
/** The plan for a series: what comes next, when, and how far along it is. */
export function Roadmap({ fr }: { fr: Franchise }) {
  const { s } = useGame();
  const [open, setOpen] = useState<RoadmapItem | 'new' | null>(null);
  const [drop, setDrop] = useState<RoadmapItem | null>(null);
  const mine = fr.ownerId === s.playerId;
  const list = chaptersFor(s, fr.id).filter((i) => mine || i.announced || statusOf(s, i) === 'released');
  if (!mine && !list.length) return null;
  return (
    <Section title="Roadmap" action={mine ? <Button small icon="plus" onClick={() => setOpen('new')}>Plan a chapter</Button> : undefined}>
      <div className="panel rows">
        {list.map((i) => {
          const st = statusOf(s, i);
          const f = i.filmId !== null ? s.films[i.filmId] : undefined;
          return (
            <div key={i.id} className="pad stack s8">
              <div className="row between"><span className="grow">{f ? <a className="strong" href={href('film', f.id)}>{f.title}</a> : <span className="strong">{i.title}</span>}<span className="small dim" style={{ display: 'block' }}>{MODE_LABEL[i.mode]}, {f?.release ? dateShort(s, f.release.week) : `aiming for ${dateShort(s, i.target)}`}</span></span><span className={`tag ${TONE[st]}`}>{STATUS_LABEL[st]}</span></div>
              {i.note && <p className="small">{i.note}</p>}
              {mine && i.status === 'planned' && <div className="actions"><Button small kind="primary" onClick={() => go('new', `chapter-${i.id}`)}>Start developing</Button><Button small onClick={() => setOpen(i)}>Edit</Button>{!i.announced && <Button small onClick={() => act((g) => publishChapter(g, i.id), `${i.title} is announced.`)}>Announce</Button>}<button type="button" className="iconbtn" aria-label={`Drop ${i.title}`} title="Drop this chapter" onClick={() => setDrop(i)}><Icon name="trash" size={18} /></button></div>}
            </div>
          );
        })}
        {!list.length && <Empty title="Nothing planned">Lay out the chapters ahead. Characters, their fates and the actors who play them carry from one to the next. Plans cost nothing until you start developing them.</Empty>}
      </div>
      {open && <ChapterSheet key={open === 'new' ? 'new' : open.id} fr={fr} i={open === 'new' ? null : open} onClose={() => setOpen(null)} />}
      {drop && <Confirm title={`Drop ${drop.title}?`} yes="Drop it" danger onClose={() => setDrop(null)} onYes={() => act((g) => dropChapter(g, drop.id), 'Off the roadmap.')}><p>{drop.announced ? 'It has been announced, so fans will be disappointed and partners will notice.' : 'Nobody outside the studio knows about it.'}</p></Confirm>}
    </Section>
  );
}
function ChapterSheet({ fr, i, onClose }: { fr: Franchise; i: RoadmapItem | null; onClose: () => void }) {
  const { s } = useGame();
  const modes = modesFor(s, fr);
  const [mode, setMode] = useState<FranchiseMode>(i?.mode ?? modes[0]!);
  const [title, setTitle] = useState(i?.title ?? '');
  const [note, setNote] = useState(i?.note ?? '');
  const [target, setTarget] = useState(Math.max(i?.target ?? s.week + 104, s.week + 30));
  const save = () => {
    const r = i ? act((g) => editChapter(g, i.id, { mode, title, note, target }), 'Roadmap updated.') : act((g) => { const x = addChapter(g, fr.id, mode, target, title); if (x.ok && note) editChapter(g, x.value.id, { note }); return x; }, 'On the roadmap.');
    if (r) onClose();
  };
  return (
    <Sheet title={i ? 'Edit this chapter' : 'Plan a chapter'} onClose={onClose} footer={<div className="actions"><Button kind="primary" onClick={save}>{i ? 'Save' : 'Add to the roadmap'}</Button><Button onClick={onClose}>Cancel</Button></div>}>
      <div className="stack">
        <Select label="Kind of film" value={mode} onChange={setMode} options={modes.map((m) => ({ id: m, label: MODE_LABEL[m] }))} hint={MODE_NOTE[mode]} />
        <Text label="Working title" value={title} placeholder="We will suggest one" onChange={setTitle} />
        <Select label="Aiming for" value={target} onChange={setTarget} options={Array.from({ length: 72 }, (_, k) => s.week + 30 + k * 4).concat(target).filter((w, k, a) => a.indexOf(w) === k).sort((a, b) => a - b).map((w) => ({ id: w, label: date(s, w) }))} hint={i?.announced && target > i.target + 8 ? 'Fans will notice the delay.' : 'A film takes at least 30 weeks from idea to theatres. Most take over a year.'} />
        <Text label="Notes" area maxLength={300} value={note} placeholder="Where the story is going, who comes back" onChange={setNote} />
      </div>
    </Sheet>
  );
}
