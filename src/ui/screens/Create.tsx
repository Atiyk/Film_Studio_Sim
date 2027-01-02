import { useState } from 'react';
import { studioMode } from '../../engine/systems/authority';
import type { Mode } from '../../engine/types';
import { courtDirector, createFromChapter, createProject, setDelegation, setSettings, draftChapter, draftConcept, draftFranchiseFilm, editDraft, editDraftCast, MAX_BUDGET, recastDraft, redraftConcept, renameDraft, repremiseDraft, retitleDraft, reshapeDraft } from '../../engine/commands';
import { GENRES, GENRE_DEFS, type Genre } from '../../engine/config/genres';
import { CONTENT_RATINGS, type ContentRating, type Format, isDocStructure, type Scope, SCOPE_DEFS, SCOPES, STRUCTURE_IDS, STRUCTURES, type Tone, TONE_DEFS, TONES } from '../../engine/config/story';
import { GENRE_THEMES, THEME_DEFS, THEMES } from '../../engine/config/themes';
import { isOut, player } from '../../engine/core';
import { earliestNew } from '../../engine/insight/ready';
import type { Concept, ConceptPrefs } from '../../engine/gen/concept';
import { linkNames, synopsisText } from '../../engine/gen/synopsis';
import { FILM_PRESETS, FIRST_FILMS } from '../../engine/config/presets';
import { budgetNote, shapeNotes } from '../../engine/insight/script';
import { allocate, BUDGET_KEYS, BUDGET_LABEL, type BudgetPreset, MIN_BUDGET, PRESETS, usualBudget } from '../../engine/systems/budget';
import { availableFor, fundingProblem } from '../../engine/systems/funding';
import type { FranchiseMode, Talent } from '../../engine/types';
import { freeText } from '../components/Purse';
import { Back } from '../components/Back';
import { MarketBrief } from '../components/MarketBrief';
import { Portrait } from '../components/Portrait';
import { MODE_LABEL } from './studio/Delegation';
import { Priority } from '../components/Priority';
import { Button, Fold, KV, MoneyInput, Note, Section, Segmented, Select, Slider, Text } from '../components/ui';
import { usd } from '../format';
import { holdHiring } from '../hiring';
import { go, href } from '../router';
import { act, useGame } from '../store';
import { CastEditor, roleLine } from './film/Script';
import { Notes } from './film/Notes';

export const themeOptions = (genre: string) => {
  const near = new Set(GENRE_THEMES[genre] ?? []);
  return [...THEMES].sort((a, b) => Number(near.has(b.id)) - Number(near.has(a.id)) || a.label.localeCompare(b.label)).map((t) => ({ id: t.id as string, label: t.label }));
};
/** Two ways in: shape everything by hand, or ask for a concept and then change whatever you like. */
export function Create({ mode }: { mode: string }) {
  const { s } = useGame();
  // From a series page: #/new/chapter-<id>, or #/new/<series>-<kind of film>, with -<other series> for a crossover. From market research: #/new/<genre>-<theme>.
  const chapter = /^chapter-(\d+)$/.exec(mode);
  const next = /^(\d+)-([a-z]+)(?:-(\d+))?$/.exec(mode);
  // From somebody's page: #/new/with-<id>.
  const beside = /^with-(\d+)$/.exec(mode);
  const found = beside ? s.talent[Number(beside[1])] : undefined;
  const partner = found && found.kind !== 'actor' && found.retired === null ? found : null;
  const pair = /^([a-z]+)-(\w+)$/.exec(mode);
  const wanted = !chapter && pair && (GENRES as readonly string[]).includes(pair[1]!) && THEME_DEFS[pair[2]!] ? { genre: pair[1] as Genre, theme: pair[2]! } : null;
  const [c, setC] = useState<Concept | null>(() => {
    const r = chapter ? draftChapter(s, Number(chapter[1])) : next ? draftFranchiseFilm(s, Number(next[1]), next[2] as FranchiseMode, next[3] ? Number(next[3]) : null) : null;
    return r?.ok ? r.value : null;
  });
  const [total, setTotal] = useState<number | null>(null);
  if (!c) return <Brief start={wanted} partner={partner} onDraft={(x, budget) => { setTotal(budget ?? null); setC(x); }} />;
  return <Editor c={c} partner={partner} budget={total} chapter={chapter ? Number(chapter[1]) : null} onChange={setC} onReset={() => (c.franchiseId ? go('series', c.franchiseId) : setC(null))} />;
}
function Brief({ start, partner, onDraft }: { partner: Talent | null; start: { genre: Genre; theme: string } | null; onDraft: (c: Concept, budget?: number) => void }) {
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
  // Offered until a first film is out. After that the player knows what a film takes.
  const first = !start && !Object.values(s.films).some((f) => f.studioId === s.playerId && isOut(f));
  const own = (f: () => void) => { setPreset(null); setShape({}); f(); };
  const [way, setWay] = useState<'small' | 'kind' | 'own' | null>(start ? 'own' : null);
  const offers = s.propertyOffers.filter((o) => o.status === 'open' || o.status === 'final').length;
  const KINDS = [
    { id: 'small', label: first ? 'A small first film' : 'A small film', note: `Five films ready to go, from ${usd(Math.min(...FIRST_FILMS.map((x) => x.total)))} to ${usd(Math.max(...FIRST_FILMS.map((x) => x.total)))}. None of them is a safe bet.` },
    { id: 'kind', label: 'A familiar kind', note: 'A mystery, an underdog, a space adventure. Pick one and get a story to go with it.' },
    { id: 'own', label: 'Your own', note: 'Choose the genre, the theme and the scale. Write the story or have one suggested.' },
  ] as const;
  return (
    <>
      <Back to="projects" title="New film" />
      <div className="stack s28" style={{ maxWidth: 760 }}>
        {partner ? <div className="panel item"><Portrait s={s} t={partner} size={52} /><span className="grow"><span className="strong" style={{ display: 'block' }}>With {partner.name}</span><span className="small dim">{partner.kind === 'writer' ? 'Shape the film first. Then you open talks over writing it, on the usual terms.' : 'Shape the film first. Then you tell them about it, and they say whether they are interested. Nothing is signed until casting opens.'}</span></span></div> : !start && <div className="stack s8"><h2>Create a film</h2><p className="dim">Or begin from <a className="link" href={href('projects', 'incoming')}>a script somebody is selling{offers > 0 && ` (${offers} now)`}</a>, or <a className="link" href={href('talent')}>a writer or director you want to work with</a>. They all become the same kind of film.</p></div>}
        <div className="kinds" data-tour="kinds" role="group" aria-label="How to start">
          {KINDS.map((k) => <button key={k.id} type="button" className="pick" aria-pressed={way === k.id} onClick={() => setWay(k.id)}><span className="kind">{k.label}</span><span className="dim">{k.note}</span></button>)}
        </div>
        {way === 'small' && (
          <div className="starters" data-tour="starters">
            {FIRST_FILMS.map((x) => (
              <button key={x.id} type="button" className="pick" onClick={() => onDraft(draftConcept(s, { ...x.pick, source: 'generated' }), x.total)}>
                <span className="strong">{x.label}</span>
                <span className="small dim">{x.note} {x.needs}. About {usd(x.total)} to make.</span>
              </button>
            ))}
          </div>
        )}
        {way === 'kind' && (
          <Section title="Kind of film">
            <div className="chips" role="group" aria-label="Kind of film">{FILM_PRESETS.map((p) => <button key={p.id} type="button" className="chip" aria-pressed={p.id === preset} onClick={() => choose(p.id)}>{p.label}</button>)}</div>
            {preset && <p className="small dim" style={{ marginTop: 8 }}>{FILM_PRESETS.find((p) => p.id === preset)!.note}</p>}
          </Section>
        )}
        {(way === 'own' || (way === 'kind' && preset)) && <>
        <Section title="Genre">
          <div className="chips" role="group" aria-label="Genre">{GENRES.map((g) => <button key={g} type="button" className="chip" aria-pressed={g === genre} onClick={() => own(() => setGenre(g === genre ? null : g))}>{GENRE_DEFS[g].label}</button>)}</div>
        </Section>
        <div className="fields wide">
          <Select label="Theme" value={theme} onChange={(t) => own(() => setTheme(t))} options={[{ id: '', label: 'Surprise me' }, ...(genre ? themeOptions(genre) : [...THEMES].map((t) => ({ id: t.id as string, label: t.label })).sort((a, b) => a.label.localeCompare(b.label)))]} />
          <div className="field"><span className="flabel">Scale</span><Segmented label="Scale" value={scope} onChange={setScope} options={SCOPES.map((x) => ({ id: x, label: SCOPE_DEFS[x].label }))} /></div>
        </div>
        {genre && (
          <Section title="What audiences want" action={<a className="link small" href="#/industry/market">Market research</a>}><div className="panel pad"><MarketBrief genre={genre} theme={theme} /></div></Section>
        )}
        <p className="small dim">{scope === 'contained' ? 'Few people and few places. The cheapest kind of film to make well.' : scope === 'moderate' ? 'Several locations and a full cast. It needs real money and a proper release.' : 'Spectacle on every page. It needs a very large budget, and a wide release to match.'}</p>
        <div className="actions">
          <Button kind="primary" icon="dice" tour="generate" onClick={() => draft(false)}>Generate a concept</Button>
          <Button icon="edit" disabled={!genre} why="Pick a genre first" onClick={() => draft(true)}>Write my own</Button>
        </div>
        <p className="small dim">Both open the same editor. A generated concept comes with a title, a premise and characters you can change. {!genre && 'Pick a genre to write your own.'}</p>
        </>}
      </div>
    </>
  );
}
function Editor({ c, partner, budget, chapter, onChange, onReset }: { c: Concept; partner: Talent | null; budget: number | null; chapter: number | null; onChange: (c: Concept) => void; onReset: () => void }) {
  const { s } = useGame();
  const [typed, setTyped] = useState<number | null>(budget);
  const [preset, setPreset] = useState<BudgetPreset>('balanced');
  const [hire, setHire] = useState<Mode>(partner?.kind === 'writer' ? 'manual' : studioMode(s, 'casting'));
  const [strategy, setStrategy] = useState(s.settings.strategy);
  const set = (p: Partial<Concept>) => { setWas(null); onChange(editDraft(s, c, p)); };
  const series = !!c.franchiseId;
  const usual = usualBudget(s, c);
  const total = typed ?? usual;
  const parts = allocate(total, c, preset);
  const short = fundingProblem(s, null, parts);
  // What the last button replaced, until something is typed over it.
  const [was, setWas] = useState<Concept | null>(null);
  const change = (next: Concept) => { setWas(c); onChange(next); };
  const again = () => change(redraftConcept(s, c));
  const kept = [c.own.includes('title') && c.title && 'title', c.own.includes('synopsis') && c.synopsis && 'premise', c.own.includes('characters') && 'characters'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1');
  const create = (approve = true) => {
    const r = act((g) => (chapter !== null ? createFromChapter(g, chapter, c, total, preset, approve) : createProject(g, c, total, preset, approve)), approve ? 'Added to your slate.' : 'Added to your slate. Its budget is not approved yet.');
    if (!r) return;
    // Only what was changed here. The studio's own settings already apply to a new film.
    const own = { ...(hire !== studioMode(s, 'writing') ? { writing: hire } : {}), ...(hire !== studioMode(s, 'casting') ? { casting: hire } : {}) };
    const led = hire !== 'manual';
    if (own.writing || own.casting || (led && r.value.castStrategy !== strategy)) act((g) => { if (led) setSettings(g, { strategy }); return setDelegation(g, r.value.id, own, led ? { strategy } : {}); });
    if (partner?.kind === 'writer' && hire === 'manual') {
      holdHiring({ filmId: r.value.id, kind: 'writer', roleId: null, every: false, who: partner.id });
      go('film', r.value.id, 'script');
      return;
    }
    if (partner?.kind === 'director') act((g) => courtDirector(g, r.value.id, partner.id), (x) => (x.keen ? `${partner.name} is interested in directing it.` : `${partner.name} is not interested in this one${x.reasons.find((y) => !y.good) ? `. ${x.reasons.find((y) => !y.good)!.text}` : ''}.`));
    go('film', r.value.id);
  };
  return (
    <>
      <Back to="projects" title={series ? 'The next chapter' : 'Shape the film'} />
      {c.crossId != null && s.franchises[c.crossId] && <p className="dim" style={{ marginBottom: 16 }}>{s.franchises[c.franchiseId!]!.name} meets {s.franchises[c.crossId]!.name}. Keep a real part for somebody from each.</p>}
      <div className="two">
        <div className="stack s28">
          <div className="stack">
            <Text label="Title" value={c.title} maxLength={60} placeholder="Untitled" onChange={(title) => set({ title })} />
            <Text label="Premise" area value={synopsisText(c.synopsis, c.characters)} maxLength={600} placeholder="Who wants what, and what stands in the way?" onChange={(text) => set({ synopsis: linkNames(text, c.characters) })} hint="Names stay in step with the characters below." />
            <div className="actions">
              {!series && <Button small icon="dice" onClick={() => change(retitleDraft(s, c))}>New title</Button>}
              <Button small icon="dice" onClick={() => change(repremiseDraft(s, c))}>New premise</Button>
              <Button small icon="dice" onClick={() => change(renameDraft(s, c))}>New names</Button>
              {!series && <Button small icon="talent" onClick={() => change(recastDraft(s, c))}>New characters</Button>}
              {!series && <Button small icon="swap" onClick={again}>New concept</Button>}
              {was && <Button small kind="quiet" onClick={() => { onChange(was); setWas(null); }}>Undo</Button>}
            </div>
            {!series && <p className="small dim">Each button changes only what it says. A new concept keeps every choice you have made{kept ? `, including your ${kept}` : ''}.</p>}
          </div>
          <Section title="The film"><Basics c={c} set={set} restructure={(x) => onChange(reshapeDraft(s, c, x))} locked={series} /></Section>
          <Section title="Who is in it">
            <ul className="panel rows">{c.characters.filter((x) => x.importance !== 'minor').map((x) => <li key={x.id} className="item" style={{ minHeight: 44 }}><span className="grow"><span className="strong">{x.name}</span><span className="small dim" style={{ display: 'block' }}>{roleLine(x)}</span></span></li>)}</ul>
          </Section>
          <div>
            <Fold title="Story details" note={detailLine(c)}><Details c={c} set={set} restructure={(x) => onChange(reshapeDraft(s, c, x))} locked={series} /></Fold>
            <Fold title="Characters and relationships" note={`${c.characters.length} characters, ${c.relations.length} relationships. Names, ages, roles and ties.`}><CastEditor characters={c.characters} relations={c.relations} doc={c.genre === 'documentary'} onChange={(characters, relations) => onChange(editDraftCast(c, characters, relations))} /></Fold>
          </div>
        </div>
        <div className="stack s28">
          <Section title="Budget">
            <div className="panel pad stack" data-tour="budget">
              <MoneyInput label="Production budget" value={total} min={MIN_BUDGET} max={MAX_BUDGET} onChange={setTyped} hint={typed !== null && typed !== usual ? 'What it costs to make. Marketing is separate.' : 'What a film like this usually costs to make. Marketing is separate.'} />
              <Notes list={[budgetNote(c, total)]} />
              <p className="small dim">The release is paid for later, by a distributor or by you. If you mean to do it yourself, keep money back.</p>
              {short ? <Note tone="warn">That is more than you can fund. You can put {usd(availableFor(s, null))} into a new film today, credit included. Set a lower figure, or start it without a budget and settle that later.</Note> : total > player(s).cash && <Note>That is more than the {usd(player(s).cash)} you have ({freeText(s).toLowerCase()}). The rest would be credit.</Note>}
            </div>
            <Fold title="Where the money goes" note={PRESETS[preset].label}>
              <Select label="How to divide it" value={preset} onChange={setPreset} options={(Object.keys(PRESETS) as BudgetPreset[]).map((p) => ({ id: p, label: PRESETS[p].label }))} hint={PRESETS[preset].note} />
              <KV items={BUDGET_KEYS.map((k) => [BUDGET_LABEL[k], usd(parts[k])])} />
            </Fold>
          </Section>
          <Section title="Who does the hiring">
            <div className="panel pad stack s8" data-tour="hiring">
              <Segmented label="Who does the hiring" value={hire} onChange={setHire} options={(['manual', 'recommend', 'delegate'] as const).map((id) => ({ id, label: MODE_LABEL[id] }))} />
              <p className="small dim">{hire === 'delegate' ? 'Your team signs the writer, director and cast inside this budget, at the same prices you would get.' : hire === 'recommend' ? 'Your team puts people forward with what they ask. Nobody is signed until you say so.' : 'You meet each person and make the offers.'} You can change it at any point.</p>
              {hire !== 'manual' && <><h3>What should they look for?</h3><Priority value={strategy} onChange={setStrategy} /></>}
            </div>
          </Section>
          <Section title="What audiences want"><div className="panel pad"><MarketBrief genre={c.genre} theme={c.theme} earliest={earliestNew(s, c, parts)} /></div></Section>
          <Section title="The idea"><Notes list={shapeNotes(c)} /></Section>
          <div className="stack s8">
            <div className="pinned"><Button kind="primary" full tour="approve" disabled={!!short} why="More than you can fund" onClick={() => create()}>Add to the slate</Button></div>
            {short && <Button full onClick={() => create(false)}>Start without approving a budget</Button>}
            <Button full onClick={onReset}>{series ? 'Back to the franchise' : 'Start over'}</Button>
            <p className="small dim">Nothing is spent yet. You can change all of this until a writer starts, and the budget until you greenlight.</p>
          </div>
        </div>
      </div>
    </>
  );
}
type ShapeOf = Pick<Concept, 'genre' | 'genre2' | 'theme' | 'theme2' | 'tone' | 'structure' | 'runtime' | 'rating' | 'format' | 'scope'>;
type Part = { c: ShapeOf; set: (p: Partial<ShapeOf>) => void; locked?: boolean };
const isDocGenre = (g: Genre) => g === 'documentary';
const detailLine = (c: ShapeOf) => [STRUCTURES[c.structure]?.label, c.genre2 && `with ${GENRE_DEFS[c.genre2].label.toLowerCase()}`, c.theme2 && THEME_DEFS[c.theme2]!.label.toLowerCase(), c.format === 'animation' && 'animated', `${c.runtime} minutes`, c.rating].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1');
/** The choices every film needs. */
function Basics({ c, set, locked, restructure }: Part & { restructure?: (id: string) => void }) {
  const setGenre = (genre: Genre) => {
    const crosses = isDocGenre(genre) !== isDocGenre(c.genre);
    set({ genre, ...(c.genre2 === genre || isDocGenre(genre) ? { genre2: null } : {}), ...(isDocGenre(genre) ? { format: 'live' as Format } : {}) });
    if (crosses) restructure?.(isDocGenre(genre) ? 'portrait' : 'hero');
  };
  return (
    <div className="fields">
      <Select label="Genre" value={c.genre} disabled={!!locked} onChange={setGenre} options={GENRES.map((g) => ({ id: g, label: GENRE_DEFS[g].label }))} />
      <Select label="Theme" value={c.theme} onChange={(theme) => set({ theme, ...(c.theme2 === theme ? { theme2: null } : {}) })} options={themeOptions(c.genre)} />
      <Select label="Tone" value={c.tone} onChange={(tone: Tone) => set({ tone })} options={TONES.map((t) => ({ id: t, label: TONE_DEFS[t].label }))} />
      <Select label="Scale" value={c.scope} onChange={(scope: Scope) => set({ scope })} options={SCOPES.map((t) => ({ id: t, label: SCOPE_DEFS[t].label }))} />
    </div>
  );
}
/** The rest, which has a sensible answer already. */
function Details({ c, set, restructure, locked }: Part & { restructure: (id: string) => void }) {
  const doc = isDocGenre(c.genre);
  return (
    <div className="stack">
      <div className="fields">
        <Select label="Second genre" value={c.genre2 ?? ''} onChange={(g) => set({ genre2: (g || null) as Genre | null })} options={[{ id: '', label: 'None' }, ...GENRES.filter((g) => g !== c.genre && g !== 'documentary').map((g) => ({ id: g as string, label: GENRE_DEFS[g].label }))]} disabled={doc} />
        <Select label="Second theme" value={c.theme2 ?? ''} onChange={(t) => set({ theme2: t || null })} options={[{ id: '', label: 'None' }, ...themeOptions(c.genre).filter((t) => t.id !== c.theme)]} />
        <Select label="Rating" value={c.rating} onChange={(rating: ContentRating) => set({ rating })} options={CONTENT_RATINGS.map((t) => ({ id: t, label: t }))} />
        <Select label="Format" value={c.format} disabled={doc} onChange={(format: Format) => set({ format })} options={[{ id: 'live', label: 'Live action' }, { id: 'animation', label: 'Animation' }]} />
      </div>
      <Select label="Story structure" value={c.structure} disabled={!!locked} onChange={restructure} options={STRUCTURE_IDS.filter((x) => isDocStructure(x) === doc).map((x) => ({ id: x, label: STRUCTURES[x]!.label }))} {...(locked ? {} : { hint: 'Characters who fit the new structure keep their names.' })} />
      <Slider label="Running time" value={c.runtime} min={c.format === 'animation' ? 75 : 78} max={200} onChange={(runtime) => set({ runtime })} show={(v) => `${v} minutes`} note={c.runtime > 150 ? 'A longer film costs more to shoot.' : undefined} />
    </div>
  );
}
/** Everything about the shape of a film, for one already on the slate. */
export function Shape(p: Part & { restructure: (id: string) => void }) {
  return <div className="stack"><Basics {...p} /><Details {...p} /></div>;
}
