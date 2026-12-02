import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { BarChart } from '@mui/x-charts/BarChart';
import ChartCard from '../../components/ChartCard';
import { useReducedMotion } from '../../components/useReducedMotion';
import type { Currency, Result } from '../../engine/types';
import { formatMoney, formatMoneyCompact } from '../../lib/format';
import { useChartPalette } from '../../theme/theme';

function byYear(result: Result) {
  const years = new Map<string, { principal: number; interest: number }>();
  for (const row of result.months) {
    const year = row.month.slice(0, 4);
    const totals = years.get(year) ?? { principal: 0, interest: 0 };
    totals.principal += row.totals.principal;
    totals.interest += row.totals.interest;
    years.set(year, totals);
  }
  return [...years].map(([year, totals]) => ({ year, ...totals }));
}

export default function YearlyChart({ result, currency }: { result: Result; currency: Currency }) {
  const palette = useChartPalette();
  const reducedMotion = useReducedMotion();
  const years = byYear(result);
  const money = (v: number | null) => (v === null ? '' : formatMoney(v, currency));

  const chart = (
    <BarChart
      height={300}
      skipAnimation={reducedMotion}
      xAxis={[{ scaleType: 'band', data: years.map((y) => y.year) }]}
      yAxis={[{ valueFormatter: (v: number) => formatMoneyCompact(v, currency), width: 72 }]}
      series={[
        { data: years.map((y) => y.principal), label: 'Principal', color: palette.principal, stack: 'paid', valueFormatter: money },
        { data: years.map((y) => y.interest), label: 'Interest', color: palette.interest, stack: 'paid', valueFormatter: money },
      ]}
    />
  );

  const table = (
    <Table size="small" aria-label="Principal and interest paid each year">
      <TableHead>
        <TableRow>
          <TableCell>Year</TableCell>
          <TableCell align="right">Principal</TableCell>
          <TableCell align="right">Interest</TableCell>
          <TableCell align="right">Total paid</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {years.map((y) => (
          <TableRow key={y.year}>
            <TableCell>{y.year}</TableCell>
            <TableCell align="right">{formatMoney(y.principal, currency)}</TableCell>
            <TableCell align="right">{formatMoney(y.interest, currency)}</TableCell>
            <TableCell align="right">{formatMoney(y.principal + y.interest, currency)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  return <ChartCard title="Interest vs principal by year" chart={chart} table={table} />;
}
