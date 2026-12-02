import { describe, expect, it } from 'vitest';
import { addMonths, monthsBetween, monthOf, nextMonth } from './months';
import { samplePlan } from './sample';
import { HORIZON_MONTHS, simulate } from './simulate';
import { isValidCustomOrder, strategyOrder } from './strategies';
import type { Debt, Plan, Result, Scenario } from './types';

const START = '2027-01';
const major = (amount: number) => Math.round(amount * 100);

function debt(id: string, balance: number, apr: number, minPayment: number, name = id): Debt {
  return { id, name, kind: 'other', balance: major(balance), apr, minPayment: major(minPayment) };
}

function scenario(overrides: Partial<Scenario> = {}): Scenario {
  return {
    id: 'base',
    name: 'Base',
    strategy: 'avalanche',
    customOrder: [],
    extraMonthly: 0,
    lumpSums: [],
    refinances: [],
    ...overrides,
  };
}

function plan(debts: Debt[], budget: number): Plan {
  return {
    currency: 'INR',
    monthlyBudget: major(budget),
    startMonth: START,
    debts,
    scenarios: [scenario()],
    activeScenarioId: 'base',
  };
}

/** Simulates and checks the money invariants on every month. */
function run(p: Plan, s: Scenario = p.scenarios[0]): Result {
  const result = simulate(p, s);
  const startBalance = p.debts.reduce((sum, d) => sum + d.balance, 0);
  let previous = startBalance;
  for (const row of result.months) {
    expect(row.totals.payment).toBe(row.totals.interest + (previous - row.totals.balance));
    expect(row.totals.principal).toBe(row.totals.payment - row.totals.interest);
    previous = row.totals.balance;
  }
  const finalBalance = result.months.at(-1)?.totals.balance ?? startBalance;
  if (result.status !== 'invalid') {
    expect(result.totalPaid).toBe(startBalance + result.totalInterest - finalBalance);
  }
  if (result.status === 'ok') expect(result.totalPaid).toBe(startBalance + result.totalInterest);
  return result;
}

describe('simulate', () => {
  it('pays a 0% debt of 12,000 with 1,000 a month in exactly 12 months', () => {
    const r = run(plan([debt('a', 12_000, 0, 1_000)], 1_000));
    expect(r.status).toBe('ok');
    expect(r.months).toHaveLength(12);
    expect(r.totalInterest).toBe(0);
    expect(r.debtFreeMonth).toBe('2027-12');
    expect(r.payoffMonth.a).toBe('2027-12');
  });

  it('pays the same debt with 1,500 a month in exactly 8 months', () => {
    const r = run(plan([debt('a', 12_000, 0, 1_000)], 1_500));
    expect(r.months).toHaveLength(8);
    expect(r.months.at(-1)?.unusedPool).toBe(0);
  });

  it('records money left over in the final month', () => {
    const r = run(plan([debt('a', 12_000, 0, 1_000)], 1_600));
    expect(r.months).toHaveLength(8);
    expect(r.months.at(-1)?.unusedPool).toBe(major(800));
    expect(r.months.slice(0, -1).every((m) => m.unusedPool === 0)).toBe(true);
  });

  it('charges exactly 10.00 of interest in the first month on 1,000 at 12%', () => {
    const r = run(plan([debt('a', 1_000, 12, 100)], 100));
    expect(r.months[0].debts.a.interest).toBe(major(10));
    expect(r.months[0].debts.a.balance).toBe(major(1_000 + 10 - 100));
  });

  describe('strategy targeting', () => {
    const debts = [debt('A', 50_000, 24, 1_500), debt('B', 10_000, 10, 500)];

    it('avalanche sends the first month extra money to the highest rate', () => {
      const p = plan(debts, 3_000);
      const r = run(p, scenario({ strategy: 'avalanche' }));
      expect(r.order).toEqual(['A', 'B']);
      expect(r.months[0].debts.A.payment).toBe(major(2_500));
      expect(r.months[0].debts.B.payment).toBe(major(500));
    });

    it('snowball sends the first month extra money to the smallest balance', () => {
      const p = plan(debts, 3_000);
      const r = run(p, scenario({ strategy: 'snowball' }));
      expect(r.order).toEqual(['B', 'A']);
      expect(r.months[0].debts.A.payment).toBe(major(1_500));
      expect(r.months[0].debts.B.payment).toBe(major(1_500));
    });

    it("rolls a paid-off debt's minimum into the next target", () => {
      const p = plan(debts, 2_000);
      const r = run(p, scenario({ strategy: 'avalanche' }));
      const k = r.months.findIndex((m) => m.month === r.payoffMonth.B);
      expect(k).toBeGreaterThan(1);
      expect(r.months[k + 1].debts.A.payment).toBe(r.months[k - 1].debts.A.payment + major(500));
    });

    it('custom order follows the given ids', () => {
      const p = plan(debts, 3_000);
      const r = run(p, scenario({ strategy: 'custom', customOrder: ['B', 'A'] }));
      expect(r.order).toEqual(['B', 'A']);
      expect(r.months[0].debts.B.payment).toBe(major(1_500));
    });
  });

  it('cascades overflow to the next debt in the same month', () => {
    const p = plan([debt('X', 1_000, 0, 100), debt('Y', 5_000, 0, 100)], 2_000);
    const r = run(p);
    expect(r.months[0].debts.X.payment).toBe(major(1_000));
    expect(r.months[0].debts.Y.payment).toBe(major(1_000));
    expect(r.payoffMonth.X).toBe(START);
  });

  it('is invalid when the budget is below the minimums, with the exact shortfall', () => {
    const p = plan([debt('a', 10_000, 10, 1_000), debt('b', 5_000, 10, 500)], 1_000);
    const r = run(p);
    expect(r.status).toBe('invalid');
    expect(r.errors).toEqual(['Your budget is ₹500.00 short of your minimum payments']);
    expect(r.months).toEqual([]);
  });

  it('counts extra monthly money towards the minimums', () => {
    const p = plan([debt('a', 10_000, 10, 1_000)], 600);
    expect(run(p, scenario({ extraMonthly: major(400) })).status).toBe('ok');
  });

  it('is invalid with no debts', () => {
    expect(simulate(plan([], 1_000), scenario()).errors).toEqual(['Add at least one debt to see a plan']);
  });

  it('rejects a custom order that does not list each debt exactly once', () => {
    const p = plan([debt('a', 1_000, 0, 100), debt('b', 1_000, 0, 100)], 500);
    for (const customOrder of [['a'], ['a', 'a'], ['a', 'c'], ['a', 'b', 'b']]) {
      const r = simulate(p, scenario({ strategy: 'custom', customOrder }));
      expect(r.status).toBe('invalid');
      expect(r.errors).toEqual(['The custom order must list each debt exactly once']);
    }
  });

  it('exceeds the horizon with a warning when the minimum does not cover interest', () => {
    const p = plan([debt('loan', 100_000, 24, 1_500, 'Home loan')], 1_500);
    const r = run(p);
    expect(r.status).toBe('exceeds_horizon');
    expect(r.months).toHaveLength(HORIZON_MONTHS);
    expect(r.debtFreeMonth).toBeNull();
    expect(r.warnings).toEqual(["Minimum payment on Home loan doesn't cover its interest"]);
    expect(r.baseline?.status).toBe('exceeds_horizon');
    expect(r.interestSavedVsBaseline).toBeNull();
    expect(r.monthsSavedVsBaseline).toBeNull();
  });

  it('moves the debt-free month earlier with a lump sum', () => {
    const p = plan([debt('a', 100_000, 12, 3_000)], 3_000);
    const without = run(p);
    const withLump = run(p, scenario({ lumpSums: [{ id: 'l', month: '2027-06', amount: major(20_000) }] }));
    expect(monthsBetween(withLump.debtFreeMonth!, without.debtFreeMonth!)).toBeGreaterThan(0);
  });

  it('reduces total interest with a refinance to a lower rate, using the latest one that applies', () => {
    const p = plan([debt('a', 100_000, 18, 3_000)], 3_000);
    const without = run(p);
    const refinanced = run(
      p,
      scenario({
        refinances: [
          { id: 'r1', debtId: 'a', newApr: 12, fromMonth: '2027-03' },
          { id: 'r2', debtId: 'a', newApr: 6, fromMonth: '2027-09' },
        ],
      }),
    );
    expect(refinanced.totalInterest).toBeLessThan(without.totalInterest);
    const balanceBefore = (month: string) => refinanced.months[monthsBetween(START, month) - 1].debts.a.balance;
    expect(refinanced.months[2].debts.a.interest).toBe(Math.round((balanceBefore('2027-03') * 12) / 1200));
    expect(refinanced.months[8].debts.a.interest).toBe(Math.round((balanceBefore('2027-09') * 6) / 1200));
  });

  it('compares against a minimum-payments-only baseline', () => {
    const p = plan([debt('a', 50_000, 12, 1_000), debt('b', 20_000, 18, 800)], 3_000);
    const r = run(p);
    expect(r.baseline?.status).toBe('ok');
    expect(r.interestSavedVsBaseline).toBe(r.baseline!.totalInterest - r.totalInterest);
    expect(r.monthsSavedVsBaseline).toBe(r.baseline!.monthCount - r.months.length);
    expect(r.interestSavedVsBaseline).toBeGreaterThan(0);
    expect(r.monthsSavedVsBaseline).toBeGreaterThan(0);
  });

  it('on the sample data, avalanche pays no more interest than snowball', () => {
    const p = samplePlan(START);
    const base = p.scenarios[0];
    const avalanche = run(p, { ...base, strategy: 'avalanche' });
    const snowball = run(p, { ...base, strategy: 'snowball' });
    expect(avalanche.status).toBe('ok');
    expect(avalanche.totalInterest).toBeLessThanOrEqual(snowball.totalInterest);
    const bonus = run(p, p.scenarios[1]);
    expect(bonus.totalInterest).toBeLessThan(avalanche.totalInterest);
    expect(bonus.warnings).toEqual([]);
  });

  it('returns identical output for identical input', () => {
    const p = samplePlan(START);
    expect(simulate(p, p.scenarios[1])).toEqual(simulate(structuredClone(p), structuredClone(p.scenarios[1])));
  });

  it('simulates 20 debts over 600 months in under 200 ms', () => {
    const debts = Array.from({ length: 20 }, (_, i) => debt(`d${i}`, 1_000_000 + i * 1_000, 12, 10_000 + i * 10));
    const p = plan(debts, debts.reduce((s, d) => s + d.minPayment, 0) / 100);
    simulate(p, p.scenarios[0]);
    const t0 = performance.now();
    const r = simulate(p, p.scenarios[0]);
    const elapsed = performance.now() - t0;
    expect(r.months).toHaveLength(600);
    expect(elapsed).toBeLessThan(200);
  });
});

describe('strategyOrder', () => {
  const debts = [
    debt('c', 1_000, 10, 10, 'Charlie'),
    debt('a', 1_000, 10, 10, 'Alpha'),
    debt('b', 500, 10, 10, 'Bravo'),
    debt('d', 500, 20, 10, 'Delta'),
  ];

  it('breaks avalanche ties by balance, then name', () => {
    expect(strategyOrder(debts, { strategy: 'avalanche', customOrder: [] })).toEqual(['d', 'b', 'a', 'c']);
  });

  it('breaks snowball ties by rate, then name', () => {
    expect(strategyOrder(debts, { strategy: 'snowball', customOrder: [] })).toEqual(['d', 'b', 'a', 'c']);
    expect(strategyOrder(debts.slice(0, 2), { strategy: 'snowball', customOrder: [] })).toEqual(['a', 'c']);
  });

  it('validates custom orders', () => {
    expect(isValidCustomOrder(debts, ['a', 'b', 'c', 'd'])).toBe(true);
    expect(isValidCustomOrder(debts, ['a', 'b', 'c'])).toBe(false);
  });
});

describe('months', () => {
  it('adds months across years', () => {
    expect(addMonths('2026-11', 2)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(addMonths('2027-01', 599)).toBe('2076-12');
    expect(monthsBetween('2026-11', '2028-02')).toBe(15);
  });

  it('derives the current and next month from a date', () => {
    expect(monthOf(new Date(2026, 11, 2))).toBe('2026-12');
    expect(nextMonth(new Date(2026, 11, 31))).toBe('2027-01');
  });
});
