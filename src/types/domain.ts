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
  createdAt: string
  updatedAt: string
}

/**
 * income   – money in, counted as income
 * expense  – money out, counted as expense (a credit card purchase is an expense on the card account)
 * transfer – money moved between own accounts (incl. credit card payments); never income or expense
 * refund   – money returned for an earlier expense; reduces expenses of its category
 */
export type TransactionType = 'income' | 'expense' | 'transfer' | 'refund'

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
