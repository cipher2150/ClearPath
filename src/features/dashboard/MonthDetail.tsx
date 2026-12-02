import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { Link as RouterLink } from 'react-router';
import ScrollTable from '../../components/ScrollTable';
import type { Plan, Result } from '../../engine/types';
import { formatMoney, formatMonth } from '../../lib/format';
import { debtColor } from '../../theme/theme';

/** Per-debt numbers for the month hovered on the balance chart (or stepped to with the buttons). */
export default function MonthDetail({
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
  const row = result.months[monthIndex];
  if (!row) return null;
  const { currency } = plan;
  const last = result.months.length - 1;
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader
        title="Month detail"
        subheader={<span data-testid="month-detail-month">{formatMonth(row.month)}</span>}
        action={
          <>
            <IconButton aria-label="Previous month" disabled={monthIndex === 0} onClick={() => onMonthIndexChange(monthIndex - 1)}>
              <ChevronLeftIcon />
            </IconButton>
            <IconButton aria-label="Next month" disabled={monthIndex === last} onClick={() => onMonthIndexChange(monthIndex + 1)}>
              <ChevronRightIcon />
            </IconButton>
          </>
        }
      />
      <CardContent>
        <ScrollTable label="Month detail table">
          <Table
            size="small"
            aria-label={`Payments in ${formatMonth(row.month)}`}
            sx={{ '& .MuiTableCell-root': { px: 1 }, '& .MuiTableCell-alignRight': { whiteSpace: 'nowrap' } }}
          >
            <TableHead>
              <TableRow>
                <TableCell>Debt</TableCell>
                <TableCell align="right">Interest</TableCell>
                <TableCell align="right">Payment</TableCell>
                <TableCell align="right">Balance</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {plan.debts.map((debt, i) => {
                const d = row.debts[debt.id];
                if (!d) return null;
                return (
                  <TableRow key={debt.id}>
                    <TableCell>
                      <Box
                        component="span"
                        aria-hidden
                        sx={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', bgcolor: debtColor(i), mr: 1 }}
                      />
                      {debt.name}
                    </TableCell>
                    <TableCell align="right">{formatMoney(d.interest, currency)}</TableCell>
                    <TableCell align="right">{formatMoney(d.payment, currency)}</TableCell>
                    <TableCell align="right">{formatMoney(d.balance, currency)}</TableCell>
                  </TableRow>
                );
              })}
              <TableRow>
                <TableCell sx={{ fontWeight: 600 }}>Total</TableCell>
                <TableCell align="right">{formatMoney(row.totals.interest, currency)}</TableCell>
                <TableCell align="right">{formatMoney(row.totals.payment, currency)}</TableCell>
                <TableCell align="right">{formatMoney(row.totals.balance, currency)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </ScrollTable>
        <Link component={RouterLink} to={`/schedule?month=${row.month}`} sx={{ display: 'inline-block', mt: 2 }}>
          Open {formatMonth(row.month)} in schedule
        </Link>
      </CardContent>
    </Card>
  );
}
