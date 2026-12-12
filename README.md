# Fapp

Fapp is a personal finance app that runs as a Progressive Web App. It works offline, installs on an iPhone from Safari, and keeps every financial record in the device's own database (IndexedDB). There is no server, no account and no subscription.

- **Live app:** https://jonathanemc23.github.io/Fapp/
- **Interface language:** English (default) or Spanish, switchable in Settings; default currency COP
- **Themes:** light, dark or system, plus 7 color themes (Ocean, Emerald, Teal, Violet, Rose, Amber, Graphite)
- **Status:** Phase 1 (MVP): accounts, categories, income and expenses, dashboard, statistics, JSON export

## Features (Phase 1)

- Inicio: net worth, available balance, assets, liabilities, monthly income, expenses, net cash flow, savings rate, spending by category, 6-month evolution and recent movements, with a period selector.
- Movimientos: quick-add bottom sheet, edit, delete with confirmation, search, filters (type, account, category, dates) and sorting.
- Cuentas: multiple accounts (cash, checking, savings, wallet, credit card, other) in COP, USD or EUR, with balances computed from the opening balance and movements.
- Categories: 16 main categories with 36 default subcategories (names follow the app language until you rename them); add, edit, move or deactivate subcategories, plus create, edit, icon, color and deactivate.
- Custom fields per category or subcategory (Text, Number, List, Yes/No, Date; required or optional), filled in when recording, shown in Activity and searchable. A field can appear only when another answer is chosen (e.g. "Who was it for?" after "For someone else: Yes"). Taxi & ride apps comes with Provider, Vehicle type and For someone else.
- Shared expenses: split an expense with one or more people; each person's part is tracked under More → Reimbursements (full or partial payments, or close the rest as assumed or forgiven). Reports count only your share, and reimbursements are recovered money, not income.
- Recurring transactions: choose Repeat (weekly, monthly, yearly) when recording, starting today or on a future date; they are recorded automatically on each due date. Manage them under More → Recurring; upcoming ones show on Home.
- Transfers between accounts; paying a credit card is a transfer to the card, so it is never counted as a second expense.
- Estadísticas: income vs. expenses per month, monthly summary table, breakdown by category.
- Settings: language (English/Español), light/dark/system mode, color theme, primary currency, persistent-storage status, JSON export.
- PWA: installable, offline after the first visit, update banner.

## Requirements

- Node.js 22+ and npm 10+

## Development

```bash
npm install
npm run dev        # http://localhost:5173/Fapp/
npm test           # unit + database tests (Vitest + fake-indexeddb)
npm run typecheck
npm run lint
npm run build      # production build in dist/
npm run preview    # serve dist/ with the service worker
```

To serve from the domain root instead of `/Fapp/`, set `BASE_PATH=/` when building.

## Deployment (GitHub Pages, free)

1. In the repository go to **Settings → Pages** and set **Source** to **GitHub Actions** (one time).
2. Every push to `main` runs `.github/workflows/deploy.yml`: install, test, build and publish.
3. The app is served at `https://<user>.github.io/<repo>/` over HTTPS.

GitHub Pages is free for public repositories. Only source code is public; financial data never leaves the device.

## Installing on iPhone

See [docs/ios-install.md](docs/ios-install.md). In short: open the URL in Safari, tap Share, then "Agregar a inicio", and always open Fapp from that icon.

## Architecture

```
UI (src/features, src/components)
  → hooks (src/hooks, Dexie live queries)
    → services (src/services: validation, finance calculations, backup)
      → repositories (src/db/repositories)
        → Dexie → IndexedDB
```

- All money is stored as integers in minor units (COP has 0 decimals, USD/EUR 2), so sums are exact.
- All financial math lives in `src/services/finance` and is unit tested; screens never compute totals themselves.
- Transfers are never income or expenses. Credit card purchases are expenses on the card account; card payments are transfers into it, so nothing is counted twice.
- Amounts in another currency are converted only with an explicit exchange rate; without one they are left out of totals and the UI warns.

More detail: [docs/database.md](docs/database.md) and [docs/backup.md](docs/backup.md). The full plan is in the project's planning document.

## Translations

All interface text lives in `src/i18n/en.ts` (keys) and `src/i18n/es.ts`. Spanish must define every English key, which TypeScript enforces.

## Privacy

No analytics, no trackers, no network calls with financial data. The service worker caches only the app's code and assets.

## Roadmap

- Phase 2: transfers, refunds, credit cards, budgets, savings goals, exchange rates, more reports
- Phase 3: encrypted backups (AES-GCM), import and restore, backup reminders
- Phase 4 (optional): Supabase backup and sync
- Phase 5: polish, accessibility, performance, security review
