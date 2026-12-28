import { useState } from 'react';
import { createProject, draftConcept, draftFranchiseFilm } from '../../engine/commands';
import { GENRES, GENRE_DEFS, type Genre } from '../../engine/config/genres';
import { CONTENT_RATINGS, type ContentRating, type Format, isDocStructure, type Scope, SCOPE_DEFS, SCOPES, STRUCTURE_IDS, STRUCTURES, type Tone, TONE_DEFS, TONES } from '../../engine/config/story';
import { GENRE_THEMES, THEMES } from '../../engine/config/themes';
import { player } from '../../engine/core';
import type { Concept, ConceptPrefs } from '../../engine/gen/concept';
import { comboClimate } from '../../engine/systems/market';
import { recommendedBudget } from '../../engine/systems/filmmath';
import type { FranchiseMode } from '../../engine/types';
import { Back } from '../components/Back';
import { Poster } from '../components/Poster';
import { Button, cx, KV, Note, Section, Segmented, Select, Slider, Text } from '../components/ui';
import { usd } from '../format';
import { go } from '../router';
import { act, useGame } from '../store';
import { CastEditor } from './film/Script';

export const CLIMATE: Record<string, { label: string; tone: '' | 'good' | 'warn' | 'bad' | 'accent' }> = { hot: { label: 'In demand', tone: 'good' }, rising: { label: 'Rising', tone: 'good' }, steady: { label: 'Steady', tone: '' }, crowded: { label: 'Crowded', tone: 'warn' }, cold: { label: 'Out of favor', tone: 'bad' } };
export const themeOptions = (genre: string) => {
  const near = new Set(GENRE_THEMES[genre] ?? []);
  return [...THEMES].sort((a, b) => Number(near.has(b.id)) - Number(near.has(a.id)) || a.label.localeCompare(b.label)).map((t) => ({ id: t.id as string, label: t.label }));
};
/** Two ways in: shape everything by hand, or ask for a concept and then change whatever you like. */
export function Create({ mode }: { mode: string }) {
  const { s } = useGame();
  const [c, setC] = useState<Concept | null>(() => {
    // Arriving from a series page: #/new/<series>-<kind of film>
    const m = /^(\d+)-(\w+)$/.exec(mode);
    if (!m) return null;
    const r = draftFranchiseFilm(s, Number(m[1]), m[2] as FranchiseMode);
    return r.ok ? r.value : null;
  });
  if (!c) return <Brief onDraft={setC} />;
  return <Editor c={c} onChange={setC} onReset={() => (c.franchiseId ? go('series', c.franchiseId) : setC(null))} />;
}
function Brief({ onDraft }: { onDraft: (c: Concept) => void }) {
  const { s } = useGame();
  const [genre, setGenre] = useState<Genre | null>(null);
  const [theme, setTheme] = useState('');
  const [scope, setScope] = useState<Scope>(player(s).cash < 25e6 ? 'contained' : 'moderate');
  const draft = (own: boolean) => {
    const prefs: ConceptPrefs = { scope, source: own ? 'original' : 'generated', ...(genre ? { genre } : {}), ...(theme ? { theme } : {}) };
    const c = draftConcept(s, prefs);
    onDraft(own ? { ...c, title: '', synopsis: '' } : c);
  };
  const climate = genre && theme ? CLIMATE[comboClimate(s, genre, theme)]! : null;
  return (
    <>
      <Back to="projects" title="New film" />
      <div className="stack s28" style={{ maxWidth: 760 }}>
        <Section title="Genre">
          <div className="chips" role="group" aria-label="Genre">{GENRES.map((g) => <button key={g} type="button" className="chip" aria-pressed={g === genre} onClick={() => setGenre(g === genre ? null : g)}>{GENRE_DEFS[g].label}</button>)}</div>
        </Section>
        <div className="fields wide">
          <Select label="Theme" value={theme} onChange={setTheme} options={[{ id: '', label: 'Surprise me' }, ...(genre ? themeOptions(genre) : [...THEMES].map((t) => ({ id: t.id as string, label: t.label })).sort((a, b) => a.label.localeCompare(b.label)))]} />
          <div className="field"><span className="flabel">Scale</span><Segmented label="Scale" value={scope} onChange={setScope} options={SCOPES.map((x) => ({ id: x, label: SCOPE_DEFS[x].label }))} /></div>
        </div>
        {climate && <p className="dim">Audience appetite for this pairing: <span className={cx('tag', climate.tone)}>{climate.label}</span></p>}
        <p className="small dim">{scope === 'contained' ? 'A contained film can be made well for $1M to $3M.' : scope === 'moderate' ? 'A moderate film usually needs $10M to $30M.' : 'An epic needs $70M or more, and a wide release to match.'}</p>
        <div className="actions">
          <Button kind="primary" icon="dice" onClick={() => draft(false)}>Generate a concept</Button>
          <Button icon="edit" disabled={!genre} why="Pick a genre first" onClick={() => draft(true)}>Write my own</Button>
        </div>
        <p className="small dim">Both open the same editor. A generated concept comes with a title, a premise and characters you can change. {!genre && 'Pick a genre to write your own.'}</p>
      </div>
    </>
  );
}
function Editor({ c, onChange, onReset }: { c: Concept; onChange: (c: Concept) => void; onReset: () => void }) {
  const { s } = useGame();
  const set = (p: Partial<Concept>) => onChange({ ...c, ...p });
  const series = !!c.franchiseId;
  const b = recommendedBudget(c);
  const again = () => onChange(draftConcept(s, { scope: c.scope, genre: c.genre, theme: c.theme, source: 'generated' }));
  /** New structures bring their own characters. */
  const restructure = (structure: string) => {
    const d = draftConcept(s, { ...prefs(c), structure });
    set({ structure, characters: d.characters, relations: d.relations });
  };
  const create = () => {
    const r = act((g) => createProject(g, c), 'Added to your slate.');
    if (r) go('film', r.value.id, 'script');
  };
  return (
    <>
      <Back to="projects" title={series ? 'The next chapter' : 'Shape the film'} />
      <div className="two">
        <div className="stack s28">
          <div className="stack">
            <Text label="Title" value={c.title} maxLength={60} placeholder="Untitled" onChange={(title) => set({ title })} />
            <Text label="Premise" area value={c.synopsis} maxLength={400} placeholder="Who wants what, and what stands in the way?" onChange={(synopsis) => set({ synopsis })} />
            {!series && <div><Button small icon="dice" onClick={again}>Generate another</Button></div>}
          </div>
          <Section title="The film"><Shape c={c} set={set} restructure={restructure} locked={series} /></Section>
          <Section title="Characters"><CastEditor characters={c.characters} relations={c.relations} doc={c.genre === 'documentary'} onChange={(characters, relations) => set({ characters, relations })} /></Section>
        </div>
        <div className="stack">
          <div className="row top" style={{ gap: 16 }}><Poster f={{ id: c.characters[0]?.id ?? 1, title: c.title || 'Untitled', genre: c.genre, theme: c.theme }} width={120} />
            <div className="grow"><KV items={[['Typical shoot budget', usd(b.physical)], ['Typical post budget', usd(b.post)], ['Appetite', <span key="a" className={cx('tag', CLIMATE[comboClimate(s, c.genre, c.theme)]!.tone)}>{CLIMATE[comboClimate(s, c.genre, c.theme)]!.label}</span>]]} /><p className="small dim" style={{ marginTop: 8 }}>Before cast. You set the real budget later.</p></div></div>
          {b.physical + b.post > player(s).cash && <Note tone="warn">That is more than you have. Investors can cover part of it, or you can underspend and accept a rougher film.</Note>}
          <Button kind="primary" full onClick={create}>Add to the slate</Button>
          <Button full onClick={onReset}>{series ? 'Back to the series' : 'Start over'}</Button>
        </div>
      </div>
    </>
  );
}
/** Everything about a concept except the people in it, for asking for new people. */
const prefs = (c: Concept): ConceptPrefs => {
  const p: Partial<Concept> = { ...c };
  delete p.characters;
  delete p.relations;
  return p;
};
type ShapeOf = Pick<Concept, 'genre' | 'genre2' | 'theme' | 'theme2' | 'tone' | 'structure' | 'runtime' | 'rating' | 'format' | 'scope'>;
export function Shape({ c, set, restructure, locked }: { c: ShapeOf; set: (p: Partial<ShapeOf>) => void; restructure: (id: string) => void; locked?: boolean }) {
  const doc = c.genre === 'documentary';
  const setGenre = (genre: Genre) => {
    const crosses = (genre === 'documentary') !== doc;
    set({ genre, ...(c.genre2 === genre || genre === 'documentary' ? { genre2: null } : {}), ...(genre === 'documentary' ? { format: 'live' as Format } : {}) });
    if (crosses) restructure(genre === 'documentary' ? 'portrait' : 'hero');
  };
  return (
    <div className="stack">
      <div className="fields">
        <Select label="Genre" value={c.genre} disabled={!!locked} onChange={setGenre} options={GENRES.map((g) => ({ id: g, label: GENRE_DEFS[g].label }))} />
        <Select label="Second genre" value={c.genre2 ?? ''} onChange={(g) => set({ genre2: (g || null) as Genre | null })} options={[{ id: '', label: 'None' }, ...GENRES.filter((g) => g !== c.genre && g !== 'documentary').map((g) => ({ id: g as string, label: GENRE_DEFS[g].label }))]} disabled={doc} />
        <Select label="Theme" value={c.theme} onChange={(theme) => set({ theme, ...(c.theme2 === theme ? { theme2: null } : {}) })} options={themeOptions(c.genre)} />
        <Select label="Second theme" value={c.theme2 ?? ''} onChange={(t) => set({ theme2: t || null })} options={[{ id: '', label: 'None' }, ...themeOptions(c.genre).filter((t) => t.id !== c.theme)]} />
        <Select label="Tone" value={c.tone} onChange={(tone: Tone) => set({ tone })} options={TONES.map((t) => ({ id: t, label: TONE_DEFS[t].label }))} />
        <Select label="Scale" value={c.scope} onChange={(scope: Scope) => set({ scope })} options={SCOPES.map((t) => ({ id: t, label: SCOPE_DEFS[t].label }))} />
        <Select label="Rating" value={c.rating} onChange={(rating: ContentRating) => set({ rating })} options={CONTENT_RATINGS.map((t) => ({ id: t, label: t }))} />
        <Select label="Format" value={c.format} disabled={doc} onChange={(format: Format) => set({ format })} options={[{ id: 'live', label: 'Live action' }, { id: 'animation', label: 'Animation' }]} />
      </div>
      <Select label="Story structure" value={c.structure} disabled={!!locked} onChange={restructure} options={STRUCTURE_IDS.filter((x) => isDocStructure(x) === doc).map((x) => ({ id: x, label: STRUCTURES[x]!.label }))} hint={locked ? undefined! : 'Changing this replaces the characters.'} />
      <Slider label="Running time" value={c.runtime} min={c.format === 'animation' ? 75 : 78} max={200} onChange={(runtime) => set({ runtime })} show={(v) => `${v} minutes`} note={c.runtime > 150 ? 'Long films lose showings each day.' : undefined} />
    </div>
  );
}
