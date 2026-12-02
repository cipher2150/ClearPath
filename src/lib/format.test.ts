import { describe, expect, it } from 'vitest';
import {
  formatDuration,
  formatMoney,
  formatMoneyCompact,
  formatMonth,
  formatPercent,
  parseMoney,
  parsePercent,
  toMoneyInput,
} from './format';

describe('format', () => {
  it('formats minor units with Indian grouping', () => {
    expect(formatMoney(12_345_678, 'INR', 'en-IN')).toBe('₹1,23,456.78');
    expect(formatMoney(12_345_678, 'INR')).toBe('₹1,23,456.78');
    expect(formatMoney(12_345_678, 'USD')).toBe('$123,456.78');
  });

  it('parses what users type back into minor units', () => {
    expect(parseMoney('1,23,456.78')).toBe(12_345_678);
    expect(parseMoney('123456.7')).toBe(12_345_670);
    expect(parseMoney('85000')).toBe(8_500_000);
    expect(parseMoney(' ₹ 4,250 ')).toBe(425_000);
    expect(parseMoney('USD 12.5')).toBe(1_250);
    expect(parseMoney('.5')).toBe(50);
    expect(parseMoney('0')).toBe(0);
  });

  it('rejects input that is not a plain amount', () => {
    for (const bad of ['', '.', 'abc', '-5', '1.234', '12a', '1.2.3']) expect(parseMoney(bad)).toBeNull();
  });

  it('round-trips editable amounts', () => {
    expect(toMoneyInput(8_500_050)).toBe('85000.50');
    expect(toMoneyInput(8_500_000)).toBe('85000');
    expect(parseMoney(toMoneyInput(12_345_678))).toBe(12_345_678);
  });

  it('uses Intl compact notation', () => {
    expect(formatMoneyCompact(12_345_678, 'INR')).toBe('₹1.2L');
    expect(formatMoneyCompact(12_345_678, 'USD')).toBe('$123.5K');
  });

  it('formats and parses percentages', () => {
    expect(formatPercent(9.5)).toBe('9.5%');
    expect(formatPercent(36)).toBe('36%');
    expect(parsePercent('9.5')).toBe(9.5);
    expect(parsePercent('36 %')).toBe(36);
    expect(parsePercent('9.555')).toBeNull();
  });

  it('formats months and durations', () => {
    expect(formatMonth('2027-01')).toBe('Jan 2027');
    expect(formatDuration(0)).toBe('0 mos');
    expect(formatDuration(1)).toBe('1 mo');
    expect(formatDuration(12)).toBe('1 yr');
    expect(formatDuration(27)).toBe('2 yrs 3 mos');
  });
});
