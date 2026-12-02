import { beforeEach, describe, expect, it } from 'vitest';
import { activeScenarioOf, clearHistory, redo, undo, useAppStore } from './store';

const state = () => useAppStore.getState();
const history = () => useAppStore.temporal.getState();

beforeEach(() => {
  state().resetAll();
  state().loadSample();
  clearHistory();
});

describe('store undo/redo', () => {
  it('undoes and redoes plan edits', () => {
    const before = state().plan!.debts[0].balance;
    state().updateDebt('sample-cc', { balance: 123_400 });
    expect(state().plan!.debts[0].balance).toBe(123_400);

    undo();
    expect(state().plan!.debts[0].balance).toBe(before);
    redo();
    expect(state().plan!.debts[0].balance).toBe(123_400);
  });

  it('keeps UI preferences out of the history', () => {
    state().setThemeMode('dark');
    state().setLastRoute('/schedule');
    expect(history().pastStates).toHaveLength(0);

    state().setStrategy('snowball');
    undo();
    expect(state().themeMode).toBe('dark');
    expect(activeScenarioOf(state().plan!).strategy).toBe('avalanche');
  });

  it('keeps at most 100 steps', () => {
    for (let i = 1; i <= 120; i++) state().setExtraMonthly(i);
    expect(history().pastStates).toHaveLength(100);
  });
});

describe('store actions', () => {
  it('adds a debt to every custom order and removes it everywhere', () => {
    const id = state().addDebt({ name: 'Gold loan', kind: 'other', balance: 100, apr: 5, minPayment: 10 });
    expect(state().plan!.scenarios.every((s) => s.customOrder.at(-1) === id)).toBe(true);

    state().removeDebt('sample-personal');
    const bonus = state().plan!.scenarios[1];
    expect(bonus.customOrder).not.toContain('sample-personal');
    expect(bonus.refinances).toEqual([]);
  });

  it('creates, duplicates and deletes scenarios but never the last one', () => {
    const created = state().addScenario();
    expect(state().plan!.activeScenarioId).toBe(created);
    expect(state().plan!.scenarios.at(-1)?.name).toBe('Scenario 3');

    const copy = state().duplicateScenario('sample-bonus');
    expect(state().plan!.scenarios.find((s) => s.id === copy)?.name).toBe('Bonus + side income (copy)');

    for (const s of state().plan!.scenarios) state().deleteScenario(s.id);
    expect(state().plan!.scenarios).toHaveLength(1);
    expect(state().plan!.activeScenarioId).toBe(state().plan!.scenarios[0].id);
  });
});
