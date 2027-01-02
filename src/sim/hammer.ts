/**
 * Presses every button in the game at random, twice, at whatever moment it happens to be, and says what gave way. It is not a player: it looks for
 * money from nothing, contracts paid twice, limits that can be walked round, and refusals that change something anyway.
 */
import * as cmd from '../engine/commands';
import { BUDGET_KEYS, type FullBudget } from '../engine/systems/budget';
import { DIGITAL_BUYERS } from '../engine/config/digital';
import { FESTIVALS } from '../engine/config/festivals';
import { GENRES } from '../engine/config/genres';
import { ANGLE_IDS, CHANNEL_IDS, split, SPLITS } from '../engine/config/marketing';
import { suggestBudget } from '../engine/systems/brief';
import { STRUCTURE_IDS } from '../engine/config/story';
import { MEASURE_IDS } from '../engine/insight/standing';
import { JOBS } from '../engine/systems/authority';
import { player, sum } from '../engine/core';
import { advanceWeek } from '../engine/game';
import { before } from '../engine/insight/period';
import type { Film, GameState } from '../engine/types';
import { checkInvariants } from './invariants';

export interface Hammered { pressed: Record<string, { taken: number; refused: number }>; found: string[]; weeks: number }

/** A little generator of its own, so that pressing buttons never uses up the game's luck. */
function dice(seed: number) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, int: (n: number) => Math.floor(next() * n), pick: <T>(l: readonly T[]): T | undefined => l[Math.floor(next() * l.length)], chance: (p: number) => next() < p };
}
type Dice = ReturnType<typeof dice>;
type Press = () => cmd.Result<unknown>;
/** Amounts nobody sensible would type, along with ones they would. */
const money = (d: Dice, near: number) => d.pick([near, near * 0.5, near * 1.01, near * 3, 1, 0, -1e6, Number.NaN, 1e15, near * d.next() * 2])!;

/** One button with arguments that exist, though they may make no sense together. Null when there is nothing to press it on. */
const BUTTONS: Record<string, (s: GameState, d: Dice, f: Film | undefined) => Press | null> = {
  createProject: (s, d) => { const c = cmd.draftConcept(s, { genre: d.pick(GENRES), scope: d.pick(['contained', 'moderate', 'epic'] as const) }); const total = d.chance(0.5) ? undefined : money(d, 8e6); return Object.values(s.films).filter((f) => f.studioId === s.playerId && s.active.includes(f.id)).length > 14 ? null : () => cmd.createProject(s, c, total); },
  setBudgetTotal: (s, d, f) => f ? ((x) => () => cmd.setBudgetTotal(s, f.id, x))(money(d, 1.5e7)) : null,
  keepBudget: (s, _d, f) => f ? () => cmd.keepBudget(s, f.id) : null,
  setBudget: (s, d, f) => { if (!f) return null; const b = Object.fromEntries(BUDGET_KEYS.map((k) => [k, money(d, 2e6)])) as unknown as FullBudget; return () => cmd.setBudget(s, f.id, b); },
  raiseBudget: (s, d, f) => f ? ((x) => () => cmd.raiseBudget(s, f.id, x))(money(d, 1e6)) : null,
  offer: (s, d, f) => { if (!f) return null; const t = d.pick(Object.values(s.talent)); const c = d.pick(f.characters); if (!t) return null; const x = money(d, 1e6); return () => cmd.offer(s, f.id, t.id, t.kind === 'actor' ? c?.id ?? null : null, x); },
  courtDirector: (s, d, f) => { const t = d.pick(Object.values(s.talent).filter((x) => x.kind === 'director')); return f && t ? () => cmd.courtDirector(s, f.id, t.id) : null; },
  setBackend: (s, d, f) => { const n = f && d.pick(Object.values(s.negotiations).filter((x) => x.filmId === f.id)); const x = d.pick([0.02, 0.1, -1, 5])!; return n ? () => cmd.setBackend(s, f.id, n.talentId, x) : null; },
  holdAudition: (s, d, f) => { const t = d.pick(Object.values(s.talent).filter((x) => x.kind === 'actor')); const c = f && d.pick(f.characters); return t && c ? () => cmd.holdAudition(s, f.id, t.id, c.id) : null; },
  callPromised: (s, d, f) => { const a = d.pick(Object.values(s.agreements).filter((x) => x.studioId === s.playerId)); return f && a ? () => cmd.callPromised(s, f.id, a.talentId) : null; },
  dismiss: (s, d, f) => { const c = f && d.pick([null, ...f.characters.map((x) => x.id)]); return f && c !== undefined ? () => cmd.dismiss(s, f.id, c) : null; },
  commissionRevision: (s, d, f) => f ? ((x) => () => cmd.commissionRevision(s, f.id, x))(d.pick(['polish', 'smaller', 'bigger', 'broaden', 'places', 'people'] as const)!) : null,
  holdProject: (s, d, f) => f && d.chance(0.2) ? () => cmd.holdProject(s, f.id) : null,
  resumeProject: (s, d) => { const f = d.pick(Object.values(s.films).filter((x) => x.studioId === s.playerId && x.stage === 'held')); return f ? () => cmd.resumeProject(s, f.id) : null; },
  replaceWriter: (s, d, f) => f && d.chance(0.3) ? () => cmd.replaceWriter(s, f.id) : null,
  restructure: (s, d, f) => f ? ((x) => () => cmd.restructure(s, f.id, x))(d.pick(STRUCTURE_IDS)!) : null,
  addCharacter: (s, _, f) => f ? () => cmd.addCharacter(s, f.id) : null,
  setShootDate: (s, d, f) => f ? ((x) => () => cmd.setShootDate(s, f.id, x))(s.week + d.int(60) - 10) : null,
  setInvestors: (s, d, f) => f ? ((x) => () => cmd.setInvestors(s, f.id, x))(d.pick([0, 0.2, 0.5, 0.9, -1, 3])!) : null,
  setAim: (s, d, f) => f ? ((x) => () => cmd.setAim(s, f.id, x))(d.pick([null, s.week + d.int(70) - 8, Number.NaN])!) : null,
  setDelegation: (s, d, f) => f ? ((p, b) => () => cmd.setDelegation(s, f.id, p, { brief: { ...f.brief, budget: b } }))(Object.fromEntries(JOBS.map((j) => [j, d.pick(['manual', 'recommend', 'delegate', 'delegate', 'delegate', null] as const)!])), d.pick([null, 0, 2e6, f.adsPaid + 1e6])!) : null,
  greenlight: (s, _, f) => f ? () => cmd.greenlight(s, f.id) : null,
  abandon: (s, d, f) => f && d.chance(0.1) ? () => cmd.abandon(s, f.id) : null,
  sellProject: (s, d, f) => f && d.chance(0.2) ? () => cmd.sellProject(s, f.id) : null,
  shelve: (s, d, f) => f && d.chance(0.2) ? () => cmd.shelve(s, f.id) : null,
  unshelve: (s, d) => { const f = d.pick(Object.values(s.films).filter((x) => x.studioId === s.playerId && x.stage === 'shelved')); return f ? () => cmd.unshelve(s, f.id) : null; },
  bookTest: (s, _, f) => f ? () => cmd.bookTest(s, f.id) : null,
  recut: (s, _, f) => f ? () => cmd.recut(s, f.id) : null,
  sendToFestival: (s, d, f) => f ? ((x) => () => cmd.sendToFestival(s, f.id, x))(d.pick(FESTIVALS)!.id) : null,
  takeDistribution: (s, d) => { const o = d.pick(s.distributionOffers); return o ? () => cmd.takeDistribution(s, o.id) : null; },
  haggleDistribution: (s, d) => { const o = d.pick(s.distributionOffers); const ask = { feePct: d.pick([0.01, 0.12, 0.2, -1])!, marketing: money(d, 5e6), minimumGuarantee: money(d, 5e6) }; return o ? () => cmd.haggleDistribution(s, o.id, ask) : null; },
  setSelfRelease: (s, d, f) => f ? ((x) => () => cmd.setSelfRelease(s, f.id, x))([0, 1, 2, 3, 4, 5].filter(() => d.chance(0.5))) : null,
  setReleaseType: (s, d, f) => f ? ((x) => () => cmd.setReleaseType(s, f.id, x))(d.pick(['wide', 'limited', 'platform', 'event'] as const)!) : null,
  setTerritoryWait: (s, d, f) => f ? ((r, w) => () => cmd.setTerritoryWait(s, f.id, r, w))(d.int(6), d.int(20) - 4) : null,
  setReleaseDate: (s, d, f) => f ? ((x) => () => cmd.setReleaseDate(s, f.id, x))(s.week + d.int(40) - 6) : null,
  setCampaign: (s, d, f) => f ? ((x, a) => () => cmd.setCampaign(s, f.id, { budget: x, angle: a, mix: Object.fromEntries(CHANNEL_IDS.map((k) => [k, d.next()])), holdback: 0.1 }))(money(d, 4e6), d.pick(ANGLE_IDS)!) : null,
  briefCampaign: (s, d, f) => f ? ((x, y) => () => cmd.briefCampaign(s, f.id, x, y))(money(d, 4e6), d.pick(SHARES)!) : null,
  redirectCampaign: (s, d, f) => f ? ((x) => () => cmd.redirectCampaign(s, f.id, x))(d.pick(SHARES)!) : null,
  lookAgain: (s, _, f) => f ? () => cmd.lookAgain(s, f.id) : null,
  boostCampaign: (s, d, f) => f ? ((x) => () => cmd.boostCampaign(s, f.id, x))(money(d, 1e6)) : null,
  useBeat: (s, d, f) => f ? ((x) => () => cmd.useBeat(s, f.id, x))(d.pick(['announcement', 'trailer', 'launch', 'final', 'extension', 'awards'] as const)!) : null,
  askCircuits: (s, _, f) => f ? () => cmd.askCircuits(s, f.id) : null,
  takeExhibition: (s, d) => { const o = d.pick(s.exhibitionOffers); return o ? () => cmd.takeExhibition(s, o.id) : null; },
  haggleExhibition: (s, d) => { const o = d.pick(s.exhibitionOffers); return o ? ((ask) => () => cmd.haggleExhibition(s, o.id, ask))({ screens: d.pick([1, 500, 9000, -4])!, share: d.pick([0.4, 0.9, 5])!, weeks: d.pick([2, 40])! }) : null; },
  confirmRelease: (s, _, f) => f ? () => cmd.confirmRelease(s, f.id) : null,
  askExpansion: (s, d, f) => f ? ((r) => () => cmd.askExpansion(s, f.id, r))(d.int(6)) : null,
  sellDigital: (s, d, f) => f && d.chance(0.3) ? ((x) => () => cmd.sellDigital(s, f.id, x))(d.pick([undefined, d.int(DIGITAL_BUYERS.length)])) : null,
  takeWindow: (s, d) => { const o = d.pick(s.digitalOffers); return o ? () => cmd.takeWindow(s, o.id) : null; },
  sellHomeRights: (s, d) => { const f = d.pick(Object.values(s.films).filter((x) => x.studioId === s.playerId && x.stage === 'library')); return f ? () => cmd.sellHomeRights(s, f.id) : null; },
  buyProperty: (s, d) => { const o = d.pick(s.propertyOffers); return o ? () => cmd.buyProperty(s, o.id) : null; },
  haggleProperty: (s, d) => { const o = d.pick(s.propertyOffers); const x = money(d, 2e5); return o ? () => cmd.haggleProperty(s, o.id, x) : null; },
  optionProperty: (s, d) => { const o = d.pick(s.propertyOffers); return o ? () => cmd.optionProperty(s, o.id) : null; },
  exerciseOption: (s, d) => { const p = d.pick(cmd.optionsHeld(s)); return p ? () => cmd.exerciseOption(s, p.id) : null; },
  startFranchise: (s, d) => { const f = d.pick(Object.values(s.films).filter((x) => x.studioId === s.playerId)); return f ? () => cmd.startFranchise(s, f.id) : null; },
  listFranchise: (s, d) => { const r = d.pick(Object.values(s.franchises).filter((x) => x.ownerId === s.playerId)); const x = money(d, 1e7); return r ? () => cmd.listFranchise(s, r.id, x) : null; },
  buyFranchise: (s, d) => { const r = d.pick(s.listings); return r ? () => cmd.buyFranchise(s, r.franchiseId) : null; },
  addChapter: (s, d) => { const r = d.pick(Object.values(s.franchises).filter((x) => x.ownerId === s.playerId)); const m = d.pick(['sequel', 'spinoff', 'reboot', 'finale'] as const)!; return r && s.roadmap.filter((x) => x.franchiseId === r.id).length < 4 ? () => cmd.addChapter(s, r.id, m, s.week + 80) : null; },
  signAgreement: (s, d) => { const t = d.pick(Object.values(s.talent)); const k = d.pick(['firstlook', 'multi', 'exclusive'] as const)!; const x = d.pick([0, 0.2, 1, 1.5, -3, 90])!; return t ? () => cmd.signAgreement(s, t.id, k, d.pick([1, 2, 3, 40])!, x) : null; },
  cancelAgreement: (s, d) => { const a = d.pick(Object.values(s.agreements)); return a && a.studioId === s.playerId ? () => cmd.cancelAgreement(s, a.id) : null; },
  acceptProposal: (s, d) => { const p = d.pick(s.proposals); return p ? () => cmd.acceptProposal(s, p.id) : null; },
  counterProposal: (s, d) => { const p = d.pick(s.proposals); const x = money(d, 1e6); return p ? () => cmd.counterProposal(s, p.id, x) : null; },
  bidForFilm: (s, d) => { const m = d.pick(s.filmMarket); const b = { feePct: d.next(), marketing: money(d, 1e6), minimumGuarantee: money(d, 1e6), regions: [0, 0, 1, 2] }; return m ? () => cmd.bidForFilm(s, m.filmId, b) : null; },
  expandDepartment: (s, d) => ((k) => () => cmd.expandDepartment(s, k))(d.pick(['production', 'marketing', 'development', 'distribution', 'international', 'casting'] as const)!),
  cancelExpansion: (s, d) => ((k) => () => cmd.cancelExpansion(s, k))(d.pick(['production', 'marketing', 'development', 'distribution', 'international', 'casting'] as const)!),
  shrinkDepartment: (s, d) => ((k) => () => cmd.shrinkDepartment(s, k))(d.pick(['production', 'marketing', 'development', 'distribution', 'international', 'casting'] as const)!),
  borrow: (s, d) => ((x) => () => cmd.borrow(s, x))(money(d, 2e6)),
  payOff: (s, d) => { const l = d.pick(s.loans); const x = money(d, 1e6); return l ? () => cmd.payOff(s, l.id, x) : null; },
  decide: (s, d) => { const q = d.pick(s.decisions); const o = q && d.pick(q.options); return q && o ? () => cmd.decide(s, q.id, o.id) : null; },
  toggleFollow: (s, d) => { const k = d.pick(['talent', 'studio', 'franchise', 'film', 'genre'] as const)!; const id = k === 'genre' ? d.int(12) : d.pick(Object.values(k === 'talent' ? s.talent : k === 'studio' ? s.studios : k === 'film' ? s.films : s.franchises))?.id; return id === undefined ? null : () => cmd.toggleFollow(s, k, id); },
  togglePin: (s, d) => ((q) => () => cmd.togglePin(s, q))({ measure: d.pick(MEASURE_IDS)!, genre: d.pick([null, ...GENRES])!, span: d.pick([0, 1, 3] as const)!, small: d.chance(0.5) }),
  newFilmTitle: (s, _, f) => f ? () => cmd.newFilmTitle(s, f.id) : null,
  renameCharacters: (s, _, f) => f ? () => cmd.renameCharacters(s, f.id) : null,
  rewritePremise: (s, _, f) => f ? () => cmd.rewritePremise(s, f.id) : null,
};
/** Ways to be paid that are sales or loans. Everything else may only cost money, and none of these may pay twice for one thing. */
/** Good splits and ones that have to be refused. */
const SHARES = [...Object.values(SPLITS).map((x) => x.split), split(50, 50, 50, 0, 0), split(0, 0, 0, 0, 0), split(120, -20, 0, 0, 0), split(33.3, 66.7, 0, 0, 0)];
const PAYS = new Set(['sellProject', 'takeDistribution', 'sellDigital', 'takeWindow', 'sellHomeRights', 'cancelExpansion', 'borrow', 'decide', 'greenlight', 'abandon']);
const worth = (s: GameState) => player(s).cash - sum(s.loans.map((l) => l.balance));

/** Plays `weeks` weeks with `presses` random presses in each, every one of them twice. */
export function hammer(s: GameState, seed: number, weeks: number, presses: number): Hammered {
  const d = dice(seed);
  const names = Object.keys(BUTTONS);
  const out: Hammered = { pressed: Object.fromEntries(names.map((n) => [n, { taken: 0, refused: 0 }])), found: [], weeks: 0 };
  const say = (text: string) => { if (out.found.length < 40 && !out.found.includes(text)) out.found.push(text); };
  for (let w = 0; w < weeks && !s.gameOver; w++) {
    for (let i = 0; i < presses; i++) {
      const name = d.pick(names)!;
      const mine = Object.values(s.films).filter((f) => f.studioId === s.playerId && !['library', 'abandoned'].includes(f.stage));
      const press = BUTTONS[name]!(s, d, d.pick(mine));
      if (!press) continue;
      // A refusal has to leave everything as it was, luck included. Comparing a whole career is slow, so it is done for one press in twelve.
      const look = d.chance(1 / 12) ? JSON.stringify(s) : null;
      let had = worth(s);
      let r: cmd.Result<unknown>;
      try { r = press(); } catch (e) { say(`${name} threw: ${(e as Error).message}`); continue; }
      out.pressed[name]![r.ok ? 'taken' : 'refused']++;
      if (!r.ok && !r.error) say(`${name} refused without a reason`);
      if (!r.ok && look !== null && JSON.stringify(s) !== look) say(`${name} was refused and changed something: ${r.error}`);
      if (worth(s) > had + 1 && !PAYS.has(name)) say(`${name} paid ${worth(s) - had}`);
      had = worth(s);
      try { press(); } catch (e) { say(`${name} again threw: ${(e as Error).message}`); }
      if (worth(s) > had + 1) say(`${name} paid again: ${worth(s) - had}`);
    }
    for (const x of checkInvariants(s)) say(x);
    // Most films are left to their teams, so that some of them get as far as a cinema.
    for (const f of Object.values(s.films)) if (f.studioId === s.playerId && f.id % 3 && s.active.includes(f.id)) { cmd.setDelegation(s, f.id, { writing: 'delegate', casting: 'delegate', production: 'delegate', marketing: f.id % 2 === 0 ? 'delegate' : 'manual', release: f.id % 2 === 0 ? 'delegate' : 'manual' }, { brief: { ...f.brief, budget: f.brief.budget ?? (f.id % 4 ? 1.5e6 : 0) } }); if (f.stage === 'packaging') cmd.greenlight(s, f.id); }
    // And some are taken out by the studio itself, theatre by theatre.
    for (const f of Object.values(s.films)) if (f.studioId === s.playerId && f.stage === 'finished' && f.id % 2 === 1 && s.active.includes(f.id)) {
      if (!f.release) cmd.setReleaseDate(s, f.id, s.week + 10);
      if (f.release && !f.release.selfReleased.length) cmd.setSelfRelease(s, f.id, cmd.uncovered(f).filter((r) => r === 0 || d.chance(0.5)));
      if (f.release && !f.campaign) cmd.briefCampaign(s, f.id, suggestBudget(s, f), f.brief.split);
      if (f.release && f.campaign) cmd.askCircuits(s, f.id);
      if (d.chance(0.4)) { for (const o of s.exhibitionOffers) if (o.filmId === f.id && o.status === 'open') cmd.takeExhibition(s, o.id); cmd.confirmRelease(s, f.id); }
    }
    for (const f of Object.values(s.films)) if (f.studioId === s.playerId && f.stage === 'held') cmd.resumeProject(s, f.id);
    // Questions nobody answers are settled by the clock, as they are for a player who only presses Next week.
    const was = before(s);
    advanceWeek(s);
    cmd.closeRun(s, was, 1);
    for (const x of checkInvariants(s)) say(x);
    out.weeks++;
  }
  return out;
}
