# ClearPath

**A private, local-first debt-payoff planner.** Enter your debts and a monthly budget. ClearPath simulates every month until you are debt-free, compares payoff strategies and lets you try what-if scenarios. It answers one question: *when will I be debt-free, and how much interest can I save?*

**Live demo:** [https://clearpath-two-nu.vercel.app/]

![ClearPath dashboard](docs/s2.png)
![ClearPath dashboard](docs/s1.png)
![ClearPath Strategy](docs/s3.png)
_Screenshot placeholder: add `docs/screenshot.png` (or a GIF) of the dashboard._

---

## The privacy promise

No account, no backend, no analytics, no third-party requests. Your plan lives only in your browser's IndexedDB, and the app keeps working offline.

How that is enforced, not just promised:

| Guarantee | Enforcement |
| --- | --- |
| Nothing is sent anywhere | The production build injects a `Content-Security-Policy` meta tag: `default-src 'self'; connect-src 'self'; font-src 'self'; ...`. The browser refuses any other origin. |
| Only the code we ship runs | `script-src 'self' 'sha256-…'`. The one inline script (the no-flash theme script) is allowed by a hash computed at build time. The build fails if any other inline script appears. |
| No font or CDN calls | Inter is bundled with `@fontsource-variable/inter`. There are no CDN links or Google Fonts. |
| Proven in CI | Every Playwright test watches every request the page makes and fails on any request to another origin, any console error (CSP violations are console errors) and any uncaught exception. |
| Share links stay private | The plan travels in the URL fragment (`/#s=…`). Browsers never send the fragment to a server. |
| Hosting headers | `vercel.json` sets `frame-ancestors 'none'`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff` and a `Permissions-Policy` that turns off camera, microphone and geolocation. |

## What it does

- **Setup wizard**: debts, then budget (with a live minimums total and a shortfall check), then strategy (with a live debt-free preview for each strategy). Progress is saved between steps.
- **Dashboard**: debt-free date, months to go, total interest and interest saved compared with paying only minimums. It also has a strategy toggle, an extra-payment slider, a Gantt-style payoff timeline, a stacked balance chart synced to a month detail card, interest vs principal by year, and a strategy comparison.
- **Debts**: an editable grid (same validation as the forms) and delete with undo. For the custom strategy there is a drag-and-drop order that also works from the keyboard.
- **Schedule**: every month in one virtualized table with sticky headers and a sticky month column. Payoff months are highlighted, you can jump to a year, deep links like `/schedule?month=2029-06` work, and you can download a CSV.
- **Scenarios**: create, rename, duplicate and delete scenarios. Each has its own strategy, extra payments, lump sums and refinances. Compare any two side by side.
- **Settings**: currency, theme (system, light or dark), JSON backup export and import, and delete all data.
- **Sharing**: a read-only link with an explicit "Import into my planner" step. It never overwrites local data on its own.
- **Command palette** (`Cmd/Ctrl+K`), undo and redo (`Cmd/Ctrl+Z`, `Cmd/Ctrl+Shift+Z`, up to 100 steps), `?` for shortcuts.
- **Installable PWA** that works offline.

## How the payoff engine works

`src/engine/simulate.ts` exports `simulate(plan, scenario)`. It is a pure, deterministic function with no React, no DOM and no clock. **All money is an integer number of minor units** (paise or cents). Currency is only a display setting and amounts are never converted.

Validation comes first. The budget plus extra must cover the sum of minimum payments ("Your budget is ₹X short of your minimum payments"), and a custom order must list each debt exactly once.

The **strategy order** is computed once from the starting values:

- **Avalanche**: highest APR first (then smaller balance, then name). This usually costs the least interest.
- **Snowball**: smallest balance first (then higher APR, then name). It gives quick wins.
- **Custom**: your own order.

Then, for each month starting at the plan's start month:

1. **Rate**: use a refinance's new APR if it applies from this month, otherwise the debt's APR.
2. **Interest**: `round(balance × APR / 100 / 12)` is added to each open balance.
3. **Pool**: monthly budget + extra + any lump sums dated this month.
4. **Minimums**: each open debt gets `min(minimum, balance)` from the pool. A paid-off debt needs no minimum, so its minimum stays in the pool. This is the snowball rollover.
5. **Target**: the rest goes to the first unpaid debt in strategy order. Overflow cascades to the next debt in the same month.
6. **Record**: per-debt interest, payment and balance, the month totals, and any money left over in the final month.

The simulation stops when every balance reaches zero, or after 600 months (`exceeds_horizon`). It warns when a minimum payment doesn't cover a debt's first month of interest. It also compares against a **baseline** of the same debts paying only the sum of their minimums (with rollover), with no extras, lump sums or refinances.

Every engine test checks two invariants on every month: *payment = interest + decrease in balance* and *total paid = starting balance + total interest*.

**Simplifications** (it is a calculator, not a bank statement):

- Interest compounds **monthly**. Credit cards usually compound **daily**, so real card interest is slightly higher.
- Rates are fixed unless you add a refinance. Minimum payments are fixed amounts (real cards often recalculate them as a percentage of the balance).
- Payments land once a month, after interest. There are no fees, penalties, promotional periods, taxes or inflation.

## Architecture

```mermaid
flowchart LR
  subgraph main["Main thread"]
    UI["React UI<br/>MUI, DataGrid, Charts"]
    Store["zustand store<br/>plan data + UI preferences"]
    History["zundo history<br/>plan data only, 100 steps"]
    UI -- actions --> Store
    Store -- selectors --> UI
    Store --- History
  end
  IDB[("IndexedDB<br/>idb-keyval")]
  Store -- "debounced 300 ms<br/>{schemaVersion, data}" --> IDB
  IDB -- "migrate, then zod-validate" --> Store
  Worker["Web Worker<br/>simulate.worker.ts"]
  Engine["src/engine<br/>pure TypeScript"]
  UI -- "request id + plan + scenarios" --> Worker
  Worker -- "results (latest id wins)" --> UI
  Worker --> Engine
```

- **Trust boundaries**: data from IndexedDB, backup files and share links is validated with zod (`src/store/schema.ts`). Invalid data never crashes the app. You see an error and the current data is kept, and unreadable stored data is copied to `clearpath:unreadable` before anything can overwrite it.
- **Migrations**: the stored payload is `{schemaVersion, data}`. `src/store/migrations.ts` upgrades older payloads (v1 held only the plan; v2 added UI preferences and the setup draft).
- **Undo/redo** covers plan data only. Theme, last route and the setup draft are not undoable.

```
src/
  engine/      types, months, money, strategies, simulate, sample data, tests
  worker/      simulate.worker.ts, useSimulation.ts
  store/       store (zustand + zundo), persistence, schema (zod), migrations, backup
  features/    landing, setup, dashboard, debts, schedule, scenarios, settings, share, command-palette
  components/  app shell, layout, shared UI pieces
  theme/       theme.ts, augmentation.d.ts
  lib/         format, shareLink, csv
e2e/           Playwright specs
```

## Performance

- **Off the main thread**: every simulation (the active scenario, all three strategies for comparison, and the baseline) runs in a module Web Worker. Each job carries a request id and only the latest one is accepted. The previous results stay on screen while a new job runs, so dragging the extra-payment slider never flickers. The value is committed to the store (and the undo history) when you release the slider.
- **Fast engine**: 20 debts × 600 months simulates in well under 200 ms (a unit test enforces it).
- **Virtualized schedule**: 600 months render as only the few dozen rows on screen (plus overscan) with `@tanstack/react-virtual`.
- **Lazy routes**: every page except the landing page is its own chunk. So are the app shell and the palette, share and shortcut dialogs. An e2e test checks that the landing page downloads no DataGrid or Charts code.
- **Long-lived vendor chunks**: React and zod are split out so they stay cached across deploys. Hashed assets get `Cache-Control: immutable`.

Build output (`npm run build`, minified, gzip in brackets):

| Chunk | Size |
| --- | --- |
| **Landing page first load** (17 files: entry + React + zod + shared MUI) | **556 kB (181 kB gzip)** |
| `react` (React, ReactDOM, React Router) | 256 kB (81 kB) |
| `zod` (needed at startup to validate stored data) | 85 kB (24 kB) |
| Debts route (includes MUI X DataGrid) | 525 kB (156 kB) |
| MUI X Charts (shared by Dashboard and Scenarios) | 290 kB (89 kB) |
| Dashboard route | 53 kB (18 kB) |
| Schedule route | 43 kB (13 kB) |
| Setup route | 24 kB (8 kB) |
| Simulation worker | 3.9 kB |

The service worker precaches about 2 MB (all routes and fonts) so the whole app works offline after the first visit.

## Accessibility

- Every chart has a **View as table** switch. The payoff timeline also has text labels and per-bar descriptions.
- Everything works from the keyboard: a skip link, visible focus rings and a command palette with combobox and listbox semantics. Focus returns to the trigger when a dialog closes.
- The custom order list supports keyboard dragging (`Space`, arrow keys, `Space`) and announces each move to screen readers.
- Color is never the only signal. Scenario deltas show an arrow and the word "better" or "worse", and the best strategy values carry a "Best" chip.
- With `prefers-reduced-motion`, chart animations and CSS transitions are turned off.
- Money uses tabular numbers so columns line up.
- Playwright runs axe on every route in **both light and dark mode** and fails on any serious or critical violation.

## Local setup

Requires Node 22 (see `.nvmrc`; anything from Node 20 can build).

```bash
nvm use            # Node 22
npm ci
npm run dev        # http://localhost:5173
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Production build into `dist/` (adds the CSP and service worker) |
| `npm run preview` | Serve the production build |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc --noEmit` (strict) |
| `npm test` / `npm run test:coverage` | Vitest unit and component tests (coverage gate: 95% lines on `src/engine`) |
| `npm run e2e` | Playwright (Chromium) against a fresh production build. First run `npx playwright install chromium`. |
| `npm run icons` | Regenerate the PNG and maskable icons from `public/logo.svg` |

## Deploy to Vercel

1. Push this repository to GitHub.
2. In Vercel, choose **Add New → Project → Import** for the repository. The framework (Vite) is detected automatically: the build command is `npm run build` and the output directory is `dist`. **No environment variables** are needed.
3. Or deploy from the terminal with `npx vercel --prod`.

`vercel.json` adds the SPA rewrite (every route serves `index.html`), long-lived caching for `/assets/*`, `no-cache` for `/sw.js` and `/index.html`, and the security headers listed above.

## Defaults chosen

- **Default currency: INR** (the sample data is in rupees). Each currency is shown with a locale that uses "." for decimals (INR en-IN, USD en-US, EUR en-IE, GBP en-GB, AUD en-AU, CAD en-CA, SGD en-SG, AED en-AE), so typed amounts parse the same way everywhere ("1,23,456.78", "₹ 85,000", "123456.7").
- **Start month**: next month. You can change it in Settings.
- **Sample scenario timing**: the ₹50,000 lump sum lands 3 months after the start (start + 3). The refinance applies "from month 6", meaning the plan's 6th month (start + 5).
- **Baseline**: uses the scenario's own strategy order, so freed-up minimums roll over the same way.
- **Custom order** is only validated when the custom strategy is in use. The store keeps it in sync as debts are added or removed.
- **Theme mode** is saved with your plan and mirrored to MUI's `mui-mode` localStorage key, which the no-flash script reads before React loads.
- **Limits**: share links up to 50 KB of decoded data, backups up to 5 MB, 50 debts, 20 scenarios, 120 lump sums or refinances per scenario, amounts up to 10 billion.
- **Delete all data** clears ClearPath's IndexedDB database. Only the theme preference key remains in localStorage.

## Disclaimer

**Not financial advice: this is a calculator for exploring scenarios.** Check numbers with your lender before making decisions.
