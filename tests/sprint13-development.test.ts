import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { ADAPT } from '../src/engine/config/revisions';
import { GENRES } from '../src/engine/config/genres';
import { filmCost, player, rngFor } from '../src/engine/core';
import { advanceWeek } from '../src/engine/game';
import { TOKENS } from '../src/engine/gen/synopsis';
import { attention } from '../src/engine/insight/inbox';
import { asAdapted, roughCost, scaleWord, sizeNote } from '../src/engine/insight/scale';
import { budgetTotal, suggestedTotal } from '../src/engine/systems/budget';
import { stepBidding } from '../src/engine/systems/bidding';
import { pitch, whyHere } from '../src/engine/systems/pitches';
import { asWritten, makeProperty, offerProperty, sized, usualSize } from '../src/engine/systems/properties';
import type { Film, GameState, PropertyOffer } from '../src/engine/types';
import { decode, encode } from '../src/persistence/codec';
import { checkInvariants } from '../src/sim/invariants';
import { lab, must, play, world } from './helpers';

const offer = (s: GameState, want: Parameters<typeof makeProperty>[2] = { kind: 'screenplay' }): PropertyOffer => { const rng = rngFor(s, 'offers'); return offerProperty(s, rng, makeProperty(s, rng, want)); };
const owned = (s: GameState, want?: Parameters<typeof makeProperty>[2]): Film => { player(s).cash = 50e6; return must(cmd.buyProperty(s, offer(s, want).id)) as Film; };
const week = (s: GameState) => { s.decisions = []; advanceWeek(s); };

describe('a script for sale', () => {
  it('says roughly what the film would cost, apart from what the rights cost', () => {
    const s = world('scripts', 0);
    for (const scope of ['contained', 'moderate', 'epic'] as const) {
      const o = offer(s, { scope, kind: 'screenplay' });
      const f = asWritten(s.properties[o.propertyId]!);
      const [low, high] = roughCost(f);
      expect(low).toBeLessThan(suggestedTotal(f));
      expect(high).toBeGreaterThan(suggestedTotal(f));
      expect(high / low).toBeGreaterThan(1.5);
      expect(scaleWord(f)).toMatch(/^[A-Z]/);
    }
  });
  it('can be bought by a studio that could never pay to make it, and waits without asking', () => {
    const s = world('scripts', 0);
    const o = offer(s, { scope: 'epic', genre: 'scifi', kind: 'screenplay' });
    player(s).cash = o.ask + 500_000;
    expect(sizeNote(s, asWritten(s.properties[o.propertyId]!))).toMatch(/larger production/);
    const f = must(cmd.buyProperty(s, o.id)) as Film;
    const spent = filmCost(f);
    must(cmd.holdProject(s, f.id));
    for (let i = 0; i < 6; i++) { week(s); expect(attention(s).filter((m) => m.filmId === f.id)).toEqual([]); }
    expect([f.stage, filmCost(f)]).toEqual(['held', spent]);
    must(cmd.resumeProject(s, f.id));
    expect(f.stage).toBe('packaging');
  });
  it('reaches studios of its own size more often, and never only those', () => {
    const s = world('scripts', 0);
    const me = player(s);
    const small = usualSize(s, me);
    // A bank account is private. A name is not.
    me.cash = 400e6;
    expect(usualSize(s, me)).toBe(small);
    Object.assign(me, { prestige: 55, commercial: 80 });
    expect(usualSize(s, me)).toBeGreaterThan(small * 10);
    expect(sized(2e6, 2e6)).toBeGreaterThan(sized(60e6, 2e6) * 3);
    expect(sized(200e6, 1e6)).toBeGreaterThan(0.1);
  });
});

describe('adapting a script', () => {
  const adapt = (s: GameState, f: Film, id: (typeof ADAPT)[number]) => { must(cmd.commissionRevision(s, f.id, id)); for (let i = 0; i < 20 && f.stage === 'writing'; i++) week(s); expect(f.stage).toBe('packaging'); };
  it('changes what it takes to make, costs money and weeks, and keeps the rights and the people signed', async () => {
    let s = world('adapt', 0);
    let f = owned(s, { scope: 'moderate', genre: 'action', kind: 'screenplay' });
    const [need, rights, budget] = [suggestedTotal(f), f.costs.rights, budgetTotal(f)];
    const [cash, at] = [player(s).cash, s.week];
    const shown = suggestedTotal(asAdapted(f, { staged: 0.8 }));
    adapt(s, f, 'places');
    expect(suggestedTotal(f)).toBe(shown);
    expect(shown).toBeLessThan(need * 0.85);
    expect([f.costs.rights, budgetTotal(f)]).toEqual([rights, budget]);
    expect(player(s).cash).toBeLessThan(cash);
    expect(s.week).toBeGreaterThan(at + 1);
    expect(cmd.revisionBlock(f, 'places')).toMatch(/already/);
    adapt(s, f, 'smaller');
    expect(f.scope).toBe('contained');
    expect(f.script.log.map((x) => x.focus)).toEqual(['places', 'smaller']);
    s = await decode(await encode(s));
    f = s.films[f.id]!;
    expect(f.staged).toBe(0.8);
    f.directorId = Object.values(s.talent).find((t) => t.kind === 'director')!.id;
    expect(cmd.commissionRevision(s, f.id, 'bigger')).toMatchObject({ ok: false, error: expect.stringMatching(/signed/) });
  });
  it('suits a quiet story better than a spectacle', () => {
    const gain = (genre: 'drama' | 'scifi') => { let d = 0; for (let i = 0; i < 12; i++) { const s = world(`adapt${i}`, 0); const f = owned(s, { scope: genre === 'drama' ? 'moderate' : 'epic', genre, kind: 'screenplay' }); const q = f.script.quality; adapt(s, f, 'people'); d += f.script.quality - q; } return d / 12; };
    expect(gain('drama')).toBeGreaterThan(gain('scifi'));
  });
});

describe('scrapping a project', () => {
  it('ends it for good, keeps what it cost on record and leaves nothing asking', () => {
    const s = world('scrap', 0);
    const f = owned(s);
    const other = owned(s);
    const spent = filmCost(f);
    const book = s.ledger.filter((e) => e.filmId === f.id).length;
    must(cmd.holdProject(s, f.id));
    must(cmd.abandon(s, f.id));
    expect([f.stage, filmCost(f), s.ledger.filter((e) => e.filmId === f.id).length]).toEqual(['abandoned', spent, book]);
    expect(cmd.resumeProject(s, f.id)).toMatchObject({ ok: false });
    expect(s.decisions.some((d) => d.filmId === f.id)).toBe(false);
    week(s);
    expect([f.stage, other.stage]).toEqual(['abandoned', 'packaging']);
    expect(checkInvariants(s)).toEqual([]);
  });
  it('is not for a finished film', () => {
    const s = world('scrap', 0);
    const f = lab(s, { marketing: 1e6, week: s.week + 8 });
    expect(cmd.abandon(s, f.id)).toMatchObject({ ok: false });
    play(s, f);
    expect(cmd.abandon(s, f.id)).toMatchObject({ ok: false });
  });
});

describe('people who bring their own projects', () => {
  it('come from the record, and nothing is signed for them', async () => {
    let s = world('pitch', 0);
    const t = Object.values(s.talent).find((x) => x.kind === 'director' && x.retired === null && !x.bookings.length)!;
    const f = lab(s, { marketing: 4e6, week: s.week + 4, quality: 76 });
    f.directorId = t.id;
    t.films.push(f.id);
    play(s, f);
    const o = pitch(s, t);
    const p = s.properties[o.propertyId]!;
    expect(whyHere(s, t, p.genre)).toMatchObject({ kind: 'together', film: { id: f.id } });
    expect(p.attached).toMatchObject([{ talentId: t.id, role: 'director' }]);
    expect(p.attached[0]!.status).not.toBe('signed');
    s = await decode(await encode(s));
    player(s).cash = 80e6;
    const made = must(cmd.buyProperty(s, o.id)) as Film;
    expect([made.directorId, made.attached[0]!.talentId]).toEqual([null, t.id]);
    expect(cmd.buyProperty(s, o.id)).toMatchObject({ ok: false });
    expect(checkInvariants(s)).toEqual([]);
  });
  it('a writer brings a finished script of their own', () => {
    const s = world('pitch', 0);
    const t = Object.values(s.talent).find((x) => x.kind === 'writer' && x.retired === null)!;
    const o = pitch(s, t);
    player(s).cash = 80e6;
    const f = must(cmd.buyProperty(s, o.id)) as Film;
    expect([f.stage, f.script.writerId]).toEqual(['packaging', t.id]);
  });
});

describe('another studio after the same script', () => {
  it('owns it once it has paid, and the player can no longer have it', () => {
    const s = world('rival', 0);
    const o = offer(s);
    const st = Object.values(s.studios).filter((x) => x.ai).sort((a, b) => b.cash - a.cash)[0]!;
    o.rival = { studioId: st.id, price: o.ask, by: s.week };
    const cash = st.cash;
    stepBidding(s);
    expect([s.properties[o.propertyId]?.ownerId ?? st.id, o.status]).toEqual([st.id, 'withdrawn']);
    expect(st.cash).toBeLessThan(cash);
    expect(cmd.buyProperty(s, o.id)).toMatchObject({ ok: false });
  });
});

describe('words made up for a story', () => {
  const draft = (s: GameState, i = 0) => cmd.draftConcept(s, { genre: GENRES[i % GENRES.length]! });
  it('name only people who are in it, in every genre', () => {
    const s = world('words', 0);
    for (let i = 0; i < 160; i++) {
      const c = draft(s, i);
      for (const m of c.synopsis.matchAll(TOKENS)) expect(c.characters.some((x) => x.id === Number(m[1]))).toBe(true);
      expect(c.synopsis).not.toMatch(/undefined|\{[a-z]/);
      const love = c.characters.find((x) => x.archetype === 'love');
      const tie = c.relations.find((r) => love && (r.a === love.id || r.b === love.id));
      if (tie?.type === 'romanticPartner' || tie?.type === 'exPartner') expect(c.synopsis).not.toMatch(/Falling for/);
    }
  });
  it('change one at a time, and can be put back', () => {
    const s = world('words', 0);
    const f = must(cmd.createProject(s, draft(s)));
    const was = cmd.wordsOf(f);
    const kept = () => [f.genre, f.theme, f.scope, budgetTotal(f), f.characters.map((c) => [c.id, c.archetype, c.importance, c.ageMin]), f.relations];
    const shape = JSON.stringify(kept());
    must(cmd.newFilmTitle(s, f.id));
    expect([f.title === was.title, f.synopsis]).toEqual([false, was.synopsis]);
    const title = f.title;
    must(cmd.rewritePremise(s, f.id));
    expect([f.title, f.synopsis === was.synopsis]).toEqual([title, false]);
    const told = f.synopsis;
    must(cmd.renameCharacters(s, f.id));
    expect(f.synopsis).toBe(told);
    expect(f.characters.map((c) => c.name)).not.toEqual(was.characters.map((c) => c.name));
    expect(JSON.stringify(kept())).toBe(shape);
    for (const r of f.relations.filter((x) => x.type === 'family')) { const last = [r.a, r.b].map((id) => f.characters.find((c) => c.id === id)!.name.split(' ').at(-1)); expect(last[0]).toBe(last[1]); }
    must(cmd.restoreWords(s, f.id, was));
    expect(cmd.wordsOf(f)).toEqual(was);
  });
  it('leave anybody already cast alone', () => {
    const s = world('words', 0);
    const f = must(cmd.createProject(s, draft(s)));
    f.characters[0]!.actorId = Object.values(s.talent).find((t) => t.kind === 'actor')!.id;
    const name = f.characters[0]!.name;
    must(cmd.renameCharacters(s, f.id));
    expect(f.characters[0]!.name).toBe(name);
  });
});
