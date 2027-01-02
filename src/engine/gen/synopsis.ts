import type { Genre } from '../config/genres';
import { IDEA_MOOD, type Idea, type Place, STORIES } from '../config/stories';
import type { Archetype, RelationType, Tone } from '../config/story';
import type { Rng } from '../rng';
import type { Character, CharRelation } from '../types';

/** Which idea and place a story was built from. Titles and premises that share a seed belong together. */
export interface Seed { idea: number; place: number }
/** The kind of idea a film cannot use. Genre settles it first, and tone settles it for the genres that go either way. */
const clash = (genre: Genre, tone?: Tone): 'L' | 'G' | null => {
  if (genre === 'comedy' || genre === 'musical') return 'G';
  if (genre === 'horror' || genre === 'thriller') return 'L';
  return tone === 'dark' || tone === 'suspenseful' ? 'L' : tone === 'feelgood' ? 'G' : null;
};
export const rollSeed = (rng: Rng, about: { genre: Genre; theme: string; tone?: Tone }, not?: Seed | null): Seed => {
  const kit = STORIES[about.theme]!;
  const no = clash(about.genre, about.tone);
  const free = kit.ideas.map((_, i) => i).filter((i) => i !== not?.idea);
  const fits = free.filter((i) => no === null || IDEA_MOOD[about.theme]?.[i] !== no);
  return { idea: rng.pick(fits.length ? fits : free), place: rng.int(0, kit.places.length - 1) };
};
export const ideaOf = (theme: string, seed: Seed): { idea: Idea; place: Place } => {
  const kit = STORIES[theme]!;
  return { idea: kit.ideas[seed.idea % kit.ideas.length]!, place: kit.places[seed.place % kit.places.length]! };
};

/** How a genre leans on a story when nobody else in it is spoken of. None of them adds a thing or a person the idea did not have. */
const STAKES: Record<Genre, string[]> = {
  drama: ['It means facing a decision put off for years.', 'Doing it properly will cost more than failing would.', 'Not everybody at home wants it to end well.'],
  comedy: ['It starts with one small lie, and gets worse every time somebody is honest.', 'The plan is a good one, and lasts about an hour.', 'Everybody wants to help, which is the problem.'],
  action: ['There is one chance at it, and the other side knows that too.', 'The only way out is through the people in the way.', 'By nightfall both the police and the people who did this are looking in the same place.'],
  scifi: ['Every attempt to put it right changes something else.', 'The more they learn, the less it looks like an accident.', 'The answer is simple, and nobody who has found it has come back to say so.'],
  thriller: ['Somebody has been one step ahead from the start.', 'Each thing that turns out to be true makes the next one worse.', 'The only way to prove it is to let it happen again.'],
  horror: ['It gets closer every night, and it has started to learn their names.', 'The people who live nearby know what it is, and have stopped answering the door.', 'Whatever it is, it has been waiting for somebody to try.'],
  musical: ['What nobody will say out loud, they sing.', 'It all leads to one last number, and nobody has agreed on the words.', 'Every argument turns into a duet.'],
  documentary: ['Filmed over three years.', 'With footage that has never been shown before.', 'The people who were there do not agree on what happened.', 'Several of them are speaking about it for the first time.'],
};
/**
 * What somebody else in the story wants, by the kind of film it is. A line is used only when that part is in the film, it speaks only of the lead's own aim,
 * and it never brings in a prop, a place or a deadline of its own, so it is true of any idea.
 */
type Lines = Partial<Record<Archetype, string[]>>;
const ENGINES: Record<'light' | 'heart' | 'chase' | 'dread' | 'strange', Lines> = {
  light: {
    love: ['Falling for {x} on the way was no part of the plan.', '{x} finds the whole thing charming, and has not been told what it is.'],
    rival: ['{x} is doing exactly the same thing, with a better haircut and a budget.', '{x} would like to help, which is the first sign of trouble.'],
    antagonist: ['{x} has the keys, the lawyers and no sense of humor.', 'The one person who could ruin it is {x}, who has just asked for a tour.'],
    coprotagonist: ['{x} has a better idea, and has already started on it.', 'It would be easier without {x}, and not nearly as much fun.'],
    bestfriend: ['{x} thinks it is a terrible idea and has already packed.', '{x} can keep a secret for about a day.'],
    family: ['{x} has found out, and has told everybody except the one person who matters.', '{x} has opinions about it, and a spare key.'],
    mentor: ['{x} did it once, badly, and is full of advice.', 'The only expert available is {x}, who has never been right.'],
    wildcard: ['{x} offers to help, and makes it famous.'], comic: ['{x} has one job, and it is keeping quiet.'], confidant: ['{x} is the only one told the truth, and is enjoying it.'],
    authority: ['{x} wants it stopped, signed and filed by the morning.'], foil: ['{x} would have done it properly.'], sidekick: ['{x} has most of a plan.'],
  },
  heart: {
    love: ['{x} is the reason to do it, and the reason not to.', '{x} has stopped asking when it will be over.'],
    rival: ['{x} wants it just as badly, and may deserve it more.', 'The person best placed to understand is {x}, who stands to gain if it fails.'],
    antagonist: ['{x} has been kind for years, and now wants something in return.', '{x} will not raise a voice or give an inch.'],
    coprotagonist: ['{x} wants the same thing for a very different reason.', 'It will take both of them, and {x} has not forgotten the last time.'],
    bestfriend: ['{x} will stand by anybody through anything, except this.', '{x} has known the truth for years, and said nothing.'],
    family: ['{x} has never forgiven the last time.', '{x} knows more about it than anybody has thought to ask.'],
    mentor: ['{x} made the same choice once, and has had years to regret it.', '{x} says it cannot be done, and would know.'],
    wildcard: ['Nobody is sure whose side {x} is on, {x} included.'], comic: ['{x} makes a joke of it, and means every word.'], confidant: ['{x} has been keeping something back.'],
    authority: ['{x} would rather it stayed quiet.'], foil: ['{x} took the easier road, and seems happy.'],
  },
  chase: {
    love: ['{x} is caught in the middle of it, and knows more than is safe.', 'Getting {x} out alive was never part of the order.'],
    rival: ['{x} was hired for the same job by somebody who pays better.', '{x} is faster, and does not care who gets hurt.'],
    antagonist: ['{x} got there first, and is waiting.', '{x} has more people, and a head start.', 'The other side belongs to {x}, who used to be on this one.'],
    coprotagonist: ['The only help on offer is {x}, and the two of them have tried to kill each other before.', '{x} insists on coming, and is not saying why.'],
    bestfriend: ['{x} comes along, as always, and this time should not have.'], family: ['They have {x}, and have named a price.'],
    mentor: ['{x} knows the way, and knows what it did to the last one.', '{x} trained both sides.'],
    wildcard: ['{x} will help until somebody makes a better offer.'], authority: ['{x} has orders to let it fail.'], confidant: ['Only {x} knows who sold them out.'], sidekick: ['{x} is all the backup there is.'], comic: ['{x} will not stop talking, and is a very good shot.'],
  },
  dread: {
    love: ['{x} has an answer for everything, and the answers keep changing.', '{x} was there that night, and never said so.'],
    rival: ['{x} is the obvious suspect, which suits somebody.', '{x} has been asking the same questions, and has stopped.'],
    antagonist: ['{x} has been expecting this, and has left the door open.', '{x} has an alibi, a good name and a great deal to lose.'],
    coprotagonist: ['{x} is the only one to trust, and has just lied.', 'Two people know about it. The other one is {x}.'],
    bestfriend: ['{x} is the only one who believes it, and is the next to go missing.'], family: ['{x} swore never to speak of it again.', 'It was {x} who started all this, a long time ago.'],
    mentor: ['{x} warned against it from the start, and will not say how that came to be known.'], wildcard: ['{x} turns up wherever it has just happened.'],
    authority: ['{x} has closed the file, and wants it to stay closed.'], confidant: ['{x} says to leave it alone, in exactly the same words as the note.'], foil: ['{x} saw nothing, and has said so four times.'],
  },
  strange: {
    love: ['{x} remembers it differently, and may be right.', '{x} is on the other side of it, and is not the same.'],
    rival: ['{x} has been studying it longer, and has stopped sleeping.'], antagonist: ['{x} knows what it is, and would like to own it.', '{x} built it, and wants it back.'],
    coprotagonist: ['{x} thinks it should be left alone. One of them has to be wrong.'], bestfriend: ['{x} agrees to go first.'], family: ['It has begun to speak to {x}.'],
    mentor: ['{x} has seen it before, and is supposed to be dead.'], wildcard: ['{x} arrived the day it started, and nobody remembers how.'], authority: ['{x} has been told to deny it, and is running out of ways.'],
    confidant: ['{x} has checked the figures twice, and would rather not say.'], sidekick: ['{x} is not in the records.'],
  },
};
const ENGINE: Record<Genre, keyof typeof ENGINES | null> = { drama: 'heart', comedy: 'light', action: 'chase', scifi: 'strange', thriller: 'dread', horror: 'dread', musical: 'light', documentary: null };
/** The people in a documentary are themselves. */
const WITNESSES: Lines = {
  subject: ['{x} had always refused to be interviewed.'],
  interviewee: ['{x} has never spoken about it before.', '{x} was there on the day.', '{x} agrees to go back.'],
  expert: ['{x} doubts the official version.', '{x} has spent twenty years on it.'],
};
/** Shapes that turn on two people at once. */
const PAIRS: Partial<Record<string, string[]>> = {
  triangle: ['{rival} and {love} were happy before this.', '{love} has promised to marry {rival}, and is having second thoughts.'],
  mystery: ['{antagonist} has an alibi. {wildcard} does not.'],
  risefall: ['{love} is there for the climb. {rival} is waiting for the fall.'],
  revenge: ['{antagonist} has built a new life. {confidant} says to leave it alone.'],
  underdog: ['Only {mentor} thinks it can be done. {rival} is the favorite.'],
  romance: ['{bestfriend} saw it coming. {love} did not.'],
};
/** What is between the lead and somebody else, when the story says. Used for the tie they really have, so a married couple never falls in love by surprise. */
const TIES: Partial<Record<RelationType, string[]>> = {
  exPartner: ['It means asking {x} for help, years after they split up.', '{x} left for good reasons, and remembers all of them.'],
  romanticPartner: ['At home, {x} has started to ask questions.', '{x} has heard this promise before.', 'If it goes wrong, {x} pays for it too.'],
  family: ['{x} has been waiting years for somebody in the family to try.'],
  rivalry: ['Anything that helps {x} makes it harder.'],
  enmity: ['{x} has as much to lose, and fewer doubts.', 'To stop it, {x} only has to wait.'],
  employment: ['{x} pays the wages, and wants a different ending.'],
  alliance: ['{x} will help until it stops being useful.'],
};
/** Lines that only make sense before two people are together. */
const EARLY = /^(Falling for|\{rival\} and \{love\}|\{love\} has promised|\{x\} finds the whole thing charming|Getting \{x\} out)/;
/** How a pitch is put together: what this story has in its way, what somebody in it wants, how the genre leans on it, or nothing more. */
const SECOND = { turn: 5, person: 3.4, stakes: 0.9, none: 0.5 };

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

type Part = Pick<Character, 'id' | 'archetype' | 'importance'>;
/** The person the story is about. */
export const leadOf = <T extends Part>(people: readonly T[]): T | undefined => people.find((c) => ['protagonist', 'antihero', 'subject'].includes(c.archetype)) ?? people.find((c) => c.importance === 'lead') ?? people[0];

/** One premise, in a sentence or two: who it is about, what sets it off, what they have to do, and one thing that stands in the way. All from the same seed as the title. */
export function synopsis(rng: Rng, c: { genre: Genre; genre2?: Genre | null; theme: string; structure: string; characters: readonly Part[]; relations?: readonly CharRelation[]; seed: Seed; mode?: string | null }): string {
  const { idea, place } = ideaOf(c.theme, c.seed);
  const lead = leadOf(c.characters);
  const A = lead ? mention(lead.id) : 'someone';
  const played = (role: Archetype) => c.characters.find((x) => x.archetype === role && x.id !== lead?.id);
  const pair = (line: string): string | null => {
    let ok = true;
    const out = line.replace(/\{([a-z]+)\}/g, (_, role: string) => { const who = played(role as Archetype); if (!who) ok = false; return who ? mention(who.id) : ''; });
    return ok ? out : null;
  };
  const doc = c.genre === 'documentary';
  // Who the lead already knows, and how. A line about somebody has to agree with that.
  const ties = (c.relations ?? []).flatMap((r) => { const other = r.a === lead?.id ? r.b : r.b === lead?.id ? r.a : null; const x = c.characters.find((y) => y.id === other); return x ? [{ x, type: r.type }] : []; });
  const settled = ties.some((t) => t.x.archetype === 'love' && (t.type === 'romanticPartner' || t.type === 'exPartner'));
  const agree = (list: readonly string[]) => (settled ? list.filter((line) => !EARLY.test(line)) : list);
  // A film of two genres can lean on either.
  const lean = c.genre2 && c.genre2 !== 'documentary' && !doc && rng.chance(0.3) ? c.genre2 : c.genre;
  const engine: Lines = doc ? WITNESSES : ENGINES[ENGINE[lean]!];
  const about = (list: readonly string[], x: Part) => list.map((line) => line.replaceAll('{x}', mention(x.id)));
  const people = [
    ...c.characters.filter((x) => x.id !== lead?.id && (doc || x.importance !== 'minor')).flatMap((x) => about(agree(engine[x.archetype] ?? []), x)),
    ...(doc ? [] : ties.filter((t) => t.x.importance !== 'minor').flatMap((t) => about(TIES[t.type] ?? [], t.x))),
    ...agree(PAIRS[c.structure] ?? []).map(pair).filter((x): x is string => x !== null),
  ];
  const { who, event, want } = idea;
  const Event = event.charAt(0).toUpperCase() + event.slice(1);
  let open: string;
  if (doc) {
    open = c.structure === 'portrait'
      ? rng.pick([`${A} is ${who}. The cameras are there when ${event}.`, `${Event}, and ${A}, ${who}, has to ${want}.`, `A year with ${A}, ${who}, that changes when ${event}.`])
      : rng.pick([`It begins when ${event}. ${A} follows ${who} trying to ${want}.`, `${A} goes ${place.prep === 'on' || place.prep === 'in' || place.prep === 'at' ? 'to find' : 'looking for'} ${who}, just as ${event}.`]);
  } else {
    const again = c.mode === 'sequel' || c.mode === 'finale' ? `${A} thought it was over. Then ${event}, and it is time to ${want}.` : null;
    // An event that speaks of something by "the" or "its" has to follow the person it belongs to.
    const fresh = /^(a|an|two|three|every|somebody|someone|nobody) /.test(event) && !/\b(them|their|they)\b/.test(event);
    open = again ?? rng.pick([
      `When ${event}, ${A}, ${who}, has to ${want}.`, `When ${event}, ${A}, ${who}, has to ${want}.`, `When ${event}, it falls to ${A}, ${who}, to ${want}.`,
      ...(fresh ? [`${Event}. Now ${A}, ${who}, has to ${want}.`, ...(/\b(is|are|have|has|can|will)\b/.test(event) ? [] : [`After ${event}, ${A}, ${who}, has to ${want}.`])] : []),
    ]);
  }
  const kind = rng.weighted(['turn', 'person', 'stakes', 'none'] as const, (k) => (k === 'person' && !people.length ? 0 : k === 'turn' && doc ? 2 : SECOND[k]));
  const more = kind === 'turn' ? idea.turn : kind === 'person' ? rng.pick(people) : kind === 'stakes' ? rng.pick(STAKES[lean]) : '';
  return [open, more].filter(Boolean).join(' ').replaceAll("'", '\u2019');
}
