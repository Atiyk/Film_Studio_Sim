import { noise01 } from '../rng';
import type { GameState } from '../types';
import type { Genre } from './genres';

/**
 * Wording for the trade press and for the set. Every line in a group reports the same fact, so which one is used never
 * matters to the simulation. Lines are picked from the seed and the subject, without drawing random numbers.
 */
export const LINES = {
  opensBig: ['{film} opens to {money} in North America.', '{money} for {film} on its first weekend in North America.', '{film} fills the big rooms and takes {money} on its first weekend in North America.', 'A first weekend of {money} in North America for {film}.'],
  surprise: ['{film} opens well above what the trade expected, with {money} on its first weekend in North America.', '{film} takes {money} on its first weekend in North America, far more than was expected of it.', 'The surprise of the week is {film}, with {money} from its first weekend in North America.', 'Forecasts for {film} were much lower. It opens to {money} in North America.'],
  stumbles: ['{film} stumbles, with {money} on its first weekend in North America.', '{film} opens to {money} in North America. The trade had expected a good deal more from {studio}.', 'A quiet first weekend in North America for {film}, at {money}.', '{film} opens well short of forecasts, with {money} in North America.'],
  soldOut: ['{film} is selling out its {n} screens in North America.', 'Hard to get a seat for {film}, on only {n} screens in North America.', 'Lines outside {n} theatres for {film} on its first weekend in North America.', '{film} is turning people away on {n} screens in North America.'],
  firstWeek: ['{film} takes {money} worldwide in its first seven days.', 'A first week of {money} worldwide for {film}.'],
  triumph: ['{film} ends its run at {money} worldwide, a success for {studio}.', '{film} bows out with {money} worldwide. {studio} has a hit.', 'Final count for {film}: {money} worldwide, many times what it is reported to have cost.', '{studio} has a success in {film}, which finishes with {money} worldwide.'],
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
  trailerLoved: ['The first trailer for {film} is being shared widely.', 'The {film} trailer landed, and landed well.', 'The first look at {film} has people talking.'],
  breakout: ['{name} is a name people know after {film}.', '{film} has made a name of {name}.', '{name} has broken through with {film}.', '{name} is one of the reasons people are going to see {film}.'],
  breakoutDirector: ['{film} has made {name} a director people ask about.', '{film} has put {name} on lists of directors to call.', '{name} walked into {film} unknown and walked out in demand.'],
  acclaim: ['Critics keep coming back to {name} in their reviews of {film}.', '{name} comes out of {film} with a better reputation.', '{name} has some of the best notices of their career for {film}.'],
  newGenre: ['Nobody had {name} down for {kind}. After {film}, they do.', '{name} turns out to be very good at {kind}. See {film}.', '{film} shows a side of {name} that {kind} audiences will want more of.'],
  reinvents: ['{name} spent years being known for something else. {film} puts them among the names in {kind}.', '{name} starts a second act in {kind} with {film}.', 'A change of direction for {name}: {film} brings good notices in {kind}.'],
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
  grows: ['{film} took {first} worldwide in its first week. In week {n} it is still finding new people, and it has reached {money} worldwide.', 'Week {n}, and {film} refuses to leave. It has taken {money} worldwide so far.', '{film} keeps going on word of mouth: {money} worldwide after {n} weeks.', 'People keep recommending {film}. It has reached {money} worldwide in {n} weeks.'],
  phenomenon: ['{film} has become something bigger than a movie. {money} worldwide, and the rooms are still full.', '{film} keeps filling rooms week after week. It stands at {money} worldwide.', 'Few films travel like this one. {film} has taken {money} worldwide and is still growing.'],
  collapses: ['Audiences have turned on {film}. Theatres are handing its screens to other films.', '{film} is falling fast. The people who saw it are telling others not to.', 'Word is out on {film}, and it is bad. Circuits are cutting its showings.'],
  tops: ['{film} is now the highest-grossing film on record, at {money} worldwide.', 'The record falls: {film} passes {old} with {money} worldwide.'],
  moment_topic: ['{film} has started a national argument, and people want to see it before joining in.', 'Talk shows have taken up the questions {film} asks.', 'Everyone has an opinion about {film} this week, including people who have not seen it yet.'],
  // Weeks into a run, from tickets, screens and published scores alone.
  criticsOnly: ['Critics like {film} better than ticket buyers do: {critics}% of reviews approve, and audiences give it {score} out of 10.', '{film} has {critics}% from critics and only {score} out of 10 from the people who paid to see it.'],
  crowdOnly: ['Critics did not care for {film}. Ticket buyers do. It has {critics}% from one and {score} out of 10 from the other.', 'Only {critics}% of reviews recommend {film}. Audiences give it {score} out of 10.'],
  hold: ['{film} lost only {pct}% in week {n}, and stands at {money} worldwide.', 'Week {n} for {film}, down just {pct}%. It stands at {money} worldwide.'],
  holdUp: ['{film} took {pct}% more in week {n} than the week before, without adding many screens.', 'Week {n}, and {film} is up {pct}% on much the same screens. It stands at {money} worldwide.'],
  fades: ['Good reviews have not held {film} up. It fell {pct}% in week {n}, with {critics}% from critics.', '{film} has {critics}% from critics and lost {pct}% of its business in week {n}.'],
  widens: ['{film} went from {from} to {to} screens in North America and took {money} there, against {first} the week before.', 'More theatres, more people: {film} is on {to} North American screens, up from {from}, and its week there rose {pct}% to {money}.'],
  widensWeak: ['{film} went from {from} to {to} screens in North America. The week brought {money} there, against {first} before.', '{film} moved to {to} North American screens from {from}, and the crowd did not grow to match: {money}, after {first}.'],
  traveled: ['{film} belongs to audiences outside North America, who bought {pct}% of its {money}. {region} alone supplied {first}.', '{pct}% of the {money} for {film} has come from outside North America, with {region} ahead on {first}.'],
  stayedHome: ['{film} is a North American story so far. {pct}% of its {money} was taken there, though it is playing in most of the world.', 'Abroad, {film} is not catching on: {pct}% of its {money} comes from North America.'],
  seriesDown: ['{film} opens with {money} in North America. {other}, the film before it, opened there with {first}.', 'A smaller first weekend in North America for {name}: {money} for {film}, after {first} for {other}.'],
  seriesUp: ['A bigger first weekend in North America for {name}: {money} for {film}, after {first} for {other}.', '{film} opens with {money} in North America, well up on the {first} for {other}, the film before it.'],
  scoreFalls: ['The audience score for {film} has slipped from {first} to {score} as more people see it.', 'The first crowds gave {film} {first} out of 10. After {n} weeks it is {score}.'],
  scoreRises: ['The audience score for {film} has climbed from {first} to {score} since its first week.', 'The first crowds gave {film} {first} out of 10. After {n} weeks it is {score}.'],
  fewButKeen: ['Not many have seen {film}, and those who have are glad they did: {score} out of 10, on {money} worldwide.', '{film} has taken {money} worldwide in {n} weeks. Its small audience gives it {score} out of 10.'],
  against: ['{film} opened against {other} and still took {money} in its first week in North America.', 'Room for a {kind} film beside {other}: {film} took {money} in North America in its first week.'],
  lovedFlop: ['People who see {film} like it, at {score} out of 10. After {n} weeks it has taken {money} worldwide, on a reported budget of about {cost}.', '{film} has a {score} from audiences and {money} in worldwide ticket sales. It is reported to have cost about {cost} to make.'],
  dislikedHit: ['{film} has taken {money} worldwide. The people who went give it {score} out of 10.', '{money} worldwide for {film}, and only {score} out of 10 from the audiences who made it a hit.'],
  awaited: ['{film} opens in {n} weeks, and a lot of people are waiting for it. {why}.', 'Few films on the calendar are as eagerly awaited as {film}, now {n} weeks away. {why}.', 'Much anticipated: {film}, in {n} weeks. {why}.'],
  straightHome: ['{service} buys {film}, and it will go straight to people at home.', '{film} skips theatres. {service} has it.', '{studio} sells {film} to {service}, without a theatrical release.'],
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
  const at = Math.floor(noise01(s.seedNum, id, s.week, key.length * 31 + key.charCodeAt(0)) * all.length);
  // A sentence the paper has just used waits a while, when there is another way to say it.
  const late = s.news.slice(-60).filter((n) => n.week >= s.week - 8);
  const used = (x: string) => { const part = x.split(/\{\w+\}/).reduce((a, b) => (b.length > a.length ? b : a)).trim(); return part.length > 9 && late.some((n) => n.text.includes(part)); };
  const pick = all.map((_, i) => all[(at + i) % all.length]!).find((x) => !used(x)) ?? all[at]!;
  const text = pick.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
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
