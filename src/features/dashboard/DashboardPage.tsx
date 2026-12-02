import CreditCardIcon from '@mui/icons-material/CreditCard';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router';
import ChartCard from '../../components/ChartCard';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import PageSkeleton from '../../components/PageSkeleton';
import { usePlanContext } from '../../components/planContext';
import { STRATEGIES } from '../../engine/types';
import { activeScenarioOf, useAppStore } from '../../store/store';
import { useSimulation } from '../../worker/useSimulation';
import BalanceChart from './BalanceChart';
import KpiTiles from './KpiTiles';
import MonthDetail from './MonthDetail';
import PayoffTimeline, { PayoffTable } from './PayoffTimeline';
import StrategyComparison from './StrategyComparison';
import StrategyControls from './StrategyControls';
import YearlyChart from './YearlyChart';

export default function DashboardPage() {
  const plan = usePlanContext();
  const scenario = activeScenarioOf(plan);
  const setStrategy = useAppStore((s) => s.setStrategy);
  const setExtraMonthly = useAppStore((s) => s.setExtraMonthly);
  // While the slider moves, simulate the dragged value; commit to the store (and undo history) on release.
  const [draftExtra, setDraftExtra] = useState<number | null>(null);
  const extra = draftExtra ?? scenario.extraMonthly;
  const [monthIndex, setMonthIndex] = useState(0);

  const scenarios = useMemo(() => {
    const effective = { ...scenario, extraMonthly: extra };
    return [effective, ...STRATEGIES.map((strategy) => ({ ...effective, strategy }))];
  }, [scenario, extra]);
  const { results, computing, error } = useSimulation(plan, scenarios);

  if (plan.debts.length === 0) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <EmptyState
          icon={<CreditCardIcon fontSize="inherit" />}
          title="Add your first debt"
          description="Once you add a debt with its balance, rate and minimum payment, your payoff plan appears here."
          actions={
            <Button variant="contained" component={RouterLink} to="/debts?add=1">
              Add a debt
            </Button>
          }
        />
      </>
    );
  }

  if (!results) return <PageSkeleton />;
  const [result, ...comparison] = results;
  const index = Math.min(monthIndex, Math.max(result.months.length - 1, 0));

  return (
    <Stack spacing={3} aria-busy={computing}>
      <PageHeader
        title="Dashboard"
        subtitle={
          <>
            Scenario:{' '}
            <Link component={RouterLink} to="/scenarios">
              {scenario.name}
            </Link>
          </>
        }
      />
      {error && <Alert severity="error">{error}</Alert>}
      {result.errors.map((message) => (
        <Alert
          key={message}
          severity="error"
          action={
            <Button color="inherit" component={RouterLink} to="/settings">
              Change budget
            </Button>
          }
        >
          {message}
        </Alert>
      ))}
      {result.status === 'exceeds_horizon' && (
        <Alert severity="warning">
          At this budget you won&rsquo;t be debt-free within 50 years. Add extra money each month or raise your budget.
        </Alert>
      )}
      {result.warnings.map((message) => (
        <Alert key={message} severity="warning">
          {message}
        </Alert>
      ))}

      {result.status !== 'invalid' && <KpiTiles result={result} currency={plan.currency} />}

      <StrategyControls
        strategy={scenario.strategy}
        onStrategyChange={setStrategy}
        extra={extra}
        maxExtra={plan.monthlyBudget / 2}
        currency={plan.currency}
        onExtraChange={setDraftExtra}
        onExtraCommit={(value) => {
          setExtraMonthly(value);
          setDraftExtra(null);
        }}
      />

      {result.status !== 'invalid' && (
        <>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, lg: 7, xl: 8 }}>
              <BalanceChart plan={plan} result={result} monthIndex={index} onMonthIndexChange={setMonthIndex} />
            </Grid>
            <Grid size={{ xs: 12, lg: 5, xl: 4 }}>
              <MonthDetail plan={plan} result={result} monthIndex={index} onMonthIndexChange={setMonthIndex} />
            </Grid>
          </Grid>
          <ChartCard
            title="Payoff timeline"
            subheader="Debts in the order extra money goes to them"
            chart={<PayoffTimeline plan={plan} result={result} />}
            table={<PayoffTable plan={plan} result={result} />}
          />
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, lg: 7 }}>
              <YearlyChart result={result} currency={plan.currency} />
            </Grid>
            <Grid size={{ xs: 12, lg: 5 }}>
              <StrategyComparison results={comparison} current={scenario.strategy} currency={plan.currency} />
            </Grid>
          </Grid>
        </>
      )}
    </Stack>
  );
}
