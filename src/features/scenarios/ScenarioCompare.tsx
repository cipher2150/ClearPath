import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Grid from '@mui/material/Grid';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import { LineChart } from '@mui/x-charts/LineChart';
import { useMemo, useState } from 'react';
import ScrollTable from '../../components/ScrollTable';
import ChartCard from '../../components/ChartCard';
import { useReducedMotion } from '../../components/useReducedMotion';
import { addMonths } from '../../engine/months';
import type { Currency, Plan, Result } from '../../engine/types';
import { formatMoney, formatMoneyCompact, formatMonth } from '../../lib/format';
import { useChartPalette } from '../../theme/theme';
import { useSimulation } from '../../worker/useSimulation';

interface Metric {
  label: string;
  a: string;
  b: string;
  delta: number | null;
  lowerIsBetter: boolean;
  format: (abs: number) => string;
}

/** Color plus an arrow and a word, so the direction never depends on color alone. */
function DeltaCell({ metric }: { metric: Metric }) {
  const { delta, lowerIsBetter, format } = metric;
  if (delta === null) return <TableCell>n/a</TableCell>;
  if (delta === 0) return <TableCell>No change</TableCell>;
  const better = lowerIsBetter ? delta < 0 : delta > 0;
  const Icon = delta < 0 ? ArrowDownwardIcon : ArrowUpwardIcon;
  return (
    <TableCell sx={{ color: better ? 'success.main' : 'error.main', fontWeight: 600 }}>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
        <Icon fontSize="small" aria-hidden />
        <span>
          {delta < 0 ? '−' : '+'}
          {format(Math.abs(delta))} ({better ? 'better' : 'worse'})
        </span>
      </Stack>
    </TableCell>
  );
}

function metrics(a: Result, b: Result, currency: Currency): Metric[] {
  const money = (v: number) => formatMoney(v, currency);
  const ok = a.status === 'ok' && b.status === 'ok';
  const when = (r: Result) => (r.debtFreeMonth ? formatMonth(r.debtFreeMonth) : 'Not within 50 years');
  const saved = (r: Result) => (r.interestSavedVsBaseline === null ? 'n/a' : money(r.interestSavedVsBaseline));
  return [
    { label: 'Debt-free date', a: when(a), b: when(b), delta: ok ? b.months.length - a.months.length : null, lowerIsBetter: true, format: (n) => `${n} mo` },
    { label: 'Total interest', a: money(a.totalInterest), b: money(b.totalInterest), delta: ok ? b.totalInterest - a.totalInterest : null, lowerIsBetter: true, format: money },
    { label: 'Total paid', a: money(a.totalPaid), b: money(b.totalPaid), delta: ok ? b.totalPaid - a.totalPaid : null, lowerIsBetter: true, format: money },
    {
      label: 'Interest saved vs minimums',
      a: saved(a),
      b: saved(b),
      delta: a.interestSavedVsBaseline !== null && b.interestSavedVsBaseline !== null ? b.interestSavedVsBaseline - a.interestSavedVsBaseline : null,
      lowerIsBetter: false,
      format: money,
    },
  ];
}

export default function ScenarioCompare({ plan }: { plan: Plan }) {
  const palette = useChartPalette();
  const reducedMotion = useReducedMotion();
  const { scenarios, currency } = plan;
  const [aId, setAId] = useState(plan.activeScenarioId);
  const [bId, setBId] = useState(() => scenarios.find((s) => s.id !== plan.activeScenarioId)?.id ?? plan.activeScenarioId);
  const a = scenarios.find((s) => s.id === aId) ?? scenarios[0];
  const b = scenarios.find((s) => s.id === bId) ?? scenarios[scenarios.length - 1];
  const pair = useMemo(() => [a, b], [a, b]);
  const { results } = useSimulation(plan, pair);

  const picker = (label: string, value: string, onChange: (id: string) => void) => (
    <TextField select fullWidth size="small" label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {scenarios.map((s) => (
        <MenuItem key={s.id} value={s.id}>
          {s.name}
        </MenuItem>
      ))}
    </TextField>
  );

  const [ra, rb] = results ?? [];
  const length = Math.max(ra?.months.length ?? 0, rb?.months.length ?? 0);
  const months = Array.from({ length }, (_, i) => addMonths(plan.startMonth, i));
  const balances = (r: Result) => months.map((_, i) => r.months[i]?.totals.balance ?? 0);
  const yearEnds = months.flatMap((m, i) => (m.endsWith('-12') || i === length - 1 ? [i] : []));

  return (
    <Stack spacing={3}>
      <Card>
        <CardHeader title="Compare scenarios" subheader="Changes show B relative to A." />
        <CardContent>
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid size={{ xs: 12, sm: 6 }}>{picker('Scenario A', a.id, setAId)}</Grid>
            <Grid size={{ xs: 12, sm: 6 }}>{picker('Scenario B', b.id, setBId)}</Grid>
          </Grid>
          {ra && rb && (ra.status === 'invalid' || rb.status === 'invalid') && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {[...ra.errors, ...rb.errors][0]}
            </Alert>
          )}
          {ra && rb && (
            <ScrollTable label="Scenario comparison table">
              <Table aria-label="Scenario comparison">
                <TableHead>
                  <TableRow>
                    <TableCell>Metric</TableCell>
                    <TableCell align="right">A: {a.name}</TableCell>
                    <TableCell align="right">B: {b.name}</TableCell>
                    <TableCell>Change</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {metrics(ra, rb, currency).map((m) => (
                    <TableRow key={m.label}>
                      <TableCell component="th" scope="row">
                        {m.label}
                      </TableCell>
                      <TableCell align="right">{m.a}</TableCell>
                      <TableCell align="right">{m.b}</TableCell>
                      <DeltaCell metric={m} />
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollTable>
          )}
        </CardContent>
      </Card>
      {ra && rb && length > 0 && (
        <ChartCard
          title="Total balance: A vs B"
          chart={
            <Box sx={{ height: 300 }}>
              <LineChart
                height={300}
                skipAnimation={reducedMotion}
                xAxis={[
                  {
                    scaleType: 'point',
                    data: months,
                    valueFormatter: (m: string, ctx) => (ctx.location === 'tick' ? m.slice(0, 4) : formatMonth(m)),
                    tickInterval: (m: string, i: number) => i === 0 || m.endsWith('-01'),
                  },
                ]}
                yAxis={[{ valueFormatter: (v: number) => formatMoneyCompact(v, currency), width: 72 }]}
                series={[
                  { id: 'a', label: `A: ${a.name}`, data: balances(ra), showMark: false, color: palette.primary, valueFormatter: (v) => formatMoney(v ?? 0, currency) },
                  { id: 'b', label: `B: ${b.name}`, data: balances(rb), showMark: false, color: palette.secondary, valueFormatter: (v) => formatMoney(v ?? 0, currency) },
                ]}
              />
            </Box>
          }
          table={
            <ScrollTable label="Total balance by year" sx={{ maxHeight: 300 }}>
              <Table size="small" stickyHeader aria-label="Total balance at the end of each year">
                <TableHead>
                  <TableRow>
                    <TableCell>Month</TableCell>
                    <TableCell align="right">A: {a.name}</TableCell>
                    <TableCell align="right">B: {b.name}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {yearEnds.map((i) => (
                    <TableRow key={months[i]}>
                      <TableCell>{formatMonth(months[i])}</TableCell>
                      <TableCell align="right">{formatMoney(ra.months[i]?.totals.balance ?? 0, currency)}</TableCell>
                      <TableCell align="right">{formatMoney(rb.months[i]?.totals.balance ?? 0, currency)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollTable>
          }
        />
      )}
    </Stack>
  );
}
