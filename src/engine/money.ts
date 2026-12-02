import type { Debt, Money } from './types';

/** Monthly interest on an integer balance, rounded to the nearest minor unit. */
export function monthlyInterest(balance: Money, aprPercent: number): Money {
  return Math.round((balance * aprPercent) / 100 / 12);
}

export function sumMoney(values: readonly Money[]): Money {
  let total = 0;
  for (const v of values) total += v;
  return total;
}

export function minimumsTotal(debts: readonly Pick<Debt, 'minPayment'>[]): Money {
  return sumMoney(debts.map((d) => d.minPayment));
}

/** How far `available` falls short of the minimum payments (0 when it covers them). */
export function budgetShortfall(debts: readonly Pick<Debt, 'minPayment'>[], available: Money): Money {
  return Math.max(0, minimumsTotal(debts) - available);
}
