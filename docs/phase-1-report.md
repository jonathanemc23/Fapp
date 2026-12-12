# Phase 1 report: Foundation and MVP

## What was implemented

- Vite + React 19 + TypeScript project, Tailwind CSS v4, shadcn/ui-style components (Button, inputs, bottom sheet on vaul), Lucide icons, Inter font (self-hosted, tabular numbers), light and dark themes.
- Dexie database (schema v1 with all nine tables, so Phase 2 needs no structural migration), repositories, and services with zod validation and atomic writes.
- Finance engine (`src/services/finance`): account balances, credit-card-aware position (available, assets, liabilities, net worth), period totals, savings rate, spending and income by category, monthly series, exchange-rate conversion that never assumes 1:1.
- Screens: Inicio (dashboard with period selector), Movimientos (quick add, edit, delete with confirmation, search, filters, sorting), Presupuestos (Phase 2 notice), Estadísticas (monthly chart, table, by category), Más (Cuentas, Categorías, Ajustes y respaldo, Instalar en iPhone).
- PWA: manifest, icons, service worker precaching the app shell only, offline launch, update banner, persistent-storage request.
- Plain JSON export (share sheet on iPhone, download elsewhere) and an in-app backup reminder.
- GitHub Actions workflow: test, build, deploy to GitHub Pages.

## How to run and test

```bash
npm install
npm test          # 38 tests: money parsing/formatting, dates, balances, credit cards, totals, currencies, database
npm run dev       # http://localhost:5173/Fapp/
npm run build && npm run preview
```

Manual iPhone checklist: [ios-install.md](ios-install.md).

## Verification done

- 38 automated tests pass locally and in GitHub Actions.
- End-to-end run in Chrome with iPhone 14 emulation: created 2 accounts and 5 movements; dashboard net worth matched the hand calculation ($ 5.686.200); after editing one amount and deleting one movement it matched again ($ 5.736.100); the value survived a reload and an offline reload with the service worker; no console errors.
- Not yet verified on a physical iPhone in standalone mode (needs Laura's phone).

## Acceptance criteria

| Criterion | Status |
| --- | --- |
| User can register income and expenses | Met (tested) |
| User can create multiple accounts | Met (tested) |
| Transactions persist after closing and reopening | Met (database test + browser reload) |
| Dashboard values update correctly | Met (live queries; values checked against hand calculation) |
| Works offline after initial installation | Met in emulation; confirm on iPhone |
| Can be installed on iPhone | Manifest and Apple tags in place; confirm on iPhone |

## Not included in Phase 1 (by plan)

- Transfers, refunds, credit card details, budgets, savings goals, exchange-rate entry: Phase 2. Accounts can already be USD/EUR, but they are left out of COP totals (with a warning) until rates exist.
- Encrypted backup, import and restore: Phase 3. The Phase 1 export is unencrypted JSON.
- Known limitation: the date field shows the device's date format (on an iPhone set to Colombia, dd/mm/aaaa).

## Next phase

Phase 2: financial management (transfers, refunds, credit cards, budgets, savings goals, filters, reports, multi-currency with manual rates).
