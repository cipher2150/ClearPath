import { zodResolver } from '@hookform/resolvers/zod';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import Step from '@mui/material/Step';
import StepLabel from '@mui/material/StepLabel';
import Stepper from '@mui/material/Stepper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMemo, useState } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import DebtFields from '../../components/DebtFields';
import { STRATEGY_DESCRIPTION, STRATEGY_LABEL } from '../../components/labels';
import StandaloneLayout from '../../components/StandaloneLayout';
import { nextMonth } from '../../engine/months';
import { CURRENCIES, STRATEGIES, type Plan, type Scenario } from '../../engine/types';
import { currencySymbol, CURRENCY_LABEL, formatMoney, formatMonth, parseMoney, toMoneyInput } from '../../lib/format';
import {
  debtFormSchema,
  debtFromForm,
  debtToForm,
  emptyDebtForm,
  MAX_DEBTS,
  moneyTextSchema,
  type SetupDraft,
} from '../../store/schema';
import { activeScenarioOf, newId, useAppStore } from '../../store/store';
import { useSimulation } from '../../worker/useSimulation';

const STEPS = ['Debts', 'Budget', 'Strategy'];

const setupSchema = z.object({
  debts: z.array(debtFormSchema).min(1, 'Add at least one debt').max(MAX_DEBTS),
  currency: z.enum(CURRENCIES),
  budget: moneyTextSchema,
  strategy: z.enum(STRATEGIES),
});
type SetupValues = z.infer<typeof setupSchema>;

function minimumsOf(values: Pick<SetupValues, 'debts'>): number {
  return values.debts.reduce((sum, d) => sum + (parseMoney(d.minPayment) ?? 0), 0);
}

/** Only call with values that passed setupSchema. */
function toPlan(values: SetupValues): Plan {
  const debts = values.debts.map((d) => ({ ...debtFromForm(d), id: newId() }));
  const base: Scenario = {
    id: newId(),
    name: 'Base',
    strategy: values.strategy,
    customOrder: debts.map((d) => d.id),
    extraMonthly: 0,
    lumpSums: [],
    refinances: [],
  };
  return {
    currency: values.currency,
    monthlyBudget: parseMoney(values.budget) as number,
    startMonth: nextMonth(),
    debts,
    scenarios: [base],
    activeScenarioId: base.id,
  };
}

function initialValues(draft: SetupDraft | null, plan: Plan | null): { step: number; values: SetupValues } {
  if (draft) {
    const { step, ...values } = draft;
    return { step, values };
  }
  if (plan) {
    return {
      step: 0,
      values: {
        debts: plan.debts.length ? plan.debts.map(debtToForm) : [emptyDebtForm()],
        currency: plan.currency,
        budget: toMoneyInput(plan.monthlyBudget),
        strategy: activeScenarioOf(plan).strategy,
      },
    };
  }
  return { step: 0, values: { debts: [emptyDebtForm()], currency: 'INR', budget: '', strategy: 'avalanche' } };
}

function StrategyStep({ plan, value, onChange }: { plan: Plan; value: SetupValues['strategy']; onChange: (v: SetupValues['strategy']) => void }) {
  const scenarios = useMemo(() => STRATEGIES.map((strategy) => ({ ...plan.scenarios[0], strategy })), [plan]);
  const { results } = useSimulation(plan, scenarios);
  return (
    <RadioGroup value={value} onChange={(e) => onChange(e.target.value as SetupValues['strategy'])} aria-labelledby="strategy-step-title">
      <Typography id="strategy-step-title" variant="h3" component="h2" sx={{ mb: 2 }}>
        How should extra money be used?
      </Typography>
      <Grid container spacing={2}>
        {STRATEGIES.map((strategy, i) => {
          const result = results?.[i];
          const preview = !result
            ? 'Calculating…'
            : result.status === 'ok' && result.debtFreeMonth
              ? `Debt-free by ${formatMonth(result.debtFreeMonth)} · ${formatMoney(result.totalInterest, plan.currency)} interest`
              : (result.errors[0] ?? 'Not debt-free within 50 years');
          return (
            <Grid key={strategy} size={{ xs: 12, md: 4 }}>
              <Card
                component="label"
                sx={{ display: 'block', height: '100%', cursor: 'pointer', borderColor: value === strategy ? 'primary.main' : undefined, borderWidth: value === strategy ? 2 : 1 }}
              >
                <CardContent>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <Radio value={strategy} />
                    <Typography variant="h4" component="span">
                      {STRATEGY_LABEL[strategy]}
                    </Typography>
                  </Stack>
                  <Typography variant="body2" sx={{ color: 'text.secondary', my: 1 }}>
                    {STRATEGY_DESCRIPTION[strategy]}
                  </Typography>
                  <Typography variant="money" component="p" data-testid={`preview-${strategy}`}>
                    {preview}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          );
        })}
      </Grid>
    </RadioGroup>
  );
}

export default function SetupPage() {
  const navigate = useNavigate();
  const existingPlan = useAppStore((s) => s.plan);
  const draft = useAppStore((s) => s.setupDraft);
  const { replacePlan, setSetupDraft } = useAppStore.getState();
  const [initial] = useState(() => initialValues(draft, existingPlan));
  const [step, setStep] = useState(initial.step);
  const [preview, setPreview] = useState<Plan | null>(null);

  const { control, trigger, getValues, handleSubmit, formState } = useForm<SetupValues>({
    resolver: zodResolver(setupSchema),
    defaultValues: initial.values,
    mode: 'onTouched',
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'debts' });
  const [debts, currency, budget] = useWatch({ control, name: ['debts', 'currency', 'budget'] });

  const minimums = minimumsOf({ debts });
  const budgetMinor = parseMoney(budget);
  const shortfall = budgetMinor === null ? 0 : Math.max(0, minimums - budgetMinor);

  const goTo = (next: number) => {
    setSetupDraft({ step: next, ...getValues() });
    if (next === 2) setPreview(toPlan(getValues()));
    setStep(next);
  };

  const next = async () => {
    if (step === 0 && (await trigger('debts'))) goTo(1);
    if (step === 1 && shortfall === 0 && (await trigger(['currency', 'budget']))) goTo(2);
  };

  const finish = handleSubmit((values) => {
    replacePlan(toPlan(values));
    setSetupDraft(null);
    navigate('/dashboard');
  });

  return (
    <StandaloneLayout>
      <Stack
        spacing={4}
        component="form"
        noValidate
        onSubmit={(e) => {
          if (step === 2) return void finish(e);
          e.preventDefault();
          void next();
        }}
      >
        <Box>
          <Typography variant="h2" component="h1">
            Set up your plan
          </Typography>
          <Typography sx={{ color: 'text.secondary', mt: 1 }}>
            Three quick steps. Your progress is saved in this browser as you go.
          </Typography>
        </Box>
        {existingPlan && (
          <Alert severity="info">You already have a plan. Finishing replaces it, and you can undo that on the dashboard.</Alert>
        )}
        <Stepper activeStep={step} alternativeLabel>
          {STEPS.map((label) => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>

        {step === 0 && (
          <Stack spacing={2}>
            <Typography variant="h3" component="h2">
              What do you owe?
            </Typography>
            {fields.map((field, index) => (
              <Paper key={field.id} variant="outlined" sx={{ p: 2 }}>
                <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="h5" component="h3">
                    Debt {index + 1}
                  </Typography>
                  <IconButton aria-label={`Remove debt ${index + 1}`} disabled={fields.length === 1} onClick={() => remove(index)}>
                    <DeleteIcon />
                  </IconButton>
                </Stack>
                <DebtFields control={control} prefix={`debts.${index}.`} currency={currency} />
              </Paper>
            ))}
            {formState.errors.debts?.root?.message && <Alert severity="error">{formState.errors.debts.root.message}</Alert>}
            <Box>
              <Button startIcon={<AddIcon />} onClick={() => append(emptyDebtForm())} disabled={fields.length >= MAX_DEBTS}>
                Add another debt
              </Button>
            </Box>
          </Stack>
        )}

        {step === 1 && (
          <Stack spacing={3} sx={{ maxWidth: 560 }}>
            <Typography variant="h3" component="h2">
              What can you pay each month?
            </Typography>
            <Controller
              control={control}
              name="currency"
              render={({ field: { ref, ...field } }) => (
                <TextField {...field} inputRef={ref} select label="Currency" helperText="Used for display only">
                  {CURRENCIES.map((c) => (
                    <MenuItem key={c} value={c}>
                      {CURRENCY_LABEL[c]}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
            <Typography>
              Minimum payments add up to{' '}
              <Typography variant="money" component="strong" data-testid="minimums-total">
                {formatMoney(minimums, currency)}
              </Typography>{' '}
              a month.
            </Typography>
            <Controller
              control={control}
              name="budget"
              render={({ field: { ref, ...field }, fieldState }) => (
                <TextField
                  {...field}
                  inputRef={ref}
                  label="Monthly budget for debt"
                  error={Boolean(fieldState.error) || shortfall > 0}
                  helperText={
                    fieldState.error?.message ??
                    (shortfall > 0
                      ? `Your budget is ${formatMoney(shortfall, currency)} short of your minimum payments`
                      : 'Everything you can put towards debt each month, minimums included')
                  }
                  slotProps={{
                    input: { startAdornment: <InputAdornment position="start">{currencySymbol(currency)}</InputAdornment> },
                    htmlInput: { inputMode: 'decimal' },
                  }}
                />
              )}
            />
          </Stack>
        )}

        {step === 2 && preview && (
          <Controller
            control={control}
            name="strategy"
            render={({ field }) => <StrategyStep plan={preview} value={field.value} onChange={field.onChange} />}
          />
        )}

        <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between' }}>
          <Button disabled={step === 0} onClick={() => goTo(step - 1)}>
            Back
          </Button>
          {step < 2 ? (
            <Button variant="contained" onClick={next} disabled={step === 1 && shortfall > 0}>
              Next
            </Button>
          ) : (
            <Button type="submit" variant="contained">
              Finish
            </Button>
          )}
        </Stack>
      </Stack>
    </StandaloneLayout>
  );
}
