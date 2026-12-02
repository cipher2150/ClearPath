import { addMonths } from './months';
import type { Plan, YearMonth } from './types';

const rupees = (amount: number) => amount * 100;

/** The "Load sample data" plan (INR). Month 1 is `startMonth`, so "month 6" is startMonth + 5. */
export function samplePlan(startMonth: YearMonth): Plan {
  const debtIds = ['sample-cc', 'sample-personal', 'sample-bike', 'sample-education'];
  return {
    currency: 'INR',
    monthlyBudget: rupees(30_000),
    startMonth,
    debts: [
      { id: 'sample-cc', name: 'Credit card', kind: 'credit_card', balance: rupees(85_000), apr: 36, minPayment: rupees(4_250) },
      { id: 'sample-personal', name: 'Personal loan', kind: 'personal_loan', balance: rupees(240_000), apr: 14, minPayment: rupees(8_200) },
      { id: 'sample-bike', name: 'Bike loan', kind: 'vehicle_loan', balance: rupees(65_000), apr: 11, minPayment: rupees(3_100) },
      { id: 'sample-education', name: 'Education loan', kind: 'education_loan', balance: rupees(650_000), apr: 9.5, minPayment: rupees(7_500) },
    ],
    scenarios: [
      {
        id: 'sample-base',
        name: 'Base',
        strategy: 'avalanche',
        customOrder: debtIds,
        extraMonthly: 0,
        lumpSums: [],
        refinances: [],
      },
      {
        id: 'sample-bonus',
        name: 'Bonus + side income',
        strategy: 'avalanche',
        customOrder: debtIds,
        extraMonthly: rupees(2_000),
        lumpSums: [{ id: 'sample-lump', month: addMonths(startMonth, 3), amount: rupees(50_000) }],
        refinances: [{ id: 'sample-refi', debtId: 'sample-personal', newApr: 11, fromMonth: addMonths(startMonth, 5) }],
      },
    ],
    activeScenarioId: 'sample-base',
  };
}
