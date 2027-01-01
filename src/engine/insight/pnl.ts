import { waterfall } from './accounts';
import { filmCost, sum } from '../core';
import { entitlement } from '../systems/boxoffice';
import type { Film, GameState } from '../types';

export interface PnlLine {
  label: string;
  amount: number;
  note?: string;
}
export interface PnlGroup {
  id: 'gross' | 'theatres' | 'distribution' | 'home' | 'costs' | 'shares';
  label: string;
  /** What this step leaves, or adds or takes away. */
  amount: number;
  /** `part` counts toward the result. `memo` only explains how the next line came about. */
  kind: 'memo' | 'part';
  lines: PnlLine[];
}
export interface Pnl {
  worldwide: number;
  groups: PnlGroup[];
  /** The studio's own profit or loss to date: the sum of the parts. */
  net: number;
  /** Owed by a distributor or theatre, already earned but not yet paid over. */
  owed: number;
  /** Nothing more can change it except home income that has not been paid yet. */
  over: boolean;
}
/**
 * One film's profit and loss to date, read from what was really paid and received. A loan is never income. Money from
 * investors is shown as the part of the cost they carried, not as something the film earned. A guarantee and the marketing
 * a distributor recovers are settled against each other once. Income that is only expected is left out.
 */
export function filmPnl(s: GameState, f: Film): Pnl {
  const w = waterfall(s, f);
  const c = f.costs;
  const lines = (list: (PnlLine | false)[]) => list.filter((x): x is PnlLine => x !== false && Math.abs(x.amount) >= 1);
  const worldwide = sum(f.gross);
  const groups: PnlGroup[] = [];
  if (worldwide > 0) {
    groups.push({ id: 'gross', label: 'Worldwide box office', amount: worldwide, kind: 'memo', lines: lines([{ label: 'Domestic', amount: w.domestic }, { label: 'International', amount: w.international }]) });
    groups.push({ id: 'theatres', label: 'Passed on by theatres', amount: w.rentals, kind: 'memo', lines: lines([{ label: 'Box office', amount: worldwide }, { label: 'Kept by theatres', amount: w.theatres }]) });
  }
  if (w.theatrical !== 0 || f.deals.length)
    groups.push({
      id: 'distribution', label: 'Theatrical income to the studio', amount: w.theatrical, kind: 'part',
      lines: lines([
        { label: 'Passed on by theatres', amount: w.rentals },
        { label: 'Distributor fees', amount: w.fees },
        { label: 'Marketing recovered by distributors', amount: w.recouped },
        { label: w.balance > 0 ? 'Covered by the minimum guarantee' : 'Still to be paid over', amount: w.balance },
      ]),
    });
  if (w.home > 0) {
    const p = w.homeParts;
    groups.push({ id: 'home', label: 'Streaming, licensing and other income', amount: w.home, kind: 'part', lines: lines(p ? [{ label: 'Digital and home release', amount: p.digital }, { label: 'Streaming and television', amount: p.television }, { label: 'Library licensing', amount: p.licensing }] : f.digitalOnly && f.window ? [{ label: 'Paid by the digital service', amount: Math.min(w.home, f.window.price) }, { label: 'Other home licences', amount: w.home - Math.min(w.home, f.window.price) }] : [{ label: f.digitalOnly ? 'Digital release and licences' : 'Home rights sold', amount: w.home }]) });
  }
  groups.push({
    id: 'costs', label: 'Costs paid by the studio', amount: w.production + w.marketing + w.investment, kind: 'part',
    lines: lines([
      { label: 'Rights', amount: -c.rights }, { label: 'Script', amount: -c.development }, { label: 'Director and cast', amount: -c.talent }, { label: 'Shoot', amount: -c.physical }, { label: 'Post-production', amount: -c.post },
      { label: 'Overruns', amount: -c.overrun }, { label: 'Marketing and bookings', amount: -c.marketing }, { label: 'Paid for by investors', amount: w.investment },
    ]),
  });
  if (w.investors || w.talent) groups.push({ id: 'shares', label: 'Paid to partners', amount: w.investors + w.talent, kind: 'part', lines: lines([{ label: "Investors' share of income", amount: w.investors }, { label: 'Profit shares for talent', amount: w.talent }]) });
  const net = sum(groups.filter((g) => g.kind === 'part').map((g) => g.amount));
  return { worldwide, groups, net, owed: Math.round(sum(f.deals.map((d) => Math.max(0, entitlement(d) - d.paidToProducer)))), over: f.stage === 'library' || (f.stage === 'abandoned' && filmCost(f) > 0) };
}
