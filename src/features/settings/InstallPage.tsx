import { Share, SquarePlus, Smartphone, WifiOff } from 'lucide-react'
import { PageHeader, Panel, Section } from '@/components/layout/PageHeader'
import { isStandalone } from '@/services/storage/persistence'
import { t } from '@/i18n'

export function InstallPage() {
  const installed = isStandalone()
  return (
    <>
      <PageHeader title={t('install.title')} back />
      {installed && (
        <Section className="px-5 pt-2">
          <p className="rounded-2xl bg-positive/10 px-4 py-3 text-sm font-medium text-positive">{t('install.already')}</p>
        </Section>
      )}
      <Section>
        <Panel className="p-4">
          <ol className="space-y-4 text-[15px]">
            <li className="flex gap-3">
              <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-ink">1</span>
              <span>{t('install.step1')}</span>
            </li>
            <li className="flex gap-3">
              <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-ink">2</span>
              <span>
                {t('install.step2')} <Share className="inline size-4 align-[-2px] text-primary" />
              </span>
            </li>
            <li className="flex gap-3">
              <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-ink">3</span>
              <span>
                {t('install.step3')} <SquarePlus className="inline size-4 align-[-2px]" />
              </span>
            </li>
            <li className="flex gap-3">
              <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-ink">4</span>
              <span>{t('install.step4')}</span>
            </li>
          </ol>
        </Panel>
      </Section>
      <Section title={t('install.important')}>
        <div className="space-y-3 text-sm text-muted">
          <p className="flex gap-3">
            <Smartphone className="size-5 shrink-0 text-faint" />
            {t('install.note1')}
          </p>
          <p className="flex gap-3">
            <WifiOff className="size-5 shrink-0 text-faint" />
            {t('install.note2')}
          </p>
          <p className="flex gap-3">
            <Share className="size-5 shrink-0 text-faint" />
            {t('install.note3')}
          </p>
        </div>
      </Section>
    </>
  )
}
