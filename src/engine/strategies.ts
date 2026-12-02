import type { Debt, Scenario } from './types';

const byName = (a: Debt, b: Debt) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/** Debt ids in the order extra money is applied, computed once from starting values. */
export function strategyOrder(debts: readonly Debt[], scenario: Pick<Scenario, 'strategy' | 'customOrder'>): string[] {
  if (scenario.strategy === 'custom') return [...scenario.customOrder];
  const sorted = [...debts].sort(
    scenario.strategy === 'avalanche'
      ? (a, b) => b.apr - a.apr || a.balance - b.balance || byName(a, b)
      : (a, b) => a.balance - b.balance || b.apr - a.apr || byName(a, b),
  );
  return sorted.map((d) => d.id);
}

/** True when `order` lists every debt id exactly once. */
export function isValidCustomOrder(debts: readonly Debt[], order: readonly string[]): boolean {
  if (order.length !== debts.length) return false;
  const ids = new Set(debts.map((d) => d.id));
  return new Set(order).size === order.length && order.every((id) => ids.has(id));
}
