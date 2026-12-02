import AxeBuilder from '@axe-core/playwright';
import { expect, kpi, loadSampleData, readStored, storedStrategy, test } from './fixtures';

test('1. loading sample data shows a debt-free date', async ({ page }) => {
  // The landing page must not download DataGrid or Charts code.
  const scripts: Promise<string>[] = [];
  page.on('response', (response) => {
    if (/\/assets\/.+\.js$/.test(response.url()) && response.status() === 200) scripts.push(response.text());
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const landingCode = await Promise.all(scripts);
  expect(landingCode.length).toBeGreaterThan(0);
  expect(landingCode.filter((code) => /columnHeaderTitleContainer|MuiChartsSurface/.test(code))).toEqual([]);

  await loadSampleData(page);
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expect(page.getByTestId('kpi-interest')).toHaveText(/^₹/);
});

test('2. switching avalanche to snowball changes total interest', async ({ page }) => {
  await loadSampleData(page);
  const avalanche = await kpi(page, 'interest');
  await page.getByRole('button', { name: 'Snowball', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Snowball', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('kpi-interest')).not.toHaveText(avalanche);
});

test('3. moving the extra slider moves the debt-free date earlier', async ({ page }) => {
  await loadSampleData(page);
  const before = Number(await kpi(page, 'months'));
  const slider = page.getByRole('slider', { name: 'Extra each month' });
  await slider.focus();
  await page.keyboard.press('End');
  await expect(page.getByTestId('extra-value')).not.toHaveText('₹0.00');
  await expect.poll(async () => Number(await kpi(page, 'months'))).toBeLessThan(before);
});

test('4. editing a balance in the debts grid updates the dashboard, and undo restores it', async ({ page }) => {
  await loadSampleData(page);
  const original = await kpi(page, 'interest');

  await page.getByRole('link', { name: 'Debts' }).click();
  const row = page.getByRole('row', { name: /Credit card/ });
  await row.getByRole('gridcell', { name: '₹85,000.00' }).dblclick();
  const input = row.getByRole('textbox');
  await input.fill('lots');
  await expect(page.getByRole('tooltip')).toHaveText('Enter an amount like 85,000 or 1,250.50');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await input.press('Enter');
  await expect(input).toBeVisible();
  await input.fill('2,00,000');
  await expect(input).toHaveAttribute('aria-invalid', 'false');
  await input.press('Enter');
  await expect(row.getByRole('gridcell', { name: '₹2,00,000.00' })).toBeVisible();

  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByTestId('kpi-interest')).not.toHaveText(original);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByTestId('kpi-interest')).toHaveText(original);
});

test('5. data survives a reload (IndexedDB)', async ({ page }) => {
  await loadSampleData(page);
  await page.getByRole('button', { name: 'Snowball', exact: true }).click();
  await expect.poll(() => storedStrategy(page)).toBe('snowball');

  await page.reload();
  await expect(page.getByTestId('kpi-debt-free')).toHaveText(/^[A-Z][a-z]{2} \d{4}$/);
  await expect(page.getByRole('button', { name: 'Snowball', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('6. export a backup, delete everything, import it back', async ({ page }) => {
  await loadSampleData(page);
  await page.getByRole('button', { name: 'Snowball', exact: true }).click();
  await expect.poll(() => storedStrategy(page)).toBe('snowball');
  await page.goto('/settings');

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export backup' }).click()]);
  const backupPath = await download.path();

  await page.getByRole('button', { name: 'Delete all data' }).click();
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await expect(page.getByRole('link', { name: 'Start planning' })).toBeVisible();
  await expect.poll(async () => (await readStored(page))?.data.plan ?? null).toBeNull();

  await page.goto('/settings');
  await page.getByTestId('backup-file').setInputFiles(backupPath);
  await expect(page.getByRole('dialog', { name: 'Replace your plan with this backup?' })).toContainText('4 debts and 2 scenarios');
  await page.getByRole('button', { name: 'Replace' }).click();
  await expect.poll(() => storedStrategy(page)).toBe('snowball');

  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByTestId('kpi-debt-free')).toHaveText(/^[A-Z][a-z]{2} \d{4}$/);
});

test('7. a share link opens read-only with an import banner and leaves local data alone', async ({ page }) => {
  await loadSampleData(page);
  await page.getByRole('button', { name: 'Share plan' }).click();
  const shareUrl = await page.getByTestId('share-url').inputValue();
  expect(shareUrl).toMatch(/\/#s=/);
  await page.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'Snowball', exact: true }).click();
  await expect.poll(() => storedStrategy(page)).toBe('snowball');
  const before = await readStored(page);

  await page.goto(shareUrl);
  await expect(page.getByText('Shared plan, read-only')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import into my planner' })).toBeVisible();
  await expect(page.getByTestId('kpi-debt-free')).toHaveText(/^[A-Z][a-z]{2} \d{4}$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Avalanche');
  expect(await readStored(page)).toEqual(before);

  await page.goto('/#s=not-a-real-plan');
  await expect(page.getByRole('heading', { name: 'This link can’t be opened' })).toBeVisible();
  expect(await readStored(page)).toEqual(before);
});

test('8. the dashboard still renders offline once the service worker is active', async ({ page, context }) => {
  await loadSampleData(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await expect(page.getByTestId('kpi-debt-free')).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('kpi-debt-free')).toHaveText(/^[A-Z][a-z]{2} \d{4}$/);
  await page.getByRole('link', { name: 'Schedule', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Schedule', level: 1 })).toBeVisible();
  await context.setOffline(false);
});

const ROUTES = [
  { path: '/', heading: /debt-free/ },
  { path: '/setup', heading: 'Set up your plan' },
  { path: '/dashboard', heading: 'Dashboard' },
  { path: '/debts', heading: 'Debts' },
  { path: '/schedule', heading: 'Schedule' },
  { path: '/scenarios', heading: 'Scenarios' },
  { path: '/settings', heading: 'Settings' },
];

test('9. every route: no serious or critical axe violations, console errors or third-party requests', async ({ page }) => {
  await loadSampleData(page);
  // The custom strategy also renders the sortable order list on the Debts page.
  await page.getByRole('button', { name: 'Custom', exact: true }).click();
  await expect.poll(() => storedStrategy(page)).toBe('custom');

  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const route of ROUTES) {
      await page.goto(route.path);
      await expect(page.getByRole('heading', { level: 1, name: route.heading })).toBeVisible();
      await page.waitForLoadState('networkidle');
      const { violations } = await new AxeBuilder({ page }).analyze();
      const serious = violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${scheme} ${route.path}: ${v.id} (${v.impact}) ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
      expect(serious).toEqual([]);
    }
  }
});
