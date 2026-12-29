import type { Genre } from '../config/genres';
import { STORIES } from '../config/stories';
import type { Rng } from '../rng';
import { ideaOf, type Seed } from './synopsis';

/**
 * Title shapes. {n} a title word from the story's own idea, {m} a second one, {a} an adjective, {p} the place, {P} the place
 * as a title, {at} the place with its preposition, {c} and {s} the lead's first and last names.
 */
const ANY = ['The {a} {n}', '{a} {n}', '{P}', 'The {n} {at}', '{c} and the {n}', 'Goodbye, {p}', 'Leaving {p}', 'Last Seen {at}', 'Nothing Happens {at}', 'The Road to {p}', 'The {n} Nobody Wanted', 'Everything but the {n}', 'A Week {at}', 'Meanwhile, {at}', 'Letters from {p}', 'The {n} and the {m}', 'Ask Me About the {n}', '{c} {s}', 'What {c} Did Next', 'The {s} {n}', 'Winter {at}', 'Not Far from {p}', '{c}, Briefly', 'Once, {at}', 'The {n} Will Keep', 'Two Nights {at}', 'As Told by {c} {s}', 'Far from {p}', 'Somewhere Past {p}', 'The {a} Life of {c} {s}', 'A Map of {p}', 'Back {at}', 'Three Days {at}', '{c} and the Others', 'Tomorrow, {at}', 'The Long {n}', 'Small Hours {at}'];
const BY_GENRE: Record<Genre, string[]> = {
  drama: ['What the {n} Knew', 'After the {n}', 'The Weight of a {n}', 'A {n} for {c}', 'The {n} Years', 'Notes on a {n}', 'Before the {n}', 'A Room {at}', 'The Patience of {c} {s}', 'Things Left {at}', 'In Praise of the {n}', 'Forgive the {n}', 'The House of {s}', 'Early Light {at}'],
  comedy: ['Not Another {n}', '{n} Trouble', 'Who Invited {c}?', '{c} Ruins Everything', 'Absolutely No {n}s', '{c} Has a {n}', 'The {n} Was {c}\u2019s Idea', 'Please Don\u2019t Tell {c}', 'How to Lose a {n}', 'Two {n}s Too Many', 'Sorry About the {n}', 'It\u2019s Only a {n}', '{c} Is Fine', 'Whose {n} Is This?', 'A Perfectly Good {n}', 'Nobody Asked {c}', '{c} Can Explain', 'Free {n} with Purchase', 'The {s}s Are Here', 'My {a} {n}'],
  action: ['{n} Down', '{c}: {a} {n}', 'The Hard Road to {p}', 'One Way to {p}', '{n} by Dawn', '{c} Holds the Line', 'The Raid on {p}', 'Seven Minutes to {p}', '{s} Goes Loud', 'Everything Burns {at}', 'No Way Out of {p}', '{s}\u2019s War', 'Get {c} Out', 'Outrun {p}', '{c} Against {p}', 'Nobody Holds {p}', 'Everybody Wants the {n}', 'The {n} Job', '{s} Under Fire', 'Don\u2019t Follow {c}'],
  scifi: ['Beyond {p}', 'The {n} Constant', '{n} Rising', 'We Were the {n}', 'The {n} Equation', '{p} Is Listening', 'The Second {n}', '{c} at the End of the World', 'The {n} We Built', 'Do Not Wake the {n}', 'Tomorrow Belongs to {p}', 'A Brief History of {p}', 'Light from {p}', 'The Other Side of {p}', '{c}, Transmitting', 'The {n} Dreams'],
  thriller: ['The {n}', 'Dead {n}', '{n} {at}', 'Nobody Told {c}', 'The {n} Lies', 'What {c} Saw', '{c} Is Lying', 'No Trace of the {n}', 'A {n} in the Dark', 'The {n} Knows', 'Trust {c}', 'Whatever Happened {at}', 'The Name Behind the {n}', 'Quietly, {at}', 'Say Nothing, {c}', 'The {n} Was Open', '{c} Was Never Here'],
  horror: ['The {n}', 'Don\u2019t Touch the {n}', 'It Came to {p}', 'The {n} Below', 'Feed the {n}', '{c} Is Not Home', 'What Came from {p}', 'Nobody Leaves {p}', '{c}, Wake Up', 'The {n} Is Hungry', 'Listen for the {n}', 'We Buried the {n}', '{n} at Midnight', 'Say Goodnight, {c}', 'It Wears {c}', 'Teeth {at}', 'The {n} Has a Name', 'Something {at}', 'Do Not Let {c} In'],
  musical: ['{n}!', 'Sing, {c}', '{n} in the Key of {k}', 'Dancing Past {p}', '{c} in {k}', 'Every {n} Has a Song', '{c} Can\u2019t Dance', 'The {a} {n} Revue', 'Curtain Up {at}', 'A Song for {c}', 'Tap Twice for {c}', 'The {n} Blues', 'All Together Now, {c}', '{p}, in Four-Four', 'Hum the {n}'],
  documentary: ['{n}: A History', 'The {n} Tapes', 'Inside the {n}', 'Finding the {n}', '{p}, Revisited', 'Who Owns the {n}?', 'A Year {at}', 'The {a} {n} Project', '{c} {s}: In Their Own Words', 'The {n} Files', 'Everyone Knew About {p}', 'An Oral History of {p}', 'Being {c} {s}', 'The People of {p}', 'The Truth About {p}'],
};
const KEYS = ['C', 'G', 'Blue', 'Summer', 'Rain'];

/** "Chorus" becomes "Choruses". Words that are already plural stay as they are. */
const plural = (n: string) => (/sis$/.test(n) ? n.replace(/sis$/, 'ses') : /([^saeiou]s|[aeiou]gs)$/.test(n) && !/ss$/.test(n) ? n : /[^aeiou]y$/.test(n) ? n.replace(/y$/, 'ies') : /(s|x|ch|sh)$/.test(n) ? `${n}es` : `${n}s`);
const article = (x: string) => `${/^([AEIO]|U[^sn]|Un[^i])/.test(x) ? 'An' : 'A'} ${x}`;
/** What a title is about. The same idea, place and lead as the premise. */
export interface TitleSubject { genre: Genre; theme: string; seed: Seed; lead?: string | undefined }
/** Two shapes from the shared list for every one that belongs to the genre, and now and then a title written for the idea itself. */
export function movieTitle(rng: Rng, about: TitleSubject, used: Record<string, 1>): string {
  const kit = STORIES[about.theme]!;
  const { idea, place } = ideaOf(about.theme, about.seed);
  let where = place;
  const [first, ...rest] = (about.lead ?? 'Marlo Finch').split(' ');
  const last = rest[rest.length - 1] ?? first!;
  const fill = (shape: string, n: string, m: string) => shape
    .replaceAll('{s}s', plural(last)).replaceAll('{n}s', plural(n)).replaceAll('{n}', n).replaceAll('{m}', m)
    .replaceAll('{P}', where.name.replace(/^the /, 'The ')).replaceAll('{p}', where.name).replaceAll('{at}', `${where.prep} ${where.name}`)
    .replaceAll('{a}', () => rng.pick(kit.adjectives)).replaceAll('{c}', first!).replaceAll('{s}', last).replaceAll('{k}', () => rng.pick(KEYS))
    .replace(/\b([Aa]) (?=[AEIO]|U[np][^i])/g, '$1n ').replaceAll("'", '\u2019').replace(/^the /, 'The ').replace(/: the /, ': The ');
  const written = idea.titles.map((t) => fill(t, '', '')).filter((t) => !used[t]);
  if (written.length && rng.chance(0.3)) {
    const t = rng.pick(written);
    used[t] = 1;
    return t;
  }
  for (let i = 0; i < 80; i++) {
    const n = rng.pick(idea.nouns);
    // An idea that has been used up borrows another place before it falls back on a number.
    if (i === 50) where = rng.pick(kit.places);
    const title = fill(rng.chance(0.55) ? rng.pick(BY_GENRE[about.genre]) : rng.pick(ANY), n, rng.pick(idea.nouns.filter((x) => x !== n)));
    const words = title.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3);
    if (new Set(words).size !== words.length || title.length > 34 || /\d.*\b(9|to 1987)$|Lisbon, 1755,|, 1755 Is/.test(title) || used[title]) continue;
    used[title] = 1;
    return title;
  }
  let i = 2;
  while (used[`${idea.nouns[0]} ${i}`]) i++;
  used[`${idea.nouns[0]} ${i}`] = 1;
  return `${idea.nouns[0]} ${i}`;
}
/** A generated title that names the lead follows a change of name. */
export function retitle(title: string, before: string | undefined, after: string | undefined): string {
  if (!before || !after || before === after) return title;
  const [a, b] = [before.split(' '), after.split(' ')];
  const swap = (t: string, x: string | undefined, y: string | undefined) => (x && y && x.length > 1 ? t.replace(new RegExp(`(?<![\\p{L}])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'gu'), y) : t);
  return swap(swap(title, a[0], b[0]), a.length > 1 ? a[a.length - 1] : undefined, b[b.length - 1]);
}

const ROMAN = ['', '', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const SEQUEL = ['Aftermath', 'Reckoning', 'Homecoming', 'The Long Way Back', 'No Return', 'Second Light', 'Hollow Ground', 'The Next Chapter', 'Crossfire', 'Night Falls', 'All In', 'Wildfire', 'Old Debts', 'The Far Shore', 'Deep Water', 'A Harder Winter', 'Broken Ground', 'What Remains', 'The Quiet Mile', 'Second Fire', 'Unfinished Business', 'Blood and Weather'];
const PREQUEL = ['Origins', 'First Light', 'Before the Storm', 'The Beginning', 'Year One', 'Young Blood', 'How It Began', 'The First Mile'];
const FINALE = ['The Last Stand', 'Endings', 'Home at Last', 'The Final Hour', 'Farewell', 'Lay It Down', 'The Long Goodnight', 'All Accounts Settled'];
/** Comedies and musicals get lighter words. */
const LIGHT_SEQUEL = ['Round Two', 'Back Again', 'Homecoming', 'The Long Weekend', 'No Refunds', 'Second Helping', 'On Vacation', 'The Next Chapter', 'Plus One', 'Up All Night', 'All In', 'Worse Than Before', 'Bring a Coat', 'Still Here', 'Now with Children', 'The In-Laws', 'Same Again, Please'];
const LIGHT_PREQUEL = ['The Early Years', 'How It Started', 'Before We Met', 'The Beginning', 'Year One', 'Younger and Dumber'];
const LIGHT_FINALE = ['Last Orders', 'Happy Endings', 'Last One Out', 'The Final Bow', 'Farewell', 'Turn Off the Lights'];
const LIGHT: readonly Genre[] = ['comedy', 'musical'];

export function franchiseTitle(rng: Rng, base: string, mode: string, count: number, lead: string, used: Record<string, 1>, genre: Genre): string {
  const light = LIGHT.includes(genre);
  const opts: string[] = [];
  // A series named after a subtitled film builds on the part before the colon.
  const clean = base.replace(/[!?]$/, '').split(':')[0]!;
  if (mode === 'sequel') {
    if (count < 10) opts.push(`${clean} ${count + 1}`, `${clean} ${ROMAN[Math.min(10, count + 1)]}`);
    opts.push(...(light ? LIGHT_SEQUEL : SEQUEL).map((s) => `${clean}: ${s}`));
  } else if (mode === 'prequel') opts.push(...(light ? LIGHT_PREQUEL : PREQUEL).map((s) => `${clean}: ${s}`));
  else if (mode === 'finale') opts.push(...(light ? LIGHT_FINALE : FINALE).map((s) => `${clean}: ${s}`));
  else if (mode === 'reboot') opts.push(`${clean} Reborn`, `The New ${clean.replace(/^The /, '')}`, `${clean}: Rebirth`, `${clean} Again`, `${clean}: From the Top`, `${clean}: Made New`);
  else if (mode === 'spinoff') opts.push(`${lead}: ${article(clean.replace(/^(The|A|An) /, ''))} Story`, `${lead} Alone`, `The Ballad of ${lead}`, `Meanwhile, ${lead}`, `${lead} Goes First`);
  else if (mode === 'crossover') opts.push(`${clean}: Collision`, `${clean}: United`, `${clean}: Worlds Apart`);
  else opts.push(`Tales of ${clean.replace(/^(The|A|An) /, '')}`, `${clean}: Another Story`, `${clean}: Elsewhere`);
  const free = opts.filter((o) => !used[o]);
  let title = free.length ? (mode === 'sequel' && count < 5 && rng.chance(0.45) ? free[0]! : rng.pick(free)) : `${clean} ${count + 1}`;
  let n = count + 1;
  while (used[title]) title = `${clean} ${++n}`;
  used[title] = 1;
  return title;
}
