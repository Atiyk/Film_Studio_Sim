import type { Genre } from '../config/genres';
import type { Rng } from '../rng';

/** Per theme: nouns that can carry a title, places or occasions, and adjectives. */
const WORDS: Record<string, [string, string, string]> = {
  romance: ['Heart|Letter|Kiss|Promise|Valentine|Waltz', 'Paris Street|the Ferry|Platform Nine|the Orchard', 'Tender|Borrowed|Second|Reckless'],
  friendship: ['Company|Pact|Crew|Handshake|Roommate', 'the Porch|Route 12|the Old Diner', 'Old|Loyal|Unlikely|Good'],
  family: ['House|Inheritance|Table|Daughter|Brother|Kin', 'Maple Street|the Family Farm|Sunday Dinner', 'Long|Crowded|Broken|Little'],
  comingofage: ['Summer|Bicycle|Year|Growing Season|Yearbook', 'the Quarry|Junction Road|Lake Orrin', 'First|Last|Restless|Young'],
  marriage: ['Vow|Anniversary|Arrangement|Ring|Wife|Husband', 'the Guest House|Separate Rooms', 'Perfect|Second|Quiet|Married'],
  workplace: ['Promotion|Memo|Night Shift|Office|Quota', 'the Ninth Floor|Accounts|the Break Room', 'Overtime|Casual|Corporate|Temporary'],
  school: ['Class|Detention|Prom|Substitute|Semester', 'Room 14|Westlake High|the Back Row', 'Honor|Senior|Extra|Held-Back'],
  sports: ['Season|Overtime|Underdog|Coach|Comeback|Relay', 'the Cheap Seats|Center Court|Lane Six', 'Home|Final|Losing|Undefeated'],
  music: ['Record|Encore|Chorus|Bootleg|Song', 'the Blue Room|Studio B|Side Two', 'Loud|Unsung|Electric|Minor-Key'],
  dance: ['Step|Tango|Recital|Rehearsal|Floor', 'the Ballroom|the Barre|Midnight Class', 'Barefoot|Slow|Restless|Last'],
  medical: ['Ward|Remedy|Diagnosis|Transplant|Night Nurse', 'Room 306|the Fever Ward|St. Alban', 'Clinical|Sterile|Critical|Silent'],
  legal: ['Verdict|Witness|Objection|Juror|Testimony', 'Courtroom Four|the Record|Reasonable Doubt', 'Hostile|Hung|Material|Sworn'],
  political: ['Campaign|Senator|Ballot|Regime|Speech', 'the Capitol|the Second Term|Closed Session', 'Loyal|Public|Unelected|Clean'],
  crime: ['Alibi|Getaway|Ledger|Thief|Score', 'Canal Street|the Precinct|Dead End', 'Cold|Dirty|Petty|Marked'],
  mob: ['Family Business|Consigliere|Boss|Tribute|Kingpin', 'the Docks|Mulberry Lane|the Back Table', 'Made|Sworn|Silent|Crooked'],
  heist: ['Vault|Crew|Switch|Blueprint|Score', 'the Casino Floor|the Vault|Gallery Six', 'Perfect|Inside|Double|Quick'],
  mystery: ['Secret|Stranger|Key|Riddle|Vanishing', 'Hollow Hill|the Locked Room|Ravensea', 'Missing|Hidden|Unopened|Curious'],
  detective: ['Inspector|Case|Clue|Informant|Trail', 'Harbor Lane|the Cold File|Division', 'Unsolved|Last|Patient|Private'],
  espionage: ['Cipher|Defector|Asset|Protocol|Courier', 'Vienna Station|Checkpoint East|the Embassy', 'Double|Silent|Burned|Deep'],
  revenge: ['Reckoning|Debt|Grudge|Vendetta|Return', 'Blackwater|the Red Road|Saint Mercy', 'Cold|Owed|Bitter|Final'],
  superhero: ['Vigil|Sentinel|Paragon|Nova|Champion|Mantle', 'Meridian City|the Skyline|Zero Hour', 'Fallen|Iron-Willed|Radiant|Masked'],
  space: ['Orbit|Signal|Colony|Horizon|Beacon', 'the Far Side|Station Eleven-B|Europa Deep', 'Silent|Distant|Lost|Outer'],
  dystopia: ['Ration|Sector|Curfew|Citizen|Wall', 'the Grey Zone|District Null|the Last City', 'Numbered|Obedient|Broken|Perfect'],
  timetravel: ['Tomorrow|Paradox|Yesterday|Loop|Clock', 'the Hour Before|Next Thursday|1987 Again', 'Borrowed|Backward|Second|Lost'],
  supernatural: ['Haunting|Medium|Visitor|Possession|Omen', 'Wither House|the Third Stair|Blackmoor', 'Restless|Pale|Hollow|Whispering'],
  fantasy: ['Crown|Dragon|Spell|Kingdom|Witch', 'the Glass Forest|Everwinter|the Ninth Realm', 'Enchanted|Forgotten|Silver|Wandering'],
  medieval: ['Siege|Knight|Oath|Banner|Heir', 'Castle Dunmere|the Holy Road|Greywall', 'Iron|Broken|Exiled|Crowned'],
  western: ['Gunhand|Frontier|Stagecoach|Bounty|Drifter', 'Dry Creek|Red Mesa|Perdition Gulch', 'Dusty|Lawless|Lonesome|Crooked'],
  historical: ['Empire|Portrait|Letter|Treaty|Queen', 'Lisbon, 1755|the Winter Palace|the Old Republic', 'Gilded|Forgotten|Last|Imperial'],
  mythology: ['Titan|Oracle|Labyrinth|God|Fury', 'the Underworld|Olympus Falling|the River of the Dead', 'Mortal|Golden|Wrathful|Ancient'],
  war: ['Battalion|Trench|Medic|Ceasefire|Letter Home', 'Hill 203|the Beachhead|No Man’s Land', 'Forgotten|Last|Brave|Fallen'],
  rebellion: ['Uprising|Torch|Banner|Traitor|Spark', 'the Barricade|the Lower City|Dawn Square', 'Burning|Forbidden|Defiant|First'],
  survival: ['Shelter|Descent|Avalanche|Castaway|Thirst', 'the Ice Shelf|Forty Below|the Salt Flats', 'Last|Stranded|Frozen|Breathless'],
  adventure: ['Expedition|Map|Treasure|Voyage|Compass', 'the Lost Valley|Serpent Island|the Edge of the Map', 'Great|Daring|Uncharted|Wild'],
  exploration: ['Summit|Passage|Atlas|Depth|Traverse', 'the Trench|the North Face|Unmapped', 'Unknown|Deep|Far|First'],
  animals: ['Fox|Hound|Otter|Stray|Elephant|Heron', 'the Sanctuary|Burrow Lane|the Migration', 'Clever|Wild|Small|Loyal'],
  disaster: ['Aftershock|Flood|Impact|Storm|Collapse', 'Faultline|Ground Level|the Seawall', 'Rising|Total|Sudden|Black'],
  holiday: ['Gathering|Guest|Reunion|Leftovers|Toast', 'Aunt Dottie’s|the Kids’ Table|Gate 22', 'Awkward|Annual|Uninvited|Grateful'],
  christmas: ['Snowfall|Gift|Carol|Sleigh|Mistletoe', 'Evergreen Lane|the North Road|Tinsel Town Mall', 'Merry|Secret|Second|Silver'],
  summer: ['Heatwave|Lifeguard|Road Trip|Boardwalk|Cabin', 'Camp Winnetoba|the Shore|Exit 9', 'Endless|Sunburnt|Lazy|Last'],
  redemption: ['Pardon|Confession|Mercy|Return|Amends', 'the Halfway House|Grace Street|Parole', 'Quiet|Second|Hard|Unearned'],
  ambition: ['Climb|Prodigy|Empire|Protégé|Ladder', 'the Corner Office|the Top Floor|Opening Night', 'Hungry|Brilliant|Golden|Ruthless'],
};
const TWIST: Record<Genre, string[]> = {
  drama: ['What the {n} Knew', 'After the {n}', '{a} {n}', 'The Weight of a {n}', 'All Our {n}s', 'The {n} at {p}', 'A {n} for {c}', 'The {n} Years', '{c}, After the {n}', 'Notes on a {n}', 'Nothing but the {n}', 'A Room at {p}', 'The Last {n} on {p}', 'Before the {n}', 'Leaving {p}'],
  comedy: ['Not Another {n}', 'The {a} {n}', '{n} Trouble', 'My {a} {n}', 'Who Invited {c}?', '{c} Ruins Everything', 'The {n} Situation', 'Absolutely No {n}s', '{c} Has a {n}', 'The {n} Was {c}’s Idea', 'Please Don’t Tell {c}', 'How to Lose a {n}', 'Two {n}s Too Many', '{c} & {c2}', 'Sorry About the {n}', 'Meet Me at {p}', 'The {n} Club', 'It’s Only a {n}'],
  action: ['{a} {n}', '{n} Down', 'Maximum {n}', '{c}: {a} {n}', 'The {n} Directive', '{n} Zero', 'Hard {n}', 'The Last {n}', 'Run the {n}', '{n} by Dawn', '{c} Holds the Line', 'No More {n}s', 'Storm {p}', 'The {n} Contract', 'Seven Minutes to {p}', '{n} Strike'],
  scifi: ['{n} Protocol', 'The {a} {n}', '{n} // Zero', 'Beyond {p}', 'The {n} Constant', '{n} Rising', 'We Were the {n}', 'The {n} Equation', '{p} Is Listening', 'A {a} {n}', 'The Second {n}', '{c} at the End of the World', '{n} Theory', 'Children of the {n}', 'The {n} We Built'],
  thriller: ['The {n}', 'A {a} {n}', 'Dead {n}', '{n} at {p}', 'Nobody Told {c}', 'The {n} Lies', 'Under the {n}', 'What {c} Saw', 'The {n} at {p}', 'Someone Else’s {n}', 'Before the {n}', '{c} Is Lying', 'No Trace of the {n}', 'The Third {n}', 'A {n} in the Dark', 'The {n} Knows'],
  horror: ['The {n}', 'Don’t Wake the {n}', '{a} {n}', 'It Came to {p}', 'The {n} Below', 'Feed the {n}', '{c} Is Not Home', 'What Came from {p}', 'Nobody Leaves {p}', 'The {a} {n}', '{c}, Wake Up', 'The {n} Is Hungry', 'Listen for the {n}', 'We Buried the {n}', 'Under {p}', '{n} at Midnight', 'Say Goodnight, {c}'],
  musical: ['{n}!', 'The {a} {n}', 'Sing, {c}', '{n} in the Key of {k}', 'The {n} Song', 'Dancing Past {p}', '{c} on {p}', 'The {n} and the Band', 'Every {n} Has a Song', 'One More {n}', '{c} Can’t Dance', 'The {a} {n} Revue', 'Curtain Up on {p}', 'A Song for {c}'],
  documentary: ['{n}: A History', 'The {n} Tapes', 'Inside the {n}', 'The Last {n}', 'Finding the {n}', '{p}, Revisited', 'The {n} Question', 'Who Owns the {n}?', 'A Year at {p}', 'Before the {n}', 'The {a} {n} Project'],
};
const KEYS = ['C', 'G', 'Blue', 'Summer', 'Rain'];
const FIRST = `Ada Ambrose Beatrix Cleo Dolores Edie Felix Frankie Gus Hazel Iris Jonah Kit Lola Mabel Marlo Nell Otto Pearl Ruby Sal Tilly Vera Wes Winnie Agnes Barnaby Clementine Dexter Esme Ferris Greta Hollis Imogen Jasper Lottie Milo Nadia Odette Percy Rosalind Stella Theo Ursula Viola`.split(' ');

/** "Chorus" becomes "Choruses". Words that are already plural stay as they are. */
const plural = (n: string) => (/sis$/.test(n) ? n.replace(/sis$/, 'ses') : /([^saeiou]s|[aeiou]gs)$/.test(n) && !/ss$/.test(n) ? n : /(s|x|ch|sh)$/.test(n) ? `${n}es` : `${n}s`);
const article = (x: string) => `${/^([AEIO]|U[^sn]|Un[^i])/.test(x) ? 'An' : 'A'} ${x}`;
export function movieTitle(rng: Rng, genre: Genre, theme: string, used: Record<string, 1>): string {
  const [nouns, places, adjs] = WORDS[theme]!;
  for (let i = 0; i < 60; i++) {
    const n = rng.pick(nouns.split('|'));
    const p = rng.pick(places.split('|'));
    const a = rng.pick(adjs.split('|'));
    const pool = rng.chance(0.72) ? TWIST[genre] : ['The {a} {n}', '{a} {n}s', '{P}', 'The {n} of {p}', '{c} and the {n}', '{n} Season', 'One {a} {n}', 'The Other {n}', '{c}’s {n}', 'Goodbye, {p}'];
    let title = rng
      .pick(pool)
      .replaceAll('{n}s', plural(n))
      .replaceAll('{n}', n)
      .replaceAll('{p}', p)
      .replaceAll('{P}', p.replace(/^the /, 'The '))
      .replaceAll('{a}', a)
      .replaceAll('{c}', rng.pick(FIRST))
      .replaceAll('{c2}', rng.pick(FIRST))
      .replaceAll('{k}', rng.pick(KEYS));
    title = title
      .replace(/\b([Aa]) (?=[AEIO]|U[np])/g, '$1n ')
      .replace(/(\w)ys\b/g, (m, c: string) => (/[aeiou]/.test(c) ? m : `${c}ies`))
      .replace(/(ch|sh|ss|x)s\b/g, '$1es')
      .replace(/([^saeiou])s’?s\b/g, '$1s')
      .replace(/\b(\w+) \1\b/g, '$1')
      .replace(/^the /, 'The ');
    const words = title.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    if (new Set(words).size !== words.length || title.length > 34) continue;
    if (used[title]) continue;
    used[title] = 1;
    return title;
  }
  let i = 2;
  const base = rng.pick(nouns.split('|'));
  while (used[`${base} ${i}`]) i++;
  used[`${base} ${i}`] = 1;
  return `${base} ${i}`;
}

const ROMAN = ['', '', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const SEQUEL = ['Aftermath', 'Reckoning', 'Homecoming', 'The Long Way Back', 'No Return', 'Second Light', 'Hollow Ground', 'The Next Chapter', 'Crossfire', 'Night Falls', 'All In', 'Wildfire'];
const PREQUEL = ['Origins', 'First Light', 'Before the Storm', 'The Beginning', 'Year One'];
const FINALE = ['The Last Stand', 'Endings', 'One Last Time', 'The Final Hour', 'Farewell'];
/** Comedies and musicals get lighter words. Each list is as long as the one it replaces, so the same rolls land in the same place. */
const LIGHT_SEQUEL = ['Round Two', 'Back Again', 'Homecoming', 'The Long Weekend', 'No Refunds', 'Second Helping', 'On Vacation', 'The Next Chapter', 'Plus One', 'Up All Night', 'All In', 'Worse Than Before'];
const LIGHT_PREQUEL = ['The Early Years', 'How It Started', 'Before We Met', 'The Beginning', 'Year One'];
const LIGHT_FINALE = ['Last Orders', 'Happy Endings', 'One Last Time', 'The Final Bow', 'Farewell'];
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
  else if (mode === 'reboot') opts.push(`${clean} Reborn`, `The New ${clean.replace(/^The /, '')}`, `${clean}: Rebirth`, `${clean} Again`);
  else if (mode === 'spinoff') opts.push(`${lead}: ${article(clean.replace(/^(The|A|An) /, ''))} Story`, `${lead} Alone`, `The Ballad of ${lead}`);
  else if (mode === 'crossover') opts.push(`${clean}: Collision`, `${clean}: United`, `${clean}: Worlds Apart`);
  else opts.push(`Tales of ${clean.replace(/^(The|A|An) /, '')}`, `${clean}: Another Story`, `${clean}: Elsewhere`);
  const free = opts.filter((o) => !used[o]);
  let title = free.length ? (mode === 'sequel' && count < 5 && rng.chance(0.45) ? free[0]! : rng.pick(free)) : `${clean} ${count + 1}`;
  let n = count + 1;
  while (used[title]) title = `${clean} ${++n}`;
  used[title] = 1;
  return title;
}
