/**
 * Domain types. All money amounts are integers in the currency's minor unit
 * (COP: whole pesos, USD/EUR: cents). Dates are local calendar dates "YYYY-MM-DD".
 * Timestamps (createdAt/updatedAt) are ISO 8601 strings.
 */

export type CurrencyCode = 'COP' | 'USD' | 'EUR'

export type AccountType = 'cash' | 'checking' | 'savings' | 'wallet' | 'credit_card' | 'other'

export interface Account {
  id: string
  name: string
  type: AccountType
  currency: CurrencyCode
  /** Balance on openingDate, in minor units. Negative for a credit card with debt. */
  openingBalance: number
  openingDate: string
  isActive: boolean
  icon: string
  color: string
  createdAt: string
  updatedAt: string
}

export type CategoryKind = 'income' | 'expense'

export type FieldType = 'text' | 'number' | 'select' | 'boolean' | 'date'

/**
 * A custom field ("dynamic attribute") a category asks for when recording a transaction.
 * Fields defined on a main category also apply to its subcategories.
 */
export interface CategoryField {
  /** Stable id; transaction values are keyed by it, so renaming a field keeps its data. */
  id: string
  label: string
  type: FieldType
  /** Choices for `select` fields. */
  options?: string[]
  required: boolean
  /** Set on built-in fields so the label and options follow the app language. */
  key?: string
  /** True once the user renamed a built-in field; its options still follow the language. */
  labelEdited?: boolean
  /** Show this field only when another field (Yes/No or list) has this value, e.g. "For someone else" = Yes. */
  showIf?: { fieldId: string; value: AttributeValue }
}

export type AttributeValue = string | number | boolean

export interface Category {
  id: string
  name: string
  kind: CategoryKind
  icon: string
  color: string
  isActive: boolean
  sortOrder: number
  /** Set for built-in categories so their name follows the app language; cleared when renamed. */
  systemKey?: string | null
  /** Parent category for a subcategory (one level only); null for a main category. Same kind as the parent. */
  parentId?: string | null
  /** Extra fields asked for when recording in this category. */
  fields?: CategoryField[]
  createdAt: string
  updatedAt: string
}

/**
 * income   – money in, counted as income
 * expense  – money out, counted as expense (a credit card purchase is an expense on the card account)
 * transfer – money moved between own accounts (incl. credit card payments); never income or expense
 * refund   – money returned for an earlier expense; reduces expenses of its category
 * reimbursement – money someone paid back for their part of a shared expense (`receivableId`);
 *            recovers an amount owed to you, so it is never income and never reduces an expense by itself
 */
export type TransactionType = 'income' | 'expense' | 'transfer' | 'refund' | 'reimbursement'

export interface Transaction {
  id: string
  type: TransactionType
  /** Always positive, minor units of `currency`. */
  amount: number
  /** Always equals the currency of `accountId`. */
  currency: CurrencyCode
  accountId: string
  /** Destination account, transfers only. */
  toAccountId: string | null
  /** Amount received by the destination account (differs from amount for cross-currency transfers). */
  toAmount: number | null
  /** Required for income, expense and refund; null for transfers. */
  categoryId: string | null
  date: string
  description: string
  notes: string
  /** Original expense for a refund (optional). */
  refundOfId: string | null
  /** Values of the category's custom fields, keyed by field id. */
  attributes?: Record<string, AttributeValue>
  /** Reimbursements only: the amount owed that this payment recovers. */
  receivableId?: string | null
  /** Set when the movement was recorded automatically by a recurring rule. */
  recurringId?: string | null
  createdAt: string
  updatedAt: string
}

/* Tables created in schema v1 and used from Phase 2 on. */

export interface CreditCardDetails {
  accountId: string
  issuer: string
  creditLimit: number
  closingDay: number
  dueDay: number
  minimumPayment: number
}

export interface Budget {
  id: string
  /** null = overall monthly budget */
  categoryId: string | null
  amount: number
  currency: CurrencyCode
  startMonth: string
  isActive: boolean
}

export interface SavingsGoal {
  id: string
  name: string
  targetAmount: number
  currency: CurrencyCode
  targetDate: string | null
  notes: string
  isActive: boolean
}

export interface GoalContribution {
  id: string
  goalId: string
  amount: number
  date: string
  note: string
}

export interface ExchangeRate {
  id: string
  from: CurrencyCode
  to: CurrencyCode
  /** Decimal string, e.g. "4123.50" COP per 1 USD. */
  rate: string
  date: string
}

export type ThemePreference = 'system' | 'light' | 'dark'

export type Accent = 'blue' | 'emerald' | 'violet' | 'rose' | 'amber' | 'teal' | 'graphite'

export type Language = 'en' | 'es'

export interface SettingsMap {
  primaryCurrency: CurrencyCode
  theme: ThemePreference
  accent: Accent
  language: Language
  lastExportAt: string | null
}

export interface SettingRow {
  key: keyof SettingsMap
  value: unknown
}

/** Someone you share expenses with. */
export interface Person {
  id: string
  name: string
  createdAt: string
  updatedAt: string
}

/** How an amount owed to you was closed without being paid in full. */
export type ReceivableClosure = 'assumed' | 'forgiven'

/**
 * The part of an expense that belongs to another person ("Ana owes me 20,000 of this dinner").
 * Payments are `reimbursement` transactions pointing here. The expense itself is never changed:
 * reports count only your share (amount minus what others owe or paid).
 */
export interface Receivable {
  id: string
  transactionId: string
  personId: string
  /** Minor units of `currency` (the expense's currency). */
  amount: number
  currency: CurrencyCode
  /** Set when the rest was taken on as your own expense or forgiven; null while open. */
  closedAs: ReceivableClosure | null
  closedAt: string | null
  createdAt: string
  updatedAt: string
}

export type Frequency = 'weekly' | 'monthly' | 'yearly'

/**
 * A movement that repeats ("Netflix, every month on the 12th"). On each due date the app
 * records a normal transaction from `template`. Changing the rule only affects future dates.
 */
export interface RecurringRule {
  id: string
  template: {
    type: 'expense' | 'income' | 'transfer'
    amount: number
    accountId: string
    toAccountId: string | null
    toAmount: number | null
    categoryId: string | null
    description: string
    notes: string
    attributes?: Record<string, AttributeValue>
  }
  frequency: Frequency
  /** Every `interval` weeks/months/years (1 = every time). */
  interval: number
  /** First due date; later dates keep its day (clamped to the month's last day, e.g. the 31st → Feb 28). */
  startDate: string
  /** Last due date included, or null for no end. */
  endDate: string | null
  /** Last due date already handled (recorded or failed); null before the first one. */
  lastRunDate: string | null
  isActive: boolean
  /** Message key of the last error (e.g. the account was deactivated); cleared on success. */
  lastError: string | null
  createdAt: string
  updatedAt: string
}
