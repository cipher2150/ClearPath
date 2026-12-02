import { describe, expect, it } from 'vitest';
import { samplePlan } from '../engine/sample';
import { simulate } from '../engine/simulate';
import { csvText, decimal, fileSafe, scheduleCsv } from './csv';

describe('csv', () => {
  it('writes exact decimals', () => {
    expect(decimal(1005)).toBe('10.05');
    expect(decimal(-1250)).toBe('-12.50');
    expect(decimal(7)).toBe('0.07');
  });

  it('quotes and defuses formulas in text', () => {
    expect(csvText('Card, "gold"')).toBe('"Card, ""gold"""');
    expect(csvText('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvText('Plain')).toBe('Plain');
  });

  it('builds one row per month with per-debt and total columns', () => {
    const plan = samplePlan('2027-01');
    const result = simulate(plan, plan.scenarios[0]);
    const lines = scheduleCsv(plan, result).trimEnd().split('\r\n');
    expect(lines).toHaveLength(result.months.length + 1);
    expect(lines[0].split(',')).toHaveLength(1 + plan.debts.length * 2 + 4);
    expect(lines[1].startsWith('2027-01,')).toBe(true);
    expect(lines.at(-1)?.endsWith(',0.00')).toBe(true);
  });

  it('makes file-safe names', () => {
    expect(fileSafe('Bonus + side income')).toBe('bonus-side-income');
    expect(fileSafe('***')).toBe('plan');
  });
});
