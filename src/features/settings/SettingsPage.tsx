import { useEffect, useState } from 'react'
import { HardDriveDownload, ShieldCheck, ShieldAlert } from 'lucide-react'
import { PageHeader, Panel, Section } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { useSettings } from '@/app/SettingsProvider'
import { useToast } from '@/app/ToastProvider'
import { settingsRepo } from '@/db/repositories'
import { toUserMessage } from '@/db/errors'
import { exportBackupFile } from '@/services/backup/exportJson'
import { isStandalone, requestPersistentStorage, storageEstimate, type PersistState } from '@/services/storage/persistence'
import type { CurrencyCode, ThemePreference } from '@/types/domain'
import { CURRENCIES, CURRENCY_CODES } from '@/utils/money'

export function SettingsPage() {
  const settings = useSettings()
  const toast = useToast()
  const [persist, setPersist] = useState<PersistState | null>(null)
  const [usage, setUsage] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    requestPersistentStorage().then(setPersist)
    storageEstimate().then((e) => e && setUsage(`${(e.usage / 1024 / 1024).toFixed(1)} MB usados`))
  }, [])

  async function doExport() {
    setExporting(true)
    try {
      const r = await exportBackupFile()
      if (r !== 'cancelled') toast('Respaldo exportado')
    } catch (e) {
      toast(toUserMessage(e), 'error')
    } finally {
      setExporting(false)
    }
  }

  const standalone = isStandalone()
  return (
    <>
      <PageHeader title="Ajustes" back />
      <Section title="Apariencia">
        <Segmented<ThemePreference>
          value={settings.theme}
          onChange={(v) => settingsRepo.set('theme', v)}
          options={[
            { value: 'system', label: 'Sistema' },
            { value: 'light', label: 'Claro' },
            { value: 'dark', label: 'Oscuro' },
          ]}
        />
      </Section>

      <Section title="Moneda principal">
        <Select value={settings.primaryCurrency} onChange={(e) => settingsRepo.set('primaryCurrency', e.target.value as CurrencyCode)} aria-label="Moneda principal">
          {CURRENCY_CODES.map((c) => (
            <option key={c} value={c}>
              {c} · {CURRENCIES[c].label}
            </option>
          ))}
        </Select>
        <p className="mt-1.5 text-xs text-muted">Los totales del inicio se muestran en esta moneda. Las tasas de cambio llegan en la Fase 2.</p>
      </Section>

      <Section title="Respaldo">
        <Panel className="p-4">
          <p className="text-sm text-muted">
            Descarga un archivo JSON con todas tus cuentas, categorías y movimientos. Guárdalo en Archivos, iCloud Drive o tu computador.
          </p>
          <p className="mt-2 text-xs text-faint">
            {settings.lastExportAt ? `Último respaldo: ${new Date(settings.lastExportAt).toLocaleString('es-CO')}` : 'Aún no has exportado un respaldo.'}
          </p>
          <Button className="mt-3 w-full" onClick={doExport} disabled={exporting}>
            <HardDriveDownload /> {exporting ? 'Exportando…' : 'Exportar respaldo (JSON)'}
          </Button>
          <p className="mt-2 text-xs text-faint">Este archivo no está cifrado. El respaldo cifrado y la restauración llegan en la Fase 3.</p>
        </Panel>
      </Section>

      <Section title="Almacenamiento">
        <Panel className="space-y-2 p-4 text-sm">
          <p className="flex items-center gap-2">
            {persist === 'persisted' ? <ShieldCheck className="size-4.5 text-positive" /> : <ShieldAlert className="size-4.5 text-warning" />}
            {persist === 'persisted'
              ? 'Almacenamiento persistente activado'
              : persist === 'not_persisted'
                ? 'El navegador no garantizó almacenamiento persistente'
                : 'Comprobando almacenamiento…'}
          </p>
          {!standalone && (
            <p className="text-warning">
              Estás usando Fapp desde el navegador. En iPhone, instálala en la pantalla de inicio: los datos de Safari pueden borrarse tras 7 días sin uso.
            </p>
          )}
          <p className="text-muted">Tus datos viven solo en este dispositivo. Si borras la app o los datos de Safari, se pierden: exporta respaldos con frecuencia.</p>
          {usage && <p className="text-xs text-faint">{usage}</p>}
        </Panel>
      </Section>
    </>
  )
}
