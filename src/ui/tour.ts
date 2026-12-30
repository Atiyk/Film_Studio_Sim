import { uncovered } from '../engine/commands';
import type { Film, GameState } from '../engine/types';
import { missingRoles } from '../engine/systems/production';
import { href } from './href';
import { nextStep } from './steps';

/** One thing to learn, at the moment the first film needs it. */
export interface Lesson {
  id: string;
  title: string;
  say: string;
  /** Controls that belong to it, deepest first. The first one on screen is pointed at. */
  at: { mark: string; say?: string }[];
  /** Where those controls are. */
  to: string;
  /** Read and acknowledged, rather than done. */
  read?: boolean;
  done: boolean;
}
const ORDER: Film['stage'][] = ['concept', 'writing', 'packaging', 'preproduction', 'shooting', 'post', 'finished', 'scheduled', 'released', 'library'];
/** The film being followed: the one it was given, or another if that one is gone. */
export function tourFilm(s: GameState): Film | null {
  const own = s.settings.tour.filmId !== null ? s.films[s.settings.tour.filmId] : undefined;
  if (own && ORDER.includes(own.stage) && own.studioId === s.playerId) return own;
  return Object.values(s.films).filter((f) => f.studioId === s.playerId && ORDER.includes(f.stage) && f.stage !== 'library').sort((a, b) => ORDER.indexOf(b.stage) - ORDER.indexOf(a.stage) || a.id - b.id)[0] ?? null;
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
  const offers = !!f && s.distributionOffers.some((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final'));
  const placed = !!f && (f.digitalOnly || (f.deals.length > 0 && uncovered(f).length === 0) || (f.release?.selfReleased.length ?? 0) > 0);
  const out = !!f && (f.digitalOnly || (f.release?.weeks.length ?? 0) > 0);
  const next = [{ mark: 'skip' }, { mark: 'advance', say: 'Open the arrow beside Next week and choose Until I have to decide. Time runs until something needs you.' }];
  const move = `Press ${(f && nextStep(s, f).run?.label) || 'Go to the next decision'}. Time stops sooner if something needs you.`;
  const casting = !!f && missingRoles(f).length === 0;
  return [
    {
      id: 'idea', title: 'Pick a story', done: at >= 0, to: href('new'),
      say: 'Every film starts as an idea of yours or a script an agent sends in.',
      at: [
        { mark: 'approve', say: 'Change anything you like. Nothing is paid yet. If you would rather not hire people one by one, choose My team. Then add it to the slate.' },
        { mark: 'generate', say: 'Pick one of the small first films, or generate your own. A film you can afford leaves room for a second one.' },
        { mark: 'new-film', say: 'Start a new film here. Scripts that agents have sent are under Projects, Incoming.' },
      ],
    },
    {
      id: 'writer', title: 'Get it written', done: at >= 1, to: go('script'), at: f?.delegate.writing ? next : [{ mark: 'offer', say: 'You get three offers. A refusal raises the price, so start low but not too low.' }, { mark: 'writer' }],
      say: f?.delegate.writing ? `Your team is looking for a writer. ${move}` : 'The writer sets the ceiling for everything after. Better writers cost more. You can hire one yourself or let your team do it.',
    },
    { id: 'clock', title: 'Let time pass', done: at >= 2, to: go(''), at: next, say: move },
    { id: 'draft', title: 'Read the draft', read: true, done: seen('draft') || at >= 3 || f?.directorId != null, to: go('script'), at: [{ mark: 'report' }], say: "The reader's report says what is weak. Another draft is cheap now and impossible once people sign on." },
    {
      id: 'director', title: 'Hire a director', done: at >= 3 || f?.directorId != null, to: go('cast'), at: f?.delegate.casting ? next : [{ mark: 'offer', say: 'Check the dates and the fee, then make an offer. Three offers, and each refusal costs you.' }, { mark: 'director' }],
      say: f?.delegate.casting ? `Your team is hiring. ${move}` : 'Look at how well they suit this film, what they ask for and whether they are free. Directors care who they work with.',
    },
    {
      id: 'cast', title: 'Cast the roles', done: at >= 3 || casting, to: go('cast'), at: f?.delegate.casting ? next : [{ mark: 'offer' }, { mark: 'role' }],
      say: f?.delegate.casting ? `Your team is casting. ${move}` : 'Fit is how well someone plays the part. Fame sells the opening weekend. They are different things, and a small film rarely needs a star.',
    },
    { id: 'greenlight', title: 'Give the greenlight', done: at >= 3, to: go('budget'), at: [{ mark: 'greenlight' }], say: 'This is the commitment. Fees and dates become contracts, and the money goes out as you shoot. The list beside the button says what is still missing.' },
    { id: 'shoot', title: 'Shoot it', done: at >= 5, to: go('budget'), at: next, say: `The team is at work. You will be asked if something goes wrong. ${move}` },
    { id: 'test', title: 'Show it to a test audience', read: true, done: seen('test') || at >= 6 || !!f?.test, to: go('budget'), at: [{ mark: 'test' }], say: 'Optional. A private screening shows what a crowd likes while there is still time to change it. It costs a little and never leaks.' },
    { id: 'finish', title: 'Finish the edit', done: at >= 7 || (at === 6 && f!.screened !== null), to: go('budget'), at: next, say: `Critics see it when it is done, and distributors decide after that. ${move}` },
    {
      id: 'sell', title: 'Find its way to audiences', done: at >= 7 || placed, to: go('release'), at: f?.delegate.release ? next : [{ mark: offers ? 'offers' : 'own-release' }, { mark: 'own-release' }],
      say: f?.delegate.release ? `Your team is arranging the release. ${move}` : offers ? 'A distributor pays for the campaign, keeps a fee and recovers its costs first. Releasing it yourself keeps more and risks your own money. Selling to a digital service is certain and small.' : 'Nobody is bidding. Release it yourself in a few theatres, or sell it to a digital service.',
    },
    { id: 'date', title: 'Set the date and the campaign', done: at >= 7 || (!!f?.digitalOnly), to: go('release'), at: [{ mark: 'confirm' }, { mark: 'date' }], say: 'Look for a week that suits the film with nothing like it nearby. If you release it yourself, plan a campaign and book theatres too. Then confirm.' },
    { id: 'open', title: 'Opening day', done: out, to: go('release'), at: next, say: `Time stops when the first weekend is in. ${move}` },
    { id: 'results', title: 'See how it went', read: true, done: seen('results') || (!!f?.digitalOnly && at >= 9), to: go('results'), at: [{ mark: 'results' }], say: 'The opening shows how well it was sold. The weeks after show whether people liked it. Some films take weeks to find their crowd.' },
    { id: 'money', title: 'Follow the money', read: true, done: seen('money'), to: go('money'), at: [{ mark: 'pnl' }], say: f?.digitalOnly ? 'This page is what the film cost and what the service paid. The rights come back to you when the license ends.' : 'Box office is what tickets took. This page is what reached you, after theatres, fees and investors. Home income keeps arriving for years.' },
  ];
}
