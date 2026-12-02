import Card from '@mui/material/Card';
import CardHeader from '@mui/material/CardHeader';
import Chip from '@mui/material/Chip';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import ScrollTable from '../../components/ScrollTable';
import { STRATEGY_LABEL } from '../../components/labels';
import { STRATEGIES, type Currency, type Result, type Strategy } from '../../engine/types';
import { formatMoney, formatMonth } from '../../lib/format';

function Best({ children, best }: { children: string; best: boolean }) {
  return best ? (
    <>
      <strong>{children}</strong> <Chip size="small" color="success" label="Best" />
    </>
  ) : (
    children
  );
}

/** Debt-free date and interest for all three strategies, best values marked with a "Best" chip. */
export default function StrategyComparison({
  results,
  current,
  currency,
}: {
  results: Result[];
  current: Strategy;
  currency: Currency;
}) {
  const rows = STRATEGIES.map((strategy, i) => ({ strategy, result: results[i] })).filter((r) => r.result);
  const finished = rows.filter((r) => r.result.status === 'ok');
  const fewestMonths = Math.min(...finished.map((r) => r.result.months.length));
  const leastInterest = Math.min(...finished.map((r) => r.result.totalInterest));

  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="Strategy comparison" subheader="Same budget and extras, different order" />
      <ScrollTable label="Strategy comparison table">
        <Table aria-label="Strategy comparison">
          <TableHead>
            <TableRow>
              <TableCell>Strategy</TableCell>
              <TableCell>Debt-free</TableCell>
              <TableCell align="right">Total interest</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map(({ strategy, result }) => {
              const ok = result.status === 'ok';
              return (
                <TableRow key={strategy} selected={strategy === current}>
                  <TableCell component="th" scope="row">
                    {STRATEGY_LABEL[strategy]}
                    {strategy === current && <Chip size="small" variant="outlined" label="Current" sx={{ ml: 1 }} />}
                  </TableCell>
                  <TableCell>
                    {ok && result.debtFreeMonth ? (
                      <Best best={result.months.length === fewestMonths}>{formatMonth(result.debtFreeMonth)}</Best>
                    ) : (
                      'Not within 50 years'
                    )}
                  </TableCell>
                  <TableCell align="right">
                    {ok ? (
                      <Best best={result.totalInterest === leastInterest}>{formatMoney(result.totalInterest, currency)}</Best>
                    ) : (
                      'n/a'
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </ScrollTable>
    </Card>
  );
}
