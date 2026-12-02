import type { Money, Plan, Result } from '../engine/types';

/** Exact decimal text for minor units, without float rounding. */
export function decimal(minor: Money): string {
  const abs = Math.abs(minor);
  return `${minor < 0 ? '-' : ''}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/** Quotes when needed and defuses spreadsheet formulas in free text (CSV injection). */
export function csvText(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function scheduleCsv(plan: Plan, result: Result): string {
  const header = [
    'Month',
    ...plan.debts.flatMap((d) => [`${d.name} payment`, `${d.name} balance`]),
    'Total interest',
    'Total principal',
    'Total payment',
    'Total balance',
  ].map(csvText);
  const rows = result.months.map((row) => [
    row.month,
    ...plan.debts.flatMap((d) => [decimal(row.debts[d.id].payment), decimal(row.debts[d.id].balance)]),
    decimal(row.totals.interest),
    decimal(row.totals.principal),
    decimal(row.totals.payment),
    decimal(row.totals.balance),
  ]);
  return [header, ...rows].map((cells) => cells.join(',')).join('\r\n') + '\r\n';
}

export function downloadFile(filename: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export const fileSafe = (name: string) => name.replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'plan';
