import { noise01 } from '../rng';
import type { GameState } from '../types';
import type { Genre } from './genres';

/**
 * Wording for the trade press and for the set. Every line in a group reports the same fact, so which one is used never
 * matters to the simulation. Lines are picked from the seed and the subject, without drawing random numbers.
 */
export const LINES = {
  opensBig: ['{film} opens to {money} in North America.', '{money} for {film} on its first weekend in North America.', '{film} fills the big rooms and opens with {money} in North America.', 'A {money} weekend at home for {film}.'],
  surprise: ['Nobody saw it coming: {film} opens far above expectations with {money}.', '{film} opens to {money}, well past what anyone had penciled in.', 'The surprise of the week is {film}, with {money} from its first weekend.', 'Tracking missed it completely. {film} opens to {money}.'],
  stumbles: ['{film} stumbles out of the gate with {money}.', '{film} opens to {money}. {studio} had hoped for a good deal more.', 'A quiet first weekend for {film}, at {money}.', 'Crowds stay away from {film}, which opens with {money}.'],
  soldOut: ['{film} is selling out its {n} screens. Circuits are calling about an expansion.', 'Hard to get a seat for {film}, on only {n} screens so far.', 'Lines outside {n} theatres for {film}. More want to book it.', '{film} is turning people away on {n} screens.'],
  firstWeek: ['{film} opens with {money} worldwide in its first week.', '{film} takes {money} worldwide in week one.'],
  triumph: ['{film} ends its run at {money} worldwide, a triumph for {studio}.', '{film} bows out with {money} worldwide. {studio} has a hit.', 'Final count for {film}: {money} worldwide, one of the successes of the year for {studio}.', '{studio} has a success in {film}, which finishes with {money} worldwide.'],
  disappoints: ['{film} leaves theatres at {money} worldwide, a disappointment for {studio}.', '{film} closes with {money} worldwide. {studio} expected more from a film of its size.', 'The run is over for {film}, at {money} worldwide. It never found its crowd.', '{studio} pulls {film} from its last screens with {money} taken worldwide.'],
  abroad: ['{film} found its real audience in {region}, which supplied {n}% of its gross.', '{region} rescued {film}, with {n}% of its gross.', '{film} played best in {region}: {n}% of everything it took.'],
  announce: ['{studio} announces {film}, {kind}.', '{film}, {kind}, is coming from {studio}.', '{studio} is making {film}.', 'New from {studio}: {film}, {kind}.'],
  announceSeries: ['{studio} confirms {film}, the next {name} film.', 'The {name} series continues with {film}.', '{film} is official. {studio} is not finished with {name}.', '{studio} returns to {name} with {film}.'],
  announceStar: ['{name} leads {film}, {kind} from {studio}.', '{studio} unveils {film}, starring {name}.', '{name} is the face of {film}, says {studio}.', '{film} is announced, with {name} in the lead.'],
  announcePair: ['{name} and {other} star together in {film}.', '{studio} pairs {name} with {other} in {film}.', '{film} brings {name} and {other} together for {studio}.'],
  announceDirector: ['{name} is directing {film} for {studio}.', '{film} is the next film from director {name}.', '{studio} hands {film}, {kind}, to {name}.'],
  dated: ['{studio} sets a release date for {film}.', '{studio} puts a date on {film}.', '{film} has its release date.', '{studio} claims a weekend for {film}.'],
  sequel: ['{studio} is developing {film}.', '{film} is in the works at {studio}.', '{studio} has a script underway for {film}.', 'Next from {studio}: {film}.'],
  pushed: ['{film} will not make its date and has been pushed back.', '{studio} concedes that {film} needs longer, and moves it back.', '{film} slips. It is not finished.'],
  late: ['{film} is running {n} weeks behind schedule.', 'The shoot of {film} has gained {n} weeks.', 'Still shooting: {film} is {n} weeks late.'],
  trailerLoved: ['The first trailer for {film} is being shared everywhere.', 'People cannot stop replaying the {film} trailer.', 'The {film} trailer landed, and landed well.', 'The first look at {film} has everyone talking.'],
  breakout: ['{name} is suddenly everywhere after {film}. Offers are piling up.', '{film} has made a name of {name}.', 'Everyone wants to meet {name} after {film}.', '{name} is the reason people are going to see {film}.'],
  breakoutDirector: ['Every studio is reading scripts with {name} in mind after {film}.', '{film} has put {name} on every list of directors to call.', '{name} walked into {film} unknown and walked out in demand.'],
  acclaim: ['Critics keep coming back to {name} in their reviews of {film}.', 'If one name comes out of {film} with a better reputation, it is {name}.', '{name} has the best notices of their career for {film}.'],
  newGenre: ['Nobody had {name} down for {kind}. After {film}, they do.', '{name} turns out to be very good at {kind}. See {film}.', '{film} shows a side of {name} that {kind} audiences will want more of.'],
  comeback: ['Casting directors are talking about {name} again. Could be a comeback.', '{name} is getting calls again.', 'The name coming up in casting meetings this month is {name}.'],
  retires: ['{name} is retiring after {n} films.', '{name} bows out after {n} films.', 'One last bow for {name}, who retires with {n} films behind them.'],
  up: ['{kind} has been gaining ground for a year.', 'More people are turning out for {kind} than a year ago.', 'A good year for {kind}, and no sign of it stopping.'],
  tired: ['{kind} is wearing thin after a crowded year.', 'Too many films, not enough people: {kind} is feeling overworked.', 'Audiences have had plenty of {kind} for now.'],
  down: ['Audiences are slowly drifting away from {kind}.', '{kind} is not the draw it was a year ago.', 'Fewer people are choosing {kind} this year.'],
  worn: ['Audiences are tiring of {name}. The latest chapter landed with a shrug.', 'Another {name} film, and less excitement than last time.', '{name} may need a rest. The latest chapter drew a shrug.'],
  slump: ['Three films, three disappointments. {name} needs a hit.', '{name} is on a cold streak: three misses running.', 'It has been a rough stretch for {name}, with three misses in a row.'],
  signs: ['{name} signs on to {job} {film} for {studio}.', '{studio} lands {name} to {job} {film}.', '{name} will {job} {film}, {studio} confirms.', 'It is official: {name} is set to {job} {film}.'],
  clip: ['A clip of {name} is everywhere this week. Their following is up {n}%.', '{name} went viral, and picked up {n}% more followers.', 'You have probably seen the {name} clip by now. Their following is up {n}%.'],
  tentpole: ['{studio} is releasing a tentpole {kind} film this week: {film}.', 'The week belongs to {film}, a tentpole {kind} film from {studio}.', '{film} arrives this week, the biggest {kind} film {studio} has on its slate.'],
  // A film catching on.
  moment_performance: ['Everyone is doing an impression of {name} in {film}.', 'One scene from {film} has made {name} the most quoted person of the week.', 'People are buying second tickets to {film} to watch {name} again.', '{name} in {film} is what every table is talking about.'],
  moment_craze: ['A line from {film} is on every T-shirt in town.', 'The jacket from {film} has sold out everywhere.', 'Schools are asking students to stop playing the game from {film}.', 'A dance from {film} is turning up at weddings.', 'Fans are arriving at {film} in costume.', 'The song over the credits of {film} is suddenly everywhere.'],
  moment_region: ['{region} has fallen for {film}. Theatres there are adding late shows.', 'Nobody planned it, but {film} is the talk of {region}.', '{film} has struck a nerve in {region}, well beyond the crowd it was made for.'],
  moment_sleeper: ['Friends keep telling friends about {film}.', '{film} opened quietly. It is not quiet now.', 'Word of mouth has taken over: {film} is the one people are recommending.', 'The film nobody advertised is the one everybody mentions: {film}.'],
  // The public making up its mind, weeks after opening.
  grows: ['{film} opened to {first}. In week {n} it is still finding new people, and circuits are giving it more rooms.', 'Week {n}, and {film} refuses to leave. It has taken {money} so far.', '{film} is the story of the season: {money} worldwide after {n} weeks, on word of mouth.', 'The film people keep recommending is {film}. It has reached {money} in {n} weeks.'],
  phenomenon: ['{film} has become something bigger than a movie. {money} worldwide, and the rooms are still full.', 'People who have not been to a theatre in years are going to {film}. It stands at {money}.', 'There is no talking about anything else. {film} has taken {money} worldwide.'],
  collapses: ['Audiences have turned on {film}. Theatres are handing its screens to other films.', '{film} is falling fast. The people who saw it are telling others not to.', 'Word is out on {film}, and it is bad. Circuits are cutting its showings.'],
  tops: ['{film} is now the highest-grossing film on record, at {money} worldwide.', 'The record falls: {film} passes {old} with {money} worldwide.'],
  moment_topic: ['{film} has started a national argument, and people want to see it before joining in.', 'Talk shows have taken up the questions {film} asks.', 'Everyone has an opinion about {film} this week, including people who have not seen it yet.'],
  // On set.
  breakthrough: ['{name} found something extraordinary in the role.', '{name} did a take nobody wanted to follow. It is in the film.', 'The crew applauded {name} after a scene everyone had been dreading.', '{name} threw out the script for one scene and was right to.'],
  spark: ['{name} and {other} clicked. Their scenes are being expanded.', '{name} and {other} keep finding more in their scenes. The director is letting them run.', 'The dailies come alive whenever {name} and {other} share the frame.'],
  vision: ['{name} reworked a key sequence, and the footage is remarkable.', '{name} scrapped the storyboards for one sequence and shot something better.', '{name} found the ending on location. The footage is remarkable.', 'A long day with one camera gave {name} the best shot in the film.'],
  over: ['Costs ran over on the main unit.', 'A week of overtime went on the books.', 'The set build came in over its estimate.', 'Equipment had to be rented twice.'],
  trimmed: ['Scenes were simplified to stay inside the approved budget.', 'Two locations became one to stay inside the approved budget.', 'The crowd scenes got smaller to stay inside the approved budget.'],
} as const;
export type LineKey = keyof typeof LINES;

export function line(s: GameState, key: LineKey, id: number, vars: Record<string, string | number>): string {
  const all = LINES[key];
  const text = all[Math.floor(noise01(s.seedNum, id, s.week, key.length * 31 + key.charCodeAt(0)) * all.length)]!.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const ANY_DELAY = ['Weather', 'A location falling through', 'A set rebuild', 'Technical failures', 'A permit dispute', 'A bout of flu', 'A power failure at the location', 'A late costume delivery'];
const DELAYS: Partial<Record<Genre, string[]>> = {
  action: ['A stunt that needed new rigging', 'A chase that lost its road permit', 'Repairs to a picture car'],
  scifi: ['A set that had to be rebuilt to fit the camera', 'A costume nobody could breathe in', 'A miniature that broke in transit'],
  horror: ['A run of night shoots lost to rain', 'A makeup effect that kept failing', 'A generator that gave out after dark'],
  drama: ['A key scene rewritten overnight', 'A house location that was sold mid-shoot', 'Light that would not hold for the big scene'],
  comedy: ['A set piece that was not funny yet', 'A supporting player who could not keep a straight face', 'A location next to a building site'],
  thriller: ['A closed street that would not stay closed', 'A night scene lost to fog', 'A script change that moved three scenes'],
  musical: ['A number that needed another week of rehearsal', 'A dance floor that had to be relaid', 'A song that was replaced on the day'],
  documentary: ['A subject who stopped returning calls', 'A court date that moved', 'An archive that lost the paperwork'],
};
export const delayReasons = (g: Genre): string[] => [...(DELAYS[g] ?? []), ...ANY_DELAY];
