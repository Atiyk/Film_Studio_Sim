import { hands } from './authority';
import { line } from '../config/lines';
import { CHANNELS, CHANNEL_IDS } from '../config/marketing';
import { REGIONS } from '../config/regions';
import { news, rngFor, spendable, sum } from '../core';
import { agreePlan, approveAds, payAds, unplanned } from './approval';
import { clamp } from '../rng';
import type { CampaignEvent, Film, GameState } from '../types';
import { angleFit, angleMismatch, autoMix, bestAngle, dealFor } from './marketing';
import { ask, money } from './production';

const note = (s: GameState, f: Film, kind: CampaignEvent['kind'], text: string, good: boolean) => {
  f.campaign!.log.push({ week: s.week, kind, text, good });
  if (f.campaign!.log.length > 20) f.campaign!.log.shift();
};
/** Changes how much people want to see the film. Log-odds, so the same event matters less to a sure thing. */
export function addBuzz(f: Film, amount: number, region: number | null = null): void {
  const b = f.campaign!.buzz;
  for (let r = 0; r < b.length; r++) if (region === null || r === region) b[r] = Math.round(clamp(b[r]! + amount, -0.5, 0.6) * 1000) / 1000 + 0; // never -0, which a save would not keep
}
/** Whether the player runs this campaign and wants to be asked. */
const mine = (s: GameState, f: Film) => f.studioId === s.playerId && !hands(s, f, 'release') && !hands(s, f, 'marketing') && f.release!.selfReleased.length > 0;

/**
 * Something may happen to a campaign this week. Every event has a cause in the film, its people or its
 * plan, and moves interest or awareness by a bounded amount.
 */
export function campaignEvents(s: GameState, f: Film): void {
  const c = f.campaign;
  const rel = f.release;
  if (!c || !rel || s.week < c.startWeek || s.week > rel.week + 1 || c.budget < 40_000) return;
  const rng = rngFor(s, 'reception');
  if (!rng.chance(0.075)) return;
  const weeks = rel.week - s.week;
  const fit = angleFit(s, f, c.angle);
  const star = f.characters.filter((x) => x.actorId !== null && x.importance !== 'minor').map((x) => s.talent[x.actorId!]!).sort((a, b) => b.fame - a.fame)[0];
  const crowd = f.craft?.crowd ?? 58;
  const own = rel.selfReleased.length ? rel.selfReleased : REGIONS.map((_, r) => r).filter((r) => dealFor(f, r));
  const want = f.interest[0];
  const kinds = [
    { id: 'viral', w: weeks > 1 ? 0.5 + fit * 1.2 + (c.mix.social ?? 0) / 60 : 0 },
    { id: 'trailer', w: weeks > 2 ? 1.5 - fit * 1.1 + (crowd < 52 ? 0.6 : 0) : 0 },
    { id: 'interview', w: star && star.fame > 22 && weeks > 0 ? 0.9 : 0 },
    { id: 'region', w: own.length > 1 ? 0.8 : 0 },
    { id: 'reactions', w: f.screened !== null && weeks <= 4 && weeks >= 0 ? 1.4 : 0 },
    { id: 'conversion', w: weeks > 1 && f.awareness[0] > 0.22 && want < 0.2 ? 1.6 : 0 },
    { id: 'audience', w: weeks > 2 && c.mismatch > 0.2 ? 1.8 : 0 },
  ] as const;
  const kind = rng.weighted(kinds, (k) => k.w).id;
  const player = mine(s, f);
  const push = clamp(Math.round((c.budget * 0.12) / 1000) * 1000, 10_000, 6e6);
  const canPush = spendable(s, s.studios[f.studioId]!) > push;

  if (kind === 'viral') {
    addBuzz(f, rng.range(0.07, 0.17));
    note(s, f, 'viral', 'A clip from the trailer spread far beyond the usual crowd.', true);
    if (player && canPush) question(s, f, 'campaign', `The ${f.title} trailer is everywhere`, 'People who never watch trailers are sharing this one. Interest is up. More money now would travel further than usual.', [
      { id: 'push', label: `Add ${money(push)} this week`, detail: 'Buys more awareness than the same money would next month.' },
      { id: 'ride', label: 'Let it run', detail: 'Enjoy the lift at no cost.' },
    ], 'ride', { push, k: 1 });
    else if (!player && s.studios[f.studioId]!.ai && f.budget.physical > 40e6) news(s, { kind: 'hit', text: line(s, 'trailerLoved', f.id, { film: f.title }), filmId: f.id, studioId: f.studioId, weight: 1 });
  } else if (kind === 'trailer') {
    const hit = -rng.range(0.07, 0.17);
    addBuzz(f, hit);
    note(s, f, 'trailer', 'The trailer landed badly. Comments call it confusing.', false);
    const cost = Math.max(8_000, Math.round((c.budget * 0.04) / 1000) * 1000);
    if (player) question(s, f, 'campaign', `The trailer for ${f.title} is not working`, 'Viewers come away unsure what the film is. Interest has slipped.', [
      { id: 'recut', label: `Cut a new trailer, ${money(cost)}`, detail: 'Usually wins back most of what was lost.' },
      { id: 'stay', label: 'Keep it', detail: 'Save the money and trust the rest of the campaign.' },
    ], 'stay', { cost, hit: Math.round(hit * 1000), k: 2 });
    else if (rng.chance(0.6)) {
      // A new cut is paid for like everything else. A team with nothing left to spend lives with the old one.
      if (rel.selfReleased.length && cost > unplanned(s, f)) return;
      if (rel.selfReleased.length) payAds(s, f, cost);
      addBuzz(f, -hit * 0.6);
    }
  } else if (kind === 'interview' && star) {
    const good = rng.chance(clamp(0.45 + (star.skills[1] - 50) / 130 + (star.traits.includes('outgoing') ? 0.2 : 0) - (star.traits.includes('temperamental') ? 0.2 : 0), 0.1, 0.92));
    addBuzz(f, (good ? rng.range(0.03, 0.1) : -rng.range(0.03, 0.09)) * (0.5 + star.fame / 90));
    note(s, f, 'interview', good ? `${star.name} charmed everyone in a long interview.` : `${star.name} gave an interview that made more headlines than the film.`, good);
  } else if (kind === 'region') {
    const r = rng.weighted(own, (x) => f.interest[x]! * REGIONS[x]!.population ** 0.3);
    addBuzz(f, rng.range(0.08, 0.2), r);
    note(s, f, 'region', `Tracking in ${REGIONS[r]!.name} is well ahead of expectations.`, true);
    if (player && rel.selfReleased.includes(r) && own.length > 1 && c.regions[r]! < 0.85) question(s, f, 'campaign', `${REGIONS[r]!.name} is responding to ${f.title}`, 'Local audiences have taken to it. You could lean in by moving part of the remaining campaign there.', [
      { id: 'shift', label: `Move a fifth of the spend to ${REGIONS[r]!.name}`, detail: 'Total budget stays the same. Other regions get less.' },
      { id: 'stay', label: 'Keep the plan', detail: 'The lift there stays either way.' },
    ], 'stay', { region: r, k: 3 });
  } else if (kind === 'reactions') {
    const x = clamp((crowd - 61) / 60 + rng.normal(0, 0.03), -0.16, 0.18);
    addBuzz(f, x);
    note(s, f, 'reactions', x > 0.02 ? 'Early audiences are telling their friends.' : x < -0.02 ? 'Early audiences left lukewarm, and said so.' : 'Early reactions were polite.', x > 0.02);
  } else if (kind === 'conversion') {
    note(s, f, 'conversion', 'People have heard of the film, but few plan to go.', false);
    if (player) question(s, f, 'campaign', `Awareness of ${f.title} is not turning into interest`, 'The ads are being seen. They are not persuading. The team suggests moving money out of broad advertising and into interviews, previews and trailers.', [
      { id: 'retarget', label: 'Change the channel mix', detail: 'Same budget, aimed at persuading people instead of reaching more of them.' },
      { id: 'stay', label: 'Stay the course', detail: 'Reach still matters if the reviews are good.' },
    ], 'stay', { k: 4 });
  } else {
    addBuzz(f, -rng.range(0.03, 0.09));
    note(s, f, 'audience', 'The campaign is drawing the wrong crowd.', false);
    const better = bestAngle(s, f);
    if (player && better !== c.angle) question(s, f, 'campaign', `The campaign for ${f.title} is reaching the wrong people`, 'Those most excited by the ads are not the ones who will enjoy the film. They may feel misled on opening night.', [
      { id: 'honest', label: 'Sell the film it is', detail: 'Switches to the pitch that fits best. A few percent of the budget is lost in the change.' },
      { id: 'stay', label: 'Keep the current pitch', detail: 'A bigger opening, perhaps, and a steeper fall.' },
    ], 'stay', { k: 5 });
    else if (better !== c.angle && (s.studios[f.studioId]!.ai || hands(s, f, 'marketing')) && rng.chance(0.5)) retarget(s, f);
  }
}
function question(s: GameState, f: Film, kind: 'campaign', title: string, body: string, options: { id: string; label: string; detail: string }[], fallback: string, data: Record<string, number>): void {
  if (s.decisions.some((d) => d.kind === 'campaign' && d.filmId === f.id)) return;
  ask(s, { kind, film: f, title, body, options, fallback, weeks: 1, data });
}
function retarget(s: GameState, f: Film): void {
  const c = f.campaign!;
  c.angle = bestAngle(s, f);
  c.mismatch = angleMismatch(s, f, c.angle);
}
export function answerCampaign(s: GameState, f: Film, data: Record<string, number>, choice: string): void {
  const c = f.campaign;
  if (!c || !f.release) return;
  if (choice === 'push') {
    addMoney(f, data.push!);
    agreePlan(s, f);
    addBuzz(f, 0.05);
    note(s, f, 'spend', `Added ${money(data.push!)} while people were talking.`, true);
  } else if (choice === 'recut') {
    approveAds(s, f, Math.max(0, data.cost! - unplanned(s, f)));
    payAds(s, f, data.cost!);
    addBuzz(f, (-data.hit! / 1000) * rngFor(s, 'reception').range(0.5, 1.25));
    note(s, f, 'trailer', 'A new trailer went out.', true);
  } else if (choice === 'shift') {
    const r = data.region!;
    const own = f.release.selfReleased.filter((x) => x !== r);
    const take = own.reduce((a, x) => a + c.regions[x]!, 0);
    const move = Math.min(0.2, take * 0.6);
    for (const x of own) c.regions[x]! -= (move * c.regions[x]!) / Math.max(1e-9, take);
    c.regions[r]! += move;
    note(s, f, 'region', `Moved spending toward ${REGIONS[r]!.name}.`, true);
  } else if (choice === 'retarget') {
    const mix = autoMix(s, f, c.budget);
    for (const ch of CHANNEL_IDS) mix[ch] = Math.round((mix[ch] ?? 0) * (CHANNELS[ch].persuasion > 0.6 ? 2 : 0.6));
    const t = sum(Object.values(mix)) || 1;
    for (const ch of CHANNEL_IDS) mix[ch] = Math.round((mix[ch]! / t) * 100);
    c.mix = mix;
    addBuzz(f, 0.04);
    note(s, f, 'conversion', 'Money moved from reach to persuasion.', true);
  } else if (choice === 'honest') {
    retarget(s, f);
    addBuzz(f, 0.04);
    const lost = (c.budget - c.spent) * 0.03;
    c.budget -= lost;
    note(s, f, 'audience', 'The campaign now sells the film people will actually see.', true);
  }
}
/** Adds money to the territories the studio sells itself, leaving partners' shares alone. */
export function addMoney(f: Film, amount: number): void {
  const c = f.campaign!;
  const left = Math.max(0, c.budget - c.spent);
  const own = c.regions.map((x, r) => (f.release!.selfReleased.includes(r) ? x : 0));
  const t = sum(own);
  // Nothing to add to when partners hold every territory.
  if (t <= 0) return;
  const dollars = c.regions.map((x, r) => x * left + (own[r]! / t) * amount);
  c.budget = c.spent + left + amount;
  c.regions = dollars.map((x) => x / Math.max(1, left + amount)) as typeof c.regions;
}
/** Cuts what has not been spent yet. Returns the amount saved. */
export function cutCampaign(s: GameState, f: Film, share: number): number {
  const c = f.campaign!;
  const own = sum(c.regions.map((x, r) => (f.release!.selfReleased.includes(r) ? x : 0)));
  const saved = Math.max(0, c.budget - c.spent) * own * share;
  if (saved <= 0) return 0;
  const left = c.budget - c.spent;
  const dollars = c.regions.map((x, r) => x * left * (f.release!.selfReleased.includes(r) ? 1 - share : 1));
  c.budget -= saved;
  const t = sum(dollars);
  if (t > 0) c.regions = dollars.map((x) => x / t) as typeof c.regions;
  note(s, f, 'cut', `Cut ${money(saved)} from the campaign.`, false);
  return saved;
}
/** A star's standing with the public rubs off on a film that is being sold around them. */
export function starTrouble(f: Film, amount: number): void {
  if (!f.campaign) return;
  addBuzz(f, amount);
}
