import { useState } from 'react';
import { createFromChapter, createProject, draftChapter, draftConcept, draftFranchiseFilm, editDraft, editDraftCast, MAX_BUDGET, recastDraft, redraftConcept, repremiseDraft, reshapeDraft } from '../../engine/commands';
import { GENRES, GENRE_DEFS, type Genre } from '../../engine/config/genres';
import { CONTENT_RATINGS, type ContentRating, type Format, isDocStructure, type Scope, SCOPE_DEFS, SCOPES, STRUCTURE_IDS, STRUCTURES, type Tone, TONE_DEFS, TONES } from '../../engine/config/story';
import { GENRE_THEMES, THEME_DEFS, THEMES } from '../../engine/config/themes';
import { player } from '../../engine/core';
import type { Concept, ConceptPrefs } from '../../engine/gen/concept';
import { linkNames, synopsisText } from '../../engine/gen/synopsis';
import { scan } from '../../engine/insight/intel';
import { FILM_PRESETS } from '../../engine/config/presets';
import { budgetNote, shapeNotes } from '../../engine/insight/script';
import { allocate, BUDGET_KEYS, BUDGET_LABEL, type BudgetPreset, MIN_BUDGET, PRESETS, usualBudget } from '../../engine/systems/budget';
import type { FranchiseMode } from '../../engine/types';
import { Back } from '../components/Back';
import { Guide, guided } from '../components/Guide';
import { MarketBrief, Reading } from '../components/MarketBrief';
import { Poster } from '../components/Poster';
import { Button, KV, MoneyInput, Note, Section, Segmented, Select, Slider, Text } from '../components/ui';
import { usd, inText } from '../format';
import { go } from '../router';
import { act, useGame } from '../store';
import { CastEditor } from './film/Script';
import { Notes } from './film/Notes';

export const themeOptions = (genre: string) => {
  const near = new Set(GENRE_THEMES[genre] ?? []);
  return [...THEMES].sort((a, b) => Number(near.has(b.id)) - Number(near.has(a.id)) || a.label.localeCompare(b.label)).map((t) => ({ id: t.id as string, label: t.label }));
};
/** Two ways in: shape everything by hand, or ask for a concept and then change whatever you like. */
export function Create({ mode }: { mode: string }) {
  const { s } = useGame();
  // From a series page: #/new/chapter-<id>, or #/new/<series>-<kind of film>. From market research: #/new/<genre>-<theme>.
  const chapter = /^chapter-(\d+)$/.exec(mode);
  const next = /^(\d+)-(\w+)$/.exec(mode);
  const pair = /^([a-z]+)-(\w+)$/.exec(mode);
  const wanted = !chapter && pair && (GENRES as readonly string[]).includes(pair[1]!) && THEME_DEFS[pair[2]!] ? { genre: pair[1] as Genre, theme: pair[2]! } : null;
  const [c, setC] = useState<Concept | null>(() => {
    const r = chapter ? draftChapter(s, Number(chapter[1])) : next ? draftFranchiseFilm(s, Number(next[1]), next[2] as FranchiseMode) : null;
    return r?.ok ? r.value : null;
  });
  if (!c) return <Brief start={wanted} onDraft={setC} />;
  return <Editor c={c} chapter={chapter ? Number(chapter[1]) : null} onChange={setC} onReset={() => (c.franchiseId ? go('series', c.franchiseId) : setC(null))} />;
}
function Brief({ start, onDraft }: { start: { genre: Genre; theme: string } | null; onDraft: (c: Concept) => void }) {
  const { s } = useGame();
  const [genre, setGenre] = useState<Genre | null>(start?.genre ?? null);
  const [theme, setTheme] = useState(start?.theme ?? '');
  const [scope, setScope] = useState<Scope>(player(s).cash < 25e6 ? 'contained' : 'moderate');
  const [preset, setPreset] = useState<string | null>(null);
  const [shape, setShape] = useState<ConceptPrefs>({});
  const draft = (own: boolean) => {
    const c = draftConcept(s, { ...shape, scope, source: own ? 'original' : 'generated', ...(genre ? { genre } : {}), ...(theme ? { theme } : {}) });
    onDraft(own ? { ...c, title: '', synopsis: '', idea: null, own: [...c.own, 'title', 'synopsis'] } : c);
  };
  const choose = (id: string) => {
    if (preset === id) { setPreset(null); setShape({}); return; }
    const all = FILM_PRESETS.find((p) => p.id === id)!.pick;
    // Which version of the preset comes up is fixed for the week, so nothing is rolled by looking.
    const { genre: g, theme: t, scope: z, ...rest } = all[s.week % all.length]!;
    setPreset(id); setShape(rest); setGenre(g!); setTheme(t!); setScope(z!);
  };
  const own = (f: () => void) => { setPreset(null); setShape({}); f(); };
  const gaps = scan(s, 'open', 0, 4).filter((x) => x.genre);
  return (
    <>
      <Back to="projects" title="New film" />
      {!guided(s) && <Guide compact />}
      <div className="stack s28" style={{ maxWidth: 760 }}>
        <Section title="Start from something familiar">
          <div className="chips" role="group" aria-label="Kind of film">{FILM_PRESETS.map((p) => <button key={p.id} type="button" className="chip" aria-pressed={p.id === preset} onClick={() => choose(p.id)}>{p.label}</button>)}</div>
          {preset && <p className="small dim" style={{ marginTop: 8 }}>{FILM_PRESETS.find((p) => p.id === preset)!.note}</p>}
        </Section>
        <Section title="Genre">
          <div className="chips" role="group" aria-label="Genre">{GENRES.map((g) => <button key={g} type="button" className="chip" aria-pressed={g === genre} onClick={() => own(() => setGenre(g === genre ? null : g))}>{GENRE_DEFS[g].label}</button>)}</div>
        </Section>
        <div className="fields wide">
          <Select label="Theme" value={theme} onChange={(t) => own(() => setTheme(t))} options={[{ id: '', label: 'Surprise me' }, ...(genre ? themeOptions(genre) : [...THEMES].map((t) => ({ id: t.id as string, label: t.label })).sort((a, b) => a.label.localeCompare(b.label)))]} />
          <div className="field"><span className="flabel">Scale</span><Segmented label="Scale" value={scope} onChange={setScope} options={SCOPES.map((x) => ({ id: x, label: SCOPE_DEFS[x].label }))} /></div>
        </div>
        {genre && theme ? (
          <Section title={`The market for ${inText(THEME_DEFS[theme]!.label)} ${GENRE_DEFS[genre].label.toLowerCase()}`} action={<a className="link small" href={`#/industry/market/${genre}-${theme}`}>Full research</a>}><div className="panel pad"><MarketBrief genre={genre} theme={theme} /></div></Section>
        ) : (
          <Section title="Room in the market" action={<a className="link small" href="#/industry/market">Market research</a>}>
            <div className="panel rows">
              {gaps.map((o) => <button key={`${o.genre}${o.theme}`} type="button" className="item" onClick={() => own(() => { setGenre(o.genre); if (o.theme) setTheme(o.theme); })}><span className="grow strong">{GENRE_DEFS[o.genre!].label}{o.theme ? `, ${inText(THEME_DEFS[o.theme]!.label)}` : ''}</span><Reading of="outlook" value={o.outlook} /></button>)}
              {!gaps.length && <p className="pad dim">Nothing stands out right now.</p>}
            </div>
          </Section>
        )}
        <p className="small dim">{scope === 'contained' ? 'Few people and few places. The cheapest kind of film to make well.' : scope === 'moderate' ? 'Several locations and a full cast. It needs real money and a proper release.' : 'Spectacle on every page. It needs a very large budget, and a wide release to match.'}</p>
        <div className="actions">
          <Button kind="primary" icon="dice" onClick={() => draft(false)}>Generate a concept</Button>
          <Button icon="edit" disabled={!genre} why="Pick a genre first" onClick={() => draft(true)}>Write my own</Button>
        </div>
        <p className="small dim">Both open the same editor. A generated concept comes with a title, a premise and characters you can change. {!genre && 'Pick a genre to write your own.'}</p>
      </div>
    </>
  );
}
function Editor({ c, chapter, onChange, onReset }: { c: Concept; chapter: number | null; onChange: (c: Concept) => void; onReset: () => void }) {
  const { s } = useGame();
  const [typed, setTyped] = useState<number | null>(null);
  const [preset, setPreset] = useState<BudgetPreset>('balanced');
  const set = (p: Partial<Concept>) => onChange(editDraft(s, c, p));
  const series = !!c.franchiseId;
  const usual = usualBudget(s, c);
  const total = typed ?? usual;
  const parts = allocate(total, c, preset);
  const cash = player(s).cash;
  const again = () => onChange(redraftConcept(s, c));
  const kept = [c.own.includes('title') && c.title && 'title', c.own.includes('synopsis') && c.synopsis && 'premise', c.own.includes('characters') && 'characters'].filter(Boolean).join(', ');
  const create = () => {
    const r = act((g) => (chapter !== null ? createFromChapter(g, chapter, c, total, preset) : createProject(g, c, total, preset)), 'Added to your slate.');
    if (r) go('film', r.value.id, 'script');
  };
  return (
    <>
      <Back to="projects" title={series ? 'The next chapter' : 'Shape the film'} />
      <div className="two">
        <div className="stack s28">
          <div className="stack">
            <Text label="Title" value={c.title} maxLength={60} placeholder="Untitled" onChange={(title) => set({ title })} />
            <Text label="Premise" area value={synopsisText(c.synopsis, c.characters)} maxLength={600} placeholder="Who wants what, and what stands in the way?" onChange={(text) => set({ synopsis: linkNames(text, c.characters) })} hint="Names stay in step with the characters below." />
            <div className="actions">
              <Button small icon="dice" onClick={() => onChange(repremiseDraft(s, c))}>{c.own.includes('title') || series ? 'New premise' : 'New title and premise'}</Button>
              {!series && <Button small icon="talent" onClick={() => onChange(recastDraft(s, c))}>New characters</Button>}
              {!series && <Button small icon="swap" onClick={again}>New concept</Button>}
            </div>
            {!series && <p className="small dim">A new concept keeps every choice you have made{kept ? `, including your ${kept}` : ''}.</p>}
          </div>
          <Section title="The film"><Shape c={c} set={set} restructure={(x) => onChange(reshapeDraft(s, c, x))} locked={series} /></Section>
          <Section title="Characters"><CastEditor characters={c.characters} relations={c.relations} doc={c.genre === 'documentary'} onChange={(characters, relations) => onChange(editDraftCast(c, characters, relations))} /></Section>
        </div>
        <div className="stack s28">
          <Section title="Budget">
            <div className="panel pad stack">
              <MoneyInput label="Production budget" value={total} min={MIN_BUDGET} max={MAX_BUDGET} onChange={setTyped} hint={typed !== null && typed !== usual ? 'Marketing is separate.' : 'Set to suit this story. Marketing is separate.'} />
              <Select label="How to divide it" value={preset} onChange={setPreset} options={(Object.keys(PRESETS) as BudgetPreset[]).map((p) => ({ id: p, label: PRESETS[p].label }))} hint={PRESETS[preset].note} />
              <KV items={BUDGET_KEYS.map((k) => [BUDGET_LABEL[k], usd(parts[k])])} />
              <Notes list={[budgetNote(c, total)]} />
              {total > cash && <Note tone="warn">That is more than the {usd(cash)} you have. Investors can cover part of it once there is a script.</Note>}
            </div>
          </Section>
          <Section title="The market"><div className="panel pad"><MarketBrief genre={c.genre} theme={c.theme} /></div></Section>
          <Section title="The idea"><div className="row top" style={{ gap: 16 }}><Poster f={{ id: c.characters[0]?.id ?? 1, title: c.title || 'Untitled', genre: c.genre, theme: c.theme }} width={96} /><div className="grow"><Notes list={shapeNotes(c)} /></div></div></Section>
          <div className="stack s8">
            <Button kind="primary" full onClick={create}>Add to the slate</Button>
            <Button full onClick={onReset}>{series ? 'Back to the franchise' : 'Start over'}</Button>
            <p className="small dim">Nothing is spent yet. You can change all of this until a writer starts, and the budget until you greenlight.</p>
          </div>
        </div>
      </div>
    </>
  );
}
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
      <Select label="Story structure" value={c.structure} disabled={!!locked} onChange={restructure} options={STRUCTURE_IDS.filter((x) => isDocStructure(x) === doc).map((x) => ({ id: x, label: STRUCTURES[x]!.label }))} {...(locked ? {} : { hint: 'Characters who fit the new structure keep their names.' })} />
      <Slider label="Running time" value={c.runtime} min={c.format === 'animation' ? 75 : 78} max={200} onChange={(runtime) => set({ runtime })} show={(v) => `${v} minutes`} note={c.runtime > 150 ? 'A longer film costs more to shoot.' : undefined} />
    </div>
  );
}
