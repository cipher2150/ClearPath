import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { monthsBetween } from '../../engine/months';
import type { Plan, Result } from '../../engine/types';
import { formatMonth } from '../../lib/format';
import { debtColor } from '../../theme/theme';

function timelineRows(plan: Plan, result: Result) {
  const total = Math.max(result.months.length, 1);
  return result.order.flatMap((id) => {
    const index = plan.debts.findIndex((d) => d.id === id);
    if (index < 0) return [];
    const payoff = result.payoffMonth[id] ?? null;
    const span = payoff ? monthsBetween(plan.startMonth, payoff) + 1 : total;
    return [{ debt: plan.debts[index], color: debtColor(index), payoff, span }];
  });
}

/** The timeline as text, for the "View as table" switch. */
export function PayoffTable({ plan, result }: { plan: Plan; result: Result }) {
  return (
    <Table size="small" aria-label="Payoff order and dates">
      <TableHead>
        <TableRow>
          <TableCell>Order</TableCell>
          <TableCell>Debt</TableCell>
          <TableCell>Paid off</TableCell>
          <TableCell align="right">Months</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {timelineRows(plan, result).map(({ debt, payoff, span }, i) => (
          <TableRow key={debt.id}>
            <TableCell>{i + 1}</TableCell>
            <TableCell>{debt.name}</TableCell>
            <TableCell>{payoff ? formatMonth(payoff) : 'Not within 50 years'}</TableCell>
            <TableCell align="right">{payoff ? span : '600+'}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Gantt-style bars: each debt runs from the start month to the month it is paid off. */
export default function PayoffTimeline({ plan, result }: { plan: Plan; result: Result }) {
  const total = Math.max(result.months.length, 1);
  const lastMonth = result.months.at(-1)?.month ?? plan.startMonth;
  const rows = timelineRows(plan, result);

  return (
    <Stack spacing={1.5}>
      <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.5 }}>
        {rows.map(({ debt, color, payoff, span }, i) => {
          const label = payoff
            ? `paid off ${formatMonth(payoff)}, month ${span}`
            : 'not paid off within the 50-year horizon';
          return (
            <Box
              component="li"
              key={debt.id}
              sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '200px 1fr' }, gap: { xs: 0.5, sm: 2 }, alignItems: 'center' }}
            >
              <Box>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {i + 1}. {debt.name}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {payoff ? `Paid off ${formatMonth(payoff)}` : 'Not paid off'}
                </Typography>
              </Box>
              <Box
                role="img"
                aria-label={`${debt.name}: ${label}`}
                sx={{ position: 'relative', height: 20, borderRadius: 1, bgcolor: 'action.hover', overflow: 'hidden' }}
              >
                <Box
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    right: 'auto',
                    width: `${(span / total) * 100}%`,
                    bgcolor: color,
                    borderRadius: 1,
                  }}
                />
              </Box>
            </Box>
          );
        })}
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '200px 1fr' }, gap: 2 }}>
        <span />
        <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {formatMonth(plan.startMonth)}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {formatMonth(lastMonth)}
          </Typography>
        </Stack>
      </Box>
    </Stack>
  );
}
