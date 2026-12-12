import { Link } from 'react-router-dom'
import { HardDriveDownload } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/database'
import { useSettings } from '@/app/SettingsProvider'
import { t } from '@/i18n'

const DAYS = 14

/** Gentle in-app nudge to export when there is data and no recent export. Never runs in the background. */
export function BackupReminder() {
  const { lastExportAt } = useSettings()
  const count = useLiveQuery(() => db.transactions.count(), [])
  if (!count || count < 5) return null
  const age = lastExportAt ? (Date.now() - Date.parse(lastExportAt)) / 86_400_000 : Infinity
  if (age < DAYS) return null
  return (
    <Link to="/mas/ajustes" className="mx-5 mb-3 flex items-center gap-3 rounded-2xl bg-warning/10 px-4 py-3 text-sm">
      <HardDriveDownload className="size-5 shrink-0 text-warning" />
      <span className="flex-1">
        <span className="font-semibold">{lastExportAt ? t('reminder.days', { days: Math.floor(age) }) : t('reminder.never')}</span>{' '}
        <span className="text-muted">{t('reminder.cta')}</span>
      </span>
    </Link>
  )
}
