import type { Genre } from '../config/genres';
import { STORIES } from '../config/stories';
import type { Rng } from '../rng';
import { ideaOf, type Seed, subjectOf } from './synopsis';

/**
 * Title shapes. {n} a title word from the story's own idea, {m} a second one, {a} an adjective, {p} the place, {P} the place
 * as a title, {at} the place with its preposition, {w} a word the genre likes, {c} and {s} the lead's first and last names.
 *
 * Each genre has its own habits, as real ones do: thrillers and horror films are short and blunt, comedies talk to you, dramas are
 * quiet, documentaries say what they are about. Shapes are listed more than once when a genre leans on them.
 */
const BY_GENRE: Record<Genre, string[]> = {
  drama: ['{n}', 'Two {n}s', 'Some Other {n}', 'Nobody\u2019s {n}', 'The {n}', 'The {n}', '{n}', '{P}', '{P}', '{c} {s}', 'The {a} {n}', 'The {a} {n}', '{a} {n}s', 'The {n}s', '{c}', 'The {s}s', 'After the {n}', 'The {n} Years', 'A {n} for {c}', 'Letters from {p}', 'The House {at}', 'Winter {at}', 'What the {n} Knew', '{c} and {l}', 'Leaving {p}', 'The {n} and the {m}', 'The Last {n}', 'A Year {at}', '{s}\u2019s {n}', 'Our {n}', 'Before the {n}'],
  comedy: ['{n}!', 'Whose {n} Is It?', 'Sorry About the {n}', 'The {n} Situation', 'Technically a {n}', 'Nobody Tell {c}', 'The {n}', '{n} Trouble', 'The {a} {n}', '{c} and {l}', 'Meet the {s}s', 'The {s}s', 'Not My {n}', 'My {a} {n}', '{n} Season', 'The {n} Club', 'Who Invited {c}?', 'Ask {c}', 'Three {n}s', 'Bad {n}', 'Good {n}, Bad {n}', '{c} Can Explain', 'How to Lose a {n}', 'The {n} Exchange', '{P}', 'Plus One {n}', '{a} {n}s', 'The Other {s}', '{c} Moves In', 'Dear {c}', 'The {n} Plan', 'Just {c}', 'One {a} Weekend'],
  action: ['{n}', 'Nine Hours {at}', 'Cross the {n}', '{c} {s} Must Run', '{w} {n}', '{w} {n}', 'The {n}', '{s}', '{s}', '{c} {s}', '{s}\u2019s War', '{P}', '{P}', 'The {n} Job', '{n} Down', '{n} Run', 'Escape from {p}', 'The Raid on {p}', 'One Way to {p}', 'Out of {p}', 'Hold {p}', 'The {w} {n}', '{n} Zero', '{n} Protocol', 'Blood {at}', '{w} Hour', '{w} Ground', '{w} Exit', 'The Last {n}', 'Kill the {n}', '{a} and {a2}', '{n} Strike', 'Fall of {p}', '{s} Down'],
  scifi: ['The {n} Dreams', 'We Came from {p}', '{c} {s} Is Not Here', 'A Brief {n}', '{P}', '{P}', '{n}', 'The {n}', '{w} {n}', 'The {n} Protocol', 'The {n} Effect', 'The Second {n}', 'Beyond {p}', '{n} Rising', 'The {a} {n}', 'Project {n}', 'After {p}', 'Return to {p}', 'The {n} Equation', 'Signal from {p}', 'The {n} Paradox', 'Last {n}', '{s}', 'The {s} Experiment', '{w} Horizon', '{w} Machine', 'The Lost {n}', 'Day of the {n}', 'Children of {p}'],
  thriller: ['{n}', 'Ask About the {n}', 'Every Other {n}', 'The {n} Is Yours', 'The {n}', 'The {n}', 'The {n}', '{n}', 'Dead {n}', '{w} {n}', 'The {w} {n}', 'The {a} {n}', 'The {n} {at}', '{P}', 'What {c} Saw', 'No {n}', 'The {s} {n}', 'The {s} File', 'Without a {n}', 'The Second {n}', 'The Other {n}', 'Find {c} {s}', '{c} Is Missing', 'Behind the {n}', '{w} Hours', '{w} Witness', 'The Girl {at}', 'The Man {at}', '{a}', 'Trust {c}', 'Last Night {at}'],
  horror: ['{n}', 'Feed the {n}', 'Who Is {at}?', 'The {n} Knows', 'The {n}', 'The {n}', '{n}', '{P}', '{P}', 'The {w} {n}', '{w} {n}', 'Below {p}', 'The {n} Below', 'It Came to {p}', 'The {s} House', 'Don\u2019t Touch the {n}', 'Nobody Leaves {p}', '{n} at Midnight', 'The {a} {n}', 'The Haunting of {p}', '{a}', 'Something {at}', 'The Thing {at}', 'Night {at}', 'We Buried the {n}', 'The {n} Man', 'Wake {c}', 'The {s} Curse', 'The Possession of {c} {s}', '{w} Night'],
  musical: ['Louder, {c}', 'The {n} Waltz', 'Hum It Again', 'All Together {at}', '{n}!', '{P}', '{c}!', 'Sing, {c}', 'The {n} Revue', '{c} and {l}', 'The {a} {n}s', 'Dancing {at}', 'A Song for {c}', 'The {n} Blues', '{c} in {k}', 'The {n} Song', 'Curtain Up {at}', '{P}: The Musical', '{n}: The Musical', 'The {s} Sisters', 'The {s} Family Band', 'Every {n} Has a Song', 'Saturday Night {at}', '{a} Hearts', 'Tap Twice for {c}', 'Encore, {c}', 'One More {n}'],
  documentary: ['{n}: A History', 'The {n} Tapes', 'Inside the {n}', 'The {n}', '{c} {s}', '{c} {s}: In Their Own Words', '{c} {s}: A Life', 'The {n} Files', 'Finding the {n}', 'Who Owns the {n}?', 'The Last {n}', 'The {n} Problem', 'Being {c} {s}', 'Saving the {n}', 'The {n} and the {m}', 'Beyond the {n}', 'What the {n} Left', 'The {n} Question', 'After the {n}', 'A {n} Remembered', '{n} and {m}', 'The Story of a {n}', '{c} {s} and the {n}', 'About the {n}', '{n}: The True Story'],
};
/** A handful any story can use, for variety. */
const ANY = ['The {n} {at}', 'Three Days {at}', 'Two Nights {at}', '{c} and the {n}', 'The Road to {p}', 'The Long {n}', 'Goodbye, {p}', 'Back to {p}', 'The Life of {c} {s}'];
/** What the biggest films are called: short enough to read across a street. */
const EVENT = ['{P}', '{P}', '{s}', 'The {n}', '{w} {n}', '{n} Rising', 'The Last {n}', '{c} {s}', '{c} {s} and the {n}', '{c} {s} and the {a} {n}', 'Rise of the {n}', 'Return to {p}', 'The {a} {n}', 'Battle for {p}', '{n}', 'Legend of the {n}'];
const WORDS: Record<Genre, string[]> = {
  drama: ['Last', 'Quiet', 'Long', 'Other'],
  comedy: ['Bad', 'Big', 'Wrong', 'Second'],
  action: ['Final', 'Rogue', 'Hostile', 'Burning', 'Hard', 'Blind', 'Deadly', 'Moving', 'Iron', 'Broken', 'Wanted', 'Hidden', 'Black', 'Zero'],
  scifi: ['Dark', 'Last', 'Quantum', 'Artificial', 'Infinite', 'Broken', 'Synthetic', 'Lost', 'Distant', 'Event', 'Perfect', 'Silent'],
  thriller: ['Cold', 'Perfect', 'Silent', 'Hidden', 'Last', 'Blind', 'False', 'Dark', 'Missing', 'Deadly', 'Quiet', 'Final'],
  horror: ['Black', 'Hollow', 'Dead', 'Red', 'Crooked', 'Cursed', 'Pale', 'Last', 'Buried', 'Dark', 'Hungry'],
  musical: ['Golden', 'Big', 'Midnight', 'Second'],
  documentary: ['Hidden', 'Lost', 'Last', 'Real'],
};
/** Everyday things that make a poor weapon or monster. Films with guns and ghosts in them look for another word. */
const SOFT = new Set(['Sofa', 'Cake', 'Spoon', 'Turnip', 'Turkey', 'Honey Jar', 'Bunk Bed', 'Table', 'Memo', 'Leftover', 'Recipe', 'Recipe Card', 'Weed', 'Garden', 'Postcard', 'Oven', 'Cousin', 'Bouquet', 'Florist', 'Two-Step', 'Slipper', 'Tap Shoe', 'Ice Cream Truck', 'Jingle', 'Ribbon', 'Stamp', 'Invoice', 'Chair', 'Seating Plan', 'Group Photo', 'Red Pen', 'Menu', 'Dessert', 'Fifth Course', 'Teacup', 'Wedding Cake', 'Lazy', 'Bakery', 'Goose', 'Feather', 'Balloon', 'Hedge', 'Bottle', 'Perfume', 'Fourth Runner', 'Twelfth Chair', 'Three Uncles', 'Middle C', 'Sunday Gravy', 'Weather Presenter', 'Promotion', 'Time Card', 'Farewell Card', 'Cello', 'Coin', 'First Dance', 'Waltz', 'Blazer', 'Locker', 'Calendar', 'Puppet', 'Punchline', 'Tuesday', 'Night Game', 'Morning', 'Small Claim', 'Tailor', 'Shallow End', 'Lunch', 'Bingo', 'Cha-Cha', 'Red Nose', 'Soap', 'Lemonade', 'Parasol', 'Gravy', 'Thank-You Note', 'Doormat', 'Crayon', 'Stapler', 'Cubicle', 'Skillet', 'Olive', 'Sandal', 'Apron', 'Blue Ribbon', 'Rose', 'Subtitle', 'Appointment', 'Quiz', 'Handshake', 'Siesta', 'Cleats', 'Cup', 'Mop Bucket', 'Toast', 'Pigeon', 'Turkey', 'Jingle', 'Grandchild', 'Pardon']);
const HEAVY: readonly Genre[] = ['action', 'thriller', 'horror', 'scifi'];
/** Words that count people or say how many, so "Three" or "Last" cannot go in front of them. */
const COUNTED = /^(Two|Three|Ninety|First|Second|Third|Fourth|Fifth|Ninth|Twelfth|Thirteenth|Eleventh|Last|Half|Missing|Older|Perfect|Lost|Night|Dead|Blank|Red|Black)\b|^(Goodbye|Morning|Silence|Midnight|Accounts|Salvage|Evidence|Ninety Seconds|Static|Drought|Dawn|Retirement|Homecoming|Slumber|Heatwave|Depth|Weed|Freedom|Friday|Sunday|Monday|Noon|Ash|Bingo|Soap|Fever|Tide|Siesta|Gravy|Exact Change|Bronze|Clay|Cattle|Measure|Armistice|Retirement)$/;
const KEYS = ['C', 'G', 'Blue', 'Summer', 'Rain'];

/** "Chorus" becomes "Choruses". Words that are already plural stay as they are. */
const plural = (n: string) => (/sis$/.test(n) ? n.replace(/sis$/, 'ses') : /([^saeiou]s|[aeiou]gs)$/.test(n) && !/ss$/.test(n) ? n : /[^aeiou]y$/.test(n) ? n.replace(/y$/, 'ies') : /(s|x|ch|sh)$/.test(n) ? `${n}es` : `${n}s`);
const article = (x: string) => `${/^([AEIO]|U[^sn]|Un[^i])/.test(x) ? 'An' : 'A'} ${x}`;
/** What a title is about. The same idea, place and lead as the premise. */
export interface TitleSubject { genre: Genre; theme: string; seed: Seed; /** Null when nobody in it gives the film its name, as in an investigation with a narrator. */ lead?: string | null | undefined; partner?: string | undefined; big?: boolean | undefined; /** False when the premise is already written and does not go anywhere by name. */ place?: boolean | undefined }
/** Often a title written for the idea itself, and otherwise one shaped the way its genre does it. */
export function movieTitle(rng: Rng, about: TitleSubject, used: Record<string, 1>): string {
  const kit = STORIES[about.theme]!;
  const doc = about.genre === 'documentary';
  const { place } = ideaOf(about.theme, about.seed);
  const idea = doc ? subjectOf(about.theme, about.seed) : ideaOf(about.theme, about.seed).idea;
  const still = doc || about.place === false;
  let where = place;
  const [first, ...rest] = (about.lead ?? 'Marlo Finch').split(' ');
  const last = rest[rest.length - 1] ?? first!;
  const partner = about.partner?.split(' ')[0] ?? '';
  const heavy = HEAVY.includes(about.genre) && idea.nouns.some((x) => !SOFT.has(x));
  const nouns = heavy ? idea.nouns.filter((x) => !SOFT.has(x)) : idea.nouns;
  const fill = (shape: string, n: string, m: string) => shape
    .replaceAll('{s}s', plural(last)).replaceAll('{n}s', plural(n)).replaceAll('{n}', n).replaceAll('{m}', m)
    .replaceAll('{P}', where.name.replace(/^the /, 'The ')).replaceAll('{p}', where.name).replaceAll('{at}', `${where.prep} ${where.name}`)
    .replaceAll('{a}', () => rng.pick(kit.adjectives)).replaceAll('{a2}', () => rng.pick(kit.adjectives)).replaceAll('{w}', () => rng.pick(WORDS[about.genre])).replaceAll('{l}', partner).replaceAll('{c}', first!).replaceAll('{s}', last).replaceAll('{k}', () => rng.pick(KEYS))
    .replace(/\b([Aa]) (?=[AEIO]|U[np][^i])/g, '$1n ').replaceAll("'", '\u2019').replace(/^the /, 'The ').replace(/: the /, ': The ');
  const written = idea.titles.map((t) => fill(t, '', '')).filter((t) => !used[t]);
  if (written.length && rng.chance(about.big ? 0.15 : HEAVY.includes(about.genre) ? 0.24 : 0.4)) {
    const t = rng.pick(written);
    used[t] = 1;
    return t;
  }
  for (let i = 0; i < 80; i++) {
    // An idea that has been used up borrows another place before it falls back on a number.
    if (i === 50) where = rng.pick(kit.places.filter((p) => p.open));
    const shape = rng.pick(about.big && about.genre !== 'documentary' && rng.chance(0.6) ? EVENT : rng.chance(0.9) ? BY_GENRE[about.genre] : doc ? BY_GENRE.documentary : ANY);
    if (still && /\{(p|P|at)\}/.test(shape)) continue;
    if (about.lead === null && /\{[cs]\}/.test(shape)) continue;
    if (shape.includes('{l}') && !partner) continue;
    const ofPlace = /(of|Inside|Below|Hold|Beyond|from|to|After|with|About|Leaves) \{p\}/.test(shape);
    if (ofPlace && /\d|^(the )?(Hour|Second Term|Record|Leap|Bottom|Late Bus|Back Row)/.test(where.name)) continue;
    if (/^Goodbye/.test(shape) && where.name.startsWith('the ')) continue;
    const n = rng.pick(nouns);
    if (/(Last|Second|Other|Two|Three|Not My|No|Bad|Dead|My|\{w\}|\{a\}) \{n\}/.test(shape) && COUNTED.test(n)) continue;
    const other = nouns.filter((x) => x !== n);
    if (shape.includes('{m}') && !other.length) continue;
    const title = fill(shape, n, other.length ? rng.pick(other) : '');
    const words = title.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3);
    if (new Set(words).size !== words.length || title.length > 32 || /\d.*\b(9|to 1987)$|Lisbon, 1755,|, 1755 Is/.test(title) || used[title]) continue;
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
/** Second titles, by the mood of the series. A series does not use the same one twice, and neighbours rarely share one. */
const SEQUEL = ['Aftermath', 'Reckoning', 'Homecoming', 'No Return', 'Second Strike', 'Crossfire', 'Nightfall', 'All In', 'Wildfire', 'Old Debts', 'Deep Water', 'Broken Ground', 'Second Fire', 'Unfinished Business', 'Blood Ties', 'Fallout', 'Countdown', 'Last Light', 'Black Winter', 'The Hunted', 'Retribution', 'Ground Zero', 'Exile', 'Blackout', 'Redline', 'Vengeance', 'Breaking Point', 'Allegiance', 'The Betrayal', 'Uprising', 'Ascension', 'Divided', 'Awakening', 'Extinction', 'Resurrection', 'Inferno'];
const QUIET_SEQUEL = ['What Remains', 'The Return', 'The Next Generation', 'A New Season', 'The Homecoming', 'The Years After', 'Coming Home', 'One Last Summer', 'The Children', 'Letters Home', 'Ten Years Later', 'The Second Act'];
const PREQUEL = ['Origins', 'First Light', 'Before the Storm', 'The Beginning', 'Year One', 'Genesis', 'Day One', 'The Founding'];
const FINALE = ['The Last Stand', 'The Final Hour', 'Farewell', 'The Final Chapter', 'Last Rites', 'The End', 'No Tomorrow', 'One Last Time'];
/** Comedies and musicals get lighter words. */
const LIGHT_SEQUEL = ['Round Two', 'Back Again', 'Homecoming', 'The Long Weekend', 'No Refunds', 'Second Helping', 'On Vacation', 'Plus One', 'Up All Night', 'All In', 'The In-Laws', 'Reunion', 'The Wedding', 'Road Trip', 'Family Reunion', 'The Sequel', 'Christmas Special', 'Out of Town', 'Double Trouble', 'The Honeymoon', 'Encore', 'Party of Five', 'Moving Day', 'Baby on Board'];
const LIGHT_PREQUEL = ['The Early Years', 'How It Started', 'Before We Met', 'The Beginning', 'Year One', 'The School Years', 'First Date'];
const LIGHT_FINALE = ['Last Call', 'Happy Endings', 'One Last Time', 'The Final Bow', 'Farewell', 'The Last Weekend'];
const LIGHT: readonly Genre[] = ['comedy', 'musical'];

export function franchiseTitle(rng: Rng, base: string, mode: string, count: number, lead: string, used: Record<string, 1>, genre: Genre, other?: string): string {
  const light = LIGHT.includes(genre);
  const opts: string[] = [];
  // A series named after a subtitled film builds on the part before the colon.
  const clean = base.replace(/[!?]$/, '').split(':')[0]!;
  // "The Heist" makes "Return to the Heist" and "A Heist Story". A title that is already a sentence does not.
  const noun = /^(The|A|An) \S+( \S+)?$/.test(clean) ? clean.replace(/^(The|A|An) /, '') : null;
  const place = noun !== null && /(House|Hill|Falls|Bay|Station|Hotel|Island|Valley|Lake|City|Motel|Inn|Forest)$/.test(noun);
  // A name that ends in a figure cannot take another.
  const counts = !/\d[A-Z]?$|\b[IVX]+$/.test(clean);
  const quiet = genre === 'drama' || genre === 'documentary';
  if (mode === 'sequel') {
    if (count < 10 && counts) opts.push(`${clean} ${count + 1}`, `${clean} ${ROMAN[Math.min(10, count + 1)]}`);
    if (place) opts.push(`Return to ${clean.replace(/^The /, 'the ')}`, `Back to ${clean.replace(/^The /, 'the ')}`);
    else if (noun && count < 4) opts.push(`Another ${noun}`, `The Next ${noun}`, `The ${noun} Returns`);
    if (clean === lead) opts.push(`${lead} Returns`, `The Return of ${lead}`, `${lead} Rides Again`);
    opts.push(...(light ? LIGHT_SEQUEL : quiet ? QUIET_SEQUEL : SEQUEL).map((s) => `${clean}: ${s}`));
  } else if (mode === 'prequel') opts.push(...(noun ? [`The First ${noun}`, `Before the ${noun}`] : []), ...(light ? LIGHT_PREQUEL : PREQUEL).map((s) => `${clean}: ${s}`));
  else if (mode === 'finale') opts.push(...(noun ? [`The Last ${noun}`] : []), ...(light ? LIGHT_FINALE : FINALE).map((s) => `${clean}: ${s}`));
  else if (mode === 'reboot') opts.push(...(noun ? [`The New ${noun}`] : []), `${clean} Returns`, `${clean}: Rebirth`, `${clean}: A New Beginning`, `${clean}: Reborn`, `${clean}: Year One`);
  else if (mode === 'spinoff') opts.push(...(noun ? [`${lead}: ${article(noun)} Story`] : []), `${lead}`, `${lead}: Alone`, `The Ballad of ${lead}`, `Being ${lead}`, `${lead}'s Way`.replace("'", '\u2019'));
  else if (mode === 'generation') opts.push(...(noun ? [`The Next ${noun}`] : []), `${clean}: The Children`, `${clean}: Inheritance`, `${clean}: After Us`, `${clean}: New Blood`, `${clean}: What We Leave`);
  else if (mode === 'crossover') opts.push(...(other ? [`${clean} vs. ${other.split(':')[0]}`, `${clean} and ${other.split(':')[0]}`, `${clean} Meets ${other.split(':')[0]}`] : []), `${clean}: Collision`, `${clean}: United`, `${clean}: Worlds Apart`, `${clean}: Alliance`, `${clean}: Showdown`, `${clean} vs. the World`);
  else opts.push(`${clean} Stories`, `${clean}: Another Story`, `${clean}: Untold`, `${clean}: Elsewhere`);
  const free = opts.filter((o) => !used[o]);
  let title = free.length ? (mode === 'sequel' && counts && count < 5 && rng.chance(0.4) ? free[0]! : rng.pick(free)) : `${clean} ${count + 1}`;
  let n = count + 1;
  while (used[title]) title = `${clean} ${++n}`;
  used[title] = 1;
  return title;
}
