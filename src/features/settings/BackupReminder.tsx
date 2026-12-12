import { Link } from 'react-router-dom'
import { HardDriveDownload } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/database'
import { useSettings } from '@/app/SettingsProvider'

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
        <span className="font-semibold">{lastExportAt ? `Tu último respaldo tiene ${Math.floor(age)} días.` : 'Aún no has hecho un respaldo.'}</span>{' '}
        <span className="text-muted">Exporta una copia de tus datos.</span>
      </span>
    </Link>
  )
}
