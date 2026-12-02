import type { YearMonth } from './types';

export const YEAR_MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

function toIndex(month: YearMonth): number {
  const [year, mon] = month.split('-').map(Number);
  return year * 12 + (mon - 1);
}

function fromIndex(index: number): YearMonth {
  const year = Math.floor(index / 12);
  const mon = (index % 12) + 1;
  return `${String(year).padStart(4, '0')}-${String(mon).padStart(2, '0')}`;
}

export function addMonths(month: YearMonth, count: number): YearMonth {
  return fromIndex(toIndex(month) + count);
}

/** Number of months from `from` to `to` (negative if `to` is earlier). */
export function monthsBetween(from: YearMonth, to: YearMonth): number {
  return toIndex(to) - toIndex(from);
}

export function monthOf(date: Date): YearMonth {
  return fromIndex(date.getFullYear() * 12 + date.getMonth());
}

export function nextMonth(date: Date = new Date()): YearMonth {
  return addMonths(monthOf(date), 1);
}
