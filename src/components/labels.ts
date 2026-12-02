import type { DebtKind, Strategy } from '../engine/types';

export const KIND_LABEL: Record<DebtKind, string> = {
  credit_card: 'Credit card',
  education_loan: 'Education loan',
  personal_loan: 'Personal loan',
  vehicle_loan: 'Vehicle loan',
  home_loan: 'Home loan',
  other: 'Other',
};

export const STRATEGY_LABEL: Record<Strategy, string> = {
  avalanche: 'Avalanche',
  snowball: 'Snowball',
  custom: 'Custom',
};

export const STRATEGY_DESCRIPTION: Record<Strategy, string> = {
  avalanche: 'Pays the highest interest rate first, which usually costs the least interest overall.',
  snowball: 'Pays the smallest balance first, for quick wins that keep you motivated.',
  custom: 'Pays debts in the order you choose, which you can change on the Debts page.',
};

export const DISCLAIMER = 'Not financial advice: this is a calculator for exploring scenarios.';
