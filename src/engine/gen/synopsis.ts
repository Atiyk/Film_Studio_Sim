import type { Genre } from '../config/genres';
import { type Idea, type Place, STORIES } from '../config/stories';
import type { Archetype } from '../config/story';
import type { Rng } from '../rng';
import type { Character } from '../types';

/** Which idea and place a story was built from. Titles and premises that share a seed belong together. */
export interface Seed { idea: number; place: number }
export const rollSeed = (rng: Rng, theme: string, not?: Seed | null): Seed => {
  const kit = STORIES[theme]!;
  const free = kit.ideas.map((_, i) => i).filter((i) => i !== not?.idea);
  return { idea: rng.pick(free), place: rng.int(0, kit.places.length - 1) };
};
export const ideaOf = (theme: string, seed: Seed): { idea: Idea; place: Place } => {
  const kit = STORIES[theme]!;
  return { idea: kit.ideas[seed.idea % kit.ideas.length]!, place: kit.places[seed.place % kit.places.length]! };
};

/** What the genre does with the idea. `{At}` is the place, with its preposition. */
const STAKES: Record<Genre, string[]> = {
  drama: ['{At}, everybody remembers it differently.', 'Doing the right thing will cost somebody a home.', 'It has been coming for years, and it arrives in a week.', '{At}, silence has always been the polite answer.', 'Some of what gets said cannot be taken back.'],
  comedy: ['It goes about as well as you would think.', '{At}, word gets around by lunch.', 'The plan has four steps. Three of them are apologizing.', 'What starts as a small favor ends up on the local news.', '{At}, nobody can keep a straight face or a secret.'],
  action: ['There are nine hours left, and fewer friends every hour.', '{At}, the way in is easy. The way out is on fire.', 'Everyone with a gun is looking for the same door.', 'The backup is not coming, so there is no reason to be careful.', '{At}, the shooting starts before the talking does.'],
  scifi: ['The answer is older than the question.', '{At}, the instruments agree on only one thing.', 'Somebody built this to be found.', 'Every fix makes the future a little less familiar.', '{At}, being human turns out to be a matter of opinion.'],
  thriller: ['Somebody has been one step ahead the whole time.', '{At}, every phone is somebody else\'s ear.', 'The closer it gets to the truth, the shorter the list of people to trust.', 'There is a deadline, and someone else set it.', '{At}, a good alibi is easier to find than a friend.'],
  horror: ['{At}, the lights are left on for a reason.', 'Whatever is doing this has been patient for a very long time.', 'It only comes closer when somebody says its name.', '{At}, people leave early or not at all.', 'By the third night, nobody is counting the doors.'],
  musical: ['There is a song in it, if anyone dares to start.', '{At}, the whole street keeps time.', 'It all comes down to one number and a borrowed piano.', 'Some things can only be said in the second verse.', '{At}, even the arguments have a chorus.'],
  documentary: ['The film was shot over one extraordinary year.', '{At}, the cameras stay long after the news crews leave.', 'It draws on hundreds of hours of footage never shown before.', 'No two people tell it the same way.', '{At}, the record and the memory do not match.'],
};
/** Lines about the other people in the story. Each names a part, and is used only when somebody plays it. */
const PEOPLE: string[] = [
  '{mentor} has done this before, and did not enjoy it.', '{mentor} knows a way, but not a safe one.', '{mentor} offers help on one condition.', 'The advice comes from {mentor}. The consequences do not.',
  '{antagonist} has a very good reason to stop it.', 'It suits {antagonist} that nothing ever changes.', '{antagonist} got there first.', 'The one person who could end it is {antagonist}, who is enjoying it too much.',
  '{love} was not part of the plan.', 'Then there is {love}, who asks better questions than anyone.', '{love} would help, if someone thought to be honest about it.',
  '{coprotagonist} insists on coming along.', 'The only volunteer is {coprotagonist}, which is not encouraging.', '{coprotagonist} wants the same thing for the opposite reason.',
  '{rival} wants it just as badly.', '{rival} is better at this and says so.', 'It would be simpler if {rival} were a worse person.',
  '{family} has not forgiven the last time.', '{family} knows more than anyone has thought to ask.', 'It would mean calling {family} for the first time in nine years.',
  '{bestfriend} thinks it is a terrible idea and is already packing.', '{bestfriend} is the only one told the whole truth.',
  '{confidant} has been keeping something back.', '{confidant} believes every word, which makes one person.',
  '{wildcard} says it will all be fine. {wildcard} is not a reliable source.', 'Nobody can say whose side {wildcard} is on.',
  '{authority} wants it handled quietly, or not at all.', '{foil} would have done it all differently, and mentions it often.',
  '{comic} is helping, unfortunately.', '{sidekick} has a van, a plan and no license.',
  '{subject} agreed to one interview. It lasted eleven months.', '{interviewee} tells it best, and has never told it before.', '{expert} thinks the official version has a hole in it.', '{interviewee} still keeps the evidence in a biscuit tin.',
];
const PAIRS: Partial<Record<string, string[]>> = {
  triangle: ['{love} makes it complicated. {rival} makes it impossible.', '{rival} and {love} were nearly happy before this.', 'Both {love} and {rival} think they are the reason.'],
  ensemble: ['{comic} brings snacks, {wildcard} brings a crowbar, and nobody brings a plan.', 'It takes the whole crew, and {wildcard} is barely speaking to {comic}.'],
  mystery: ['Everyone who could explain it, {confidant} included, has left town.', '{antagonist} has an answer for everything. {wildcard} has the wrong question, and it is the right one.', '{confidant} suspects {antagonist}. {authority} suspects them both.'],
  risefall: ['By the time {rival} sends flowers, it is already over.', '{love} is there for the climb. {rival} is waiting for the fall.', '{mentor} warned that it would go this way, and so did {family}.'],
  hero: ['{love} says to run. {mentor} says to run faster, the other way.', '{antagonist} made one offer, and will not make another.', '{mentor} knows the road. {antagonist} owns the end of it.', '{sidekick} is all the army there is, and {antagonist} has a real one.'],
  revenge: ['{antagonist} has forgotten all about it. {confidant} wishes everyone would.', '{confidant} says to let it go. {antagonist} makes that hard.', 'There was a time when {antagonist} was almost family.'],
  underdog: ['Only {mentor} thinks it can be done, and {rival} is already celebrating.', '{family} has seen this end badly before, and buys a ticket anyway.', '{rival} has the money, the crowd and a head start.'],
  romance: ['{bestfriend} saw it coming. {foil} is hoping it goes away.', '{love} is leaving on Sunday, or possibly not.', '{bestfriend} has rules about this. {love} breaks the first four.'],
  buddy: ['{coprotagonist} has a better idea. {antagonist} has a much better lawyer.', 'They would be fine if {coprotagonist} ever stopped talking.', '{authority} gave them one instruction between the two of them.'],
  coming: ['{bestfriend} is leaving at the end of August, and {family} has not noticed.', '{family} still leaves the porch light on.', '{love} knows somewhere they can see the whole town from.'],
  reconciliation: ['{family} kept every letter, unopened.', '{confidant} says to call first. Nobody ever has.'],
  survival: ['{family} cannot go much farther, and {wildcard} has stopped helping.', 'There is enough left for two, and {wildcard} can count.', '{family} is the reason to keep going, and the reason to go slowly.'],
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

type Part = Pick<Character, 'id' | 'archetype' | 'importance'>;
/** The person the story is about. */
export const leadOf = <T extends Part>(people: readonly T[]): T | undefined => people.find((c) => ['protagonist', 'antihero', 'subject'].includes(c.archetype)) ?? people.find((c) => c.importance === 'lead') ?? people[0];

/** One premise: the idea, somebody else in the story, and what the genre makes of it. All from the same seed as the title. */
export function synopsis(rng: Rng, c: { genre: Genre; theme: string; structure: string; characters: readonly Part[]; seed: Seed; mode?: string | null }): string {
  const { idea, place } = ideaOf(c.theme, c.seed);
  const lead = leadOf(c.characters);
  const A = lead ? mention(lead.id) : 'someone';
  const at = `${place.prep} ${place.name}`;
  const fill = (line: string): string | null => {
    let ok = true;
    const out = line.replace(/\{([a-z]+)\}/g, (_, role: string) => {
      const who = c.characters.find((x) => x.archetype === (role as Archetype) && x.id !== lead?.id);
      if (!who) ok = false;
      return who ? mention(who.id) : '';
    });
    return ok ? out : null;
  };
  const filled = (list: readonly string[]) => list.map(fill).filter((x): x is string => x !== null);
  const pairs = filled(PAIRS[c.structure] ?? []);
  const singles = filled(PEOPLE);
  const people = pairs.length && rng.chance(0.35) ? rng.pick(pairs) : singles.length ? rng.pick(singles) : '';
  const { who, event, want } = idea;
  const Event = event.charAt(0).toUpperCase() + event.slice(1);
  let open: string;
  if (c.genre === 'documentary') {
    open = c.structure === 'portrait'
      ? rng.pick([`${A} is ${who}. The cameras are there when ${event}.`, `${Event}, and ${A}, ${who}, has to ${want}.`, `A year with ${A}, ${who}, that changes when ${event}.`])
      : rng.pick([`It begins when ${event}. ${A} follows ${who} trying to ${want}.`, `${A} goes ${place.prep === 'on' || place.prep === 'in' || place.prep === 'at' ? 'to find' : 'looking for'} ${who}, just as ${event}.`]);
  } else {
    const again = c.mode === 'sequel' || c.mode === 'finale' ? `${A} thought it was over. Then ${event}, and somebody has to ${want}.` : null;
    open = again ?? rng.pick([`When ${event}, ${A}, ${who}, has to ${want}.`, `${A} is ${who}. Then ${event}, and there is nothing for it but to ${want}.`, `${A} is ${who}. Now ${event}, and somebody has to ${want}.`, ...(/\b(them|their|they|the clerk|the pilot)\b/.test(event) ? [] : [`${Event}. It falls to ${A}, ${who}, to ${want}.`])]);
  }
  const stakes = rng.pick(STAKES[c.genre]).replace('{At}', at.charAt(0).toUpperCase() + at.slice(1));
  return [open, ...(rng.chance(0.5) ? [people, stakes] : [stakes, people])].filter(Boolean).join(' ');
}
