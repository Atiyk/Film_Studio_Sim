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

/** What the genre does with the idea, said plainly. `{At}` is the place, with its preposition. */
const STAKES: Record<Genre, string[]> = {
  drama: ['{At}, old loyalties start to come apart.', 'It means facing a decision put off for years.', 'Not everyone wants the truth to come out.', 'A quiet life will not survive it.', 'Getting it right may cost the only home left.', 'By winter, two families are no longer speaking.'],
  comedy: ['By the end of the week the whole town is involved.', 'One small lie leads to a much bigger one.', '{At}, word gets around by lunch.', 'The plan falls apart almost at once.', 'It would be easier without the local news outside.', 'There is also a wedding on Saturday.'],
  action: ['There are nine hours to do it.', '{At}, both sides are already shooting.', 'The only way out is through the people hunting them.', 'Half the city is looking for them by morning.', 'Someone on their own side has sold them out.', 'There is no backup and no second chance.'],
  scifi: ['What they find has been waiting a long time.', '{At}, the readings stop making sense.', 'Every attempt to fix it changes something else.', 'The company that built it wants it back.', 'Nobody on Earth is answering.', 'It may not be human, and it is learning.'],
  thriller: ['Somebody has been watching from the start.', '{At}, no one is who they claim to be.', 'The police already have a suspect, and it is the wrong one.', 'There are two days left to prove it.', 'Then a second body turns up.', 'The evidence keeps pointing closer to home.'],
  horror: ['Something in the building does not want them to leave.', '{At}, people have disappeared before.', 'It comes back every night, a little closer.', 'By the third night, one of them is missing.', 'The locals know what it is and will not say.', 'It has started using their voices.'],
  musical: ['It all leads to one night on stage.', '{At}, half the town joins in.', 'The show opens in three weeks.', 'There is only money for one performance.', 'It starts with a borrowed piano.', 'The best song has not been written yet.'],
  documentary: ['Filmed over three years.', 'With footage never shown before.', '{At}, the cameras stay after the news crews leave.', 'Those who were there do not agree on what happened.', 'Several of them are speaking for the first time.', 'The film follows what happens next.'],
};
/** Lines about the other people in the story. Each names a part, and is used only when somebody plays it. */
const PEOPLE: string[] = [
  '{mentor} has done it before and agrees to help.', '{mentor} offers help, on one condition.', '{mentor} warns against it from the start.',
  '{antagonist} will do whatever it takes to stop it.', '{antagonist} has the money and the lawyers.', '{antagonist} got there first.', 'It puts them in the way of {antagonist}.',
  'Falling for {love} was not part of the plan.', '{love} is leaving town at the end of the week.', '{love} does not know the whole story.',
  '{coprotagonist} insists on coming along.', '{coprotagonist} wants the same thing for a very different reason.', 'The only other volunteer is {coprotagonist}.',
  '{rival} wants it just as badly.', '{rival} has already made an offer.', '{rival} is better at this, and knows it.',
  '{family} has not forgiven the last time.', '{family} knows more than anyone has asked.', 'First comes a call to {family}, after nine years of silence.',
  '{bestfriend} thinks it is a terrible idea and comes anyway.', '{bestfriend} is the only one told the truth.',
  '{confidant} has been keeping something back.', 'Only {confidant} believes it.',
  '{wildcard} offers to help and makes it worse.', 'Nobody is sure whose side {wildcard} is on.',
  '{authority} wants it kept quiet.', '{foil} would have done it differently.',
  '{comic} is supposed to be keeping watch.', '{sidekick} has a van and most of a plan.',
  '{subject} had always refused to be interviewed.', '{interviewee} has never spoken about it before.', '{expert} doubts the official version.', '{interviewee} kept the letters.', '{interviewee} was there on the day.', '{interviewee} agrees to go back.', '{expert} has spent twenty years on it.', '{subject} has a different story every time.',
];
const PAIRS: Partial<Record<string, string[]>> = {
  triangle: ['{love} is engaged to {rival}.', '{rival} and {love} were happy before this.', 'Both {love} and {rival} want an answer by Sunday.'],
  ensemble: ['{comic} and {wildcard} are along too, and barely speaking.', 'It takes the whole crew, including {comic} and {wildcard}.'],
  mystery: ['{confidant} suspects {antagonist}. {authority} suspects them both.', '{antagonist} has an alibi. {wildcard} does not.'],
  risefall: ['{love} is there for the climb. {rival} is waiting for the fall.', '{mentor} saw it coming, and so did {family}.'],
  hero: ['{mentor} knows the way. {antagonist} is already there.', '{love} is taken hostage, and {antagonist} names the price.', 'With only {sidekick} for help, it means going up against {antagonist}.'],
  revenge: ['{antagonist} has built a new life. {confidant} says to leave it alone.', '{antagonist} was once almost family, as {confidant} remembers.'],
  underdog: ['Only {mentor} thinks it can be done. {rival} is the favorite.', '{rival} has the money and the crowd, and {family} is not coming to watch.'],
  romance: ['{love} is leaving on Sunday, and {bestfriend} is running out of patience.', '{bestfriend} saw it coming. {love} did not.'],
  buddy: ['{coprotagonist} has a better idea. {antagonist} has a gun.', '{authority} wants it done without {coprotagonist}.'],
  coming: ['{bestfriend} is moving away in August, and {family} has not noticed anything.', '{love} knows a way in.'],
  reconciliation: ['{family} kept every letter, unopened.', '{confidant} says to call first.'],
  survival: ['{family} is hurt, and {wildcard} wants to go on alone.', 'There is enough left for two, and {wildcard} knows it.'],
};

/** What is between the lead and somebody else, when the story says. `{x}` is that person. Used for the tie they really have, so a married couple never falls in love by surprise. */
const TIES: Partial<Record<RelationType, string[]>> = {
  exPartner: ['It means asking {x} for help, years after they split up.', '{x} left for good reasons, and remembers all of them.'],
  romanticPartner: ['At home, {x} has started to ask questions.', '{x} has heard this promise before.', 'If it goes wrong, {x} pays for it too.'],
  romanticInterest: ['{x} turns up at the worst possible moment, and stays.', 'Telling {x} the truth would end it. So would lying.'],
  bestFriends: ['{x} has always gone along with everything. Not this time.', 'It could cost a friendship with {x} that is older than either career.'],
  friendship: ['{x} agrees to one favor, and it turns into six.'],
  family: ['{x} swore never to speak of it again.', 'It was {x} who started all this, a long time ago.'],
  mentorship: ['{x} made the same choice once, and has had years to regret it.'],
  rivalry: ['Anything that helps {x} makes it harder.', '{x} has been waiting for a mistake like this.'],
  enmity: ['{x} has as much to lose, and fewer doubts.', 'To stop it, {x} only has to wait.'],
  colleagues: ['{x} signed the report that says none of this happened.'],
  teammates: ['{x} is ready to quit, and would take the others along.'],
  employment: ['{x} pays the wages, and wants a different ending.'],
  alliance: ['{x} will help until it stops being useful.'],
};
/** Lines that only make sense before two people are together. */
const EARLY = /^(Falling for|\{love\} (is leaving town|does not know|knows a way))/;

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
export function synopsis(rng: Rng, c: { genre: Genre; genre2?: Genre | null; theme: string; structure: string; characters: readonly Part[]; relations?: readonly CharRelation[]; seed: Seed; mode?: string | null }): string {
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
  // Who the lead already knows, and how. A line about a pair has to agree with that.
  const ties = (c.relations ?? []).flatMap((r) => { const other = r.a === lead?.id ? r.b : r.b === lead?.id ? r.a : null; const x = c.characters.find((y) => y.id === other); return x ? [{ x, type: r.type }] : []; });
  const settled = ties.some((t) => t.x.archetype === 'love' && (t.type === 'romanticPartner' || t.type === 'exPartner'));
  const agree = (list: readonly string[]) => (settled ? list.filter((line) => !EARLY.test(line)) : list);
  const pairs = filled(agree(PAIRS[c.structure] ?? []));
  const own = c.genre === 'documentary' ? [] : ties.filter((t) => t.x.importance !== 'minor').flatMap((t) => (TIES[t.type] ?? []).map((line) => line.replaceAll('{x}', mention(t.x.id))));
  const singles = [...filled(agree(PEOPLE)), ...own];
  const people = pairs.length && rng.chance(0.35) ? rng.pick(pairs) : singles.length ? rng.pick(singles) : '';
  const { who, event, want } = idea;
  const Event = event.charAt(0).toUpperCase() + event.slice(1);
  let open: string;
  if (c.genre === 'documentary') {
    open = c.structure === 'portrait'
      ? rng.pick([`${A} is ${who}. The cameras are there when ${event}.`, `${Event}, and ${A}, ${who}, has to ${want}.`, `A year with ${A}, ${who}, that changes when ${event}.`])
      : rng.pick([`It begins when ${event}. ${A} follows ${who} trying to ${want}.`, `${A} goes ${place.prep === 'on' || place.prep === 'in' || place.prep === 'at' ? 'to find' : 'looking for'} ${who}, just as ${event}.`]);
  } else {
    const again = c.mode === 'sequel' || c.mode === 'finale' ? `${A} thought it was over. Then ${event}, and it is time to ${want}.` : null;
    open = again ?? rng.pick([
      `When ${event}, ${A}, ${who}, has to ${want}.`, `${A} is ${who}. When ${event}, the only thing left is to ${want}.`, `${A}, ${who}, has to ${want} when ${event}.`,
      ...(/\b(them|their|they|the clerk|the pilot)\b/.test(event) ? [] : [`${Event}. Now ${A}, ${who}, has to ${want}.`, ...(/\b(is|are|have|has)\b/.test(event) ? [] : [`After ${event}, ${A}, ${who}, has to ${want}.`])]),
    ]);
  }
  const stakes = rng.pick(STAKES[c.genre2 && c.genre2 !== 'documentary' && rng.chance(0.3) ? c.genre2 : c.genre]).replace('{At}', at.charAt(0).toUpperCase() + at.slice(1));
  // Somebody wants something and something is in the way. A pitch that stops at the first half is rare.
  const more = rng.weighted([[], [people], [stakes], [people, stakes], [stakes, people]], (_, i) => [0.5, 3, 3, 3.2, 1.8][i]!);
  return [open, ...more].filter(Boolean).join(' ');
}
