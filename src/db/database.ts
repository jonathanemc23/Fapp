import Dexie, { type EntityTable } from 'dexie'
import type {
  Account,
  Budget,
  Category,
  CreditCardDetails,
  ExchangeRate,
  GoalContribution,
  SavingsGoal,
  SettingRow,
  Transaction,
} from '@/types/domain'
import { SCHEMA_V1 } from './schema'
import { defaultCategories } from './seed'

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

  constructor(name = 'fapp') {
    super(name)
    this.version(1).stores(SCHEMA_V1)
    // Runs once, inside the transaction that creates the database.
    this.on('populate', (tx) => {
      tx.table('categories').bulkAdd(defaultCategories())
    })
  }
}

export const db = new FappDB()
