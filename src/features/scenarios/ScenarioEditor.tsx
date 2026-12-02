import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import FormHelperText from '@mui/material/FormHelperText';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { STRATEGY_LABEL } from '../../components/labels';
import MoneyField from '../../components/MoneyField';
import { YEAR_MONTH_RE } from '../../engine/months';
import { STRATEGIES, type Plan, type Scenario, type Strategy } from '../../engine/types';
import { currencySymbol, formatMoney, formatMonth, formatPercent, parseMoney, parsePercent } from '../../lib/format';
import { aprTextSchema, MAX_EVENTS, positiveMoneyTextSchema } from '../../store/schema';
import { newId, useAppStore } from '../../store/store';

type Update = (patch: Partial<Omit<Scenario, 'id'>>) => void;

const byMonth = <T extends { month: string }>(a: T, b: T) => (a.month < b.month ? -1 : a.month > b.month ? 1 : 0);
const monthError = (month: string) => (YEAR_MONTH_RE.test(month) ? null : 'Pick a month');
const firstError = (...errors: (string | null)[]) => errors.find(Boolean) ?? null;
const issueOf = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.success ? null : (result.error?.issues[0].message ?? 'Invalid value');

function LumpSums({ plan, scenario, update }: { plan: Plan; scenario: Scenario; update: Update }) {
  const [month, setMonth] = useState(plan.startMonth);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  const add = () => {
    const problem = firstError(
      monthError(month),
      month < plan.startMonth ? `Pick ${formatMonth(plan.startMonth)} or later` : null,
      issueOf(positiveMoneyTextSchema.safeParse(amount)),
      scenario.lumpSums.length >= MAX_EVENTS ? 'That is the most lump sums one scenario can hold' : null,
    );
    setError(problem);
    if (problem) return;
    const lump = { id: newId(), month, amount: parseMoney(amount) as number };
    update({ lumpSums: [...scenario.lumpSums, lump].sort(byMonth) });
    setAmount('');
  };

  return (
    <Stack spacing={1.5}>
      <Typography variant="h5" component="h3">
        Lump sums
      </Typography>
      {scenario.lumpSums.length === 0 ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          One-off payments such as a bonus or tax refund. They go to debts in strategy order.
        </Typography>
      ) : (
        <Table size="small" aria-label="Lump sums">
          <TableHead>
            <TableRow>
              <TableCell>Month</TableCell>
              <TableCell align="right">Amount</TableCell>
              <TableCell align="right">Remove</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {scenario.lumpSums.map((l) => (
              <TableRow key={l.id}>
                <TableCell>{formatMonth(l.month)}</TableCell>
                <TableCell align="right">{formatMoney(l.amount, plan.currency)}</TableCell>
                <TableCell align="right">
                  <IconButton
                    size="small"
                    aria-label={`Remove lump sum in ${formatMonth(l.month)}`}
                    onClick={() => update({ lumpSums: scenario.lumpSums.filter((x) => x.id !== l.id) })}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'flex-start' } }}>
        <TextField
          type="month"
          size="small"
          label="Month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          size="small"
          label="Lump sum amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          slotProps={{
            input: { startAdornment: <InputAdornment position="start">{currencySymbol(plan.currency)}</InputAdornment> },
            htmlInput: { inputMode: 'decimal' },
          }}
        />
        <Button variant="outlined" onClick={add}>
          Add lump sum
        </Button>
      </Stack>
      {error && <FormHelperText error>{error}</FormHelperText>}
    </Stack>
  );
}

function Refinances({ plan, scenario, update }: { plan: Plan; scenario: Scenario; update: Update }) {
  const [debtId, setDebtId] = useState(plan.debts[0]?.id ?? '');
  const [apr, setApr] = useState('');
  const [fromMonth, setFromMonth] = useState(plan.startMonth);
  const [error, setError] = useState<string | null>(null);
  const nameOf = (id: string) => plan.debts.find((d) => d.id === id)?.name ?? 'Removed debt';
  const selectedDebt = plan.debts.some((d) => d.id === debtId) ? debtId : (plan.debts[0]?.id ?? '');

  const add = () => {
    const problem = firstError(
      selectedDebt ? null : 'Add a debt first',
      issueOf(aprTextSchema.safeParse(apr)),
      monthError(fromMonth),
      scenario.refinances.length >= MAX_EVENTS ? 'That is the most refinances one scenario can hold' : null,
    );
    setError(problem);
    if (problem) return;
    const refinance = { id: newId(), debtId: selectedDebt, newApr: parsePercent(apr) as number, fromMonth };
    update({ refinances: [...scenario.refinances, refinance] });
    setApr('');
  };

  return (
    <Stack spacing={1.5}>
      <Typography variant="h5" component="h3">
        Refinances
      </Typography>
      {scenario.refinances.length === 0 ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Move a debt to a new interest rate from a given month, for example after a balance transfer.
        </Typography>
      ) : (
        <Table size="small" aria-label="Refinances">
          <TableHead>
            <TableRow>
              <TableCell>Debt</TableCell>
              <TableCell align="right">New APR</TableCell>
              <TableCell>From</TableCell>
              <TableCell align="right">Remove</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {scenario.refinances.map((r) => (
              <TableRow key={r.id}>
                <TableCell>{nameOf(r.debtId)}</TableCell>
                <TableCell align="right">{formatPercent(r.newApr)}</TableCell>
                <TableCell>{formatMonth(r.fromMonth)}</TableCell>
                <TableCell align="right">
                  <IconButton
                    size="small"
                    aria-label={`Remove refinance of ${nameOf(r.debtId)}`}
                    onClick={() => update({ refinances: scenario.refinances.filter((x) => x.id !== r.id) })}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'flex-start' } }}>
        <TextField
          select
          size="small"
          label="Debt"
          value={selectedDebt}
          onChange={(e) => setDebtId(e.target.value)}
          sx={{ minWidth: 160 }}
        >
          {plan.debts.map((d) => (
            <MenuItem key={d.id} value={d.id}>
              {d.name}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          size="small"
          label="New APR"
          value={apr}
          onChange={(e) => setApr(e.target.value)}
          slotProps={{
            input: { endAdornment: <InputAdornment position="end">%</InputAdornment> },
            htmlInput: { inputMode: 'decimal' },
          }}
          sx={{ maxWidth: { sm: 120 } }}
        />
        <TextField
          type="month"
          size="small"
          label="From month"
          value={fromMonth}
          onChange={(e) => setFromMonth(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <Button variant="outlined" onClick={add}>
          Add refinance
        </Button>
      </Stack>
      {error && <FormHelperText error>{error}</FormHelperText>}
    </Stack>
  );
}

export default function ScenarioEditor({ plan, scenario }: { plan: Plan; scenario: Scenario }) {
  const updateScenario = useAppStore((s) => s.updateScenario);
  const setActiveScenario = useAppStore((s) => s.setActiveScenario);
  const isActive = scenario.id === plan.activeScenarioId;
  const update: Update = (patch) => updateScenario(scenario.id, patch);

  return (
    <Card>
      <CardHeader
        title={`Edit “${scenario.name}”`}
        subheader={isActive ? 'Active: this is the scenario the dashboard and schedule show.' : 'Not active.'}
        action={
          !isActive && (
            <Button variant="outlined" onClick={() => setActiveScenario(scenario.id)}>
              Set active
            </Button>
          )
        }
        sx={{ flexWrap: 'wrap', gap: 1 }}
      />
      <CardContent>
        <Stack spacing={4}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                fullWidth
                label="Strategy"
                value={scenario.strategy}
                onChange={(e) => update({ strategy: e.target.value as Strategy })}
              >
                {STRATEGIES.map((s) => (
                  <MenuItem key={s} value={s}>
                    {STRATEGY_LABEL[s]}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <MoneyField
                key={scenario.id}
                fullWidth
                label="Extra each month"
                value={scenario.extraMonthly}
                currency={plan.currency}
                onCommit={(extraMonthly) => update({ extraMonthly })}
                helperText="Saved when you leave the field"
              />
            </Grid>
          </Grid>
          <LumpSums key={`l-${scenario.id}`} plan={plan} scenario={scenario} update={update} />
          <Refinances key={`r-${scenario.id}`} plan={plan} scenario={scenario} update={update} />
        </Stack>
      </CardContent>
    </Card>
  );
}
