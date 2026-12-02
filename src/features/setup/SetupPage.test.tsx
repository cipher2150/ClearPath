import { ThemeProvider } from '@mui/material/styles';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useMemo } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { activeScenarioOf, useAppStore } from '../../store/store';
import { theme } from '../../theme/theme';
import { useSimulation } from '../../worker/useSimulation';
import KpiTiles from '../dashboard/KpiTiles';
import SetupPage from './SetupPage';

/** The dashboard's KPI tiles, fed by the same worker hook, without the charts jsdom can't draw. */
function DashboardKpis() {
  const plan = useAppStore((s) => s.plan);
  const scenarios = useMemo(() => (plan ? [activeScenarioOf(plan)] : []), [plan]);
  const { results } = useSimulation(plan, scenarios);
  return plan && results ? <KpiTiles result={results[0]} currency={plan.currency} /> : <p>No plan</p>;
}

function renderSetup() {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/setup']}>
        <Routes>
          <Route path="/setup" element={<SetupPage />} />
          <Route path="/dashboard" element={<DashboardKpis />} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

async function fillDebt(user: ReturnType<typeof userEvent.setup>, index: number, values: string[]) {
  const labels = ['Name', 'Balance', 'APR', 'Minimum payment'];
  for (const [i, label] of labels.entries()) {
    const field = screen.getAllByRole('textbox', { name: label })[index];
    await user.clear(field);
    await user.type(field, values[i]);
  }
}

beforeEach(() => {
  useAppStore.getState().resetAll();
  useAppStore.setState({ hydrated: true });
});

describe('setup wizard', () => {
  it('blocks a budget below the minimums, then finishes with a debt-free date', async () => {
    const user = userEvent.setup();
    renderSetup();

    await fillDebt(user, 0, ['Credit card', '50,000', '36', '2,500']);
    await user.click(screen.getByRole('button', { name: 'Add another debt' }));
    await fillDebt(user, 1, ['Bike loan', '40000', '11', '1500']);
    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByTestId('minimums-total')).toHaveTextContent('₹4,000.00');
    expect(useAppStore.getState().setupDraft?.debts).toHaveLength(2);

    const budget = screen.getByRole('textbox', { name: 'Monthly budget for debt' });
    await user.type(budget, '3000');
    expect(screen.getByText('Your budget is ₹1,000.00 short of your minimum payments')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

    await user.clear(budget);
    await user.type(budget, '10,000');
    await user.click(screen.getByRole('button', { name: 'Next' }));

    for (const strategy of ['avalanche', 'snowball', 'custom']) {
      expect(await screen.findByTestId(`preview-${strategy}`)).toHaveTextContent(/Debt-free by [A-Z][a-z]{2} \d{4}/);
    }
    await user.click(screen.getByRole('radio', { name: /Snowball/ }));
    await user.click(screen.getByRole('button', { name: 'Finish' }));

    const tile = await screen.findByTestId('kpi-debt-free');
    expect(tile).toHaveTextContent(/^[A-Z][a-z]{2} \d{4}$/);
    const plan = useAppStore.getState().plan!;
    expect(plan.debts.map((d) => d.name)).toEqual(['Credit card', 'Bike loan']);
    expect(plan.monthlyBudget).toBe(1_000_000);
    expect(activeScenarioOf(plan).strategy).toBe('snowball');
    expect(useAppStore.getState().setupDraft).toBeNull();
  });

  it('shows inline errors and stays on the debts step when a debt is invalid', async () => {
    const user = userEvent.setup();
    renderSetup();
    await fillDebt(user, 0, ['Card', 'abc', '150', '0']);
    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('Enter an amount like 85,000 or 1,250.50')).toBeInTheDocument();
    expect(screen.getByText('APR must be 100% or less')).toBeInTheDocument();
    expect(screen.getByText('Must be more than zero')).toBeInTheDocument();
    expect(within(screen.getByRole('heading', { level: 2 })).getByText('What do you owe?')).toBeInTheDocument();
  });
});
