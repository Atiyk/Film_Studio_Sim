import type { Genre } from '../config/genres';
import type { Rng } from '../rng';
import type { Character } from '../types';

const WHO: Record<string, string[]> = {
  romance: ['a florist who has given up on weddings', 'a letter writer for hire'], friendship: ['a bus driver with one true friend', 'the last member of a childhood gang'],
  family: ['the eldest of five feuding siblings', 'a mechanic raising a teenager alone'], comingofage: ['a sixteen-year-old counting the days until escape', 'a kid with a paper route and a secret'],
  marriage: ['a newlywed with second thoughts', 'a couples counselor whose own marriage is failing'], workplace: ['an overlooked office temp', 'a night-shift manager'],
  school: ['a substitute teacher in over their head', 'the least popular student in the senior class'], sports: ['a washed-up relay runner', 'a coach on a nine-game losing streak'],
  music: ['a session guitarist nobody can name', 'a singer who lost the high notes'], dance: ['a ballroom teacher with a bad knee', 'a self-taught dancer from a mill town'],
  medical: ['an exhausted emergency surgeon', 'a rural doctor'], legal: ['a public defender', 'a juror who recognizes the accused'], political: ['an idealistic speechwriter', 'a mayor with an old debt'],
  crime: ['a small-time forger', 'a getaway driver trying to quit'], mob: ['a bookkeeper for the wrong family', 'the reluctant heir to a crime dynasty'],
  heist: ['a retired safecracker', 'a con artist with one honest friend'], mystery: ['an insurance investigator', 'a librarian who finds a coded diary'],
  detective: ['a detective on the edge of retirement', 'a private investigator with a failing memory'], espionage: ['a translator recruited as a spy', 'a disavowed field agent'],
  revenge: ['a carpenter with a buried past', 'a survivor who has waited eleven years'], superhero: ['a paramedic who wakes up with impossible strength', 'a masked guardian the city no longer trusts'],
  space: ['the pilot of a failing deep-space hauler', 'a radio engineer on a distant moon'], dystopia: ['a records clerk in a city that erases people', 'a smuggler of banned books'],
  timetravel: ['a watchmaker stuck in the same Tuesday', 'a physicist who meets an older self'], supernatural: ['a skeptical ghost hunter', 'a widow who hears the house breathing'],
  fantasy: ['an apprentice witch with no talent for magic', 'the last keeper of a sleeping dragon'], medieval: ['a disgraced knight', 'a stonemason caught in a siege'],
  western: ['a sheriff without a badge', 'a drifter with a wanted poster'], historical: ['a court painter', 'a printer in an occupied city'], mythology: ['a mortal cheated by the gods', 'a ferryman on the river of the dead'],
  war: ['a field medic', 'a radio operator behind the lines'], rebellion: ['a factory worker turned courier', 'a guard who switches sides'], survival: ['a climber separated from the team', 'a parent stranded far from help'],
  adventure: ['a mapmaker with a stolen map', 'a museum guard who dreams of ruins'], exploration: ['a diver chasing a rumor', 'a cartographer past the edge of the known'], animals: ['a stray who refuses to be rescued', 'a wildlife vet'],
  disaster: ['a seismologist no one believed', 'a ferry captain'], holiday: ['a host with too few chairs', 'an estranged cousin'], christmas: ['a toy repairer', 'a traveler stuck in the wrong town'],
  summer: ['a lifeguard who cannot swim', 'a pair of road-tripping cousins'], redemption: ['a parolee with one job offer', 'a disgraced priest'], ambition: ['a gifted understudy', 'a founder who will not lose'],
};
const GOAL: Record<Genre, string[]> = {
  drama: ['must choose between the truth and the people it would hurt', 'has one season to repair what a lifetime broke', 'is asked to forgive something unforgivable'],
  comedy: ['tells one small lie that will not stop growing', 'has four days to fix a spectacular mistake', 'agrees to the worst idea anyone has ever had'],
  action: ['has until sunrise to stop an attack no one else sees coming', 'takes on an army with a borrowed car and a grudge', 'is the only one left standing between the city and ruin'],
  scifi: ['receives a message that should not exist', 'uncovers the reason the experiment was abandoned', 'must decide who gets to have a future'],
  thriller: ['realizes the killer has been listening all along', 'is running out of people to trust', 'finds a photograph that puts everyone in danger'],
  horror: ['learns why the previous owners never unpacked', 'answers a voice that knows too much', 'discovers that leaving is not permitted'],
  musical: ['puts on the show that could save everything', 'finds a voice, and then a rival with a better one', 'bets it all on a single opening night'],
  documentary: ['is followed for one extraordinary year', 'opens an archive that was meant to stay shut', 'tells the story the official record left out'],
};
const TWIST: Record<string, string[]> = {
  hero: ['Guided by {b}, the road leads straight to {c}.', 'Only {c} knows how the journey ends.'], buddy: ['The one thing worse than doing it alone is doing it with {b}.', 'It would be easier without {b}. It would also be hopeless.'],
  romance: ['Then {b} walks in.', '{b} was not part of the plan.'], triangle: ['{b} complicates things. {c} makes them impossible.'], underdog: ['Nobody but {b} thinks it can be done.'],
  ensemble: ['With {b} and {c} along, nothing stays simple.', 'It takes a whole team, and the team can barely stand each other.'], coming: ['By the end of the summer, {b} will know a different person.'],
  mystery: ['Everyone has an explanation. {c} has the best one.', 'The clues point to {c}, and that is the problem.'], survival: ['With {b} depending on every decision, mistakes are fatal.'], revenge: ['{b} has forgotten the past. The past has not forgotten {b}.'],
  risefall: ['{b} is there for the climb. The fall is another matter.'], reconciliation: ['{b} has not called in nine years. Tonight the phone rings.'], portrait: ['The camera catches what the headlines missed.'], investigation: ['Each interview contradicts the last.'],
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

export function synopsis(rng: Rng, genre: Genre, theme: string, structure: string, people: readonly Pick<Character, 'id'>[]): string {
  const cast = people.map((c) => mention(c.id));
  const who = rng.pick(WHO[theme]!);
  const [a = 'Someone', b = 'a stranger', c = b] = cast;
  const goal = rng.pick(GOAL[genre]);
  const twist = rng.pick(TWIST[structure] ?? TWIST.hero!).replaceAll('{b}', b).replaceAll('{c}', c);
  return `${a}, ${who}, ${goal}. ${twist}`;
}
