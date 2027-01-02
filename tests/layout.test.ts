import { describe, expect, it } from 'vitest';
import type { Message } from '../src/engine/insight/inbox';
import { player } from '../src/engine/core';
import { ask } from '../src/engine/systems/production';
import type { DecisionKind, Film } from '../src/engine/types';
import { deskRows } from '../src/ui/deskRows';
import { dateShort } from '../src/ui/format';
import { lab, world } from './helpers';

const note = (o: Partial<Message>): Message => ({ key: 'k', week: 0, level: 'important', text: 'Something', filmId: null, talentId: null, to: null, decisionId: null, by: null, end: null, news: null, ...o });

describe('the desk', () => {
  const setup = () => {
    const s = world('lab1');
    player(s).cash = 60e6;
    const films = [1, 2, 3].map((i) => lab(s, { marketing: 0, week: s.week + 40, quality: 60, critics: 60, prefs: { title: `Film ${i}`, genre: 'drama', theme: 'family', scope: 'contained' } }));
    const question = (f: Film, kind: DecisionKind, level: Message['level'] = 'important') => {
      const d = ask(s, { kind, film: f, title: f.title, body: 'Body', options: [{ id: 'yes', label: 'Yes', detail: '' }, { id: 'no', label: 'No', detail: '' }], fallback: 'no', weeks: 4 });
      return note({ key: `d:${d.id}`, decisionId: d.id, filmId: f.id, text: f.title, level });
    };
    return { s, films, question };
  };
  it('puts alike questions on one row, where the first of them stood, and loses none', () => {
    const { s, films, question } = setup();
    const list = [note({ key: 'a' }), question(films[0]!, 'awardpush'), note({ key: 'b' }), question(films[1]!, 'awardpush'), question(films[2]!, 'awardpush')];
    const rows = deskRows(s, list);
    expect(rows.map((r) => r.text)).toEqual(['Something', '3 films are up for awards', 'Something']);
    expect(rows.flatMap((r) => r.list)).toHaveLength(list.length);
  });
  it('keeps one alone as it was, and never joins questions that stop time or are not alike', () => {
    const { s, films, question } = setup();
    expect(deskRows(s, [question(films[0]!, 'awardpush')])[0]!.text).toBe('Film 1');
    expect(deskRows(s, films.map((f) => question(f, 'awardpush', 'action')))).toHaveLength(3);
    expect(deskRows(s, films.map((f) => question(f, 'overrun')))).toHaveLength(3);
  });
  it('joins scripts on offer and agreements that are ending, each with its own kind', () => {
    const { s } = setup();
    const script = (key: string) => note({ key, to: ['projects', 'incoming'] });
    const rows = deskRows(s, [script('m1'), note({ key: 'pact:1' }), script('m2'), note({ key: 'pact:2' })]);
    expect(rows.map((r) => r.text)).toEqual(['2 scripts and rights on offer', '2 agreements are ending']);
  });
});

it('a date outside this year always says its year', () => {
  const s = world('lab1');
  expect(dateShort(s, s.week)).not.toContain('Year');
  expect(dateShort(s, s.week + 70)).toContain('Year');
});
