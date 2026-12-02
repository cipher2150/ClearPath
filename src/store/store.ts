import { temporal } from 'zundo';
import { create, useStore as useZustandStore } from 'zustand';
import { nextMonth } from '../engine/months';
import { samplePlan } from '../engine/sample';
import type { Debt, Plan, Scenario, Strategy } from '../engine/types';
import type { SetupDraft } from './schema';

export type ThemeMode = 'system' | 'light' | 'dark';

interface PlanData {
  /** null until the person creates a plan or loads sample data. */
  plan: Plan | null;
}

interface UiData {
  hydrated: boolean;
  themeMode: ThemeMode;
  lastRoute: string;
  setupDraft: SetupDraft | null;
}

type PlanFields = Partial<Pick<Plan, 'currency' | 'monthlyBudget' | 'startMonth'>>;

interface Actions {
  replacePlan: (plan: Plan) => void;
  loadSample: () => void;
  resetAll: () => void;
  updatePlanFields: (patch: PlanFields) => void;
  addDebt: (debt: Omit<Debt, 'id'>) => string;
  updateDebt: (id: string, patch: Partial<Omit<Debt, 'id'>>) => void;
  removeDebt: (id: string) => void;
  setStrategy: (strategy: Strategy) => void;
  setExtraMonthly: (amount: number) => void;
  setCustomOrder: (order: string[]) => void;
  addScenario: () => string;
  duplicateScenario: (id: string) => string;
  updateScenario: (id: string, patch: Partial<Omit<Scenario, 'id'>>) => void;
  deleteScenario: (id: string) => void;
  setActiveScenario: (id: string) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setLastRoute: (route: string) => void;
  setSetupDraft: (draft: SetupDraft | null) => void;
}

export type AppState = PlanData & UiData & Actions;

export const newId = () => crypto.randomUUID();

export function activeScenarioOf(plan: Plan): Scenario {
  return plan.scenarios.find((s) => s.id === plan.activeScenarioId) ?? plan.scenarios[0];
}

function uniqueName(base: string, taken: string[]): string {
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

const mapScenario = (plan: Plan, id: string, fn: (s: Scenario) => Scenario): Plan => ({
  ...plan,
  scenarios: plan.scenarios.map((s) => (s.id === id ? fn(s) : s)),
});

const initialUi = { themeMode: 'system' as ThemeMode, lastRoute: '/dashboard', setupDraft: null };

export const useAppStore = create<AppState>()(
  temporal(
    (set, get) => {
      const updatePlan = (fn: (plan: Plan) => Plan) => set((s) => (s.plan ? { plan: fn(s.plan) } : {}));
      const updateActive = (fn: (s: Scenario) => Scenario) => updatePlan((p) => mapScenario(p, p.activeScenarioId, fn));
      const copyScenario = (source: Scenario, name: string): string => {
        const id = newId();
        updatePlan((p) => ({
          ...p,
          scenarios: [...p.scenarios, { ...structuredClone(source), id, name }],
          activeScenarioId: id,
        }));
        return id;
      };

      return {
        plan: null,
        hydrated: false,
        ...initialUi,

        replacePlan: (plan) => set({ plan }),
        loadSample: () => set({ plan: samplePlan(nextMonth()) }),
        resetAll: () => set({ plan: null, ...initialUi }),
        updatePlanFields: (patch) => updatePlan((p) => ({ ...p, ...patch })),

        addDebt: (debt) => {
          const id = newId();
          updatePlan((p) => ({
            ...p,
            debts: [...p.debts, { ...debt, id }],
            scenarios: p.scenarios.map((s) => ({ ...s, customOrder: [...s.customOrder, id] })),
          }));
          return id;
        },
        updateDebt: (id, patch) =>
          updatePlan((p) => ({ ...p, debts: p.debts.map((d) => (d.id === id ? { ...d, ...patch } : d)) })),
        removeDebt: (id) =>
          updatePlan((p) => ({
            ...p,
            debts: p.debts.filter((d) => d.id !== id),
            scenarios: p.scenarios.map((s) => ({
              ...s,
              customOrder: s.customOrder.filter((x) => x !== id),
              refinances: s.refinances.filter((r) => r.debtId !== id),
            })),
          })),

        setStrategy: (strategy) => updateActive((s) => ({ ...s, strategy })),
        setExtraMonthly: (extraMonthly) => updateActive((s) => ({ ...s, extraMonthly })),
        setCustomOrder: (customOrder) => updateActive((s) => ({ ...s, customOrder })),

        addScenario: () => {
          const plan = get().plan;
          if (!plan) return '';
          const taken = plan.scenarios.map((s) => s.name);
          return copyScenario(activeScenarioOf(plan), uniqueName(`Scenario ${plan.scenarios.length + 1}`, taken));
        },
        duplicateScenario: (id) => {
          const source = get().plan?.scenarios.find((s) => s.id === id);
          if (!source) return '';
          const taken = get().plan?.scenarios.map((s) => s.name) ?? [];
          return copyScenario(source, uniqueName(`${source.name} (copy)`, taken));
        },
        updateScenario: (id, patch) => updatePlan((p) => mapScenario(p, id, (s) => ({ ...s, ...patch }))),
        deleteScenario: (id) =>
          updatePlan((p) => {
            if (p.scenarios.length <= 1) return p;
            const scenarios = p.scenarios.filter((s) => s.id !== id);
            const activeScenarioId = p.activeScenarioId === id ? scenarios[0].id : p.activeScenarioId;
            return { ...p, scenarios, activeScenarioId };
          }),
        setActiveScenario: (id) => updatePlan((p) => ({ ...p, activeScenarioId: id })),

        setThemeMode: (themeMode) => set({ themeMode }),
        setLastRoute: (lastRoute) => set({ lastRoute }),
        setSetupDraft: (setupDraft) => set({ setupDraft }),
      };
    },
    {
      // Only plan data is undoable; UI preferences never enter the history.
      partialize: (state): PlanData => ({ plan: state.plan }),
      equality: (past, current) => past.plan === current.plan,
      limit: 100,
    },
  ),
);

export const undo = () => useAppStore.temporal.getState().undo();
export const redo = () => useAppStore.temporal.getState().redo();
export const clearHistory = () => useAppStore.temporal.getState().clear();

export function useHistory() {
  const canUndo = useZustandStore(useAppStore.temporal, (s) => s.pastStates.length > 0);
  const canRedo = useZustandStore(useAppStore.temporal, (s) => s.futureStates.length > 0);
  return { canUndo, canRedo };
}

export function usePlan(): Plan | null {
  return useAppStore((s) => s.plan);
}
