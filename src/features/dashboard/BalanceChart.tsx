import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { LineChart } from '@mui/x-charts/LineChart';
import ScrollTable from '../../components/ScrollTable';
import ChartCard from '../../components/ChartCard';
import { useReducedMotion } from '../../components/useReducedMotion';
import type { Plan, Result } from '../../engine/types';
import { formatMoney, formatMoneyCompact, formatMonth } from '../../lib/format';
import { debtColor } from '../../theme/theme';

/** Stacked balance per debt. Hovering a month reports its index so the month detail card can follow. */
export default function BalanceChart({
  plan,
  result,
  monthIndex,
  onMonthIndexChange,
}: {
  plan: Plan;
  result: Result;
  monthIndex: number;
  onMonthIndexChange: (index: number) => void;
}) {
  const reducedMotion = useReducedMotion();
  const { currency } = plan;
  const months = result.months.map((m) => m.month);
  const yearStep = Math.max(1, Math.ceil(months.length / 12 / 8));
  const debts = result.order.flatMap((id) => {
    const index = plan.debts.findIndex((d) => d.id === id);
    return index < 0 ? [] : [{ debt: plan.debts[index], color: debtColor(index) }];
  });
  const yearEnds = result.months.filter((m, i) => m.month.endsWith('-12') || i === result.months.length - 1);

  const chart = (
    <Box sx={{ height: 320 }}>
      <LineChart
        height={320}
        skipAnimation={reducedMotion}
        xAxis={[
          {
            id: 'month',
            scaleType: 'point',
            data: months,
            valueFormatter: (m: string, ctx) => (ctx.location === 'tick' ? m.slice(0, 4) : formatMonth(m)),
            tickInterval: (m: string, i: number) => i === 0 || (m.endsWith('-01') && Number(m.slice(0, 4)) % yearStep === 0),
          },
        ]}
        yAxis={[{ valueFormatter: (v: number) => formatMoneyCompact(v, currency), width: 72 }]}
        series={debts.map(({ debt, color }) => ({
          id: debt.id,
          label: debt.name,
          data: result.months.map((m) => m.debts[debt.id].balance),
          stack: 'balance',
          area: true,
          showMark: false,
          color,
          valueFormatter: (v: number | null) => (v === null ? '' : formatMoney(v, currency)),
        }))}
        highlightedAxis={[{ axisId: 'month', dataIndex: monthIndex }]}
        onHighlightedAxisChange={(items) => {
          const index = items[0]?.dataIndex;
          if (index !== undefined) onMonthIndexChange(index);
        }}
        slotProps={{ tooltip: { trigger: 'none' } }}
      />
    </Box>
  );

  const table = (
    <ScrollTable label="Balances by year" sx={{ maxHeight: 320 }}>
      <Table size="small" stickyHeader aria-label="Balance at the end of each year">
        <TableHead>
          <TableRow>
            <TableCell>Month</TableCell>
            {debts.map(({ debt }) => (
              <TableCell key={debt.id} align="right">
                {debt.name}
              </TableCell>
            ))}
            <TableCell align="right">Total</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {yearEnds.map((row) => (
            <TableRow key={row.month}>
              <TableCell>{formatMonth(row.month)}</TableCell>
              {debts.map(({ debt }) => (
                <TableCell key={debt.id} align="right">
                  {formatMoney(row.debts[debt.id].balance, currency)}
                </TableCell>
              ))}
              <TableCell align="right">{formatMoney(row.totals.balance, currency)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ScrollTable>
  );

  return <ChartCard title="Balance over time" subheader="Hover a month to see its details" chart={chart} table={table} />;
}
