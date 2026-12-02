import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardHeader from '@mui/material/CardHeader';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router';
import ScrollTable from '../../components/ScrollTable';
import ChartCard from '../../components/ChartCard';
import ConfirmDialog from '../../components/ConfirmDialog';
import { KIND_LABEL, STRATEGY_LABEL } from '../../components/labels';
import { notify } from '../../components/notify';
import PageSkeleton from '../../components/PageSkeleton';
import StandaloneLayout from '../../components/StandaloneLayout';
import type { Plan } from '../../engine/types';
import { formatMoney, formatPercent } from '../../lib/format';
import { parseShareHash } from '../../lib/shareLink';
import { activeScenarioOf, undo, useAppStore } from '../../store/store';
import { useSimulation } from '../../worker/useSimulation';
import KpiTiles from '../dashboard/KpiTiles';
import PayoffTimeline, { PayoffTable } from '../dashboard/PayoffTimeline';

function SharedPlan({ plan }: { plan: Plan }) {
  const navigate = useNavigate();
  const hydrated = useAppStore((s) => s.hydrated);
  const hasLocalPlan = useAppStore((s) => s.plan !== null);
  const replacePlan = useAppStore((s) => s.replacePlan);
  const [confirming, setConfirming] = useState(false);
  const scenario = activeScenarioOf(plan);
  const scenarios = useMemo(() => [scenario], [scenario]);
  const { results } = useSimulation(plan, scenarios);
  const result = results?.[0];

  const importPlan = () => {
    replacePlan(plan);
    navigate('/dashboard', { replace: true });
    notify('Shared plan imported', hasLocalPlan ? { action: { label: 'Undo', onClick: undo } } : {});
  };

  return (
    <Stack spacing={3}>
      <Alert
        severity="info"
        action={
          <Button color="inherit" variant="outlined" disabled={!hydrated} onClick={() => setConfirming(true)}>
            Import into my planner
          </Button>
        }
        sx={{ flexWrap: 'wrap' }}
      >
        <AlertTitle>Shared plan, read-only</AlertTitle>
        Someone shared this plan with you. Nothing has been saved, and your own data in this browser is unchanged.
      </Alert>
      <Typography variant="h2" component="h1">
        Shared plan: {scenario.name} ({STRATEGY_LABEL[scenario.strategy]})
      </Typography>
      {!result ? (
        <PageSkeleton />
      ) : result.status === 'invalid' ? (
        result.errors.map((e) => (
          <Alert key={e} severity="error">
            {e}
          </Alert>
        ))
      ) : (
        <>
          <KpiTiles result={result} currency={plan.currency} />
          <ChartCard
            title="Payoff timeline"
            chart={<PayoffTimeline plan={plan} result={result} />}
            table={<PayoffTable plan={plan} result={result} />}
          />
        </>
      )}
      <Card>
        <CardHeader title="Debts" />
        <ScrollTable label="Debts table">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Type</TableCell>
                <TableCell align="right">Balance</TableCell>
                <TableCell align="right">APR</TableCell>
                <TableCell align="right">Minimum</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {plan.debts.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>{d.name}</TableCell>
                  <TableCell>{KIND_LABEL[d.kind]}</TableCell>
                  <TableCell align="right">{formatMoney(d.balance, plan.currency)}</TableCell>
                  <TableCell align="right">{formatPercent(d.apr)}</TableCell>
                  <TableCell align="right">{formatMoney(d.minPayment, plan.currency)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ScrollTable>
      </Card>
      <ConfirmDialog
        open={confirming}
        title="Import this plan?"
        confirmLabel="Import"
        onConfirm={importPlan}
        onClose={() => setConfirming(false)}
      >
        {hasLocalPlan
          ? 'This replaces the plan saved in this browser. You can undo right after importing.'
          : 'The plan will be saved in this browser so you can edit it.'}
      </ConfirmDialog>
    </Stack>
  );
}

export default function SharedPlanView({ hash }: { hash: string }) {
  const parsed = useMemo(() => parseShareHash(hash), [hash]);
  return (
    <StandaloneLayout>
      {parsed.ok ? (
        <SharedPlan plan={parsed.plan} />
      ) : (
        <Stack spacing={3} sx={{ alignItems: 'flex-start' }}>
          <Typography variant="h2" component="h1">
            This link can&rsquo;t be opened
          </Typography>
          <Alert severity="error">{parsed.error}</Alert>
          <Button variant="contained" component={RouterLink} to="/">
            Go to ClearPath
          </Button>
        </Stack>
      )}
    </StandaloneLayout>
  );
}
