import { z } from 'zod';
import { YEAR_MONTH_RE } from '../engine/months';
import { CURRENCIES, DEBT_KINDS, STRATEGIES, type Debt } from '../engine/types';
import { parseMoney, parsePercent, toMoneyInput } from '../lib/format';

/** 10 billion in major units: far beyond any household debt, well inside safe integers. */
export const MAX_MONEY = 1_000_000_000_000;
export const MAX_DEBTS = 50;
export const MAX_SCENARIOS = 20;
export const MAX_EVENTS = 120;

const id = z.string().min(1).max(64);
const hasTwoDecimalsAtMost = (v: number) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;

export const moneySchema = z
  .number()
  .int('Amounts are stored as whole minor units')
  .min(0, "Amounts can't be negative")
  .max(MAX_MONEY, 'That amount is too large');
export const positiveMoneySchema = moneySchema.refine((v) => v > 0, 'Must be more than zero');
export const aprSchema = z
  .number()
  .min(0, "APR can't be negative")
  .max(100, 'APR must be 100% or less')
  .refine(hasTwoDecimalsAtMost, 'Use at most 2 decimals');
export const yearMonthSchema = z.string().regex(YEAR_MONTH_RE, 'Use the format YYYY-MM');
export const nameSchema = z.string().trim().min(1, 'Name is required').max(60, 'Keep it under 60 characters');

export const debtSchema = z.object({
  id,
  name: nameSchema,
  kind: z.enum(DEBT_KINDS),
  balance: positiveMoneySchema,
  apr: aprSchema,
  minPayment: positiveMoneySchema,
});

export const lumpSumSchema = z.object({ id, month: yearMonthSchema, amount: positiveMoneySchema });

export const refinanceSchema = z.object({ id, debtId: id, newApr: aprSchema, fromMonth: yearMonthSchema });

export const scenarioSchema = z.object({
  id,
  name: nameSchema,
  strategy: z.enum(STRATEGIES),
  customOrder: z.array(id).max(MAX_DEBTS),
  extraMonthly: moneySchema,
  lumpSums: z.array(lumpSumSchema).max(MAX_EVENTS),
  refinances: z.array(refinanceSchema).max(MAX_EVENTS),
});

const hasDuplicates = (ids: string[]) => new Set(ids).size !== ids.length;

export const planSchema = z
  .object({
    currency: z.enum(CURRENCIES),
    monthlyBudget: moneySchema,
    startMonth: yearMonthSchema,
    debts: z.array(debtSchema).max(MAX_DEBTS),
    scenarios: z.array(scenarioSchema).min(1).max(MAX_SCENARIOS),
    activeScenarioId: id,
  })
  .superRefine((plan, ctx) => {
    const debtIds = plan.debts.map((d) => d.id);
    if (hasDuplicates(debtIds)) ctx.addIssue({ code: 'custom', message: 'Debt ids must be unique', path: ['debts'] });
    if (hasDuplicates(plan.scenarios.map((s) => s.id))) {
      ctx.addIssue({ code: 'custom', message: 'Scenario ids must be unique', path: ['scenarios'] });
    }
    if (!plan.scenarios.some((s) => s.id === plan.activeScenarioId)) {
      ctx.addIssue({ code: 'custom', message: 'The active scenario does not exist', path: ['activeScenarioId'] });
    }
    const known = new Set(debtIds);
    plan.scenarios.forEach((s, i) => {
      if (s.refinances.some((r) => !known.has(r.debtId))) {
        ctx.addIssue({ code: 'custom', message: 'A refinance points at a missing debt', path: ['scenarios', i] });
      }
    });
  });

export const themeModeSchema = z.enum(['system', 'light', 'dark']);

/* Form schemas: what people type is text, validated with the same rules as stored data. */

function moneyText(rule: z.ZodType<number>) {
  return z.string().superRefine((text, ctx) => {
    const minor = parseMoney(text);
    if (minor === null) {
      ctx.addIssue({ code: 'custom', message: 'Enter an amount like 85,000 or 1,250.50' });
      return;
    }
    const result = rule.safeParse(minor);
    if (!result.success) ctx.addIssue({ code: 'custom', message: result.error.issues[0].message });
  });
}

export const moneyTextSchema = moneyText(moneySchema);
export const positiveMoneyTextSchema = moneyText(positiveMoneySchema);

export const aprTextSchema = z.string().superRefine((text, ctx) => {
  const apr = parsePercent(text);
  if (apr === null) {
    ctx.addIssue({ code: 'custom', message: 'Enter a rate like 14 or 9.5' });
    return;
  }
  const result = aprSchema.safeParse(apr);
  if (!result.success) ctx.addIssue({ code: 'custom', message: result.error.issues[0].message });
});

export const debtFormSchema = z.object({
  name: nameSchema,
  kind: z.enum(DEBT_KINDS),
  balance: positiveMoneyTextSchema,
  apr: aprTextSchema,
  minPayment: positiveMoneyTextSchema,
});
export type DebtFormValues = z.infer<typeof debtFormSchema>;

export const emptyDebtForm = (): DebtFormValues => ({ name: '', kind: 'credit_card', balance: '', apr: '', minPayment: '' });

/** Only call with values that passed debtFormSchema. */
export function debtFromForm(values: DebtFormValues): Omit<Debt, 'id'> {
  return {
    name: values.name.trim(),
    kind: values.kind,
    balance: parseMoney(values.balance) as number,
    apr: parsePercent(values.apr) as number,
    minPayment: parseMoney(values.minPayment) as number,
  };
}

export function debtToForm(debt: Debt): DebtFormValues {
  return {
    name: debt.name,
    kind: debt.kind,
    balance: toMoneyInput(debt.balance),
    apr: String(debt.apr),
    minPayment: toMoneyInput(debt.minPayment),
  };
}

/** The setup wizard's saved draft: raw text, possibly not yet valid. */
export const setupDraftSchema = z.object({
  step: z.number().int().min(0).max(2),
  currency: z.enum(CURRENCIES),
  budget: z.string().max(32),
  strategy: z.enum(STRATEGIES),
  debts: z
    .array(
      z.object({
        name: z.string().max(60),
        kind: z.enum(DEBT_KINDS),
        balance: z.string().max(32),
        apr: z.string().max(16),
        minPayment: z.string().max(32),
      }),
    )
    .max(MAX_DEBTS),
});
export type SetupDraft = z.infer<typeof setupDraftSchema>;

export const persistedDataSchema = z.object({
  plan: planSchema.nullable(),
  ui: z.object({ themeMode: themeModeSchema, lastRoute: z.string().max(200) }),
  draft: setupDraftSchema.nullable(),
});
export type PersistedData = z.infer<typeof persistedDataSchema>;

/** First zod issue as "path: message", for friendly error messages. */
export function describeIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  const path = issue.path.join('.');
  return path ? `${path}: ${issue.message}` : issue.message;
}
