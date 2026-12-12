# Migrations

Each schema change gets a new `db.version(n).stores(...).upgrade(fn)` in `src/db/database.ts`,
with the `upgrade` function in a file here named `v{n}.ts`. Released versions are never edited.

Version 1 (Phase 1) is the initial schema and needs no upgrade function.
Version 2 (`v2.ts`) adds `systemKey` to the built-in categories so their names follow the app language (no index change).
Backups carry `schemaVersion`, so older backups can be migrated on import (Phase 3).
Version 3 (`v3.ts`) adds subcategories: an indexed `parentId` on categories, plus the default subcategories under each built-in main category. Existing categories and transactions are untouched.
Version 4 (`v4.ts`) swaps in more specific icons for untouched default subcategories and adds new defaults (Motorcycle, Vehicle maintenance).
Version 5 (`v5.ts`) adds custom fields: `fields` on categories and `attributes` on transactions (no index change). Taxi & ride apps gets Provider and Vehicle type.
