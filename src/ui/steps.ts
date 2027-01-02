import { advises, hands } from '../engine/systems/authority';
import type { Goal } from '../engine/advance';
import { greenlightProblems, teamCannotStart, uncovered } from '../engine/commands';
import { filmCost, sum } from '../engine/core';
import { planCheck } from '../engine/insight/readiness';
import { canFound } from '../engine/systems/franchise';
import { missingRoles } from '../engine/systems/production';
import { blocks } from '../engine/insight/inbox';
import type { Film, GameState, Job } from '../engine/types';
import { dateShort, inWeeks, STAGE_LABEL, usd } from './format';

const worldwide = (f: Film) => sum(f.gross);

export interface Step {
  title: string;
  detail: string;
  /** Part of the film page that handles it. */
  tab: string | null;
  cta: string | null;
  /** Waiting on the player, as opposed to on time. */
  mine: boolean;
  /** For a film waiting on time: how far to let it run, and what to call that. */
  run: { goal: Goal; label: string } | null;
}
export function nextStep(s: GameState, f: Film): Step {
  const go = (title: string, detail: string, tab: string, cta: string): Step => ({ title, detail, tab, cta, mine: true, run: null });
  const wait = (title: string, detail: string, tab: string | null = null, label?: string): Step => ({ title, detail, tab, cta: null, mine: false, run: label ? { goal: { kind: f.stage === 'scheduled' ? 'opening' : 'moment', filmId: f.id }, label } : null });
  // A team that may advise has its proposal ready within the week. Until it has come back empty-handed, there is nothing the player must do first.
  const coming = (job: Job, ref: string) => advises(s, f, job) && !s.inbox.some((n) => n.ref === `h${f.id}/${ref}`);
  const writer = f.script.writerId !== null ? s.talent[f.script.writerId]! : null;
  // With casting in the team's hands, the next thing to look at is the finished package.
  const script = hands(s, f, 'casting') ? (hands(s, f, 'greenlight') ? 'Advance to the next news' : 'Advance until it is ready to greenlight') : f.revision ? 'Advance to the new draft' : 'Advance to the finished script';
  // A budget nobody has chosen comes before anybody is hired against it.
  const look = planCheck(s, f);
  const unsure = look && go(look.kind === 'beyond' ? 'Settle the budget first' : 'The budget is from before the story changed', look.kind === 'beyond' ? `${f.unset === 'bought' ? `It came with a plan of ${usd(look.plan)}` : f.unset ? `The plan is ${usd(look.plan)}` : `${usd(look.plan)} was approved`}, and you can put ${usd(look.reach)} into it today. Set a figure you can fund, make the story smaller, or hold it.` : `${usd(look.plan)} is approved. The story as it is now usually costs ${usd(look.low)} to ${usd(look.high)}.`, 'plan', 'Review the budget');
  switch (f.stage) {
    case 'concept':
      if (unsure) return unsure;
      if (hands(s, f, 'writing')) return wait('Your team is hiring a writer', 'They keep trying each week.', 'script', script);
      if (coming('writing', 'writer')) return wait('Your team is looking for a writer', 'They bring you a name and a price before anybody signs. You can still choose one yourself.', 'script', 'Advance to their proposal');
      return go('Hire a writer', 'Shape the idea and its characters first. They are fixed once writing begins.', 'script', 'Find a writer');
    case 'writing':
      return wait(f.revision ? 'The screenplay is being revised' : 'The screenplay is being written', `${writer?.name ?? 'The writer'} delivers ${inWeeks(f.weeksLeft)}.`, 'script', script);
    case 'packaging': {
      if (unsure) return unsure;
      const roles = missingRoles(f);
      if (hands(s, f, 'casting') && (roles.length || f.directorId === null)) return wait('Your casting team is working', `${f.directorId === null ? 'A director and ' : ''}${roles.length} role${roles.length === 1 ? '' : 's'} still to fill. They keep trying each week.`, 'cast', script);
      if (coming('casting', 'people') && (roles.length || f.directorId === null)) return wait(f.directorId === null ? 'Your team is looking for a director' : 'Your team is putting a cast together', 'They bring you names and prices before anybody signs. You can still choose people yourself.', 'cast', 'Advance to their proposal');
      if (f.directorId === null) return go('Hire a director', 'The script is ready. A director first makes casting easier.', 'cast', 'Find a director');
      if (roles.length) return go(`Cast ${roles.length === 1 ? roles[0]!.name : `${roles.length} more roles`}`, 'Roles marked minor fill themselves with day players.', 'cast', 'Open casting');
      const p = greenlightProblems(s, f);
      const stuck = teamCannotStart(s, f);
      if (hands(s, f, 'greenlight') && !stuck) return wait('Your team is about to start it', 'The package is complete. They greenlight it in the coming week.', 'budget', 'Advance to the first reviews');
      if (hands(s, f, 'greenlight') && !p.length) return go('Your team cannot start it', `${stuck} You can still greenlight it yourself.`, 'budget', 'Review and greenlight');
      return p.length ? go('Almost ready to greenlight', p[0]!, 'budget', 'Review the package') : go('Ready to greenlight', 'The package is complete. Check the budget and dates, then commit.', 'budget', 'Review and greenlight');
    }
    case 'preproduction': {
      const roles = missingRoles(f);
      if (f.directorId === null) return go('The film has lost its director', 'Shooting cannot start without one.', 'cast', 'Find a director');
      if (roles.length) return go(`${roles[0]!.name} needs an actor`, 'Shooting cannot start with a role open.', 'cast', 'Recast');
      return wait('Preparing to shoot', `Cameras roll ${inWeeks(f.plan.start - s.week)}, ${dateShort(s, f.plan.start)}.`, 'budget', 'Advance to the first reviews');
    }
    case 'shooting':
      return wait('Shooting', `About ${f.weeksLeft} week${f.weeksLeft === 1 ? '' : 's'} of photography left.`, 'budget', 'Advance to the first reviews');
    case 'post':
      return wait('In the edit', `A finished film ${inWeeks(f.weeksLeft)}. Critics see it first.`, 'budget', 'Advance to the first reviews');
    case 'finished': {
      if (f.screened === null) return wait('Finished', 'Critics see it next week.', null, 'Advance to the first reviews');
      // It had nowhere to open and the player chose to leave it. Nothing asks about it again until something changes.
      if (f.stuck?.fresh) return go('Somebody new is interested', 'Their offer was not there when you put the film on hold, or is far better than it was.', 'release', 'See who it is');
      if (f.stuck) return { ...wait('Finished, and waiting', 'Nobody has to do anything. You hear about it if a new buyer or opening turns up.', 'release'), cta: 'See where it stands' };
      if (hands(s, f, 'release')) return wait('Your team is arranging the release', 'They will pick the best route they can find.', 'release', 'Advance until they are done');
      if (advises(s, f, 'release') && !f.deals.length) return wait('Your team is comparing the ways out', 'They bring you one plan with its terms. You can still choose a way yourself.', 'release', 'Advance to their plan');
      const live = s.distributionOffers.filter((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final'));
      if (f.deals.length && uncovered(f).length === 0) return go('Set the release date', 'Every territory is sold. Pick a date and confirm.', 'release', 'Plan the release');
      if (live.length) return go(`${live.length} distribution offer${live.length === 1 ? '' : 's'}`, `Good until ${dateShort(s, Math.min(...live.map((o) => o.expires)))}. You can also release it yourself.`, 'release', 'Compare offers');
      return go('Plan the release', f.deals.length ? 'Some territories are still unsold.' : 'No distributor is bidding. Release it yourself or sell it to a streaming service.', 'release', 'Plan the release');
    }
    case 'scheduled':
      return wait(`Opens ${dateShort(s, f.release!.week)}`, !f.release!.selfReleased.length ? 'Your distributor is running the campaign.' : f.campaign?.budget ? `Campaign running, ${usd(f.campaign.spent)} of ${usd(f.campaign.budget)} spent.` : f.brief.budget === 0 ? 'No paid advertising, $0 approved.' : f.brief.budget === null ? 'Advertising is not decided.' : 'No campaign planned yet.', 'release', 'Advance to opening weekend');
    case 'released':
      return wait('In theatres', `Week ${f.release!.weeks.length + 1} begins now. ${usd(worldwide(f))} so far.`, 'results', 'Advance to the end of its run');
    case 'shelved':
      return go('On the shelf', 'You can bring it back or sell it to a digital service.', 'release', 'Decide its future');
    default:
      return wait(STAGE_LABEL[f.stage], '', null);
  }
}
/**
 * The one thing to do about a film now. It is the next step, unless something more pressing is waiting: an open question, talks that have begun,
 * or a buyer for a film already playing. The film page and every list of films ask this, so they always agree.
 */
export interface Act extends Step {
  /** `decide` opens the question itself, `new` starts the follow-up, `resume` takes a project off hold. */
  does: 'tab' | 'run' | 'decide' | 'new' | 'resume' | null;
}
/** The same step once the player is already looking at the right part of the page: what to press, and what the button says. */
export function onPage(step: Act, f: Film): { mark: string; label: string; press: boolean } | null {
  if (step.does !== 'tab' || !step.mine) return null;
  if (step.tab === 'script') return { mark: 'writer', label: 'See who can write it', press: true };
  if (step.tab === 'cast') return f.directorId === null ? { mark: 'director', label: 'See who can direct it', press: true } : { mark: 'role', label: 'See who can play it', press: true };
  if (step.tab === 'budget') return { mark: 'greenlight', label: step.title.startsWith('Ready') ? 'Check and greenlight' : 'Show me', press: step.title.startsWith('Ready') };
  if (step.tab === 'release') return f.release ? { mark: 'own-release', label: 'Go to the plan', press: false } : { mark: 'ways', label: 'Show me the choices', press: false };
  if (step.tab === 'results') return { mark: 'late', label: 'Show me the offers', press: false };
  return null;
}
export function primaryStep(s: GameState, f: Film): Act {
  const step = nextStep(s, f);
  const go = (title: string, detail: string, tab: string, cta: string, mine = true): Act => ({ title, detail, tab, cta, mine, run: null, does: 'tab' });
  // The question time waits for comes before one that can be left.
  const own = s.decisions.filter((d) => d.filmId === f.id);
  const asked = own.find(blocks) ?? own[0];
  if (asked) return { title: asked.title, detail: blocks(asked) ? 'Time waits for your answer.' : asked.expires > s.week ? `Open until ${dateShort(s, asked.expires)}.` : 'Open this week.', tab: null, cta: 'Answer it', mine: true, run: null, does: 'decide' };
  if (f.stage === 'concept' || f.stage === 'packaging') {
    const talks = f.stage === 'concept' && hands(s, f, 'writing') || f.stage === 'packaging' && hands(s, f, 'casting') ? undefined : Object.values(s.negotiations).find((n) => n.filmId === f.id && n.status === 'open' && n.attempts > 0 && s.talent[n.talentId]);
    if (talks) return go(`In talks with ${s.talent[talks.talentId]!.name}`, `${3 - talks.attempts === 1 ? 'One offer' : `${3 - talks.attempts} offers`} left before they walk away.`, f.stage === 'concept' ? 'script' : 'cast', 'Finish the talks');
  }
  if (f.stage === 'released' || f.stage === 'library') {
    const buyers = s.distributionOffers.filter((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final')).length;
    if (buyers) return go(`${buyers} new distribution offer${buyers === 1 ? '' : 's'}`, 'For territories you have not sold.', 'results', 'Compare offers');
    if (s.digitalOffers.some((o) => o.filmId === f.id && o.status === 'open')) return go('A digital service wants it next', 'One exclusive window, sold once.', 'results', 'See the offer');
  }
  if (f.stage === 'held') return { title: 'On hold', detail: `${f.held ? `Since ${dateShort(s, f.held.week)}. ` : ''}The script is as you left it.`, tab: null, cta: 'Pick it up again', mine: false, run: null, does: 'resume' };
  if (f.stage === 'released') return { ...step, cta: 'View results', does: 'tab' };
  if (f.stage === 'library' && !f.digitalOnly) {
    const fresh = f.release?.weeks.length ? s.week - f.release.weeks.at(-1)!.week : 999;
    if (canFound(s, f) && sum(f.gross) > filmCost(f) * 2 && f.reception!.audience >= 7.2 && fresh < 52) return { title: 'Its run is over', detail: 'A hit that audiences loved. The story could go on.', tab: null, cta: 'Develop a follow-up', mine: false, run: null, does: 'new' };
    return go('Its run is over', '', 'money', 'View final result', false);
  }
  return { ...step, does: step.cta ? 'tab' : step.run ? 'run' : null };
}
/** Where a film stands inside its stage, in a few words. */
export function progressOf(s: GameState, f: Film): string {
  switch (f.stage) {
    case 'concept': return hands(s, f, 'writing') ? 'Your team is looking for a writer' : 'No writer yet';
    case 'writing': return `${f.revision ? 'Next draft' : 'Draft'} due ${inWeeks(f.weeksLeft)}`;
    case 'packaging': { const jobs = f.characters.filter((c) => c.importance !== 'minor').length + 1; const open = missingRoles(f).length + (f.directorId === null ? 1 : 0); return `${jobs - Math.min(jobs, open)} of ${jobs} jobs filled`; }
    case 'preproduction': return `Cameras roll ${inWeeks(f.plan.start - s.week)}`;
    case 'shooting': { const all = Math.max(f.plan.shootWeeks, s.week - f.plan.start + f.weeksLeft); return `Week ${Math.max(1, Math.min(all, all - f.weeksLeft + 1))} of ${all}`; }
    case 'post': return `Finished ${inWeeks(f.weeksLeft)}`;
    case 'finished': { const n = s.distributionOffers.filter((o) => o.filmId === f.id && (o.status === 'open' || o.status === 'final')).length; return f.screened === null ? 'Critics see it next week' : n ? `${n} offer${n === 1 ? '' : 's'}` : f.deals.length ? 'Sold, not dated' : 'No distributor yet'; }
    case 'scheduled': return `Opens ${dateShort(s, f.release!.week)}`;
    case 'released': return f.release!.weeks.length ? `Week ${f.release!.weeks.length}, ${usd(worldwide(f))}` : 'Opens this week';
    default: return '';
  }
}
