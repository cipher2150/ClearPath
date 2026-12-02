import Card from '@mui/material/Card';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';
import type { Currency, Result } from '../../engine/types';
import { formatDuration, formatMoney, formatMonth } from '../../lib/format';

function StatCard({ id, label, value, caption }: { id: string; label: string; value: string; caption: string }) {
  return (
    <Card variant="stat">
      <Typography variant="overline" component="p" sx={{ color: 'text.secondary', lineHeight: 1.6 }}>
        {label}
      </Typography>
      <Typography variant="money" component="p" data-testid={`kpi-${id}`}>
        {value}
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {caption}
      </Typography>
    </Card>
  );
}

export default function KpiTiles({ result, currency }: { result: Result; currency: Currency }) {
  const ok = result.status === 'ok';
  const months = result.months.length;
  const neverWithMinimums = result.baseline?.status === 'exceeds_horizon';
  const tiles = [
    {
      id: 'debt-free',
      label: 'Debt-free date',
      value: ok && result.debtFreeMonth ? formatMonth(result.debtFreeMonth) : 'Not within 50 years',
      caption: ok ? `in ${formatDuration(months)}` : 'Raise your budget or extra payments',
    },
    {
      id: 'months',
      label: 'Months to go',
      value: ok ? String(months) : '600+',
      caption: ok ? formatDuration(months) : 'More than 50 years',
    },
    {
      id: 'interest',
      label: 'Total interest',
      value: formatMoney(result.totalInterest, currency),
      caption: `${formatMoney(result.totalPaid, currency)} paid in total`,
    },
    {
      id: 'saved',
      label: 'Interest saved vs minimums',
      value: result.interestSavedVsBaseline === null ? 'n/a' : formatMoney(result.interestSavedVsBaseline, currency),
      caption:
        result.monthsSavedVsBaseline !== null
          ? `${result.monthsSavedVsBaseline} months sooner than paying only minimums`
          : neverWithMinimums
            ? 'Paying only minimums never clears these debts'
            : 'Needs a plan that finishes within 50 years',
    },
  ];
  return (
    <Grid container spacing={2}>
      {tiles.map((tile) => (
        <Grid key={tile.id} size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard {...tile} />
        </Grid>
      ))}
    </Grid>
  );
}
