import { BAL } from '../config/balance';
import { book, creditLimit, newId, player } from '../core';
import type { GameState, Loan } from '../types';

export const debt = (s: GameState): number => Math.round(s.loans.reduce((a, l) => a + l.balance, 0) + Math.max(0, -player(s).cash));
export const weeklyLoans = (s: GameState): number => s.loans.reduce((a, l) => a + Math.min(l.payment, l.balance * (1 + l.rate)), 0);
/** Level weekly payment that clears a loan in the usual time. */
const levelPayment = (amount: number, rate: number) => Math.ceil((amount * rate) / (1 - (1 + rate) ** -BAL.finance.loanWeeks));

/** What a bank would lend today, and at what price. Lenders look at standing, library income and what is already owed. */
export function loanTerms(s: GameState): { most: number; rate: number; payment: (amount: number) => number } {
  const st = player(s);
  const rate = BAL.difficulty[s.difficulty].interest * (1.25 - Math.min(60, st.commercial) / 200 - Math.min(60, st.reliability) / 600);
  // Money already drawn on the credit line has used up the same trust.
  const most = Math.max(0, Math.floor((creditLimit(s, st) + Math.min(0, st.cash)) / 100_000) * 100_000);
  return { most, rate, payment: (x) => levelPayment(x, rate) };
}
export function takeLoan(s: GameState, kind: Loan['kind'], amount: number, rate: number): Loan {
  const l: Loan = { id: newId(s), kind, principal: Math.round(amount), balance: Math.round(amount), rate, payment: levelPayment(amount, rate), start: s.week };
  s.loans.push(l);
  book(s, player(s), l.principal, kind === 'rescue' ? 'Rescue loan' : 'Bank loan', 'loan');
  return l;
}
export function repay(s: GameState, l: Loan, amount: number): void {
  const x = Math.min(l.balance, Math.round(amount));
  if (x <= 0) return;
  l.balance -= x;
  book(s, player(s), -x, 'Loan repayment', 'loan');
  if (l.balance <= 0) s.loans = s.loans.filter((y) => y !== l);
}
/** Interest and repayment, every week. */
export function stepLoans(s: GameState): void {
  for (const l of s.loans.slice()) {
    const interest = Math.round(l.balance * l.rate);
    book(s, player(s), -interest, 'Loan interest', 'interest');
    repay(s, l, l.payment - interest);
  }
}
