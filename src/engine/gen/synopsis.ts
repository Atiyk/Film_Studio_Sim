import type { Genre } from '../config/genres';
import { DOCS, DREAD, IDEA_MOOD, type Idea, type Place, STORIES, type Subject } from '../config/stories';
import type { Archetype, RelationType, Tone } from '../config/story';
import type { Rng } from '../rng';
import type { Character, CharRelation, FranchiseMode } from '../types';

/** Which idea and place a story was built from. Titles and premises that share a seed belong together. */
export interface Seed { idea: number; place: number; /** Set when the number points at a documentary subject and not at a story. */ kind?: 'subject' }
/** The kind of idea a film cannot use. Genre settles it first, and tone settles it for the genres that go either way. */
const clash = (genre: Genre, tone?: Tone): 'L' | 'G' | null => {
  if (genre === 'comedy' || genre === 'musical') return 'G';
  if (genre === 'horror' || genre === 'thriller') return 'L';
  return tone === 'dark' || tone === 'suspenseful' ? 'L' : tone === 'feelgood' ? 'G' : null;
};
export const rollSeed = (rng: Rng, about: { genre: Genre; theme: string; tone?: Tone }, not?: Seed | null): Seed => {
  if (about.genre === 'documentary') {
    const n = DOCS[about.theme]!.length;
    return { idea: rng.pick(Array.from({ length: n }, (_, i) => i).filter((i) => not?.kind !== 'subject' || i !== not.idea)), place: 0, kind: 'subject' };
  }
  const kit = STORIES[about.theme]!;
  const no = clash(about.genre, about.tone);
  const free = kit.ideas.map((_, i) => i).filter((i) => not?.kind === 'subject' || i !== not?.idea);
  const dread = about.genre === 'horror' ? DREAD[about.theme] : undefined;
  const fits = free.filter((i) => (!dread || dread.includes(String(i))) && (no === null || IDEA_MOOD[about.theme]?.[i] !== no));
  // Only somewhere the story could really happen. A wedding does not take place on the night shift.
  return { idea: rng.pick(fits.length ? fits : free), place: rng.pick(kit.places.flatMap((p, i) => (p.open ? [i] : []))) };
};
export const subjectOf = (theme: string, seed: Seed): Subject => DOCS[theme]![seed.idea % DOCS[theme]!.length]!;
/** The story somebody came from, found again by who they were in it. */
export function seedOfWho(theme: string, genre: Genre, who: string): Seed | null {
  const same = (x: string) => cap(x.replaceAll("'", '\u2019')) === who;
  if (genre === 'documentary') { const i = DOCS[theme]!.findIndex((d) => same(d.who)); return i < 0 ? null : { idea: i, place: 0, kind: 'subject' }; }
  const i = STORIES[theme]!.ideas.findIndex((x) => same(x.who));
  return i < 0 ? null : { idea: i, place: STORIES[theme]!.places.findIndex((p) => p.open) };
}
export const ideaOf = (theme: string, seed: Seed): { idea: Idea; place: Place } => {
  const kit = STORIES[theme]!;
  return { idea: kit.ideas[seed.idea % kit.ideas.length]!, place: kit.places[seed.place % kit.places.length]! };
};

/** What is between the lead and somebody else, said so that it is clear who they are. Only for a tie the two of them really have. */
const TIES: Partial<Record<RelationType, string[]>> = {
  exPartner: ['It means asking {x} for help, years after they split up.', 'The one person who could help is {x}, who left for good reasons.'],
  romanticPartner: ['At home, {x} has started to ask questions.', 'If it goes wrong, {x} pays for it too.'],
  family: ['The family has sent {x} to put a stop to it.', '{x} has been waiting years for somebody in the family to try.'],
  bestFriends: ['The only friend who knows about it is {x}, who cannot keep a secret.', 'An old friend, {x}, comes along, and it may cost them the friendship.'],
  mentorship: ['Everything useful was learned from {x}, who says it cannot be done.'],
  rivalry: ['An old rival, {x}, is after the same thing.'],
  enmity: ['Standing in the way is {x}, who has no reason to be kind.', 'To stop it, {x} only has to wait.'],
  employment: ['{x} pays the wages, and wants a different ending.'],
  colleagues: ['A colleague, {x}, has noticed, and would rather it stayed quiet.'],
};
const TRIANGLE = ['{love} has promised to marry {rival}, and is having second thoughts.', '{rival} and {love} were happy before this.'];
type Mood = 'light' | 'heart' | 'chase' | 'dread' | 'strange';
const MOOD: Record<Genre, Mood> = { drama: 'heart', comedy: 'light', action: 'chase', scifi: 'strange', thriller: 'dread', horror: 'dread', musical: 'light', documentary: 'heart' };
/**
 * Later chapters of a series, about somebody the audience has already met. They carry on from who that person is, and never hand them a new job or a
 * new past, which is what an idea out of `stories.ts` would do.
 */
const CHAPTERS: Partial<Record<FranchiseMode, Record<Mood, string[]>>> = {
  sequel: {
    light: ['{A} has promised never to do it again. Then an invitation arrives, addressed to everybody who was there last time.', 'Everything {A} put right has come undone, and the people who caused it would like to help.', '{A} is getting used to a quiet life when somebody else starts taking the credit for the last time.'],
    heart: ['Years after everybody stopped asking, {A} is called back to finish what was left.', '{A} has built a life on how it ended. Somebody who was there remembers it another way.', 'The people {A} left behind need a favor, and it is the one that was refused last time.'],
    chase: ['{A} thought it was over. Somebody who got away has come back with more people and a longer memory.', 'The peace {A} paid for lasts until the night three old allies are taken at once.', '{A} is the only one who has beaten them before, and now they know how it was done.'],
    dread: ['{A} was believed in the end, and it changed nothing. It has started again somewhere else.', '{A} buried the evidence to protect somebody. Now it is arriving in the mail, one page at a time.', 'Everybody who survived the last time gets the same message. {A} is the last to open it.'],
    strange: ['What {A} closed has been opened from the other side.', '{A} is sent for when it begins again, exactly as before, with one detail changed.', 'The records say that {A} solved it. Somebody is rewriting the records.'],
  },
  finale: {
    light: ['{A} has one last chance to do it properly, and everybody who ever got in the way has asked to be there.', 'It is the last time, and {A} means it. Nobody has told the others.'],
    heart: ['{A} comes home to settle the last of it, with less time than anybody knows.', 'There is one conversation {A} has avoided since the beginning, and it cannot wait any longer.'],
    chase: ['Every enemy {A} ever made arrives at once, and there is nowhere left to go.', '{A} takes the fight back to the place where it began, and does not plan on coming home.'],
    dread: ['{A} finally learns why it began, and what it needs in order to end.', 'There is one name left, and {A} has known it from the start.'],
    strange: ['{A} is offered a way to end it for good, and shown what it will cost everybody else.', 'The last door opens, and it opens for {A} alone.'],
  },
  prequel: {
    light: ['Before anybody had heard of {A}, there was one summer, one very bad idea and nobody in charge.', 'How {A} got the job, the name and the reputation, all by mistake.'],
    heart: ['Before any of it began, {A} made one promise and meant to keep it.', '{A} is young, certain and about to be wrong about somebody.'],
    chase: ['Before the name meant anything, {A} was the one taking orders, and the orders were a lie.', 'The first job {A} was ever given was never meant to succeed.'],
    dread: ['Long before anybody believed it, {A} saw how it started and told one person.', 'It had to begin somewhere. {A} was there, and let it in.'],
    strange: ['{A} is the first to notice it, years before there is a word for it.', 'Before the accident there was an experiment, and {A} signed for it.'],
  },
  spinoff: {
    light: ['{A} has spent years cleaning up after the others. This time the mess belongs to {A}.', 'Left in charge for one weekend, {A} finds out why nobody else wanted the job.'],
    heart: ['Nobody ever asked what it cost {A}. This is what happened when the others went home.', '{A} leaves the others behind to settle something none of them knew about.'],
    chase: ['While everybody watched the larger fight, {A} was losing another one.', '{A} goes on alone, with nobody to call and an old score to settle.'],
    dread: ['{A} kept quiet about one thing. Somebody else was there, and will not.', 'The others got away. {A} went back.'],
    strange: ['{A} once went somewhere the others never knew about, and something followed.', '{A} is the only one who remembers the version where they failed.'],
  },
  crossover: (() => {
    const any = ['{A} and {X} have the same problem and two ways of solving it, and only one of them can be right.', 'When {A} and {X} turn up in the same place on the same night, each of them thinks the other is to blame.', 'Neither {A} nor {X} can finish it alone, and neither of them has ever asked for help.'];
    return { light: any, heart: any, chase: any, dread: any, strange: any };
  })(),
};
/** How somebody else from the earlier films comes into it, by what they already are to the lead. */
const RETURNS: Partial<Record<RelationType, string>> = {
  romanticInterest: '{x} was promised that it was over.', romanticPartner: '{x} was promised that it was over.', exPartner: '{x} would rather not be asked again.', family: '{x} was not supposed to find out.',
  bestFriends: '{x} is the first person called, and the last to agree.', friendship: '{x} is the first person called, and the last to agree.', alliance: '{x} is the first person called, and the last to agree.', teammates: '{x} is the first person called, and the last to agree.',
  enmity: '{x} has been waiting for this.', rivalry: '{x} got there first.', mentorship: '{x} always said that it would come back.', colleagues: '{x} kept the files.',
};

/**
 * Premises refer to characters by id, written {#12}, and are given names only when shown. Renaming or
 * replacing a character therefore can never leave an old name behind.
 */
export const mention = (id: number) => `{#${id}}`;
export const TOKENS = /\{#(\d+)\}/g;
type Named = Pick<Character, 'id' | 'name'>;
export const synopsisText = (text: string, cast: readonly Named[]): string => text.replace(TOKENS, (_, id: string) => cast.find((c) => c.id === Number(id))?.name ?? 'someone new').replace(/^someone new/, 'Someone new');
/** Turns names the player typed back into references. */
export function linkNames(text: string, cast: readonly Named[]): string {
  let out = text;
  for (const c of cast.slice().sort((a, b) => b.name.length - a.name.length)) {
    if (c.name.trim().length < 2) continue;
    const safe = c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${safe}(?![\\p{L}\\p{N}])`, 'gu'), mention(c.id));
  }
  return out;
}
/** Points references to people who have left the story at whoever took their place. */
export function relink(text: string, before: readonly Character[], after: readonly Character[]): string {
  const used = new Set([...text.matchAll(TOKENS)].map((m) => Number(m[1])).filter((id) => after.some((c) => c.id === id)));
  return text.replace(TOKENS, (all, raw: string) => {
    const id = Number(raw);
    if (after.some((c) => c.id === id)) return all;
    const old = before.find((c) => c.id === id);
    const free = after.filter((c) => !used.has(c.id));
    const next = free.find((c) => c.archetype === old?.archetype) ?? free.find((c) => c.importance === old?.importance) ?? free[0] ?? after[0];
    if (!next) return 'someone new';
    used.add(next.id);
    return mention(next.id);
  });
}

type Part = Pick<Character, 'id' | 'archetype' | 'importance'> & Partial<Pick<Character, 'originId' | 'gender'>>;
/** The person the story is about. */
export const leadOf = <T extends Part>(people: readonly T[]): T | undefined => people.find((c) => c.importance === 'lead' && ['protagonist', 'antihero', 'subject'].includes(c.archetype)) ?? people.find((c) => c.importance === 'lead') ?? people[0];

/** Who plays which person in the story the film came from. Nobody known from an earlier film is given a new past, and a story that has said he or she is held to it. */
export function castOf(people: readonly Part[], about: { genre: Genre; theme: string; seed: Seed }): { lead: Part | undefined; other: Part | undefined; who: Map<number, string> } {
  const lead = leadOf(people);
  const who = new Map<number, string>();
  const fresh = (c: Part | undefined): c is Part => !!c && (c.originId ?? null) === null;
  const suits = (c: Part, g: 'm' | 'f' | null) => g === null || c.gender === undefined || c.gender === 'any' || c.gender === g;
  if (about.genre === 'documentary') {
    const d = subjectOf(about.theme, about.seed);
    const one = (a: Archetype) => people.find((c) => c.archetype === a);
    for (const [a, text] of [['subject', d.who], ['expert', d.expert], ['interviewee', d.witness]] as const) { const c = one(a); if (fresh(c)) who.set(c.id, text); }
    return { lead, other: one('interviewee'), who };
  }
  const { idea } = ideaOf(about.theme, about.seed);
  if (fresh(lead)) who.set(lead.id, idea.who);
  const free = people.filter((c) => c.id !== lead?.id && c.importance !== 'minor' && fresh(c) && suits(c, idea.other?.gender ?? null));
  const other = idea.other?.as.map((a) => free.find((c) => c.archetype === a)).find((c) => !!c);
  if (other) who.set(other.id, idea.other!.note);
  return { lead, other, who };
}
/** The same people, each with who they are in the story written on them. `null` takes it off everybody it was generated for. */
export const inStory = <T extends Part & { who?: string | undefined }>(people: readonly T[], who: Map<number, string> | null): T[] => people.map((c) => {
  if ((c.originId ?? null) !== null) return c;
  const rest = { ...c };
  delete rest.who;
  const now = who?.get(c.id);
  return (now ? { ...rest, who: cap(now.replaceAll("'", '\u2019')) } : rest) as T;
});
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

/**
 * One premise, in a sentence or two: who it is about, what sets it off, what they have to do, and at most one thing that stands in the way. All of it comes from the same
 * seed as the title and the cast, and nobody is named who is not part of it. A documentary says what it looks at, what it asks and what it is made from.
 */
export function synopsis(rng: Rng, c: { genre: Genre; theme: string; structure: string; characters: readonly Part[]; relations?: readonly CharRelation[]; seed: Seed; mode?: FranchiseMode | null; title?: string }): string {
  const { lead, other } = castOf(c.characters, c);
  const A = lead ? mention(lead.id) : 'someone';
  const done = (...parts: string[]) => parts.filter(Boolean).join(' ').replaceAll("'", '\u2019');
  if (c.genre === 'documentary') return done(...record(rng, c, lead, A));
  // Who the lead already knows, and how. The person opposite them in this story is spoken of there and nowhere else.
  const ties = (c.relations ?? []).flatMap((r) => { const id = r.a === lead?.id ? r.b : r.b === lead?.id ? r.a : null; const x = c.characters.find((y) => y.id === id); return x ? [{ x, type: r.type }] : []; });
  const back = (c.characters.find((x) => x.id !== lead?.id && (x.originId ?? null) !== null));
  const chapter = (lead?.originId ?? null) !== null && c.mode ? CHAPTERS[c.mode]?.[MOOD[c.genre]].filter((x) => back || !x.includes('{X}')) : undefined;
  if (chapter?.length) {
    const open = rng.pick(chapter);
    const known = ties.filter((t) => (t.x.originId ?? null) !== null && RETURNS[t.type]);
    const more = known.length && !open.includes('{X}') && rng.chance(0.5) ? rng.pick(known) : null;
    return done(open.replaceAll('{A}', A).replaceAll('{X}', back ? mention(back.id) : ''), more ? RETURNS[more.type]!.replaceAll('{x}', mention(more.x.id)) : '');
  }
  const { idea } = ideaOf(c.theme, c.seed);
  const { who, event, want } = idea;
  const where = c.title ? STORIES[c.theme]!.places.find((p) => c.title!.toLowerCase().includes(p.name.replaceAll("'", '\u2019').toLowerCase())) : undefined;
  let open: string;
  if (where) {
    // A title that names a place promises that the film goes there.
    const at = cap(`${where.prep} ${where.name}`);
    // What sets it off comes first, unless it speaks of something the person in the story has to bring in.
    open = /\b(it|them|their|they)\b/.test(event) ? `${at}, it falls to ${A}, ${who}, to ${want} when ${event}.` : rng.pick([`${at}, ${event}. ${A}, ${who}, has to ${want}.`, `${at}, ${event}, and it falls to ${A}, ${who}, to ${want}.`]);
  } else {
    // An event that speaks of something by "the" or "its" has to follow the person it belongs to.
    const fresh = /^(a|an|two|three|every|somebody|someone|nobody) /.test(event) && !/\b(them|their|they)\b/.test(event);
    open = rng.pick([
      `When ${event}, ${A}, ${who}, has to ${want}.`, `When ${event}, ${A}, ${who}, has to ${want}.`, `When ${event}, it falls to ${A}, ${who}, to ${want}.`,
      ...(fresh ? [`${cap(event)}. Now ${A}, ${who}, has to ${want}.`, ...(/\b(is|are|have|has|can|will)\b/.test(event) ? [] : [`After ${event}, ${A}, ${who}, has to ${want}.`])] : []),
    ]);
  }
  const turn = other ? named(idea.turn, idea.other!.key, other.id) : idea.turn;
  const part = (a: Archetype) => c.characters.find((x) => x.archetype === a && x.id !== lead?.id);
  const [love, rival] = [part('love'), part('rival')];
  const people = [
    // Somebody who has passed the story on is still in it.
    ...(c.mode === 'generation' && back ? [`${mention(back.id)} was there the first time, and has never said all of it.`, `${mention(back.id)} has done this before, and is asked to watch somebody else do it.`] : []),
    ...ties.filter((t) => t.x.importance !== 'minor' && t.x.id !== other?.id).flatMap((t) => (TIES[t.type] ?? []).map((line) => line.replaceAll('{x}', mention(t.x.id)))),
    ...(c.structure === 'triangle' && love && rival ? TRIANGLE.map((line) => line.replace('{love}', mention(love.id)).replace('{rival}', mention(rival.id))) : []),
  ];
  const kind = rng.weighted(['turn', 'person', 'none'] as const, (k) => (k === 'person' ? (people.length ? 1.5 : 0) : k === 'turn' ? (turn === idea.turn ? 6 : 12) : 0.8));
  return done(open, kind === 'turn' ? turn : kind === 'person' ? rng.pick(people) : '');
}
/** Gives the person a turn speaks of the name of whoever plays them, where the sentence has room for it. */
function named(turn: string, key: string, id: number): string {
  const safe = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return turn.replace(new RegExp(`\\b([Tt]he ${safe})(?=([.,]| (?!(?:who|it|dead|in|sent)\\b)))`), (_, x: string, next: string) => `${x}, ${mention(id)}${next === ' ' ? ',' : ''}`);
}
/** A documentary in two sentences: the facts first. */
function record(rng: Rng, c: { theme: string; structure: string; characters: readonly Part[]; seed: Seed; mode?: FranchiseMode | null }, lead: Part | undefined, A: string): string[] {
  const d = subjectOf(c.theme, c.seed);
  const Topic = cap(d.topic);
  const say = (a: Archetype, lines: (x: string) => string[]) => { const p = c.characters.find((x) => x.archetype === a); return p && (p.originId ?? null) === null ? lines(mention(p.id)) : []; };
  const source = [`It draws on ${d.material}.`, `It is made from ${d.material}.`];
  if (lead?.archetype === 'subject') {
    if ((lead.originId ?? null) !== null) return [`The cameras go back to ${A} to see what has changed since the first film.`, `This time the subject is ${d.topic}.`];
    return [
      rng.pick([`A portrait of ${A}, ${d.who}, and of ${d.topic}.`, `${A}, ${d.who}, tells the story of ${d.topic}.`, `${A} is ${d.who}. The film follows ${d.topic}.`]),
      rng.pick([`It asks ${d.question}.`, `It asks ${d.question}.`, ...source, ...say('interviewee', (x) => [`${x}, ${d.witness}, remembers it differently.`, `${x}, ${d.witness}, speaks about it for the first time.`])]),
    ];
  }
  return [
    rng.pick([`An investigation into ${d.topic}, and ${d.question}.`, `${Topic}, told by the people who were there.`, `Using ${d.material}, the film looks again at ${d.topic}.`]),
    rng.pick([`Narrated by ${A}, it asks ${d.question}.`, ...say('expert', (x) => [`${x}, ${d.expert}, goes back over the evidence.`, `${x}, ${d.expert}, sets out what is known and what is not.`]), ...say('interviewee', (x) => [`${x}, ${d.witness}, speaks about it for the first time.`])]),
  ];
}
