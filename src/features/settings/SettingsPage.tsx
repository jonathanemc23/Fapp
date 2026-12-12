import { useEffect, useState } from 'react'
import { Check, HardDriveDownload, ShieldAlert, ShieldCheck } from 'lucide-react'
import { PageHeader, Panel, Section } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { useSettings } from '@/app/SettingsProvider'
import { useToast } from '@/app/ToastProvider'
import { settingsRepo } from '@/db/repositories'
import { toUserMessage } from '@/db/errors'
import { LANG_LABELS, localeOf, t } from '@/i18n'
import { exportBackupFile } from '@/services/backup/exportJson'
import { isStandalone, requestPersistentStorage, storageEstimate, type PersistState } from '@/services/storage/persistence'
import type { Accent, CurrencyCode, Language, ThemePreference } from '@/types/domain'
import { CURRENCY_CODES } from '@/utils/money'
import { cn } from '@/utils/cn'

/** Swatch colours shown in the picker (light-mode accent of each theme). */
const ACCENTS: Array<{ id: Accent; color: string }> = [
  { id: 'blue', color: '#2563eb' },
  { id: 'emerald', color: '#059669' },
  { id: 'teal', color: '#0d9488' },
  { id: 'violet', color: '#7c3aed' },
  { id: 'rose', color: '#e11d48' },
  { id: 'amber', color: '#c2410c' },
  { id: 'graphite', color: '#334155' },
]

export function SettingsPage() {
  const settings = useSettings()
  const toast = useToast()
  const [persist, setPersist] = useState<PersistState | null>(null)
  const [usage, setUsage] = useState<number | null>(null)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    requestPersistentStorage().then(setPersist)
    storageEstimate().then((e) => e && setUsage(e.usage))
  }, [])

  async function doExport() {
    setExporting(true)
    try {
      const r = await exportBackupFile()
      if (r !== 'cancelled') toast(t('set.exported'))
    } catch (e) {
      toast(toUserMessage(e), 'error')
    } finally {
      setExporting(false)
    }
  }

  const standalone = isStandalone()
  return (
    <>
      <PageHeader title={t('set.title')} back />

      <Section title={t('set.language')}>
        <Segmented<Language>
          value={settings.language}
          onChange={(v) => settingsRepo.set('language', v)}
          options={(Object.keys(LANG_LABELS) as Language[]).map((l) => ({ value: l, label: LANG_LABELS[l] }))}
        />
      </Section>

      <Section title={t('set.appearance')}>
        <Segmented<ThemePreference>
          value={settings.theme}
          onChange={(v) => settingsRepo.set('theme', v)}
          options={[
            { value: 'system', label: t('set.system') },
            { value: 'light', label: t('set.light') },
            { value: 'dark', label: t('set.dark') },
          ]}
        />
      </Section>

      <Section title={t('set.colorTheme')}>
        <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={t('set.colorTheme')}>
          {ACCENTS.map((a) => {
            const active = settings.accent === a.id
            return (
              <button
                key={a.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => settingsRepo.set('accent', a.id)}
                className={cn(
                  'flex flex-col items-center gap-1.5 rounded-2xl border-2 bg-surface px-1 py-3 transition',
                  active ? 'border-primary' : 'border-transparent',
                )}
              >
                <span className="grid size-8 place-items-center rounded-full text-white" style={{ backgroundColor: a.color }}>
                  {active && <Check className="size-4" strokeWidth={3} />}
                </span>
                <span className="text-[11px] font-medium">{t(`accent.${a.id}`)}</span>
              </button>
            )
          })}
        </div>
      </Section>

      <Section title={t('set.primaryCurrency')}>
        <Select value={settings.primaryCurrency} onChange={(e) => settingsRepo.set('primaryCurrency', e.target.value as CurrencyCode)} aria-label={t('set.primaryCurrency')}>
          {CURRENCY_CODES.map((c) => (
            <option key={c} value={c}>
              {c} · {t(`currency.${c}`)}
            </option>
          ))}
        </Select>
        <p className="mt-1.5 text-xs text-muted">{t('set.primaryCurrencyHint')}</p>
      </Section>

      <Section title={t('set.backup')}>
        <Panel className="p-4">
          <p className="text-sm text-muted">{t('set.backupText')}</p>
          <p className="mt-2 text-xs text-faint">
            {settings.lastExportAt ? t('set.lastBackup', { date: new Date(settings.lastExportAt).toLocaleString(localeOf()) }) : t('set.noBackup')}
          </p>
          <Button className="mt-3 w-full" onClick={doExport} disabled={exporting}>
            <HardDriveDownload /> {exporting ? t('set.exporting') : t('set.export')}
          </Button>
          <p className="mt-2 text-xs text-faint">{t('set.unencrypted')}</p>
        </Panel>
      </Section>

      <Section title={t('set.storage')}>
        <Panel className="space-y-2 p-4 text-sm">
          <p className="flex items-center gap-2">
            {persist === 'persisted' ? <ShieldCheck className="size-4.5 text-positive" /> : <ShieldAlert className="size-4.5 text-warning" />}
            {persist === 'persisted' ? t('set.persisted') : persist === null ? t('set.checking') : t('set.notPersisted')}
          </p>
          {!standalone && <p className="text-warning">{t('set.browserWarning')}</p>}
          <p className="text-muted">{t('set.deviceOnly')}</p>
          {usage !== null && <p className="text-xs text-faint">{t('set.used', { mb: (usage / 1024 / 1024).toFixed(1) })}</p>}
        </Panel>
      </Section>
    </>
  )
}
