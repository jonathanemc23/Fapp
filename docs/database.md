# Database

Fapp stores everything in one IndexedDB database named `fapp`, accessed through Dexie (`src/db/database.ts`).
Only repositories (`src/db/repositories`) and services (`src/services`) touch it.

## Conventions

- **Ids:** UUID v4 (`crypto.randomUUID()`), created when a form opens. Saving uses `put` by id, so a double tap never duplicates a record.
- **Money:** integers in minor units. COP = whole pesos, USD/EUR = cents. Amounts on transactions are always positive; `type` gives the direction.
- **Dates:** local calendar dates as `YYYY-MM-DD` strings (no time zone shifts). Timestamps (`createdAt`, `updatedAt`) are ISO 8601.
- **Atomic writes:** validations and writes run inside one Dexie transaction.
- **No hard deletes of referenced data:** accounts and categories with movements can only be deactivated.

## Tables (schema version 8)

| Table | Primary key | Indexes | Used from |
| --- | --- | --- | --- |
| accounts | id | type, name | Phase 1 |
| categories | id | kind, sortOrder, parentId | Phase 1 (parentId from v3) |
| transactions | id | date, type, accountId, toAccountId, categoryId, [accountId+date], updatedAt | Phase 1 |
| settings | key | | Phase 1 |
| creditCards | accountId | | Phase 2 |
| budgets | id | categoryId | Phase 2 |
| savingsGoals | id | | Phase 2 |
| goalContributions | id | goalId, date | Phase 2 |
| exchangeRates | id | [from+to+date] | Phase 2 |

Field definitions are the TypeScript interfaces in `src/types/domain.ts`.

## Transaction types

| type | Effect on `accountId` | Effect on `toAccountId` | Counts as |
| --- | --- | --- | --- |
| income | + amount | | income |
| expense | − amount | | expense |
| refund | + amount | | reduces expenses of its category |
| transfer | − amount | + (toAmount ?? amount) | nothing |

A credit card is an account of type `credit_card` whose balance is negative while there is debt.

## Migrations

- v1: initial schema (Phase 1).
- v2: built-in categories get `systemKey` so their names follow the app language. No index change.
- v3: subcategories. `parentId` (indexed) links a subcategory to its main category, one level deep, same kind. Built-in main categories receive default subcategories. Reports roll subcategory amounts up into the main category.
- v4: more specific icons for untouched default subcategories; adds Motorcycle and Vehicle maintenance under Transportation. No index change.
- v5: custom fields (dynamic attributes). `categories.fields` is a list of `{id, label, type: text|number|select|boolean|date, options?, required, key?}`; `transactions.attributes` maps field id to value. A subcategory shows its main category's fields first, then its own. The service validates required fields and types on save and drops values for unknown fields; values of a removed field stay on old transactions. Taxi & ride apps gets Provider and Vehicle type (Car / Motorbike) by default. No index change.
- v6: conditional fields. A field may carry `showIf: {fieldId, value}`; it is shown, required and kept only while that Yes/No or list field has that value (hidden answers are dropped on save). Taxi & ride apps gets "For someone else" (Yes/No) and "Who was it for?" (shown on Yes), if missing and there is room. No index change.
- v7: shared expenses and reimbursements. New tables `people` (id, name) and `receivables` (id, transactionId, personId: the part of an expense that belongs to someone else, in the expense's currency, with `closedAs` = assumed | forgiven | null). New transaction type `reimbursement` with an indexed `receivableId`: money paid back into an account. It raises that account's balance but is never income. Status (open, partial, paid, assumed, forgiven) is always derived from the payments. Reports use `withOwnShare`: a shared expense counts only your part (amount minus what others owe or paid; an assumed or forgiven rest becomes yours again), in its original category, date and fields. The stored expense never changes. Amounts still owed count toward net worth. An expense whose shares have payments can't be deleted, and a share can't drop below what was paid. Credit card payments are `transfer`s into the card, never expenses. No data migration needed.
- v8: recurring rules (`recurring`: id, isActive). A rule holds a transaction template, a frequency (weekly, monthly, yearly; every N), a start date, an optional end date and `lastRunDate`. When the app opens or comes back to the screen, every due date after `lastRunDate` up to today is recorded as a normal transaction with `recurringId`, in one transaction per rule that re-reads the rule first (no duplicates across tabs). Deleted occurrences are never re-created. Monthly dates keep the start day, clamped to short months. If a rule can't run (account inactive, category gone) it records nothing and shows `lastError`. Editing or deleting a rule never changes recorded movements.


Never edit a released version. Add `this.version(n).stores({...}).upgrade(fn)` in `database.ts` and put `fn` in `src/db/migrations/v{n}.ts`, with a test that opens a database at version n−1, writes data, upgrades and checks it.
