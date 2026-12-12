/**
 * Dexie index definitions per schema version. Only indexed fields are listed;
 * every other field is still stored. Never edit a released version: add a new
 * one in database.ts with an upgrade() in migrations/.
 */
export const SCHEMA_V1 = {
  accounts: 'id, type, name',
  categories: 'id, kind, sortOrder',
  transactions: 'id, date, type, accountId, toAccountId, categoryId, [accountId+date], updatedAt',
  creditCards: 'accountId',
  budgets: 'id, categoryId',
  savingsGoals: 'id',
  goalContributions: 'id, goalId, date',
  exchangeRates: 'id, [from+to+date]',
  settings: 'key',
} as const

/** v3: categories gain a parentId index for subcategories. */
export const SCHEMA_V3 = {
  ...SCHEMA_V1,
  categories: 'id, kind, sortOrder, parentId',
} as const

/** v7: shared expenses. People, amounts owed per expense, and reimbursements linked by receivableId. */
export const SCHEMA_V7 = {
  ...SCHEMA_V3,
  transactions: 'id, date, type, accountId, toAccountId, categoryId, [accountId+date], updatedAt, receivableId',
  people: 'id, name',
  receivables: 'id, transactionId, personId',
} as const

/** v8: recurring rules. */
export const SCHEMA_V8 = {
  ...SCHEMA_V7,
  recurring: 'id, isActive',
} as const

export const CURRENT_SCHEMA_VERSION = 8
