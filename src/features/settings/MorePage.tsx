import { Link } from 'react-router-dom'
import { ChevronRight, Download, HandCoins, Info, Repeat, Settings, Tags, Wallet, type LucideIcon } from 'lucide-react'
import { PageHeader, Panel, Section } from '@/components/layout/PageHeader'
import { t, type MessageKey } from '@/i18n'

const ITEMS: Array<{ to: string; label: MessageKey; icon: LucideIcon; color: string }> = [
  { to: '/mas/cuentas', label: 'more.accounts', icon: Wallet, color: '#2563eb' },
  { to: '/mas/categorias', label: 'more.categories', icon: Tags, color: '#a855f7' },
  { to: '/mas/recurrentes', label: 'more.recurring', icon: Repeat, color: '#0ea5e9' },
  { to: '/mas/reembolsos', label: 'more.reimbursements', icon: HandCoins, color: '#f97316' },
  { to: '/mas/ajustes', label: 'more.settings', icon: Settings, color: '#64748b' },
  { to: '/mas/instalar', label: 'more.install', icon: Download, color: '#16a34a' },
]

export function MorePage() {
  return (
    <>
      <PageHeader title={t('more.title')} />
      <Section className="px-5 pt-2">
        <Panel className="divide-y divide-border overflow-hidden">
          {ITEMS.map(({ to, label, icon: Icon, color }) => (
            <Link key={to} to={to} className="flex items-center gap-3 px-4 py-3.5 active:bg-surface-2">
              <span className="grid size-8 place-items-center rounded-lg text-white" style={{ backgroundColor: color }}>
                <Icon className="size-4.5" />
              </span>
              <span className="flex-1 text-[15px] font-medium">{t(label)}</span>
              <ChevronRight className="size-5 text-faint" />
            </Link>
          ))}
        </Panel>
      </Section>
      <Section>
        <div className="flex gap-3 rounded-2xl bg-surface p-4 text-sm text-muted">
          <Info className="size-5 shrink-0 text-faint" />
          <p>
            {t('more.privacy')}
          </p>
        </div>
        <p className="mt-4 text-center text-xs text-faint">{t('more.version', { v: __APP_VERSION__ })}</p>
      </Section>
    </>
  )
}
