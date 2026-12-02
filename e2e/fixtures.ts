import { test as base, expect, type Page } from '@playwright/test';

/**
 * Every test fails on a console error, an uncaught exception (CSP violations are console errors)
 * or any request to an origin other than the app's own.
 */
export const test = base.extend<{ allowedConsoleErrors: RegExp[]; watchdog: void }>({
  allowedConsoleErrors: [[], { option: true }],
  watchdog: [
    async ({ page, baseURL, allowedConsoleErrors }, use) => {
      const origin = new URL(baseURL as string).origin;
      const problems: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error' && !allowedConsoleErrors.some((re) => re.test(msg.text()))) {
          problems.push(`console error: ${msg.text()}`);
        }
      });
      page.on('pageerror', (error) => problems.push(`uncaught: ${error.message}`));
      page.context().on('request', (request) => {
        const url = request.url();
        if (url.startsWith('data:') || url.startsWith('blob:')) return;
        if (new URL(url).origin !== origin) problems.push(`third-party request: ${url}`);
      });
      await use();
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function loadSampleData(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Load sample data' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId('kpi-debt-free')).toHaveText(/^[A-Z][a-z]{2} \d{4}$/);
}

/** Reads what ClearPath saved in IndexedDB (idb-keyval's default database). */
export function readStored(page: Page): Promise<{ schemaVersion: number; data: { plan: StoredPlan | null } } | null> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('keyval-store');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const request = open.result.transaction('keyval', 'readonly').objectStore('keyval').get('clearpath');
          request.onsuccess = () => resolve(request.result ?? null);
          request.onerror = () => reject(request.error);
        };
      }),
  );
}

export interface StoredPlan {
  debts: { name: string; balance: number }[];
  scenarios: { id: string; strategy: string }[];
  activeScenarioId: string;
}

export async function storedStrategy(page: Page): Promise<string | undefined> {
  const plan = (await readStored(page))?.data.plan;
  return plan?.scenarios.find((s) => s.id === plan.activeScenarioId)?.strategy;
}

export async function kpi(page: Page, id: string): Promise<string> {
  return (await page.getByTestId(`kpi-${id}`).textContent()) ?? '';
}
