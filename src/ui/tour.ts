import { modeOf } from '../engine/systems/authority';
import { greenlightProblems, uncovered } from '../engine/commands';
import { usd } from './format';
import { blockers } from '../engine/insight/inbox';
import type { Film, GameState, Job } from '../engine/types';
import { missingRoles } from '../engine/systems/production';
import { href } from './href';
import { nextStep } from './steps';

/**
 * One press or choice. `id` marks a choice that already has an answer in it: changing anything there settles it, and so does the button named by `keep`.
 */
export interface Cue { mark: string; say?: string; id?: string; keep?: string }
/** One thing to learn, at the moment the first film needs it. */
export interface Lesson {
  id: string;
  title: string;
  say: string;
  /** Controls that belong to it, deepest first. The first one on screen is pointed at. */
  at: Cue[];
  /** Where those controls are. */
  to: string;
  /** The part of the film's page they are on. */
  tab?: string;
  /** Something to read, which nothing has to be done about. The button says what comes next and goes there, so reading on is one press and not two. */
  move?: { label: string; to?: string };
  /** The last thing there is to show. */
  last?: boolean;
  done: boolean;
}
const ORDER: Film['stage'][] = ['concept', 'writing', 'packaging', 'preproduction', 'shooting', 'post', 'finished', 'scheduled', 'released', 'library'];
/** The film being followed: the one it was given, or another if that one is gone. */
export function tourFilm(s: GameState): Film | null {
  const own = s.settings.tour.filmId !== null ? s.films[s.settings.tour.filmId] : undefined;
  if (own && ORDER.includes(own.stage) && own.studioId === s.playerId) return own;
  return Object.values(s.films).filter((f) => f.studioId === s.playerId && ORDER.includes(f.stage) && f.stage !== 'library').sort((a, b) => ORDER.indexOf(b.stage) - ORDER.indexOf(a.stage) || a.id - b.id)[0] ?? null;
}
/** The people in talks over this film who have already turned an offer down. */
const refused = (s: GameState, f: Film | null) => (f ? Object.values(s.negotiations).find((n) => n.filmId === f.id && n.status === 'open' && n.attempts > 0) : undefined);
/** What can come between the player and the next step, on any page. It is pointed at before anything else. */
export function interruptions(s: GameState): Cue[] {
  const seen = (c: Cue) => !c.id || !s.settings.tour.seen.includes(c.id);
  return [
    { mark: 'decide', say: 'Pick an answer. Each one says what it costs, and time waits while you read.' },
    { mark: 'carry-on', say: 'That is settled. Close this and carry on.' },
    ...(blockers(s).length ? [{ mark: 'needs', say: 'A question is waiting. Time stops for it, so open it here. Everything else you have been told is in the inbox.' }] : []),
  ].filter(seen);
}
/**
 * The first film, in the order the work happens. A lesson is over when the game says the thing has happened, however it happened: by hand,
 * through a team, with a bought script or by selling to a digital service. Nothing here changes what a film costs or earns.
 */
export function lessons(s: GameState): Lesson[] {
  const f = tourFilm(s);
  const at = f ? ORDER.indexOf(f.stage) : -1;
  const seen = (id: string) => s.settings.tour.seen.includes(id);
  const go = (tab: string) => (f ? href('film', f.id, tab) : href('new'));
  const placed = !!f && (f.digitalOnly || (f.deals.length > 0 && uncovered(f).length === 0) || (f.release?.selfReleased.length ?? 0) > 0);
  const out = !!f && (f.digitalOnly || (f.release?.weeks.length ?? 0) > 0);
  // It finds people and plans either way. The only difference is whether it asks before it signs.
  const teamHas = (k: Job) => !!f && modeOf(s, f, k) !== 'manual';
  const next = [{ mark: 'skip' }, { mark: 'advance', say: 'Press Next week, or the arrow beside it to go 2, 4 or 8 weeks. Time stops for a question only you can answer.' }];
  const move = `Press ${(f && nextStep(s, f).run?.label) || 'Go to the next decision'}. Time stops sooner if something needs you.`;
  const casting = !!f && missingRoles(f).length === 0;
  const cues = (l: Cue[]) => l.filter((c) => !c.id || !seen(c.id));
  const no = refused(s, f);
  const talks: Cue[] = [
    { mark: 'offer', say: no ? `They said no and now ask ${usd(no.ask)}. ${3 - no.attempts === 1 ? 'One offer is' : `${3 - no.attempts} offers are`} left before they walk away from this film. Raise yours, match the ask, or close this and talk to somebody else. Your team can do the hiring too.` : 'They are willing to talk, and this is the price they ask. You may offer less. You have three offers, and every refusal raises the price. Move the amount if you like, then press Offer.' },
    { mark: 'no-talks', say: 'This one will not work out. The reason is above. Close this and pick someone else.' },
    { mark: 'pick', say: 'These people answered. Press a name to open the talks. The line under each says why they are here, the word how well they suit it, and the figure what they ask. Everyone else in the business is under Everyone.' },
    { mark: 'everyone', say: 'Nobody suitable is free and affordable just now. Look through everyone here, or change the dates under Budget and dates.' },
  ];
  // What stands between this package and a greenlight, in the order it can be fixed.
  const wrong = f?.stage === 'packaging' ? greenlightProblems(s, f) : [];
  const late = !!f && f.plan.start < s.week + f.plan.preWeeks;
  const over = wrong.some((x) => x.startsWith('The package costs'));
  const short = wrong.some((x) => x.startsWith('You need'));
  // And between a finished film and a date.
  const own = f?.release?.selfReleased ?? [];
  const asked = f ? s.exhibitionOffers.filter((o) => o.filmId === f.id && o.kind === 'opening') : [];
  const live = asked.some((o) => o.status === 'open' || o.status === 'final');
  const booked = !!f?.release?.bookings.some((b) => own.includes(b.region));
  const plan: Cue[] = [
    { mark: 'pick-week', say: 'Open the film here, or press another week to compare. The words are your team\'s reading of the calendar, not a promise.' },
    { mark: 'week', say: 'Press a week to see who else opens then. Quiet weeks have smaller crowds and fewer rivals. Then choose it.' },
    ...(!f?.release ? [{ mark: 'date', say: 'Pick the opening week. Campaigns need a couple of months to work, so do not take the very first one unless you have to.' }]
      : own.length && !f.campaign ? [{ mark: 'campaign-go', say: 'Say who the money is for, or leave that as it is. Planning the campaign approves the figure, and nobody can spend more than that. You can change it afterwards.' },
        { mark: 'campaign', say: 'Nobody has heard of the film yet. Name a figure for advertising, or press Suggest a figure and change it. Nothing is spent until you plan the campaign.' }]
      : own.length && !booked && live ? [{ mark: 'booking', say: 'Theatres have answered. Accept their screens, or counter once. More screens only help if people come.' }]
      : own.length && !booked ? [{ mark: 'circuits', say: 'Ask the theatres for screens. They look at the film, the week and your campaign, and make one offer for each territory.' }]
      : [{ mark: 'confirm', say: 'Everything is in place. Confirm, and the date is public. Moving it later costs money.' }]),
    { mark: 'date' },
  ];
  return [
    {
      id: 'idea', title: 'Pick a story', done: at >= 0, to: href('new'),
      say: 'Every film starts as an idea of yours or a script an agent sends in.',
      at: cues([
        { mark: 'budget', id: 'idea.budget', keep: 'Keep this budget', say: 'The title, story and genre above are yours to change. This is what it costs to make, to the dollar, and it cannot be more than the studio can pay. The release is extra, so do not spend everything on the shoot.' },
        { mark: 'hiring', id: 'idea.hiring', keep: 'Keep it this way', say: 'Manual: you meet everyone and make the offers. Recommend: your team puts people forward and you say yes or no. Delegate: they sign people inside this budget. You can switch later.' },
        { mark: 'approve', say: 'What audiences want is read apart for the genre and the theme: how much people want each, and how much of it is out there. Add the film when it looks right. Nothing is paid yet.' },
        { mark: 'generate', say: 'Press Generate a concept for a title, a premise and characters you can change. Or write your own.' },
        { mark: 'starters', say: 'Pick one of these small films. One you can afford leaves room for a second.' },
        { mark: 'kinds', say: 'Choose how to start. A small film is the easiest one to pay for, and all of it can be changed.' },
        { mark: 'new-film', say: 'Start a new film here. Scripts that agents have sent are under Projects, Incoming.' },
      ]),
    },
    {
      id: 'writer', title: 'Get it written', tab: 'script', done: at >= 1, to: go('script'), at: teamHas('writing') ? next : [...talks, { mark: 'writer-go' }, { mark: 'writer', say: 'Press Find a writer. The writer sets the ceiling for everything after, and better ones cost more.' }],
      say: teamHas('writing') ? `Your team is looking for a writer. ${move}` : 'Press See who can write it. The writer sets the ceiling for everything after, and better ones cost more.',
    },
    { id: 'clock', title: 'Let time pass', done: at >= 2, to: go(''), at: next, say: move },
    { id: 'draft', title: 'Read the draft', tab: 'script', move: { label: 'Keep this draft', to: go('cast') }, done: seen('draft') || at >= 3 || f?.directorId != null, to: go('script'), at: [{ mark: 'revise', say: 'Every choice gives something and takes something. Pay for one, or cancel and go on with the draft you have.' }, { mark: 'report' }], say: "The reader's report says what is weak. You can ask for another draft now, and not once people have signed. You do not have to." },
    {
      id: 'director', title: 'Hire a director', tab: 'cast', done: at >= 3 || f?.directorId != null, to: go('cast'), at: teamHas('casting') ? next : [...talks, { mark: 'director-go' }, { mark: 'director', say: 'Press Hire beside Director. A good one lifts everyone, and actors care who it is.' }],
      say: teamHas('casting') ? `Your team is hiring. ${move}` : 'Press See who can direct it. A good one lifts everyone, and actors care who it is.',
    },
    {
      id: 'cast', title: 'Cast the roles', tab: 'cast', done: at >= 3 || casting, to: go('cast'), at: teamHas('casting') ? next : [...talks, { mark: 'role' }],
      say: teamHas('casting') ? `Your team is casting. ${move}` : `Press Cast beside a role.${f ? ` ${missingRoles(f).length} still to fill.` : ''} Fit is how well someone plays the part. Fame sells the opening. A small film rarely needs a star.`,
    },
    {
      id: 'greenlight', title: 'Give the greenlight', tab: 'budget', done: at >= 3, to: go('budget'),
      at: [
        { mark: 'sure', say: 'This is the commitment. Fees and dates become contracts, and the money goes out as you shoot.' },
        ...(late ? [{ mark: 'dates', say: 'The start is too soon to prepare for. Move Cameras roll to a later week.' }] : []),
        ...(over ? [{ mark: 'raise', say: 'The people you signed cost more than the plan. Raise the budget to cover them, or lower another part of it.' }] : []),
        ...(short ? [{ mark: 'investors', say: 'You cannot pay for this alone. Investors can cover part of it for a share of what it earns. Or make the budget smaller.' }] : []),
        { mark: 'greenlight' },
      ],
      say: wrong.length ? wrong[0]! : 'Check the total, then press Greenlight. It asks once more before anything is paid.',
    },
    { id: 'shoot', title: 'Shoot it', done: at >= 5, to: go('budget'), at: next, say: `The team is at work. You will be asked if something goes wrong. ${move}` },
    { id: 'test', title: 'Show it to a test audience', tab: 'budget', move: { label: 'Skip the test' }, done: seen('test') || at >= 6 || !!f?.test, to: go('budget'), at: [{ mark: 'test' }], say: 'Optional. A private screening shows what a crowd likes while there is still time to change it. It costs a little and never leaks.' },
    { id: 'finish', title: 'Finish the edit', done: at >= 7 || (at === 6 && f!.screened !== null), to: go('budget'), at: next, say: `Critics see it when it is done, and distributors decide after that. ${move}` },
    {
      id: 'sell', title: 'Find its way to audiences', tab: 'release', done: at >= 7 || placed, to: go('release'),
      at: teamHas('release') ? next : [
        { mark: 'sign', say: 'Read what they take and what is left for you. Signing ends the other offers for the same places.' },
        { mark: 'sign-digital', say: 'One payment, and no box office. It is certain and usually small.' },
        { mark: 'services', say: 'Each service wants a different kind of film, and its price is final. Sell to one, or look at the other two ways above.' },
        { mark: 'deal', say: 'This is the whole contract. Accept it, counter it once, or close it and look at the others.' },
        ...plan.slice(0, 2),
        ...(f?.release ? [{ mark: 'places', say: 'Now choose where you open it. North America alone is plenty for a small film. Every place needs its own share of the campaign.' }] : []),
        ...(f?.release ? [] : [{ mark: 'own-release', say: 'Pick a date to start. You pay for the campaign and keep the distributor\'s share.' }]), { mark: 'offers' }, { mark: 'ways' },
      ],
      say: teamHas('release') ? `Your team is arranging the release. ${move}` : 'There are up to three ways to release it. Each says what you are paid now, what you have to pay and who does the work.',
    },
    { id: 'date', title: 'Set the date and the campaign', tab: 'release', done: at >= 7 || (!!f?.digitalOnly), to: go('release'), at: plan, say: 'Look for a week that suits the film with nothing like it nearby.' },
    { id: 'open', title: 'Opening day', done: out, to: go('release'), at: next, say: `Time stops when the first weekend is in. ${move}` },
    { id: 'results', title: 'See how it went', tab: 'results', move: { label: 'Follow the money', to: go('money') }, done: seen('results') || (!!f?.digitalOnly && at >= 9), to: go('results'), at: [{ mark: 'results' }], say: 'The opening shows how well it was sold. The weeks after show whether people liked it. A film people love falls slowly. One they do not is gone in a month.' },
    { id: 'money', title: 'Follow the money', tab: 'money', last: true, done: seen('money'), to: go('money'), at: [{ mark: 'pnl' }], say: f?.digitalOnly ? 'This page is what the film cost and what the service paid. The rights come back to you when the license ends.' : 'Box office is what tickets took. This page is what reached you, after theatres, fees and investors. Home income keeps arriving for years.' },
  ];
}
