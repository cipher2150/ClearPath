/** Money is always an integer number of minor units (paise, cents). Never a float. */
export type Money = number;

/** A calendar month formatted as "YYYY-MM". */
export type YearMonth = string;

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AUD', 'CAD', 'SGD', 'AED'] as const;
export type Currency = (typeof CURRENCIES)[number];

export const DEBT_KINDS = [
  'credit_card',
  'education_loan',
  'personal_loan',
  'vehicle_loan',
  'home_loan',
  'other',
] as const;
export type DebtKind = (typeof DEBT_KINDS)[number];

export const STRATEGIES = ['avalanche', 'snowball', 'custom'] as const;
export type Strategy = (typeof STRATEGIES)[number];

export interface Debt {
  id: string;
  name: string;
  kind: DebtKind;
  balance: Money;
  /** Annual rate in percent, 0–100, at most 2 decimals. */
  apr: number;
  minPayment: Money;
}

export interface LumpSum {
  id: string;
  month: YearMonth;
  amount: Money;
}

export interface Refinance {
  id: string;
  debtId: string;
  newApr: number;
  fromMonth: YearMonth;
}

export interface Scenario {
  id: string;
  name: string;
  strategy: Strategy;
  customOrder: string[];
  extraMonthly: Money;
  lumpSums: LumpSum[];
  refinances: Refinance[];
}

export interface Plan {
  currency: Currency;
  monthlyBudget: Money;
  startMonth: YearMonth;
  debts: Debt[];
  scenarios: Scenario[];
  activeScenarioId: string;
}

export interface DebtMonth {
  interest: Money;
  payment: Money;
  balance: Money;
}

export interface MonthTotals {
  interest: Money;
  principal: Money;
  payment: Money;
  balance: Money;
}

export interface MonthRow {
  month: YearMonth;
  debts: Record<string, DebtMonth>;
  totals: MonthTotals;
  /** Money left over after every debt is paid; only non-zero in the final month. */
  unusedPool: Money;
}

export type SimulationStatus = 'ok' | 'invalid' | 'exceeds_horizon';

export interface BaselineResult {
  status: SimulationStatus;
  monthCount: number;
  debtFreeMonth: YearMonth | null;
  totalInterest: Money;
  totalPaid: Money;
}

export interface Result {
  status: SimulationStatus;
  errors: string[];
  warnings: string[];
  months: MonthRow[];
  /** Debt ids in the order extra money is applied. */
  order: string[];
  payoffMonth: Record<string, YearMonth | null>;
  debtFreeMonth: YearMonth | null;
  totalInterest: Money;
  totalPaid: Money;
  baseline: BaselineResult | null;
  interestSavedVsBaseline: Money | null;
  monthsSavedVsBaseline: number | null;
}
