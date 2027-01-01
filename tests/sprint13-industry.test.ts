import { describe, expect, it } from 'vitest';
import * as cmd from '../src/engine/commands';
import { GENRES } from '../src/engine/config/genres';
import { line } from '../src/engine/config/lines';
import { news, player } from '../src/engine/core';
import { frontPage, followedIn, followingNews } from '../src/engine/insight/frontpage';
import { pieces } from '../src/engine/insight/paper';
import { isMajor, MEASURE_IDS, MEASURES, placeOf, places, strengths } from '../src/engine/insight/standing';
import { stories } from '../src/engine/insight/stories';
import type { Film, GameState } from '../src/engine/types';
import { copy, must, run, world } from './helpers';

const later = (() => { let s: GameState | null = null; return () => { if (!s) { s = world('paper', 2); run(s, 60); } return copy(s); }; })();
const out = (s: GameState) => Object.values(s.films).filter((f) => f.release && ['released', 'library'].includes(f.stage) && f.studioId !== s.playerId);

describe('the trade paper', () => {
  it('tells one story about one film in one week, and keeps every line', () => {
    const s = later();
    const all = stories(s, s.news);
    const told = all.flatMap((x) => [...(x.head ? [x.head] : []), ...x.rest]);
    expect(told.length).toBe(s.news.length);
    expect(new Set(told).size).toBe(s.news.length);
    expect(new Set(all.map((x) => x.key)).size).toBe(all.length);
    for (let i = 1; i < all.length; i++) expect(all[i]!.week).toBeLessThanOrEqual(all[i - 1]!.week);
  });
  it('groups a run with its next week, and never an award, a record or a contract with it', () => {
    const s = later();
    const f = out(s)[0]!;
    s.news = [];
    news(s, { kind: 'hit', text: 'Opens strongly.', filmId: f.id, studioId: f.studioId, weight: 3 });
    news(s, { kind: 'record', text: 'Takes a record.', filmId: f.id, studioId: f.studioId, weight: 1 });
    s.week++;
    news(s, { kind: 'hit', text: 'Holds well.', filmId: f.id, studioId: f.studioId, weight: 2 });
    s.week++;
    news(s, { kind: 'award', text: 'Wins.', filmId: f.id, studioId: f.studioId, weight: 3 });
    // The same studio is not the same story.
    news(s, { kind: 'studio', text: 'Something else.', studioId: f.studioId, weight: 1 });
    expect(stories(s, s.news).map((x) => [x.head!.text, ...x.rest.map((r) => r.text)])).toEqual([['Something else.'], ['Wins.'], ['Holds well.'], ['Opens strongly.', 'Takes a record.']]);
    s.news = s.news.filter((n) => n.kind !== 'record');
    expect(stories(s, s.news).at(-1)).toMatchObject({ head: { text: 'Opens strongly.' }, rest: [{ text: 'Holds well.' }] });
  });
  it('leads with something that matters, and lets a quiet week be quiet', () => {
    const s = later();
    const page = frontPage(s);
    const kinds = [page.lead, ...page.seconds].flatMap((n) => (n ? [n] : []));
    for (const n of kinds) expect(n.weight).toBeGreaterThanOrEqual(2);
    for (const k of new Set(kinds.map((n) => n.kind))) expect(page.seconds.filter((n) => n.kind === k).length).toBeLessThanOrEqual(2);
    s.news = s.news.slice(-3).map((n) => ({ ...n, weight: 1 }));
    expect(frontPage(s).lead).toBeNull();
  });
  it('does not use the same sentence twice in a row when there is another', () => {
    const s = later();
    const f = out(s)[0]!;
    s.news = [];
    const first = line(s, 'hold', f.id, { film: 'One', n: 4, pct: 5, money: '$1M' });
    news(s, { kind: 'hit', text: first, filmId: f.id, weight: 1 });
    const next = line(s, 'hold', f.id, { film: 'Two', n: 4, pct: 5, money: '$1M' });
    expect(next.replace('Two', 'One')).not.toBe(first);
  });
  it('prints features only from public facts, and reading them changes nothing', () => {
    const s = later();
    const seen = new Set<string>();
    for (let w = 0; w < 16; w++) {
      const before = JSON.stringify(s);
      for (const p of pieces(s)) {
        seen.add(p.id);
        expect(p.lines.length).toBeGreaterThan(0);
        for (const x of p.lines) { expect(x.text).not.toMatch(/undefined|null|NaN|\$0\b|\{|\.\./); if (x.film && x.film.studioId !== s.playerId) expect(x.film.release !== null || x.film.digitalOnly || x.film.stage !== 'writing').toBe(true); }
      }
      expect(JSON.stringify(s)).toBe(before);
      run(s, 1);
    }
    expect([...seen].some((x) => ['person', 'studio', 'supply'].includes(x))).toBe(true);
  });
  it('follows films and genres as well as names', () => {
    const s = later();
    const f = out(s)[0]!;
    must(cmd.toggleFollow(s, 'film', f.id));
    must(cmd.toggleFollow(s, 'genre', GENRES.indexOf(f.genre)));
    expect(cmd.toggleFollow(s, 'genre', 99).ok).toBe(false);
    news(s, { kind: 'hit', text: 'Small news.', filmId: f.id, weight: 1 });
    expect(followedIn(s, s.news.at(-1)!)).toEqual([f.title]);
    news(s, { kind: 'hit', text: 'Big news.', filmId: f.id, weight: 3 });
    expect(followedIn(s, s.news.at(-1)!)).toHaveLength(2);
    expect(followingNews(s).length).toBeGreaterThanOrEqual(2);
    const hidden = Object.values(s.films).find((x) => x.studioId !== s.playerId && x.stage === 'writing');
    if (hidden) expect(cmd.toggleFollow(s, 'film', hidden.id).ok).toBe(false);
  });
});

describe('where studios stand', () => {
  it('ranks by things anybody could count, over the years it says', () => {
    const s = later();
    for (const measure of MEASURE_IDS) {
      const rows = places(s, { measure, genre: null, span: 3, small: false });
      for (let i = 1; i < rows.length; i++) { expect(rows[i]!.value).toBeLessThanOrEqual(rows[i - 1]!.value); expect(rows[i]!.place).toBeGreaterThanOrEqual(rows[i - 1]!.place); }
      for (const r of rows) expect(r.films).toBeGreaterThanOrEqual(['awards', 'gross', 'series'].includes(measure) ? 1 : MEASURES[measure].least);
    }
    const all = places(s, { measure: 'gross', genre: null, span: 0, small: false });
    const year = places(s, { measure: 'gross', genre: null, span: 1, small: false });
    for (const r of year) expect(r.value).toBeLessThanOrEqual(all.find((x) => x.st === r.st)!.value);
    expect(places(s, { measure: 'gross', genre: null, span: 3, small: true }).some((x) => isMajor(s, x.st))).toBe(false);
  });
  it('never reads what a company has in the bank', () => {
    const s = later();
    const q = MEASURE_IDS.map((measure) => ({ measure, genre: null, span: 3 as const, small: false }));
    const read = () => JSON.stringify([q.map((x) => places(s, x).map((r) => [r.st.id, r.show])), Object.values(s.studios).map((st) => strengths(s, st))]);
    const before = read();
    for (const st of Object.values(s.studios)) st.cash = st.cash * 7 + 1e9;
    expect(read()).toBe(before);
  });
  it('can call a small studio the best at something without calling it the biggest', () => {
    const s = later();
    const small = Object.values(s.studios).filter((x) => !isMajor(s, x) && !x.isPlayer);
    const st = small.find((x) => out(s).filter((f) => f.studioId === x.id).length >= 3)!;
    for (const f of out(s)) if (f.studioId === st.id) { f.reception!.audience = 9.5; f.reception!.votes = 5000; f.release!.week = Math.max(f.release!.week, s.week - 150); }
    expect(strengths(s, st)[0]).toMatchObject({ place: 1, pin: { measure: 'audience' } });
    expect(placeOf(s, { measure: 'gross', genre: null, span: 3, small: false }, st.id).at!.place).toBeGreaterThan(1);
  });
  it('tracks a table for whoever wants to, and nothing in the game notices', () => {
    const a = later();
    const b = copy(a);
    const q = { measure: 'audience' as const, genre: 'comedy' as const, span: 3 as const, small: true };
    must(cmd.togglePin(a, q));
    expect(a.pins).toEqual([{ ...q, week: a.week, from: null }]);
    run(a, 6);
    run(b, 6);
    const { pins, ...rest } = a;
    expect(pins).toHaveLength(1);
    expect(rest).toEqual(b);
    must(cmd.togglePin(a, q));
    expect(a.pins).toEqual([]);
    for (const measure of MEASURE_IDS) must(cmd.togglePin(a, { ...q, measure }));
    expect(cmd.togglePin(a, { ...q, genre: null }).ok).toBe(false);
    expect(cmd.togglePin(a, { ...q, span: 9 as never }).ok).toBe(false);
  });
});
it('a film in the paper is real', () => { const s = later(); for (const n of s.news) if (n.filmId !== undefined) expect((s.films[n.filmId] as Film | undefined)?.title).toBeTruthy(); expect(player(s).isPlayer).toBe(true); });
