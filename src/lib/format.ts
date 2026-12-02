import type { Currency, Money, YearMonth } from '../engine/types';

/** Every supported locale uses "." for decimals and "," for grouping, so one parser fits all. */
export const CURRENCY_LOCALE: Record<Currency, string> = {
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'en-IE',
  GBP: 'en-GB',
  AUD: 'en-AU',
  CAD: 'en-CA',
  SGD: 'en-SG',
  AED: 'en-AE',
};

export const CURRENCY_LABEL: Record<Currency, string> = {
  INR: 'Indian rupee (INR)',
  USD: 'US dollar (USD)',
  EUR: 'Euro (EUR)',
  GBP: 'British pound (GBP)',
  AUD: 'Australian dollar (AUD)',
  CAD: 'Canadian dollar (CAD)',
  SGD: 'Singapore dollar (SGD)',
  AED: 'UAE dirham (AED)',
};

const formats = new Map<string, Intl.NumberFormat>();

function numberFormat(locale: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let format = formats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(locale, options);
    formats.set(key, format);
  }
  return format;
}

export function formatMoney(minor: Money, currency: Currency, locale = CURRENCY_LOCALE[currency]): string {
  return numberFormat(locale, { style: 'currency', currency }).format(minor / 100);
}

export function currencySymbol(currency: Currency): string {
  const parts = numberFormat(CURRENCY_LOCALE[currency], { style: 'currency', currency }).formatToParts(0);
  return parts.find((p) => p.type === 'currency')?.value ?? currency;
}

/** Short form for chart axes and tight tiles, e.g. "₹1.2L" or "$12.5K". */
export function formatMoneyCompact(minor: Money, currency: Currency, locale = CURRENCY_LOCALE[currency]): string {
  return numberFormat(locale, {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(minor / 100);
}

const MONEY_INPUT_RE = /^(\d{0,13})(?:\.(\d{0,2}))?$/;

/**
 * Parses what people type ("1,23,456.78", "₹ 85000", "123456.7") into minor units.
 * Returns null for anything that is not a non-negative amount with at most 2 decimals.
 */
export function parseMoney(input: string): Money | null {
  const cleaned = input
    .trim()
    .replace(/^(?:[A-Z]{3}|[₹$€£])\s*/, '')
    .replace(/[,\s_]/g, '');
  const match = MONEY_INPUT_RE.exec(cleaned);
  if (!match) return null;
  const [, whole, fraction = ''] = match;
  if (whole === '' && fraction === '') return null;
  return Number(whole || '0') * 100 + Number(fraction.padEnd(2, '0'));
}

/** Plain editable text for an amount, e.g. 8500050 → "85000.50". */
export function toMoneyInput(minor: Money): string {
  const whole = Math.trunc(minor / 100);
  const cents = minor % 100;
  return cents === 0 ? String(whole) : `${whole}.${String(cents).padStart(2, '0')}`;
}

const PERCENT_INPUT_RE = /^\d{1,3}(?:\.\d{0,2})?$/;

/** Parses an APR like "9.5" or "36%". Range checks live in the zod schema. */
export function parsePercent(input: string): number | null {
  const cleaned = input.trim().replace(/%$/, '').trim();
  return PERCENT_INPUT_RE.test(cleaned) ? Number(cleaned) : null;
}

export function formatPercent(value: number): string {
  return `${numberFormat('en-US', { maximumFractionDigits: 2 }).format(value)}%`;
}

const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

export function formatMonth(month: YearMonth): string {
  const [year, mon] = month.split('-').map(Number);
  return monthFormat.format(Date.UTC(year, mon - 1, 1));
}

export function formatDuration(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts: string[] = [];
  if (years) parts.push(`${years} ${years === 1 ? 'yr' : 'yrs'}`);
  if (rest || !years) parts.push(`${rest} ${rest === 1 ? 'mo' : 'mos'}`);
  return parts.join(' ');
}
