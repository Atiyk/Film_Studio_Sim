import { hands } from '../../../engine/systems/authority';
import { useState } from 'react';
import { BAL } from '../../../engine/config/balance';
import { ADAPT, FOCUS_IDS, REVISIONS, STAGED } from '../../../engine/config/revisions';
import { asAdapted, roughCost, scaleWord, sizeNote } from '../../../engine/insight/scale';
import { budgetTotal } from '../../../engine/systems/budget';
import { standing } from '../../../engine/systems/attached';
import { Attached } from '../../components/Attached';
import { addCharacter, commissionRevision, editCharacter, editProject, recastStory, newFilmTitle, ownName, removeCharacter, renameCharacters, type Result, restoreWords, type Words, wordsOf, replaceWriter, restructure, revisionBlock, rewritePremise, setDirection, setRelation } from '../../../engine/commands';
import { type Archetype, ARCHETYPES, DOC_ARCHETYPES, FICTION_ARCHETYPES, IMPORTANCE, type Importance, RELATION_IDS, RELATION_TYPES, type RelationType, SCOPE_DEFS, STRUCTURES, type Tone, TONE_DEFS, TONES } from '../../../engine/config/story';
import { rngFor } from '../../../engine/core';
import { makeCharacter } from '../../../engine/gen/concept';
import { linkNames, synopsisText } from '../../../engine/gen/synopsis';
import { READER_ERROR, readerReport } from '../../../engine/insight/script';
import { crowding } from '../../../engine/systems/filmmath';
import { revisionCost } from '../../../engine/systems/production';
import { DIRECTION_IDS, DIRECTIONS } from '../../../engine/config/direction';
import { HEARTS } from '../../../engine/systems/weights';
import type { Character, CharRelation, Direction, Film, Focus, GameState, Heart } from '../../../engine/types';
import { Icon } from '../../components/Icon';
import { Button, Confirm, KV, Note, Section, Select, Sheet, Slider, Text } from '../../components/ui';
import { inWeeks, usd } from '../../format';
import { genreName, isMine, TalentLink, themeName } from '../../lib';
import { act, useGame } from '../../store';
import { Shape } from '../Create';
import { resumeHiring } from '../../hiring';
import { Hire } from './Cast';
import { Notes } from './Notes';

export interface CastActions {
  add: () => void;
  edit: (id: number, p: Partial<Character>) => void;
  remove: (id: number) => void;
  relate: (a: number, b: number, t: RelationType | null) => void;
}
const GENDER = { f: 'Woman', m: 'Man', any: 'Any gender' } as const;
export const roleLine = (c: Character) => `${IMPORTANCE[c.importance].label} ${ARCHETYPES[c.archetype].label.toLowerCase()}, ${GENDER[c.gender].toLowerCase()}, ${c.ageMin} to ${c.ageMax}`;

/** The part, after who they are in the story when the story says. */
export const partLine = (c: Character) => `${c.who ? `${c.who}. ` : ''}${roleLine(c)}`;

/** Editor for a concept that is not on the slate yet. */
export function CastEditor({ characters, relations, doc, onChange }: { characters: Character[]; relations: CharRelation[]; doc: boolean; onChange: (c: Character[], r: CharRelation[]) => void }) {
  const { s } = useGame();
  return (
    <Characters doc={doc} characters={characters} relations={relations} shapeOpen actions={{
      add: () => onChange([...characters, makeCharacter(s, rngFor(s, 'names'), doc ? 'interviewee' : 'supporting', 'supporting')], relations),
      edit: (id, p) => onChange(characters.map((c) => (c.id === id ? { ...c, ...p } : c)), relations),
      remove: (id) => onChange(characters.filter((c) => c.id !== id), relations.filter((r) => r.a !== id && r.b !== id)),
      relate: (a, b, type) => onChange(characters, [...relations.filter((r) => !((r.a === a && r.b === b) || (r.a === b && r.b === a))), ...(type ? [{ a, b, type }] : [])]),
    }} />
  );
}
/** `shapeOpen`: roles and relationships can still change. Names and ages stay editable a little longer. */
function Characters({ characters, relations, doc, actions, shapeOpen }: { characters: Character[]; relations: CharRelation[]; doc: boolean; actions: CastActions; shapeOpen: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  const [link, setLink] = useState(false);
  const c = characters.find((x) => x.id === open);
  const name = (id: number) => characters.find((x) => x.id === id)?.name ?? 'Someone';
  return (
    <div className="stack s20">
      <div className="panel rows">
        {characters.map((x) => (
          <button key={x.id} type="button" className="item" onClick={() => setOpen(x.id)}>
            <span className="grow"><span className="strong" style={{ display: 'block' }}>{x.name}</span><span className="small dim">{partLine(x)}</span></span>
            <Icon name="edit" size={18} />
          </button>
        ))}
        {shapeOpen && characters.length < 14 && <button type="button" className="item link" onClick={actions.add}><Icon name="plus" size={18} />Add a character</button>}
      </div>
      <div className="stack s8">
        <h3>Relationships</h3>
        <div className="panel rows">
          {relations.map((r) => (
            <div key={`${r.a}-${r.b}`} className="item" style={{ minHeight: 44, paddingBlock: 4 }}>
              <span className="grow">{name(r.a)} and {name(r.b)}<span className="small dim" style={{ display: 'block' }}>{RELATION_TYPES[r.type].label}</span></span>
              {shapeOpen && <button type="button" className="iconbtn" aria-label={`Remove the relationship between ${name(r.a)} and ${name(r.b)}`} onClick={() => actions.relate(r.a, r.b, null)}><Icon name="close" size={18} /></button>}
            </div>
          ))}
          {relations.length === 0 && <p className="pad dim">Nobody is connected yet.</p>}
          {shapeOpen && characters.length > 1 && <button type="button" className="item link" onClick={() => setLink(true)}><Icon name="plus" size={18} />Add a relationship</button>}
        </div>
      </div>
      {c && <CharacterSheet key={c.id} c={c} doc={doc} shapeOpen={shapeOpen} only={characters.filter((x) => x.importance === 'lead').length === 1 && c.importance === 'lead'} actions={actions} onClose={() => setOpen(null)} />}
      {link && <LinkSheet characters={characters} onClose={() => setLink(false)} onAdd={actions.relate} />}
    </div>
  );
}
function CharacterSheet({ c, doc, shapeOpen, only, actions, onClose }: { c: Character; doc: boolean; shapeOpen: boolean; only: boolean; actions: CastActions; onClose: () => void }) {
  const [name, setName] = useState(c.name);
  const set = (p: Partial<Character>) => actions.edit(c.id, p);
  const cast = c.actorId !== null;
  const done = () => { if (name.trim() && name.trim() !== c.name) set({ name: name.trim() }); onClose(); };
  return (
    <Sheet title={c.name} onClose={done} footer={<div className="actions"><Button kind="primary" onClick={done}>Done</Button>{shapeOpen && <Button kind="danger" disabled={only} why="The film needs a lead" onClick={() => { actions.remove(c.id); onClose(); }}>Cut character</Button>}</div>}>
      <div className="stack">
        <Text label="Name" value={name} maxLength={40} onChange={setName} />
        <div className="fields">
          <Select label="Part in the story" disabled={!shapeOpen} value={c.archetype} onChange={(archetype: Archetype) => set({ archetype })} options={(doc ? DOC_ARCHETYPES : FICTION_ARCHETYPES).map((a) => ({ id: a, label: ARCHETYPES[a].label }))} />
          <Select label="Size of the role" disabled={!shapeOpen || only} value={c.importance} onChange={(importance: Importance) => set({ importance })} options={(Object.keys(IMPORTANCE) as Importance[]).map((i) => ({ id: i, label: IMPORTANCE[i].label }))} />
          <Select label="Gender" disabled={cast} value={c.gender} onChange={(gender: Character['gender']) => set({ gender })} options={(['any', 'f', 'm'] as const).map((g) => ({ id: g, label: GENDER[g] }))} />
          <Select label="How the story leaves them" value={c.fate} onChange={(fate: Character['fate']) => set({ fate })} options={[{ id: 'lives', label: 'Alive' }, { id: 'dies', label: 'Dead' }, { id: 'open', label: 'Unresolved' }]} hint="Matters if there is ever a sequel." />
        </div>
        <Slider label="Youngest the actor can be" disabled={cast} value={c.ageMin} min={16} max={80} onChange={(x) => set({ ageMin: x, ageMax: Math.max(c.ageMax, x + 2) })} show={String} />
        <Slider label="Oldest" disabled={cast} value={c.ageMax} min={18} max={90} onChange={(x) => set({ ageMax: x, ageMin: Math.min(c.ageMin, x - 2) })} show={String} />
        <p className="small dim">{cast ? 'This role is cast, so its gender and ages are settled.' : 'Actors can play a few years outside the range at some cost to the role.'}</p>
      </div>
    </Sheet>
  );
}
function LinkSheet({ characters, onClose, onAdd }: { characters: Character[]; onClose: () => void; onAdd: CastActions['relate'] }) {
  const [a, setA] = useState(characters[0]!.id);
  const [b, setB] = useState(characters[1]!.id);
  const [type, setType] = useState<RelationType>('friendship');
  const who = characters.map((c) => ({ id: c.id, label: c.name }));
  return (
    <Sheet title="Add a relationship" onClose={onClose} footer={<Button kind="primary" disabled={a === b} why="Pick two different characters" onClick={() => { onAdd(a, b, type); onClose(); }}>Add</Button>}>
      <div className="stack">
        <Select label="First" value={a} onChange={setA} options={who} />
        <Select label="Second" value={b} onChange={setB} options={who} />
        {a === b && <p className="small bad">Pick two different characters.</p>}
        <Select label="They are" value={type} onChange={setType} options={RELATION_IDS.map((x) => ({ id: x, label: RELATION_TYPES[x].label }))} hint="Couples, friends and rivals give actors with chemistry something to play. If this pair is already linked, this replaces it." />
      </div>
    </Sheet>
  );
}

/** An empty box is allowed while typing. The film keeps its last real title. */
function Title({ f }: { f: Film }) {
  const [text, setText] = useState<string | null>(null);
  return <div onBlur={() => setText(null)}><Text label="Title" value={text ?? f.title} onChange={(title) => { setText(title); if (title.trim()) act((g) => editProject(g, f.id, { title })); }} /></div>;
}
const CastRows = ({ f }: { f: Film }) => <div className="panel rows">{f.characters.map((c) => <div key={c.id} className="item"><span className="grow"><span className="strong">{c.name}</span><span className="small dim" style={{ display: 'block' }}>{partLine(c)}</span></span></div>)}</div>;
/** What the studio asks of everyone who joins. A choice of kind, with no better or worse on its own. */
function DirectionPick({ f }: { f: Film }) {
  const { s } = useGame();
  const can = ['concept', 'writing', 'packaging', 'preproduction'].includes(f.stage);
  // Only what somebody still on the film asked for. An idea leaves with whoever had it.
  const told = (f.readings ?? []).filter((x) => s.talent[x.talentId] && (x.kind === 'director' ? f.directorId : f.script.writerId) === x.talentId);
  const d = DIRECTIONS[f.direction];
  return (
    <Section title="Creative direction">
      <div className="panel pad stack s8">
        {can ? <Select label="Creative direction" hideLabel value={f.direction} onChange={(x: Direction) => act((g) => setDirection(g, f.id, x))} options={DIRECTION_IDS.map((id) => ({ id, label: DIRECTIONS[id].label }))} /> : <p className="strong">{d.label}</p>}
        <p className="small dim">{d.note}</p>
        {told.map((x) => <p key={x.kind} className="small"><TalentLink t={s.talent[x.talentId]!} /> {x.kind === 'director' ? `wanted ${DIRECTIONS[x.take as Direction].label.toLowerCase()}` : `wanted to write it as ${HEARTS[x.take as Heart].short}`}. {x.answer === 'taken' ? 'That is the film being made.' : x.answer === 'open' ? 'You have not answered yet.' : 'It stays as it was asked for.'}</p>)}
      </div>
    </Section>
  );
}
const rough = (x: Parameters<typeof roughCost>[0]) => { const [a, b] = roughCost(x); return `${usd(a)} to ${usd(b)}`; };
const SIZES = ['contained', 'moderate', 'epic'] as const;
const after = (f: Film, id: Focus): Partial<Pick<Film, 'scope' | 'staged'>> => (STAGED[id] ? { staged: (f.staged ?? 1) * STAGED[id]! } : { scope: SIZES[Math.max(0, Math.min(2, SIZES.indexOf(f.scope) + (id === 'bigger' ? 1 : id === 'smaller' ? -1 : 0)))]! });
/** One thing to ask the writer for. Every choice says what it gives and what it takes, and none says how the script will turn out. */
export function Revise({ f, adapt, onClose }: { f: Film; adapt: boolean; onClose: () => void }) {
  const { s } = useGame();
  const choices = FOCUS_IDS.filter((x) => ADAPT.includes(x) === adapt && !revisionBlock(f, x));
  const [id, setId] = useState<Focus>(choices[0]!);
  const tones = TONES.filter((t) => t !== f.tone);
  const [tone, setTone] = useState<Tone>(tones[0]!);
  const R = REVISIONS[id];
  const cost = revisionCost(f, id);
  const [lo, hi] = BAL.script.revisionWeeks;
  return (
    <Sheet title={adapt ? `Adapt the size of ${f.title}` : 'Ask for a new draft'} onClose={onClose} footer={<div className="actions"><Button kind="primary" tour="revise" onClick={() => { if (act((g) => commissionRevision(g, f.id, id, id === 'tone' ? tone : null), (w) => `New draft ${inWeeks(w)}.`)) onClose(); }}>Pay {usd(cost)}</Button><Button onClick={onClose}>Cancel</Button></div>}>
      <div className="stack">
        <div role="radiogroup" aria-label="What to ask for" className="stack s4">
          {choices.map((x) => (
            <label key={x} className="check prio">
              <input type="radio" name="focus" checked={x === id} onChange={() => setId(x)} />
              <span><span className="strong">{REVISIONS[x].label}</span><span className="small dim" style={{ display: 'block' }}>{REVISIONS[x].note}</span></span>
            </label>
          ))}
        </div>
        {id === 'tone' && <Select label="New tone" value={tone} onChange={setTone} options={tones.map((t) => ({ id: t, label: TONE_DEFS[t].label }))} />}
        <KV items={[['You get', R.gives], ['You give up', R.takes], ['Time', `${lo + R.weeks} to ${hi + R.weeks} weeks`], ['Cost', usd(cost)], adapt && ['Rough cost to make now', rough(asAdapted(f, {}))], adapt && ['Afterwards', rough(asAdapted(f, after(f, id)))]]} />
        {adapt && <p className="small dim">{sizeNote(s, asAdapted(f, after(f, id)))} Your budget of {usd(budgetTotal(f))} stays as it is until you change it. What you paid for the rights, and who owns them, does not change.</p>}
        <p className="small dim">Most revisions help a script. Some do nothing, and some do harm. A better writer makes the good ones more likely.</p>
      </div>
    </Sheet>
  );
}
export function ScriptTab({ f }: { f: Film }) {
  const { s } = useGame();
  const [hire, setHire] = useState(() => f.stage === 'concept' && resumeHiring(f, true) !== null);
  const [edit, setEdit] = useState(false);
  const [rev, setRev] = useState<'draft' | 'size' | 'writer' | null>(null);
  const mine = isMine(s, f);
  const writer = f.script.writerId !== null ? s.talent[f.script.writerId]! : null;
  const open = mine && f.stage === 'concept';
  const editable = mine && ['concept', 'writing', 'packaging'].includes(f.stage);
  const [was, setWas] = useState<Words | null>(null);
  const change = (fn: (g: GameState) => Result<unknown>) => { const now = wordsOf(f); if (act(fn)) setWas(now); };
  const run = (id: string) => act((g) => restructure(g, f.id, id));
  const crowd = crowding(f);
  const signed = f.directorId !== null || f.characters.some((c) => c.actorId !== null);
  const facts = <div className="panel pad"><KV items={[['Genre', genreName(f)], ['Theme', themeName(f)], ['Tone', TONE_DEFS[f.tone].label], ['Structure', STRUCTURES[f.structure]?.label ?? 'Original'], ['Scale', `${SCOPE_DEFS[f.scope].label}. ${scaleWord(f)}`], ['Rough cost to make', rough(f)], ['Running time', `${f.runtime} minutes`], ['Rating', f.rating], ['Format', f.format === 'live' ? 'Live action' : 'Animation']]} /></div>;
  // The story was settled when the film was created. Changing it stays one step away, so that hiring the writer is what this page is about.
  const story = (
    <>
      {editable && (
        <div className="stack">
          <Title f={f} />
          <Text label="Premise" area maxLength={600} value={synopsisText(f.synopsis, f.characters)} onChange={(text) => act((g) => editProject(g, f.id, { synopsis: linkNames(text, f.characters) }))} hint="Names stay in step with the characters below." />
          <div className="actions">
            {ownName(f) && <Button small icon="dice" onClick={() => change((g) => newFilmTitle(g, f.id))}>New title</Button>}
            {open && <Button small icon="dice" onClick={() => change((g) => rewritePremise(g, f.id))}>New premise</Button>}
            <Button small icon="dice" onClick={() => change((g) => renameCharacters(g, f.id))}>New names</Button>
            {open && f.franchiseId === null && <Button small icon="talent" onClick={() => change((g) => recastStory(g, f.id))}>New characters</Button>}
            {was && <Button small kind="quiet" onClick={() => { if (act((g) => restoreWords(g, f.id, was))) setWas(null); }}>Undo</Button>}
          </div>
        </div>
      )}
      <Section title="The film">{open ? <Shape c={f} locked={f.franchiseId !== null} set={(p) => act((g) => editProject(g, f.id, p))} restructure={run} /> : facts}</Section>
      <Section title="Characters">
        {editable ? (
          <Characters characters={f.characters} relations={f.relations} doc={f.genre === 'documentary'} shapeOpen={open} actions={{
            add: () => act((g) => addCharacter(g, f.id)),
            edit: (id, p) => act((g) => editCharacter(g, f.id, id, p)),
            remove: (id) => act((g) => removeCharacter(g, f.id, id)),
            relate: (a, b, t) => act((g) => setRelation(g, f.id, a, b, t)),
          }} />
        ) : <CastRows f={f} />}
      </Section>
    </>
  );
  return (
    <div className="two">
      <div className="stack s28">
        <Section title="Screenplay">
          <div className="panel pad stack">
            {f.stage === 'concept' && <><p>{f.script.drafts > 0 ? 'There is a draft, and nobody working on it. The next writer builds on what is there.' : 'No writer yet. They set the ceiling for everything that follows.'}</p>{mine && !hands(s, f, 'writing') && <div className="actions"><Button tour="writer" onClick={() => setHire(true)}>Find a writer</Button></div>}</>}
            {f.stage === 'writing' && <p>{writer && <TalentLink t={writer} />} delivers {inWeeks(f.weeksLeft)}.</p>}
            {f.script.drafts > 0 && <KV items={[['Writer', writer ? <TalentLink key="w" t={writer} /> : 'None'], ['Drafts', f.script.drafts]]} />}
            {f.stage === 'packaging' && (
              <>
                <div className="actions"><Button disabled={signed || !writer} why="Revise before anyone signs on" onClick={() => setRev('draft')}>Commission a revision</Button><Button disabled={signed || !writer} why="Adapt it before anyone signs on" onClick={() => setRev('size')}>Adapt its size</Button><Button kind="quiet" disabled={signed} why="Change writers before anyone signs on" onClick={() => setRev('writer')}>Change writer</Button></div>
                {f.script.log.length > 0 && <ul className="stack s4 small">{f.script.log.map((x, i) => <li key={i}><span className="strong">{REVISIONS[x.focus].label}.</span> <span className="dim">{x.text}</span></li>)}</ul>}
                {f.attached.some((a) => standing(s, a) !== 'gone') && <Attached list={f.attached} budget={f.budget} />}
                <p className="small dim">{signed ? 'People have signed on to this draft, so it stays as it is.' : `A revision starts at ${usd(revisionCost(f, 'tighten'))} and three weeks. Each new draft gains less than the last. You do not need one.`}</p>
              </>
            )}
          </div>
        </Section>
        {crowd > 0.8 && editable && <Note tone="warn">There are more people here than {f.runtime} minutes can do justice to. Cut someone, shrink a role, or let the film run longer.</Note>}
        {open && !edit ? (
          <Section title="The story" action={<Button small icon="edit" onClick={() => setEdit(true)}>Change the story</Button>}>
            <div className="stack">
              {f.synopsis && <p className="prose">{synopsisText(f.synopsis, f.characters)}</p>}
              {facts}
              <CastRows f={f} />
              <p className="small dim">It is fixed once a writer starts.</p>
            </div>
          </Section>
        ) : <>{open && <div><Button small onClick={() => setEdit(false)}>Done changing the story</Button></div>}{story}</>}
      </div>
      <div className="stack s28">
        {mine && <DirectionPick f={f} />}
        <Section title="Reader's report">
          <div className="panel pad" data-tour="report"><Notes list={readerReport(s, f).map((x) => (x.score === null ? x : { ...x, word: `${x.word}, about ${Math.round(x.score)}` }))} after={<p className="small dim">{f.script.drafts > 0 ? `One professional's opinion. Scores can be ${READER_ERROR} points out either way.` : 'A first look at the idea. Quality and originality are judged once there is a draft.'}</p>} /></div>
        </Section>
      </div>
      {hire && <Hire job={{ film: f, kind: 'writer', role: null }} onClose={() => setHire(false)} />}
      {(rev === 'draft' || rev === 'size') && <Revise f={f} adapt={rev === 'size'} onClose={() => setRev(null)} />}
      {rev === 'writer' && <Confirm title={`Replace ${writer?.name ?? 'the writer'}?`} yes="Change writer" onClose={() => setRev(null)} onYes={() => act((g) => replaceWriter(g, f.id), 'Pick someone new to take over the draft.')}><p>What you have paid is gone. The next writer starts from this draft, so a stronger writer lifts it and a weaker one can drag it down. {writer && `${writer.name} will not enjoy the call.`}</p></Confirm>}
    </div>
  );
}
