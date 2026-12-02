import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import DownloadIcon from '@mui/icons-material/Download';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useMemo, useRef } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router';
import PageHeader from '../../components/PageHeader';
import PageSkeleton from '../../components/PageSkeleton';
import { usePlanContext } from '../../components/planContext';
import type { Plan, Result } from '../../engine/types';
import { downloadFile, fileSafe, scheduleCsv } from '../../lib/csv';
import { formatMoney, formatMonth } from '../../lib/format';
import { activeScenarioOf } from '../../store/store';
import { useSimulation } from '../../worker/useSimulation';

const ROW_HEIGHT = 40;
const HEAD_ROW_HEIGHT = 40;

const stickyColumn = { position: 'sticky', left: 0, bgcolor: 'background.paper', zIndex: 1, whiteSpace: 'nowrap' } as const;

function ScheduleTable({ plan, result }: { plan: Plan; result: Result }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [params] = useSearchParams();
  const { currency, debts } = plan;
  const rows = result.months;
  const target = params.get('month');
  const targetIndex = rows.findIndex((r) => r.month === target);

  const payoffMonths = useMemo(() => new Set(Object.values(result.payoffMonth)), [result.payoffMonth]);

  const years = useMemo(() => [...new Set(rows.map((r) => r.month.slice(0, 4)))], [rows]);

  // eslint-disable-next-line react-hooks/incompatible-library -- this app does not use React Compiler
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12,
    scrollPaddingStart: HEAD_ROW_HEIGHT * 2,
  });

  useEffect(() => {
    if (targetIndex >= 0) virtualizer.scrollToIndex(targetIndex, { align: 'center' });
  }, [targetIndex, virtualizer]);

  const items = virtualizer.getVirtualItems();
  const padTop = items[0]?.start ?? 0;
  const padBottom = virtualizer.getTotalSize() - (items.at(-1)?.end ?? 0);
  const columnCount = 1 + debts.length * 2 + 4;

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
        <TextField
          select
          size="small"
          label="Jump to year"
          value=""
          onChange={(e) => virtualizer.scrollToIndex(rows.findIndex((r) => r.month.startsWith(e.target.value)), { align: 'start' })}
          sx={{ minWidth: 180 }}
        >
          {years.map((year) => (
            <MenuItem key={year} value={year}>
              {year}
            </MenuItem>
          ))}
        </TextField>
        <Box sx={{ flexGrow: 1 }} />
        <Button
          variant="outlined"
          startIcon={<DownloadIcon />}
          onClick={() =>
            downloadFile(`clearpath-schedule-${fileSafe(activeScenarioOf(plan).name)}.csv`, scheduleCsv(plan, result), 'text/csv')
          }
        >
          Download CSV
        </Button>
      </Stack>
      <Card>
        <Box
          ref={scrollRef}
          role="region"
          aria-label="Payment schedule, scrollable"
          tabIndex={0}
          sx={{ height: { xs: '65vh', md: '70vh' }, overflow: 'auto' }}
        >
          <Table stickyHeader size="small" aria-rowcount={rows.length + 2}>
            <TableHead>
              <TableRow sx={{ height: HEAD_ROW_HEIGHT }}>
                <TableCell rowSpan={2} sx={{ ...stickyColumn, zIndex: 3 }}>
                  Month
                </TableCell>
                {debts.map((d) => (
                  <TableCell key={d.id} colSpan={2} align="center" sx={{ whiteSpace: 'nowrap' }}>
                    {d.name}
                  </TableCell>
                ))}
                <TableCell colSpan={4} align="center">
                  All debts
                </TableCell>
              </TableRow>
              <TableRow sx={{ height: HEAD_ROW_HEIGHT, '& th': { top: HEAD_ROW_HEIGHT } }}>
                {debts.flatMap((d) => [
                  <TableCell key={`${d.id}-p`} align="right">
                    Payment
                  </TableCell>,
                  <TableCell key={`${d.id}-b`} align="right">
                    Balance
                  </TableCell>,
                ])}
                <TableCell align="right">Interest</TableCell>
                <TableCell align="right">Principal</TableCell>
                <TableCell align="right">Payment</TableCell>
                <TableCell align="right">Balance</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {padTop > 0 && (
                <TableRow aria-hidden sx={{ height: padTop }}>
                  <TableCell colSpan={columnCount} sx={{ p: 0, border: 0 }} />
                </TableRow>
              )}
              {items.map((item) => {
                const row = rows[item.index];
                const isTarget = item.index === targetIndex;
                return (
                  <TableRow
                    key={row.month}
                    aria-rowindex={item.index + 3}
                    selected={payoffMonths.has(row.month) || isTarget}
                    aria-current={isTarget ? 'date' : undefined}
                    data-month={row.month}
                    sx={{
                      height: ROW_HEIGHT,
                      ...(isTarget && { outline: 2, outlineColor: 'primary.main', outlineOffset: -2 }),
                    }}
                  >
                    <TableCell component="th" scope="row" sx={stickyColumn}>
                      {formatMonth(row.month)}
                    </TableCell>
                    {debts.flatMap((d) => {
                      const cell = row.debts[d.id];
                      const settled = cell.balance === 0 && cell.payment === 0;
                      return [
                        <TableCell key={`${d.id}-p`} align="right" sx={{ color: settled ? 'text.disabled' : undefined }}>
                          {settled ? '–' : formatMoney(cell.payment, currency)}
                        </TableCell>,
                        <TableCell key={`${d.id}-b`} align="right" sx={{ color: settled ? 'text.disabled' : undefined }}>
                          {result.payoffMonth[d.id] === row.month ? (
                            <Chip size="small" color="success" icon={<CheckCircleIcon />} label="Paid off" />
                          ) : settled ? (
                            '–'
                          ) : (
                            formatMoney(cell.balance, currency)
                          )}
                        </TableCell>,
                      ];
                    })}
                    <TableCell align="right">{formatMoney(row.totals.interest, currency)}</TableCell>
                    <TableCell align="right">{formatMoney(row.totals.principal, currency)}</TableCell>
                    <TableCell align="right">{formatMoney(row.totals.payment, currency)}</TableCell>
                    <TableCell align="right">{formatMoney(row.totals.balance, currency)}</TableCell>
                  </TableRow>
                );
              })}
              {padBottom > 0 && (
                <TableRow aria-hidden sx={{ height: padBottom }}>
                  <TableCell colSpan={columnCount} sx={{ p: 0, border: 0 }} />
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Box>
      </Card>
    </Stack>
  );
}

export default function SchedulePage() {
  const plan = usePlanContext();
  const scenario = activeScenarioOf(plan);
  const scenarios = useMemo(() => [scenario], [scenario]);
  const { results } = useSimulation(plan, scenarios);
  const result = results?.[0];

  return (
    <>
      <PageHeader title="Schedule" subtitle={`Every month of the "${scenario.name}" scenario. Payoff months are highlighted.`} />
      {!result ? (
        <PageSkeleton />
      ) : result.status === 'invalid' ? (
        <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
          {result.errors.map((e) => (
            <Alert key={e} severity="error">
              {e}
            </Alert>
          ))}
          <Button variant="contained" component={RouterLink} to="/dashboard">
            Go to dashboard
          </Button>
        </Stack>
      ) : (
        <ScheduleTable plan={plan} result={result} />
      )}
    </>
  );
}
