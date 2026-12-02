import { formatMoney } from '../lib/format';
import { budgetShortfall, minimumsTotal, monthlyInterest } from './money';
import { addMonths } from './months';
import { isValidCustomOrder, strategyOrder } from './strategies';
import type {
  BaselineResult,
  Debt,
  DebtMonth,
  LumpSum,
  Money,
  MonthRow,
  Plan,
  Refinance,
  Result,
  Scenario,
  YearMonth,
} from './types';

export const HORIZON_MONTHS = 600;

interface Run {
  status: 'ok' | 'exceeds_horizon';
  months: MonthRow[];
  payoffMonth: Record<string, YearMonth | null>;
  totalInterest: Money;
  totalPaid: Money;
}

/** Refinances for one debt, latest first, so the first match with fromMonth <= month wins. */
function refinancesFor(debt: Debt, refinances: readonly Refinance[]): Refinance[] {
  return refinances
    .filter((r) => r.debtId === debt.id)
    .sort((a, b) => (a.fromMonth < b.fromMonth ? 1 : a.fromMonth > b.fromMonth ? -1 : 0));
}

function aprAt(debt: Debt, latestFirst: readonly Refinance[], month: YearMonth): number {
  return latestFirst.find((r) => r.fromMonth <= month)?.newApr ?? debt.apr;
}

function run(
  debts: readonly Debt[],
  startMonth: YearMonth,
  monthlyPool: Money,
  lumpSums: readonly LumpSum[],
  refinances: readonly Refinance[],
  order: readonly string[],
): Run {
  const n = debts.length;
  const position = new Map(debts.map((d, i) => [d.id, i]));
  const orderIdx = order.map((id) => position.get(id) as number);
  const refis = debts.map((d) => refinancesFor(d, refinances));
  const lumps = new Map<YearMonth, Money>();
  for (const l of lumpSums) lumps.set(l.month, (lumps.get(l.month) ?? 0) + l.amount);

  const balance = debts.map((d) => d.balance);
  const payoffMonth: Record<string, YearMonth | null> = Object.fromEntries(debts.map((d) => [d.id, null]));
  const months: MonthRow[] = [];
  let remaining = balance.reduce((a, b) => a + b, 0);
  let totalInterest = 0;
  let totalPaid = 0;

  for (let i = 0; i < HORIZON_MONTHS && remaining > 0; i++) {
    const month = addMonths(startMonth, i);
    const interest = new Array<Money>(n).fill(0);
    const payment = new Array<Money>(n).fill(0);

    for (let j = 0; j < n; j++) {
      if (balance[j] > 0) {
        interest[j] = monthlyInterest(balance[j], aprAt(debts[j], refis[j], month));
        balance[j] += interest[j];
      }
    }

    let pool = monthlyPool + (lumps.get(month) ?? 0);

    // Minimums first. A paid-off debt needs no minimum, so its share stays in the pool (the rollover).
    for (let j = 0; j < n; j++) {
      if (balance[j] > 0) {
        const pay = Math.min(debts[j].minPayment, balance[j]);
        balance[j] -= pay;
        payment[j] += pay;
        pool -= pay;
      }
    }

    // Whatever is left goes to the first unpaid debt in strategy order, cascading on overflow.
    for (const j of orderIdx) {
      if (pool <= 0) break;
      if (balance[j] > 0) {
        const pay = Math.min(pool, balance[j]);
        balance[j] -= pay;
        payment[j] += pay;
        pool -= pay;
      }
    }

    const row: Record<string, DebtMonth> = {};
    let monthInterest = 0;
    let monthPayment = 0;
    remaining = 0;
    for (let j = 0; j < n; j++) {
      const id = debts[j].id;
      row[id] = { interest: interest[j], payment: payment[j], balance: balance[j] };
      monthInterest += interest[j];
      monthPayment += payment[j];
      remaining += balance[j];
      if (balance[j] === 0 && payoffMonth[id] === null) payoffMonth[id] = month;
    }
    totalInterest += monthInterest;
    totalPaid += monthPayment;
    months.push({
      month,
      debts: row,
      totals: {
        interest: monthInterest,
        principal: monthPayment - monthInterest,
        payment: monthPayment,
        balance: remaining,
      },
      // The pool can only be left over once every balance is zero.
      unusedPool: pool,
    });
  }

  return { status: remaining === 0 ? 'ok' : 'exceeds_horizon', months, payoffMonth, totalInterest, totalPaid };
}

function invalid(errors: string[]): Result {
  return {
    status: 'invalid',
    errors,
    warnings: [],
    months: [],
    order: [],
    payoffMonth: {},
    debtFreeMonth: null,
    totalInterest: 0,
    totalPaid: 0,
    baseline: null,
    interestSavedVsBaseline: null,
    monthsSavedVsBaseline: null,
  };
}

const debtFree = (r: Run) => (r.status === 'ok' ? (r.months.at(-1)?.month ?? null) : null);

/** Pure and deterministic: simulates a plan under one scenario until debt-free or the horizon. */
export function simulate(plan: Plan, scenario: Scenario): Result {
  const { debts } = plan;
  const errors: string[] = [];
  if (debts.length === 0) errors.push('Add at least one debt to see a plan');
  const shortfall = budgetShortfall(debts, plan.monthlyBudget + scenario.extraMonthly);
  if (shortfall > 0) {
    errors.push(`Your budget is ${formatMoney(shortfall, plan.currency)} short of your minimum payments`);
  }
  if (scenario.strategy === 'custom' && !isValidCustomOrder(debts, scenario.customOrder)) {
    errors.push('The custom order must list each debt exactly once');
  }
  if (errors.length > 0) return invalid(errors);

  const warnings = debts
    .filter((d) => {
      const firstApr = aprAt(d, refinancesFor(d, scenario.refinances), plan.startMonth);
      return d.minPayment <= monthlyInterest(d.balance, firstApr);
    })
    .map((d) => `Minimum payment on ${d.name} doesn't cover its interest`);

  const order = strategyOrder(debts, scenario);
  const main = run(
    debts,
    plan.startMonth,
    plan.monthlyBudget + scenario.extraMonthly,
    scenario.lumpSums,
    scenario.refinances,
    order,
  );
  const base = run(debts, plan.startMonth, minimumsTotal(debts), [], [], order);
  const baseline: BaselineResult = {
    status: base.status,
    monthCount: base.months.length,
    debtFreeMonth: debtFree(base),
    totalInterest: base.totalInterest,
    totalPaid: base.totalPaid,
  };
  const comparable = base.status === 'ok' && main.status === 'ok';

  return {
    status: main.status,
    errors: [],
    warnings,
    months: main.months,
    order,
    payoffMonth: main.payoffMonth,
    debtFreeMonth: debtFree(main),
    totalInterest: main.totalInterest,
    totalPaid: main.totalPaid,
    baseline,
    interestSavedVsBaseline: comparable ? base.totalInterest - main.totalInterest : null,
    monthsSavedVsBaseline: comparable ? base.months.length - main.months.length : null,
  };
}
