import { homeRightsValue } from '../commands';
import { backendShare, filmCost, filmProfit, libraryLeft, player, sum } from '../core';
import { entitlement } from '../systems/boxoffice';
import { marketingLeft } from './finance';
import { exposure } from '../systems/budget';
import type { Film, GameState } from '../types';

export interface Purse {
  cash: number;
  /** Still to be paid on films already greenlit and campaigns already planned. */
  committed: number;
  free: number;
}
/** What is in the bank and how much of it is already spoken for by films. Payroll and loans are on the Cash page. */
export function purse(s: GameState): Purse {
  const cash = player(s).cash;
  let committed = 0;
  for (const id of s.active) {
    const f = s.films[id]!;
    if (f.studioId !== s.playerId) continue;
    if (['preproduction', 'shooting', 'post'].includes(f.stage)) committed += exposure(f).committed;
    committed += marketingLeft(f);
  }
  committed = Math.round(committed);
  return { cash, committed, free: cash - committed };
}

export interface BottomLine {
  /** Received less spent, to date. Never a forecast. */
  net: number;
  spent: number;
  received: number;
  /** Earned already and not yet paid over by a distributor. */
  owed: number;
  /** Home and television income still to be paid, after investors. Null until the run has ended and there is a figure. */
  toCome: number | null;
  /** What a buyer offers today for the home rights, before investors, and what that would leave. */
  rights: { price: number; net: number } | null;
  /** The part of a distributor's marketing it still has to get back before it pays more than the guarantee. */
  recouping: { who: string; left: number } | null;
}
/** What a film would stand at after one more payment, once investors and then anybody with a share of the profit have had theirs. */
export function netAfter(f: Film, amount: number): number {
  const x = Math.round(filmProfit(f)) + Math.round(amount * (1 - f.equity.share));
  return x - Math.max(0, Math.floor(backendShare(f) * Math.max(0, x + f.backendPaid)) - f.backendPaid);
}
/** Whether one film has made money, read from what was really paid and received. It says nothing about why, or about what to do next. */
export function bottomLine(s: GameState, f: Film): BottomLine {
  const net = Math.round(filmProfit(f));
  const price = homeRightsValue(s, f);
  // What is still between the distributor and a further payment, on the contract nearest to paying.
  const behind = f.stage === 'released' ? f.deals.map((d) => ({ who: s.distributors[d.distributorId]!.name, left: d.minimumGuarantee + d.marketing * d.recoupPct - d.receipts * (1 - d.feePct) })).filter((x) => x.left > 1000) : [];
  return {
    net,
    spent: Math.round(filmCost(f)),
    received: Math.round(f.receipts),
    owed: Math.round(sum(f.deals.map((d) => Math.max(0, entitlement(d) - d.paidToProducer)))),
    toCome: f.library && f.stage === 'library' ? Math.round(libraryLeft(f)) : null,
    rights: price > 0 && f.studioId === s.playerId ? { price, net: netAfter(f, price) } : null,
    recouping: behind.sort((a, b) => a.left - b.left)[0] ?? null,
  };
}

/** What was approved for making a film and what has really been spent on it. Rights and advertising are counted elsewhere, so the two figures are about the same things. */
export interface Making {
  /** Null before the greenlight, and for films made before the figure was kept. */
  approved: number | null;
  spent: number;
  /** The film is finished, so `spent` is what it cost. */
  done: boolean;
  /** Approved less spent once it is finished. Below zero it went over. Null until both are known. */
  saved: number | null;
}
export function making(f: Film): Making {
  const spent = Math.round(exposure(f).spent);
  const done = !['concept', 'writing', 'packaging', 'held', 'preproduction', 'shooting', 'post', 'abandoned'].includes(f.stage);
  return { approved: f.unset && f.unset !== 'resized' ? null : f.authorized, spent, done, saved: done && f.authorized !== null ? Math.round(f.authorized) - spent : null };
}
