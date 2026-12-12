import { db } from '@/db/database'
import { CURRENT_SCHEMA_VERSION } from '@/db/schema'
import { settingsRepo } from '@/db/repositories'
import { todayISO } from '@/utils/dates'

export const BACKUP_FORMAT = 'fapp-backup'
export const BACKUP_FORMAT_VERSION = 1

/**
 * Plain (unencrypted) JSON export of every table, read in a single read
 * transaction so the snapshot is consistent. Encryption and restore arrive in Phase 3.
 */
export async function buildBackup() {
  return db.transaction('r', db.tables, async () => ({
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    app: 'Fapp',
    data: {
      accounts: await db.accounts.toArray(),
      categories: await db.categories.toArray(),
      transactions: await db.transactions.toArray(),
      creditCards: await db.creditCards.toArray(),
      budgets: await db.budgets.toArray(),
      savingsGoals: await db.savingsGoals.toArray(),
      goalContributions: await db.goalContributions.toArray(),
      exchangeRates: await db.exchangeRates.toArray(),
      settings: await db.settings.toArray(),
      people: await db.people.toArray(),
      receivables: await db.receivables.toArray(),
      recurring: await db.recurring.toArray(),
    },
  }))
}

export type Backup = Awaited<ReturnType<typeof buildBackup>>

/**
 * Saves the export. On iPhone the share sheet ("Guardar en Archivos") is the
 * reliable way to keep a file from an installed web app; elsewhere a download is used.
 */
export async function exportBackupFile(): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const backup = await buildBackup()
  const json = JSON.stringify(backup, null, 2)
  const filename = `fapp-backup-${todayISO()}.json`
  const file = new File([json], filename, { type: 'application/json' })

  let result: 'shared' | 'downloaded' | 'cancelled' = 'downloaded'
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename })
      result = 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled'
      download(file)
    }
  } else {
    download(file)
  }
  await settingsRepo.set('lastExportAt', backup.exportedAt)
  return result
}

function download(file: File) {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
