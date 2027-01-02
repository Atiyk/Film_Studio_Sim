import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { GENRES } from '../src/engine/config/genres';
import { PEOPLE, SETTINGS } from '../src/engine/config/people';
import { DOCS, DREAD, STORIES } from '../src/engine/config/stories';
import { STRUCTURES } from '../src/engine/config/story';
import { rngFor } from '../src/engine/core';
import { generateConcept } from '../src/engine/gen/concept';
import { castOf, synopsisText, TOKENS } from '../src/engine/gen/synopsis';
import { franchiseConcept, MODE_LABEL } from '../src/engine/systems/franchise';
import { makeProperty } from '../src/engine/systems/properties';
import type { Character, Film, FranchiseMode } from '../src/engine/types';
import { lab, must, world } from './helpers';

const sample = (n: number, seed = 'stories', prefs: Parameters<typeof generateConcept>[2] = {}) => {
  const s = world(seed, 0);
  const rng = rngFor(s, 'names');
  return { s, rng, list: Array.from({ length: n }, (_, i) => generateConcept(s, rng, { genre: GENRES[i % GENRES.length]!, blend: true, ...prefs })) };
};
const read = (c: { synopsis: string; characters: readonly Character[] }) => synopsisText(c.synopsis, c.characters);

describe('one story under the title, the premise and the cast', () => {
  it('has somebody opposite the lead for every idea, in words the story uses', () => {
    for (const [theme, kit] of Object.entries(STORIES)) {
      expect(PEOPLE[theme]!.trim().split('\n').length, theme).toBe(kit.ideas.length);
      expect(SETTINGS[theme], theme).toBeTruthy();
      expect(kit.places.filter((p) => p.open).length, theme).toBeGreaterThan(2);
      for (const i of kit.ideas) { expect(i.other!.as.every(Boolean), i.who).toBe(true); expect(i.other!.note.length).toBeGreaterThan(8); }
      expect(DOCS[theme]!.length, theme).toBeGreaterThan(1);
      for (const d of DOCS[theme]!) expect([d.who, d.topic, d.question, d.material, d.expert, d.witness, ...d.titles].every((x) => x && x.length > 2), d.who).toBe(true);
    }
    for (const [theme, at] of Object.entries(DREAD)) for (const i of at) expect(STORIES[theme]!.ideas[Number(i)], theme).toBeTruthy();
  });
  it('says who the lead is in the premise and on the cast list alike, and names nobody who is only passing through', () => {
    const { list } = sample(320);
    for (const c of list) {
      const named = [...c.synopsis.matchAll(TOKENS)].map((m) => Number(m[1]));
      for (const id of named) expect(c.characters.some((x) => x.id === id)).toBe(true);
      // One person, or two. A premise that lists the cast is not a premise.
      expect(new Set(named).size, read(c)).toBeLessThanOrEqual(3);
      expect(read(c).split(/[.?!](?: |$)/).filter(Boolean).length, read(c)).toBeLessThanOrEqual(4);
      if (c.genre === 'documentary') continue;
      const { lead, other, who } = castOf(c.characters, { genre: c.genre, theme: c.theme, seed: c.idea! });
      expect(read(c)).toContain(`${c.characters.find((x) => x.id === lead!.id)!.name}, ${who.get(lead!.id)!.replaceAll("'", '’')}`);
      // Whoever is opposite them is one of the parts that suits the story, and the relation they have is a real one.
      if (other) expect(STORIES[c.theme]!.ideas[c.idea!.idea]!.other!.as).toContain(other.archetype);
      expect(c.characters.filter((x) => x.who).length).toBe(who.size);
    }
    // Most stories have somebody to play the other side of them.
    const fiction = list.filter((c) => c.genre !== 'documentary');
    expect(fiction.filter((c) => c.characters.filter((x) => x.who).length > 1).length / fiction.length).toBeGreaterThan(0.6);
  });
  it('goes where its title says it goes', () => {
    for (const c of sample(500, 'places').list) {
      const at = STORIES[c.theme]!.places.find((p) => c.title.toLowerCase().includes(p.name.replaceAll("'", '’').toLowerCase()));
      if (at && c.genre !== 'documentary') expect(read(c).toLowerCase(), c.title).toContain(at.name.replaceAll("'", '’').toLowerCase());
    }
  });
  it('reports a documentary: a subject, people who were there and no characters', () => {
    const { list } = sample(200, 'docs', { genre: 'documentary' });
    for (const c of list) {
      expect(['portrait', 'investigation']).toContain(c.structure);
      expect(c.idea!.kind).toBe('subject');
      const d = DOCS[c.theme]![c.idea!.idea]!;
      const text = read(c);
      expect([d.topic, d.question, d.material].filter((x) => text.toLowerCase().includes(x.toLowerCase())).length, text).toBeGreaterThan(0);
      expect(text).not.toMatch(/has to|it falls to/);
      const narrator = c.characters.find((x) => x.archetype === 'narrator')!;
      // The voice is not the subject, and does not give the film its name.
      expect(narrator.who).toBeUndefined();
      expect(c.title).not.toContain(narrator.name);
      if (c.structure === 'portrait') expect(text).toContain(c.characters.find((x) => x.archetype === 'subject')!.name);
      for (const x of c.characters) expect(STRUCTURES[c.structure]!.roles.some(([a]) => a === x.archetype)).toBe(true);
    }
  });
  it('gives people an age and a he or she that agree with what was said about them', () => {
    for (const c of sample(600, 'ages').list) {
      if (c.genre === 'documentary') continue;
      const lead = c.characters.find((x) => x.who && ['protagonist', 'antihero'].includes(x.archetype))!;
      if (/^(A|An|The) retired|widower/.test(lead.who!)) expect((lead.ageMin + lead.ageMax) / 2, lead.who).toBeGreaterThan(48);
      if (/teenager/.test(lead.who!)) expect(lead.ageMin, lead.who).toBeLessThan(24);
      const i = STORIES[c.theme]!.ideas[c.idea!.idea]!;
      const other = c.characters.find((x) => x.who === i.other!.note);
      if (other && i.other!.gender) expect(['any', i.other!.gender]).toContain(other.gender);
    }
  });
  it('is the same story for the same seed, and a different one for the next', () => {
    const told = (seed: string) => sample(60, seed).list.map((c) => `${c.title}: ${read(c)}`);
    expect(told('same')).toEqual(told('same'));
    const many = sample(1200, 'many').list;
    expect(new Set(many.map(read)).size / many.length).toBeGreaterThan(0.99);
    expect(new Set(many.map((c) => c.title)).size).toBe(many.length);
  });
});

describe('words that belong to somebody', () => {
  it('takes what was made up about people off them once the player writes the premise, and never changes the player’s words', () => {
    const s = world('own', 0);
    let c = cmd.draftConcept(s, { genre: 'drama', theme: 'family' });
    expect(c.characters.some((x) => x.who)).toBe(true);
    c = cmd.editDraft(s, c, { synopsis: 'Two sisters and a boat.' });
    expect(c.characters.some((x) => x.who)).toBe(false);
    for (const f of [() => cmd.retitleDraft(s, c), () => cmd.renameDraft(s, c), () => cmd.redraftConcept(s, c), () => cmd.editDraft(s, c, { theme: 'crime' })]) { c = f(); expect(c.synopsis).toBe('Two sisters and a boat.'); expect(c.characters.some((x) => x.who)).toBe(false); }
  });
  it('tells a new premise about the same people, and says who they are now', () => {
    const s = world('again', 0);
    const f = must(cmd.createProject(s, cmd.draftConcept(s, { genre: 'thriller', theme: 'crime' }))) as Film;
    const was = { title: f.title, people: f.characters.map((c) => [c.id, c.name]), who: f.characters[0]!.who, budget: { ...f.budget } };
    must(cmd.rewritePremise(s, f.id));
    expect([f.title, f.characters.map((c) => [c.id, c.name]), f.budget]).toEqual([was.title, was.people, was.budget]);
    expect(f.characters[0]!.who).toBeTruthy();
    expect(f.characters[0]!.who).not.toBe(was.who);
    must(cmd.editProject(s, f.id, { synopsis: 'Mine now.' }));
    expect(f.characters.some((c) => c.who)).toBe(false);
    expect(JSON.parse(JSON.stringify(f))).toEqual(f);
  });
  it('makes a remake of the film it was made from, with parts of its own', () => {
    const s = world('remake', 0);
    const old = lab(s, { prefs: { genre: 'drama', theme: 'family' }, marketing: 1e6, week: s.week });
    Object.assign(old, { stage: 'library', franchiseId: null });
    old.release!.week = s.week - 52 * 8;
    old.reception = { ...(old.reception ?? {}), audience: 8 } as Film['reception'];
    for (const f of Object.values(s.films)) if (f !== old && f.stage === 'library') f.franchiseId = -1;
    const p = makeProperty(s, rngFor(s, 'offers'), { kind: 'remake' });
    expect(p.sourceFilmId).toBe(old.id);
    expect(synopsisText(p.synopsis, p.characters!)).toBe(read(old));
    expect(p.characters!.map((c) => c.name)).toEqual(old.characters.map((c) => c.name));
    expect(p.characters!.some((c) => old.characters.some((x) => x.id === c.id) || c.actorId !== null)).toBe(false);
  });
  it('lets later chapters carry on from who somebody already is', () => {
    const s = world('series');
    const fr = Object.values(s.franchises).find((x) => x.characters.length > 1 && x.genre !== 'documentary')!;
    fr.characters.forEach((c, i) => { c.who = i ? 'The old partner' : 'A lighthouse keeper'; c.status = 'alive'; });
    const rng = rngFor(s, 'names');
    for (const mode of Object.keys(MODE_LABEL) as FranchiseMode[]) for (let i = 0; i < 6; i++) {
      const c = franchiseConcept(s, rng, fr, mode);
      expect(read(c), mode).not.toMatch(/[{}]|undefined|someone new/);
      const back = c.characters.filter((x) => x.originId !== null);
      if (!['reboot', 'standalone'].includes(mode)) for (const x of back.filter((y) => fr.characters.some((z) => z.id === y.originId))) {
        expect(['A lighthouse keeper', 'The old partner']).toContain(x.who);
        // Nobody the audience knows is introduced with a new past.
        expect(read(c)).not.toMatch(new RegExp(`${x.name}, (a|an|the) `));
      }
    }
  });
});
