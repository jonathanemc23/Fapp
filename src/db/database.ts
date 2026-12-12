import Dexie, { type EntityTable } from 'dexie'
import type {
  Account,
  Budget,
  Category,
  CreditCardDetails,
  ExchangeRate,
  Person,
  Receivable,
  RecurringRule,
  GoalContribution,
  SavingsGoal,
  SettingRow,
  Transaction,
} from '@/types/domain'
import { SCHEMA_V1, SCHEMA_V3, SCHEMA_V7, SCHEMA_V8 } from './schema'
import { defaultCategories } from './seed'
import { upgradeToV2 } from './migrations/v2'
import { upgradeToV3 } from './migrations/v3'
import { upgradeToV4 } from './migrations/v4'
import { upgradeToV5 } from './migrations/v5'
import { upgradeToV6 } from './migrations/v6'

export class FappDB extends Dexie {
  accounts!: EntityTable<Account, 'id'>
  categories!: EntityTable<Category, 'id'>
  transactions!: EntityTable<Transaction, 'id'>
  creditCards!: EntityTable<CreditCardDetails, 'accountId'>
  budgets!: EntityTable<Budget, 'id'>
  savingsGoals!: EntityTable<SavingsGoal, 'id'>
  goalContributions!: EntityTable<GoalContribution, 'id'>
  exchangeRates!: EntityTable<ExchangeRate, 'id'>
  settings!: EntityTable<SettingRow, 'key'>
  people!: EntityTable<Person, 'id'>
  receivables!: EntityTable<Receivable, 'id'>
  recurring!: EntityTable<RecurringRule, 'id'>

  constructor(name = 'fapp') {
    super(name)
    this.version(1).stores(SCHEMA_V1)
    // v2: built-in categories get a systemKey so their names follow the app language.
    this.version(2).stores(SCHEMA_V1).upgrade(upgradeToV2)
    // v3: subcategories (parentId) plus the default subcategories for existing built-in categories.
    this.version(3).stores(SCHEMA_V3).upgrade(upgradeToV3)
    // v4: more specific default icons and new default subcategories (no index change).
    this.version(4).stores(SCHEMA_V3).upgrade(upgradeToV4)
    // v5: custom fields per category (stored on the category, no index change); defaults for ride apps.
    this.version(5).stores(SCHEMA_V3).upgrade(upgradeToV5)
    // v6: conditional fields (showIf); ride apps get "For someone else" → "Who was it for?".
    this.version(6).stores(SCHEMA_V3).upgrade(upgradeToV6)
    // v7: shared expenses and reimbursements (new tables and index only; existing data unchanged).
    this.version(7).stores(SCHEMA_V7)
    // v8: recurring rules (new table only).
    this.version(8).stores(SCHEMA_V8)
    // Runs once, inside the transaction that creates the database.
    this.on('populate', (tx) => {
      tx.table('categories').bulkAdd(defaultCategories())
    })
  }
}

export const db = new FappDB()
